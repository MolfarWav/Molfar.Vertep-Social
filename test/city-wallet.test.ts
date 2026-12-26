// The resident of the town (local work): the user's persona has a wallet, skills and one thing it is busy with. Settling is lazy, so
// a closed app loses nothing. Code only: nothing here talks to a model.
import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const city = await import(path.join(root, "plugins/city/plugin.js"));
const profiles = await import(path.join(root, "plugins/profiles/plugin.js"));

function makeHost(extra: Record<string, string> = {}) {
  const files = new Map<string, string>(
    Object.entries({
      "settings.json": JSON.stringify({ tzOffset: 0 }),
      "you.json": JSON.stringify({ active: "p1", personas: [{ id: "p1", name: "Ann", hue: 10, about: "" }] }),
      ...extra,
    }),
  );
  const gone = (p: string) => [...files.keys()].filter((k) => k === p || k.startsWith(p + "/"));
  const host: any = {
    fs: {
      read: (p: string) => {
        if (!files.has(p)) throw new Error("ENOENT");
        return files.get(p)!;
      },
      write: (p: string, c: string) => void files.set(p, c),
      remove: (p: string) => {
        for (const k of gone(p)) files.delete(k);
      },
      list: (d: string) => {
        const out = [...new Set([...files.keys()].filter((k) => k.startsWith(d + "/")).map((k) => k.slice(d.length + 1).split("/")[0]!))];
        if (!out.length) throw new Error("ENOENT");
        return out.sort();
      },
    },
  };
  return { host, files };
}
type W = ReturnType<typeof makeHost>;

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
// Wednesday 2026-12-16, UTC: the shop is open 09:00 to 21:00 every day, the cafe 06:00 to 21:00.
const D1 = Date.UTC(2026, 11, 16, 10, 0, 0);
const D2 = Date.UTC(2026, 11, 17, 10, 0, 0);
// the resident stands at `place` (an action needs it; going there has its own tests in city-travel.test.ts)
const be = (w: W, place: string) => {
  const f = JSON.parse(w.files.get("city/residents/u-p1.json") || '{"v":1}');
  w.files.set("city/residents/u-p1.json", JSON.stringify({ ...f, at: place }));
};
const act = (w: W, t: number, place: string, action: string, stay = false) => {
  if (!stay) be(w, place);
  return at(t, () => city.handleRoute({ method: "POST", path: "/city/act", body: { place, action } }, w.host));
};
const stop = (w: W, t: number) => at(t, () => city.handleRoute({ method: "POST", path: "/city/act/stop", body: {} }, w.host));
const getYou = (w: W, t: number) => at(t, () => city.handleRoute({ method: "GET", path: "/city/you" }, w.host).json.you);
const file = (w: W) => JSON.parse(w.files.get("city/residents/u-p1.json") || "null");

test("a shift pays once, when its time is up, however it is read", () => {
  const w = makeHost();
  const r = act(w, D1, "shop", "shift");
  expect(r.status ?? 200).toBe(200);
  expect(r.json.you.wallet).toBe(100);
  expect(r.json.you.busy).toMatchObject({ place: "shop", kind: "work", pay: 30, until: D1 + 60 * MIN });
  expect(getYou(w, D1 + 59 * MIN).wallet).toBe(100);
  const done = getYou(w, D1 + 61 * MIN);
  expect(done.wallet).toBe(130);
  expect(done.busy).toBeNull();
  expect(done.skills).toEqual({ business: 1 });
  expect(done.log).toHaveLength(1);
  expect(done.log[0]).toMatchObject({ text: "Worked a shift at The corner shop: +30", coins: 30, kind: "work" });
  expect(getYou(w, D1 + 3 * 3600000).wallet).toBe(130);
  expect(getYou(w, D1 + 3 * 3600000).skills).toEqual({ business: 1 });
  expect(file(w).wallet).toBe(130);
});

test("a shift that ended while the app was closed pays at the first tick", () => {
  const w = makeHost();
  act(w, D1, "shop", "shift");
  at(D1 + 5 * 3600000, () => city.onTick({}, w.host));
  expect(file(w).wallet).toBe(130);
  expect(file(w).busy ?? null).toBeNull();
});

test("a place that is closed, and a place that is full, refuse", () => {
  const w = makeHost();
  const night = Date.UTC(2026, 11, 16, 2, 0, 0);
  const r = act(w, night, "shop", "shift");
  expect(r.status).toBe(409);
  expect(r.json.error).toMatch(/closed/);
  expect(file(w).busy ?? null).toBeNull();
  const town = city.stockTown();
  town.places = town.places.map((p: any) => (p.id === "shop" ? { ...p, seats: 1 } : p));
  w.files.set("city/places.json", JSON.stringify(town));
  w.files.set("city/now.json", JSON.stringify({ id: "2026-12-16#3", at: D1, where: { rp: "shop" } }));
  const full = act(w, D1, "shop", "shift");
  expect(full.status).toBe(409);
  expect(full.json.error).toMatch(/full/);
});

