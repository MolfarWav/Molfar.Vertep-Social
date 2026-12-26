// The characters' purses: once per band, by rules, a character at its workplace earns and another at a place with something to buy may buy.
// Code only: nothing here reaches a prompt.
import { expect, test } from "bun:test";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const city = await import(path.join(root, "plugins/city/plugin.js"));
const profiles = await import(path.join(root, "plugins/profiles/plugin.js"));

function makeHost(extra: Record<string, string> = {}) {
  const files = new Map<string, string>(Object.entries({ "settings.json": JSON.stringify({ tzOffset: 0 }), ...extra }));
  const host: any = {
    fs: {
      read: (p: string) => {
        if (!files.has(p)) throw new Error("ENOENT");
        return files.get(p)!;
      },
      write: (p: string, c: string) => void files.set(p, c),
      remove: (p: string) => {
        for (const k of [...files.keys()]) if (k === p || k.startsWith(p + "/")) files.delete(k);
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
const sched = (s: string) => Array.from({ length: 8 }, () => Array.from({ length: 7 }, () => s));
const profile = (name: string, status: string, extra: object = {}) => JSON.stringify({ name, hue: 100, about: "x", schedule: sched(status), interests: [], ...extra });
const H = 3600000;
// Wednesday 2026-12-16 UTC: 12:00 is band 4, a work band; the shop is open 09:00 to 21:00.
const T = Date.UTC(2026, 11, 16, 12, 0, 0);
const purses = (files: Map<string, string>) => JSON.parse(files.get("city/purses.json") || "null");

test("the first run only marks the band; the next band pays a character at its workplace", () => {
  const w = makeHost({ "profiles/sam.json": profile("Sam", "na", { workplace: "shop" }) });
  expect(city.payBands(w.host.fs, T, 0, 1)).toBe(true);
  expect(purses(w.files)).toMatchObject({ last: "2026-12-16#4", coins: {} });
  expect(city.payBands(w.host.fs, T + 10 * 60000, 0, 1)).toBe(false);
  expect(city.payBands(w.host.fs, T + 3 * H, 0, 1)).toBe(true);
  expect(purses(w.files).coins.sam).toBe(80);
  expect(purses(w.files).last).toBe("2026-12-16#5");
  // and the day at work is written down, one line a day
  expect(purses(w.files).work.sam).toEqual([{ at: T + 3 * H, day: "2026-12-16", place: "shop", n: 1 }]);
  // the same band again pays nothing more, restart or not
  expect(city.payBands(w.host.fs, T + 3 * H + 5000, 0, 1)).toBe(false);
  expect(purses(w.files).coins.sam).toBe(80);
});

test("missed bands are paid only as far as the limit allows", () => {
  const mk = () => makeHost({ "profiles/sam.json": profile("Sam", "na", { workplace: "shop" }), "city/purses.json": JSON.stringify({ v: 1, last: "2026-12-16#3", coins: {} }) });
  const a = mk();
  city.payBands(a.host.fs, T + 3 * H, 0, 1); // band 5, band 4 missed
  expect(purses(a.files).coins.sam).toBe(80);
  const b = mk();
  city.payBands(b.host.fs, T + 3 * H, 0, 56);
  expect(purses(b.files).coins.sam).toBe(110);
  expect(purses(b.files).work.sam).toMatchObject([{ day: "2026-12-16", n: 2 }]);
  profiles.removePurse(b.host.fs, "sam");
  expect(purses(b.files)).toMatchObject({ coins: {}, work: {} });
  expect(purses(b.files).last).toBe("2026-12-16#5");
});

test("a character that spends never goes below zero, and a thin purse buys nothing", () => {
  const town = city.stockTown();
  town.places = town.places.filter((p: any) => p.id === "cafe");
  const base = { "city/places.json": JSON.stringify(town), "profiles/ann.json": profile("Ann", "online"), "profiles/bob.json": profile("Bob", "online"), "city/purses.json": JSON.stringify({ v: 1, last: "2026-12-14#0", coins: { bob: 3 } }) };
  const w = makeHost(base);
  city.payBands(w.host.fs, T + 4 * 24 * H, 0, 56);
  const c = purses(w.files).coins;
  expect(c.bob).toBe(3);
  expect(c.ann).toBeLessThan(50);
  expect(Object.values(c).every((n: any) => n >= 0)).toBe(true);
  // the same days give the same purses on another machine
  const v = makeHost(base);
  city.payBands(v.host.fs, T + 4 * 24 * H, 0, 56);
  expect(purses(v.files)).toEqual(purses(w.files));
});

test("GET /city shows the coins of each person, 50 when the purse is new; the tick pays too", () => {
  const w = makeHost({
    "profiles/sam.json": profile("Sam", "na", { workplace: "shop" }),
    "city/purses.json": JSON.stringify({ v: 1, last: "2026-12-16#3", coins: { sam: 70 } }),
  });
  const at = <R,>(t: number, fn: () => R): R => { const n = Date.now; Date.now = () => t; try { return fn(); } finally { Date.now = n; } };
  at(T, () => city.onTick({}, w.host));
  expect(purses(w.files).coins.sam).toBe(100);
  const view = at(T, () => city.handleRoute({ method: "GET", path: "/city" }, w.host).json);
  const shop = view.districts.flatMap((d: any) => d.places).find((p: any) => p.id === "shop");
  expect(shop.people.map((x: any) => [x.id, x.coins])).toEqual([["sam", 100]]);
});

test("deleting a character and Start over (profiles) remove the purse", () => {
  const w = makeHost({ "profiles/sam.json": profile("Sam", "online"), "city/purses.json": JSON.stringify({ v: 1, last: "2026-12-16#4", coins: { sam: 70, kit: 9 } }) });
  profiles.handleRoute({ method: "DELETE", path: "/profiles/sam" }, w.host);
  expect(purses(w.files).coins).toEqual({ kit: 9 });
  expect(profiles.RESET_PARTS.profiles).toContain("city/purses.json");
  profiles.handleRoute({ method: "POST", path: "/settings/reset", body: { parts: ["profiles"] } }, w.host);
  expect(w.files.has("city/purses.json")).toBe(false);
});
