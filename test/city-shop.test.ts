// The shop (docs/CITY-SHOP.md): in hand at an open shop or delivered for a fee, a bag, and things that do something. Code only.
import { expect, test } from "bun:test";
import path from "node:path";
import { payFor, priceFor } from "../src/screens/city/wallet-rules";

const root = path.resolve(import.meta.dir, "..");
const city = await import(path.join(root, "plugins/city/plugin.js"));

function makeHost(resident: Record<string, unknown> = {}, extra: Record<string, string> = {}) {
  const files = new Map<string, string>(
    Object.entries({
      "settings.json": JSON.stringify({ tzOffset: 0 }),
      "you.json": JSON.stringify({ active: "p1", personas: [{ id: "p1", name: "Ann", hue: 10, about: "" }] }),
      "city/residents/u-p1.json": JSON.stringify({ v: 1, ...resident }),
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
// Wednesday 2026-12-16, UTC: the corner shop is open 09:00 to 21:00.
const D1 = Date.UTC(2026, 11, 16, 10, 0, 0);
const D2 = Date.UTC(2026, 11, 17, 10, 0, 0);
const NIGHT = Date.UTC(2026, 11, 16, 2, 0, 0);
const post = (w: W, t: number, p: string, body: unknown) => at(t, () => city.handleRoute({ method: "POST", path: p, body }, w.host));
const buy = (w: W, t: number, items: Record<string, number>, how = "delivery") => post(w, t, "/city/shop/buy", { items, how });
const use = (w: W, t: number, item: string) => post(w, t, "/city/shop/use", { item });
const shop = (w: W, t: number) => at(t, () => city.handleRoute({ method: "GET", path: "/city/shop" }, w.host).json);

test("an order costs the goods and the fee, and lands in the bag after 30 minutes", () => {
  const w = makeHost();
  const r = buy(w, D1, { groceries: 2, thermos: 1 });
  expect(r.status ?? 200).toBe(200);
  expect(r.json.you.wallet).toBe(100 - 24 - 15 - 3);
  expect(r.json.you.bag).toEqual({});
  expect(r.json.you.orders).toHaveLength(1);
  expect(shop(w, D1 + 29 * MIN).you.bag).toEqual({});
  const done = shop(w, D1 + 30 * MIN).you;
  expect(done.bag).toEqual({ groceries: 2, thermos: 1 });
  expect(done.orders).toEqual([]);
  expect(done.log[0]).toMatchObject({ kind: "delivered", items: { groceries: 2, thermos: 1 } });
  expect(shop(w, D1 + 90 * MIN).you.bag).toEqual({ groceries: 2, thermos: 1 });
});

test("at an open shop the thing is taken at once and there is no fee; elsewhere and at night it is not", () => {
  const w = makeHost({ at: "shop" });
  expect(shop(w, D1).here).toBe("shop");
  const r = buy(w, D1, { groceries: 1 }, "here");
  expect(r.json.you.wallet).toBe(88);
  expect(r.json.you.bag).toEqual({ groceries: 1 });
  expect(shop(w, NIGHT).here).toBe("");
  expect(buy(w, NIGHT, { groceries: 1 }, "here").status).toBe(409);
  expect(buy(makeHost({ at: "cafe" }), D1, { groceries: 1 }, "here").status).toBe(409);
});

test("what is refused changes nothing", () => {
  const w = makeHost({ wallet: 20 });
  const before = w.files.get("city/residents/u-p1.json");
  for (const [items, code] of [[{}, 400], [{ nothing: 1 }, 404], [{ flowers: 1 }, 409], [{ suit: 1 }, 409], [{ sneakers: 2 }, 409], [{ groceries: 0 }, 400], [{ groceries: 2 }, 409]] as const) {
    expect(buy(w, D1, items).status, JSON.stringify(items)).toBe(code);
  }
  expect(w.files.get("city/residents/u-p1.json")).toBe(before!);
});

test("a kept thing is bought once, and Business takes its discount off the thing but not the fee", () => {
  const w = makeHost({ wallet: 200, skills: { business: 30 } });
  const view = shop(w, D1);
  expect(view.items.find((x: any) => x.id === "sneakers")).toMatchObject({ base: 60, price: 42, keep: true, later: false });
  const r = buy(w, D1, { sneakers: 1 });
  expect(r.json.you.wallet).toBe(200 - 42 - 3);
  // still on the way: a second pair is refused
  expect(buy(w, D1 + MIN, { sneakers: 1 }).status).toBe(409);
  expect(buy(w, D1 + 40 * MIN, { sneakers: 1 }).status).toBe(409);
});

test("sneakers make walking free and short", () => {
  const w = makeHost({ bag: { sneakers: 1 } });
  expect(shop(w, D1).you.costs).toEqual({ walkCost: 0, walkMinutes: 5, teleportCost: 10 });
  const r = post(w, D1, "/city/go", { place: "office", mode: "walk" });
  expect(r.json.you.wallet).toBe(100);
  expect(r.json.you.busy).toMatchObject({ kind: "travel", until: D1 + 5 * MIN });
});

test("the suit adds 10% to work that trains Business, and only to it, the same on the page", () => {
  const res = { skills: {}, bag: { suit: 1 } };
  const office = { id: "shift", kind: "work", label: "x", minutes: 60, pay: 30, xp: { business: 1 } };
  const cafe = { ...office, pay: 25, xp: { cooking: 1 } };
  expect(city.payFor(res, office)).toBe(33);
  expect(city.payFor(res, cafe)).toBe(25);
  expect(payFor(office as never, {}, { suit: 1 })).toBe(33);
  expect(payFor(cafe as never, {}, { suit: 1 })).toBe(25);
  expect(priceFor({ ...office, kind: "buy", cost: 60 } as never, { business: 30 })).toBe(city.priceFor({ skills: { business: 30 } }, { cost: 60 }));
});

test("the thermos gives one shift more, today only, once a day", () => {
  const w = makeHost({ bag: { thermos: 2 }, day: "2026-12-16", shifts: 3 });
  expect(shop(w, D1).you.shiftsLeft).toBe(0);
  const r = use(w, D1, "thermos");
  expect(r.json.you.shiftsLeft).toBe(1);
  expect(r.json.you.bag).toEqual({ thermos: 1 });
  expect(use(w, D1 + MIN, "thermos").status).toBe(409);
  expect(shop(w, D2).you.shiftsLeft).toBe(3);
});

test("cooking and the tools take half an hour at home, once a day, and train their skill", () => {
  const w = makeHost({ at: "office", bag: { groceries: 2, toolbox: 1 } });
  const r = use(w, D1, "groceries");
  expect(r.json.you).toMatchObject({ at: "", shiftsLeft: 3, bag: { groceries: 1, toolbox: 1 } });
  expect(r.json.you.busy).toMatchObject({ kind: "home", action: "cook", until: D1 + 30 * MIN });
  // busy: the tools wait
  expect(use(w, D1 + MIN, "toolbox").status).toBe(409);
  const after = shop(w, D1 + 31 * MIN).you;
  expect(after.busy).toBeNull();
  expect(after.skills.cooking).toBe(2);
  expect(use(w, D1 + 32 * MIN, "groceries").status).toBe(409);
  // the toolbox stays in the bag
  const t = use(w, D1 + 33 * MIN, "toolbox");
  expect(t.json.you.bag.toolbox).toBe(1);
  expect(shop(w, D1 + 70 * MIN).you.skills.craft).toBe(1);
  expect(use(w, D2, "groceries").status ?? 200).toBe(200);
});

test("a thing you do not have, or one that works by itself, is not used", () => {
  const w = makeHost({ bag: { suit: 1 } });
  expect(use(w, D1, "groceries").status).toBe(404);
  expect(use(w, D1, "suit").status).toBe(409);
});

test("with no persona the catalogue shows and nothing is sold", () => {
  const w = makeHost({}, { "you.json": JSON.stringify({ personas: [] }) });
  expect(shop(w, D1)).toMatchObject({ you: null, here: "" });
  expect(buy(w, D1, { groceries: 1 }).status).toBe(409);
  expect(use(w, D1, "groceries").status).toBe(409);
});

test("a broken resident file is cleaned: unknown things and bad orders go", () => {
  const w = makeHost({ bag: { groceries: 1, gold: 5, suit: "x" }, orders: [{ id: "o1", items: { gold: 1 }, at: 1, until: 2 }, "x"], used: { thermos: "yesterday" } });
  const you = shop(w, D1).you;
  expect(you.bag).toEqual({ groceries: 1 });
  expect(you.orders).toEqual([]);
  expect(you.used).toEqual({});
});