test("a busy resident refuses a second action, and an unknown place or action is a 404", () => {
  const w = makeHost();
  expect(act(w, D1, "shop", "shift").status ?? 200).toBe(200);
  const r = act(w, D1 + 10 * MIN, "cafe", "coffee");
  expect(r.status).toBe(409);
  expect(r.json.error).toMatch(/busy/);
  expect(act(w, D1 + 10 * MIN, "nowhere", "shift").status).toBe(404);
  expect(act(w, D1 + 10 * MIN, "shop", "nothing").status).toBe(404);
  expect(getYou(w, D1 + 10 * MIN).wallet).toBe(100);
});

test("three shifts a day, the fourth is refused and the next day allows one", () => {
  const w = makeHost();
  for (let i = 0; i < 3; i++) expect(act(w, D1 + i * 90 * MIN, "shop", "shift").status ?? 200).toBe(200);
  expect(getYou(w, D1 + 3 * 90 * MIN).shiftsLeft).toBe(0);
  const r = act(w, D1 + 3 * 90 * MIN, "shop", "shift");
  expect(r.status).toBe(409);
  expect(r.json.error).toMatch(/shift/);
  expect(getYou(w, D1 + 3 * 90 * MIN).wallet).toBe(190);
  expect(getYou(w, D2).shiftsLeft).toBe(3);
  expect(act(w, D2, "shop", "shift").status ?? 200).toBe(200);
});

test("a buy takes the cost at the start, never below zero, and a buy needs no shift", () => {
  const w = makeHost();
  const r = act(w, D1, "cafe", "coffee");
  expect(r.json.you.wallet).toBe(95);
  expect(r.json.you.log[0]).toMatchObject({ coins: -5, kind: "buy" });
  expect(getYou(w, D1 + 30 * MIN).wallet).toBe(95);
  expect(getYou(w, D1 + 30 * MIN).shiftsLeft).toBe(3);
  w.files.set("city/residents/u-p1.json", JSON.stringify({ v: 1, wallet: 3 }));
  const poor = act(w, D1 + 60 * MIN, "cafe", "coffee");
  expect(poor.status).toBe(409);
  expect(poor.json.error).toMatch(/coins/);
  expect(file(w).wallet).toBe(3);
  w.files.set("city/residents/u-p1.json", JSON.stringify({ v: 1, wallet: 5 }));
  expect(act(w, D1 + 60 * MIN, "cafe", "coffee").json.you.wallet).toBe(0);
});

test("stopping early pays nothing, and a buy is not refunded", () => {
  const w = makeHost();
  act(w, D1, "shop", "shift");
  const s = stop(w, D1 + 10 * MIN).json.you;
  expect(s.busy).toBeNull();
  expect(s.wallet).toBe(100);
  expect(s.log[0]).toMatchObject({ kind: "stop", coins: 0 });
  expect(getYou(w, D1 + 3 * 3600000).wallet).toBe(100);
  expect(getYou(w, D1 + 3 * 3600000).skills).toEqual({});
  act(w, D1 + 70 * MIN, "cafe", "coffee");
  expect(stop(w, D1 + 71 * MIN).json.you.wallet).toBe(95);
  // nothing to stop: the same answer, no new line
  const n = stop(w, D1 + 72 * MIN).json.you.log.length;
  expect(stop(w, D1 + 73 * MIN).json.you.log).toHaveLength(n);
});

test("the log keeps the newest 30 lines", () => {
  const w = makeHost();
  w.files.set("city/residents/u-p1.json", JSON.stringify({ v: 1, wallet: 9000 }));
  for (let i = 0; i < 35; i++) expect(act(w, D1 - 3 * 3600000 + i * 21 * MIN, "cafe", "coffee").status ?? 200).toBe(200);
  const you = getYou(w, D1 + 3 * 3600000);
  expect(you.log).toHaveLength(30);
  expect(you.log[0].at).toBeGreaterThan(you.log[29].at);
  expect(you.wallet).toBe(9000 - 35 * 5);
  expect(file(w).log).toHaveLength(30);
});

