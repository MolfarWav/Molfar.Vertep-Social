// Where the resident is, and what it costs to get there: a walk inside a quarter is free, to another quarter it takes time and coins,
// a teleport costs more and is instant. An action needs the resident at its place.
import { expect, test } from "bun:test";
import path from "node:path";

const city = await import(path.resolve(import.meta.dir, "../plugins/city/plugin.js"));

function makeHost(extra: Record<string, string> = {}) {
  const files = new Map<string, string>(
    Object.entries({
      "settings.json": JSON.stringify({ tzOffset: 0 }),
      "you.json": JSON.stringify({ active: "p1", personas: [{ id: "p1", name: "Ann", hue: 10, about: "" }] }),
      ...extra,
    }),
  );
  const host: any = {
    fs: {
      read: (p: string) => {
        if (!files.has(p)) throw new Error("ENOENT");
        return files.get(p)!;
      },
      write: (p: string, c: string) => void files.set(p, c),
      remove: (p: string) => void files.delete(p),
      list: () => {
        throw new Error("ENOENT");
      },
    },
  };
  return { host, files };
}
const at = <T,>(t: number, fn: () => T): T => {
  const n = Date.now;
  Date.now = () => t;
  try {
    return fn();
  } finally {
    Date.now = n;
  }
};
const MIN = 60000;
const D = Date.UTC(2026, 11, 16, 10, 0, 0);
type W = ReturnType<typeof makeHost>;
const go = (w: W, t: number, place: string, mode?: string) => at(t, () => city.handleRoute({ method: "POST", path: "/city/go", body: { place, mode } }, w.host));
const act = (w: W, t: number, place: string, action: string) => at(t, () => city.handleRoute({ method: "POST", path: "/city/act", body: { place, action } }, w.host));
const you = (w: W, t: number) => at(t, () => city.handleRoute({ method: "GET", path: "/city/you" }, w.host).json.you);

test("the resident starts at home, and an action needs it at the place", () => {
  const w = makeHost();
  expect(you(w, D).at).toBe("");
  expect(you(w, D).costs).toEqual({ walkCost: 2, walkMinutes: 15, teleportCost: 10 });
  const r = act(w, D, "shop", "shift");
  expect(r.status).toBe(409);
  expect(r.json.error).toMatch(/not here/);
  expect(you(w, D).wallet).toBe(100);
});

test("a walk to another quarter costs coins and time, and the action works on arrival", () => {
  const w = makeHost();
  const r = go(w, D, "shop");
  expect(r.json.you.wallet).toBe(98);
  expect(r.json.you.busy).toMatchObject({ kind: "travel", place: "shop", until: D + 15 * MIN });
  expect(r.json.you.at).toBe("");
  expect(act(w, D + 5 * MIN, "shop", "shift").status).toBe(409); // still walking
  const arrived = you(w, D + 16 * MIN);
  expect(arrived.at).toBe("shop");
  expect(arrived.busy).toBeNull();
  expect(arrived.log[0]).toMatchObject({ kind: "travel", coins: -2, place: "shop" });
  expect(act(w, D + 16 * MIN, "shop", "shift").status ?? 200).toBe(200);
});

test("inside one quarter a walk is free and instant", () => {
  const w = makeHost({ "city/residents/u-p1.json": JSON.stringify({ v: 1, wallet: 100, at: "cafe" }) });
  const r = go(w, D, "shop"); // cafe and shop are both in the Centre
  expect(r.json.you).toMatchObject({ at: "shop", wallet: 100, busy: null });
  expect(r.json.you.log).toHaveLength(0);
  // already there: nothing happens
  expect(go(w, D, "shop").json.you.wallet).toBe(100);
});

test("a teleport costs 10 coins and is instant, even inside a quarter", () => {
  const w = makeHost();
  const r = go(w, D, "park", "teleport");
  expect(r.json.you).toMatchObject({ at: "park", wallet: 90, busy: null });
  expect(r.json.you.log[0]).toMatchObject({ kind: "travel", coins: -10, action: "teleport" });
  const inQuarter = go(w, D, "riverside", "teleport");
  expect(inQuarter.json.you.wallet).toBe(80);
});

test("too few coins, a busy resident and an unknown place refuse, and nothing is taken", () => {
  const w = makeHost({ "city/residents/u-p1.json": JSON.stringify({ v: 1, wallet: 1 }) });
  expect(go(w, D, "shop").status).toBe(409);
  expect(go(w, D, "shop", "teleport").json.error).toMatch(/coins/);
  expect(go(w, D, "nowhere").status).toBe(404);
  expect(you(w, D).wallet).toBe(1);
  const b = makeHost();
  go(b, D, "shop");
  const r = go(b, D + MIN, "park", "teleport");
  expect(r.status).toBe(409);
  expect(r.json.error).toMatch(/busy/);
  expect(you(b, D + MIN).wallet).toBe(98);
});

test("stopping a walk keeps the resident where it was, and the coins are gone", () => {
  const w = makeHost();
  go(w, D, "shop");
  const s = at(D + 3 * MIN, () => city.handleRoute({ method: "POST", path: "/city/act/stop", body: {} }, w.host).json.you);
  expect(s.busy).toBeNull();
  expect(s.at).toBe("");
  expect(s.wallet).toBe(98);
});

test("no persona: going answers you: null", () => {
  const w = makeHost({ "you.json": JSON.stringify({ active: "", personas: [] }) });
  const r = go(w, D, "shop");
  expect(r.status).toBe(409);
  expect(r.json.you).toBeNull();
});