test("no persona means no wallet", () => {
  const w = makeHost({ "you.json": JSON.stringify({ active: "", personas: [] }) });
  expect(getYou(w, D1)).toBeNull();
  const r = act(w, D1, "shop", "shift");
  expect(r.status).toBe(409);
  expect(r.json.you).toBeNull();
  expect(at(D1, () => city.handleRoute({ method: "GET", path: "/city" }, w.host).json.you)).toBeNull();
});

test("GET /city carries the wallet and the actions of each place", () => {
  const w = makeHost();
  act(w, D1, "shop", "shift");
  const v = at(D1 + 5 * MIN, () => city.handleRoute({ method: "GET", path: "/city" }, w.host).json);
  expect(v.you.wallet).toBe(100);
  expect(v.you.busy.place).toBe("shop");
  const shop = v.districts.flatMap((d: any) => d.places).find((p: any) => p.id === "shop");
  expect(shop.actions.map((a: any) => a.id)).toEqual(["shift", "manager"]);
});

test("the stock actions: a stock place of an older file gets them, an edited or emptied place keeps its own", () => {
  const stock = city.stockTown();
  const names = (t: any) => Object.fromEntries(t.places.map((p: any) => [p.id, (p.actions || []).map((a: any) => a.id)]));
  expect(names(stock)).toEqual({ cafe: ["shift", "coffee", "chef"], library: [], shop: ["shift", "manager"], cinema: ["film"], park: [], riverside: [], office: ["shift", "lead"], workshop: ["shift", "order"], square: [], arcade: ["shift"], academy: ["lecture"], rooftop: ["shift", "cocktail"], sports: [], glasshouse: ["shift"], tower: ["shift"], station: ["shift"] });
  expect(stock.places.find((p: any) => p.id === "cafe").actions[0]).toMatchObject({ minutes: 60, pay: 25 });
  expect(stock.places.find((p: any) => p.id === "cinema").actions[0]).toMatchObject({ minutes: 120, cost: 12 });
  // an older file: no `actions` keys
  const old = city.stockTown();
  old.places = old.places.map(({ actions, ...p }: any) => p);
  old.places.push({ ...old.places[0], id: "mine", by: "you" });
  const w = makeHost({ "city/places.json": JSON.stringify(old) });
  const read = names(city.readTown(w.host.fs));
  expect(read.shop).toEqual(["shift", "manager"]);
  expect(read.mine).toEqual([]);
  expect(JSON.parse(w.files.get("city/places.json")!).places.some((p: any) => "actions" in p)).toBe(false);
  // a stock place with its own empty list keeps none
  const none = city.stockTown();
  none.places = none.places.map((p: any) => (p.id === "shop" ? { ...p, actions: [] } : p));
  w.files.set("city/places.json", JSON.stringify(none));
  expect(names(city.readTown(w.host.fs)).shop).toEqual([]);
});

test("editing a place keeps its actions, and the route takes new ones, cleaned", () => {
  const w = makeHost();
  const edit = (body: object) => city.handleRoute({ method: "POST", path: "/city/place", body }, w.host);
  expect(edit({ id: "shop", name: "The shop", text: "Bread." }).json.ok).toBe(true);
  const shop = () => city.readTown(w.host.fs).places.find((p: any) => p.id === "shop");
  expect(shop().by).toBe("you");
  expect(shop().actions.map((a: any) => a.id)).toEqual(["shift", "manager"]);
  edit({ id: "shop", actions: [{ id: "tea", kind: "buy", label: "Tea", minutes: 5, cost: 2 }, { id: "bad", kind: "steal", label: "x", minutes: 5 }] });
  expect(shop().actions).toEqual([{ id: "tea", kind: "buy", label: "Tea", minutes: 5, cost: 2 }]);
  edit({ id: "shop", actions: [] });
  expect(shop().actions).toEqual([]);
});

test("cleanActions: bad ones are dropped, the numbers are bounded, six at most", () => {
  const ok = { id: "a", kind: "work", label: "Work", minutes: 30, pay: 10, xp: { trade: 2, "bad id!": 1, big: 500 } };
  expect(city.cleanActions([ok])).toEqual([{ id: "a", kind: "work", label: "Work", minutes: 30, pay: 10, xp: { business: 2 } }]);
  for (const bad of [{ ...ok, minutes: 0 }, { ...ok, minutes: 481 }, { ...ok, pay: -1 }, { ...ok, pay: 10001 }, { ...ok, pay: 1.5 }, { ...ok, id: "no spaces" }, { ...ok, label: "" }, { ...ok, kind: "rest" }]) {
    expect(city.cleanActions([bad])).toEqual([]);
  }
  expect(city.cleanActions([ok, ok])).toHaveLength(1);
  const many = Array.from({ length: 9 }, (_, i) => ({ ...ok, id: "a" + i }));
  expect(city.cleanActions(many)).toHaveLength(6);
  expect(city.cleanActions({ not: "a list" })).toEqual([]);
});

test("a damaged resident file is a new resident, and a damaged busy is dropped", () => {
  expect(city.cleanResident("junk", "p1")).toMatchObject({ wallet: 100, busy: null, shifts: 0, log: [] });
  const r = city.cleanResident({ wallet: -5, skills: { a: 2, "x y": 3, b: 0 }, busy: { place: "shop" }, log: [{ nope: 1 }] }, "p1");
  expect(r.wallet).toBe(100);
  expect(r.skills).toEqual({ a: 2 });
  expect(r.busy).toBeNull();
  expect(r.log).toEqual([]);
});

test("Start over (personas) and deleting a persona remove the resident file", () => {
  expect(profiles.RESET_PARTS.personas).toContain("city/residents");
  const w = makeHost();
  act(w, D1, "shop", "shift");
  expect(w.files.has("city/residents/u-p1.json")).toBe(true);
  const r = profiles.handleRoute({ method: "POST", path: "/settings/reset", body: { parts: ["personas"] } }, w.host);
  expect(r.json.ok).toBe(true);
  expect([...w.files.keys()].some((k) => k.startsWith("city/residents"))).toBe(false);
  const v = makeHost();
  act(v, D1, "shop", "shift");
  v.files.set("city/residents/u-other.json", JSON.stringify({ v: 1, wallet: 7 }));
  profiles.handleRoute({ method: "DELETE", path: "/you/p1" }, v.host);
  expect(v.files.has("city/residents/u-p1.json")).toBe(false);
  expect(v.files.has("city/residents/u-other.json")).toBe(true);
});

test("the city's activePersonaId is the clubs' and the forum's, line for line", () => {
  const body = (n: string) => {
    const src = fs.readFileSync(path.join(root, `plugins/${n}/plugin.js`), "utf8").replace(/\r\n/g, "\n");
    const m = /function activePersonaId\(fsx\) \{\n[\s\S]*?\n\}\n/.exec(src);
    return m ? m[0].replace(/^export /, "") : "";
  };
  expect(body("city")).not.toBe("");
  expect(body("city")).toBe(body("clubs"));
});

test("a job behind a skill level opens only at that level, and trains twice as fast", () => {
  const w = makeHost();
  const locked = act(w, D1, "shop", "manager");
  expect(locked.status).toBe(409);
  expect(locked.json.error).toMatch(/skill/);
  expect(file(w).busy ?? null).toBeNull();
  // level 2 needs 15 experience: 14 is still level 1
  w.files.set("city/residents/u-p1.json", JSON.stringify({ v: 1, wallet: 0, skills: { trade: 14 } }));
  expect(act(w, D1, "shop", "manager").status).toBe(409);
  w.files.set("city/residents/u-p1.json", JSON.stringify({ v: 1, wallet: 0, skills: { trade: 15 } }));
  const r = act(w, D1, "shop", "manager");
  expect(r.status ?? 200).toBe(200);
  expect(r.json.you.busy).toMatchObject({ pay: 72, until: D1 + 90 * MIN });
  const done = getYou(w, D1 + 2 * 3600000);
  expect(done.wallet).toBe(72);
  expect(done.skills.business).toBe(17);
});

test("cleanActions keeps a sound skill requirement and drops a bad one", () => {
  const a = { id: "a", kind: "work", label: "Work", minutes: 30, pay: 10, xp: {} };
  expect(city.cleanActions([{ ...a, need: { trade: 3, "bad id!": 2, cooking: 11, office: 0 } }])[0].need).toEqual({ business: 3 });
  expect("need" in city.cleanActions([{ ...a, need: { trade: 0 } }])[0]).toBe(false);
  expect(city.cleanActions([{ id: "b", kind: "buy", label: "Buy", minutes: 5, cost: 1, need: { repair: 1 } }])[0].need).toEqual({ craft: 1 });
});

test("an untouched stock place written before the skill jobs gets them; an edited one does not", () => {
  const town = city.stockTown();
  town.places = town.places.map((p: any) => (p.actions ? { ...p, actions: p.actions.filter((a: any) => !a.need) } : p));
  town.places = town.places.map((p: any) => (p.id === "office" ? { ...p, by: "you" } : p));
  const w = makeHost({ "city/places.json": JSON.stringify(town) });
  const ids = (id: string) => city.readTown(w.host.fs).places.find((p: any) => p.id === id).actions.map((a: any) => a.id);
  expect(ids("shop")).toEqual(["shift", "manager"]);
  expect(ids("office")).toEqual(["shift"]);
});
