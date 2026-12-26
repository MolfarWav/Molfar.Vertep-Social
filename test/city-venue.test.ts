// A place of the user's own (docs/BUSINESS.md): a cafe, a bar or a workshop with hired characters, regulars, a till and gossip over the counter.
// Code only: nothing here talks to a model, nobody quits by themselves, and nothing but money moves while the app is closed.
import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const city = await import(path.join(root, "plugins/city/plugin.js"));
const life = await import(path.join(root, "plugins/life/plugin.js"));
const messenger = await import(path.join(root, "plugins/messenger/plugin.js"));
const scenes = await import(path.join(root, "plugins/scenes/plugin.js"));

const H = 3600000;
// Wednesday 2026-12-16, 09:10 UTC: band 3, the first one of a cafe
const T0 = Date.UTC(2026, 11, 16, 9, 10, 0);
const week = (s: string) => Array.from({ length: 8 }, () => Array(7).fill(s));

const at = <T,>(t: number, fn: () => T): T => {
  const n = Date.now;
  Date.now = () => t;
  try {
    return fn();
  } finally {
    Date.now = n;
  }
};

type Who = { lvl?: string; feel?: number; know?: Record<string, string>; schedule?: string[][]; adult?: boolean; interests?: string[]; workplace?: string };
function world(cast: Record<string, Who>, extra: Record<string, unknown> = {}) {
  const files = new Map<string, string>();
  const put = (p: string, v: unknown) => void files.set(p, JSON.stringify(v));
  put("settings.json", { tzOffset: 0 });
  put("you.json", { active: "p1", personas: [{ id: "p1", name: "Ann" }, { id: "p2", name: "Olena" }] });
  put("city/residents/u-p1.json", { v: 1, wallet: 1000 });
  put("city/residents/u-p2.json", { v: 1, wallet: 1000 });
  for (const [id, w] of Object.entries(cast)) {
    put(`profiles/${id}.json`, { id, name: id[0]!.toUpperCase() + id.slice(1), hue: 10, interests: w.interests ?? [], schedule: w.schedule ?? week("online"), ...(w.adult ? { adult: true } : {}), ...(w.workplace ? { workplace: w.workplace } : {}) });
    put(`life/people/${id}.json`, { people: [...(w.lvl ? [{ key: "u:p1", name: "Ann", lvl: w.lvl, feel: w.feel ?? 0 }] : []), ...Object.entries(w.know ?? {}).map(([k, lvl]) => ({ key: "c:" + k, name: k, lvl, feel: 0 }))] });
  }
  for (const [p, v] of Object.entries(extra)) put(p, v);
  const fsx = {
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
  };
  const host: any = { fs: fsx };
  const get = (p: string) => JSON.parse(files.get(p) ?? "null");
  const w = {
    files,
    fsx,
    put,
    get,
    post: (t: number, act: string, body: object = {}) => at(t, () => city.handleRoute({ method: "POST", path: "/city/venue/" + act, body }, host)),
    route: (t: number, method: string, p: string, body: object = {}) => at(t, () => city.handleRoute({ method, path: p, body }, host)),
    view: (t: number) => at(t, () => city.handleRoute({ method: "GET", path: "/city" }, host).json),
    tick: (t: number) => at(t, () => city.onTick({}, host)),
    venue: (pid = "p1") => get("city/venues.json").items[pid],
    // who is where in the band of `t`, set by hand
    stand: (t: number, where: Record<string, string>) => put("city/now.json", { id: city.bandId(t, 0), at: t, where }),
    // a change of the stored place, for a state that would take weeks to reach
    patch: (o: object) => {
      const all = get("city/venues.json");
      Object.assign(all.items.p1, o);
      put("city/venues.json", all);
    },
  };
  return w;
}
const opened = (cast: Record<string, Who>, kind = "cafe", extra: Record<string, unknown> = {}) => {
  const w = world(cast, extra);
  w.tick(T0);
  const r = w.post(T0, "open", { kind, district: "centre", name: "Lypa", text: "Three tables and a stove." });
  expect(r.status).toBe(200);
  return { w, place: r.json.id as string };
};

test("opening costs 300 once, and the place stands in the town with the hours, the seats and the one action of its kind", () => {
  const { w, place } = opened({ mavka: { lvl: "friend" } });
  const v = w.view(T0);
  expect(v.you.wallet).toBe(700);
  expect(v.you.log[0]).toMatchObject({ kind: "venue", coins: -300, name: "Lypa" });
  const p = v.districts.find((d: any) => d.id === "centre").places.find((x: any) => x.id === place);
  expect(p).toMatchObject({ mine: true, name: "Lypa", kind: "cafe", open: true, seats: 8, hours: { from: 3, to: 7, days: [0, 1, 2, 3, 4, 5, 6] } });
  expect(p.actions).toEqual([{ id: "counter", kind: "work", label: "Stand behind the counter", minutes: 60, pay: 25, xp: { cooking: 1 } }]);
  expect(v.venue).toMatchObject({ place, kind: "cafe", till: 0, staff: [], places: 1, open: true });
  expect(w.post(T0, "open", { kind: "bar", district: "centre", name: "Second" }).status).toBe(409);
  // the file cannot make it something else
  const town = w.get("city/places.json");
  Object.assign(town.places.find((x: any) => x.id === place), { seats: 200, open: Array.from({ length: 8 }, () => Array(7).fill(1)), actions: [{ id: "x", kind: "work", label: "Rob", minutes: 1, pay: 10000 }] });
  w.put("city/places.json", town);
  const again = city.readTown(w.fsx).places.find((x: any) => x.id === place);
  expect([again.seats, again.open[0][0], again.actions.length, again.actions[0].id]).toEqual([8, 0, 1, "counter"]);
});

test("what opening refuses: no persona, no coins, Homes, an unknown kind, no name", () => {
  const w = world({ mavka: { lvl: "friend" } });
  w.tick(T0);
  const body = { kind: "cafe", district: "centre", name: "Lypa" };
  expect(w.post(T0, "open", { ...body, district: "homes" }).status).toBe(400);
  expect(w.post(T0, "open", { ...body, kind: "casino" }).status).toBe(400);
  expect(w.post(T0, "open", { ...body, name: " " }).status).toBe(400);
  w.put("city/residents/u-p1.json", { v: 1, wallet: 299 });
  expect(w.post(T0, "open", body).json.error).toBe("not enough coins");
  w.put("you.json", { active: "", personas: [] });
  expect(w.post(T0, "open", body).status).toBe(409);
  expect(w.files.has("city/venues.json")).toBe(false);
});

test("the place form changes the name, the line and the quarter, never the kind; the place is closed only from its own page and survives the stock town", () => {
  const { w, place } = opened({ mavka: { lvl: "friend" } });
  expect(w.route(T0, "POST", "/city/place", { id: place, name: "Kalyna", district: "nature", kind: "park", seats: 99, hours: { from: 0, to: 8, days: [0] }, tags: "gold" }).status).toBe(200);
  const p = city.readTown(w.fsx).places.find((x: any) => x.id === place);
  expect(p).toMatchObject({ name: "Kalyna", district: "nature", kind: "cafe", seats: 8, owner: "u:p1" });
  expect(w.venue().name).toBe("Kalyna");
  expect(w.route(T0, "POST", "/city/place/remove", { id: place }).status).toBe(409);
  w.route(T0, "POST", "/city/reset");
  expect(city.readTown(w.fsx).places.some((x: any) => x.id === place)).toBe(true);
});

test("who says yes: a friend, or somebody who likes the work or the persona; a stranger and one who dislikes them are not even asked", () => {
  const cast: Record<string, Who> = {
    friend: { lvl: "friend" },
    baker: { lvl: "acquaintance", interests: ["baking"] },
    warm: { lvl: "acquaintance", feel: 1.5 },
    cool: { lvl: "penfriend" },
    stranger: {},
    slight: { lvl: "slight" },
    foe: { lvl: "friend", feel: -4 },
  };
  const { w } = opened(cast);
  const venue = () => w.view(T0).venue;
  expect(venue().ask.map((x: any) => x.id).sort()).toEqual(["baker", "cool", "friend", "warm"]);
  expect(w.post(T0, "hire", { id: "cool" }).json.answer).toBe("no");
  expect(w.post(T0 + H, "hire", { id: "cool" }).status).toBe(409);
  expect(venue().ask.find((x: any) => x.id === "cool").wait).toBe(3);
  expect(w.post(T0 + 72 * H, "hire", { id: "cool" }).json.answer).toBe("no");
  expect(w.post(T0, "hire", { id: "stranger" }).status).toBe(404);
  expect(w.post(T0, "hire", { id: "foe" }).status).toBe(404);
  expect(w.post(T0, "hire", { id: "baker" }).json.answer).toBe("yes");
  // one free place to start with
  expect(w.post(T0, "hire", { id: "friend" }).status).toBe(409);
});

test("a bar takes only grown-ups, as staff and as guests", () => {
  const cast = { kid: { lvl: "friend" }, yaryna: { lvl: "friend", adult: true } };
  const { w, place } = opened(cast, "bar");
  expect(w.view(T0).venue.ask.map((x: any) => x.id)).toEqual(["yaryna"]);
  expect(w.post(T0, "hire", { id: "kid" }).status).toBe(404);
  const days = Array.from({ length: 40 }, (_, d) => city.whereAll(w.fsx, T0 + d * 24 * H + 6 * H, 0));
  expect(days.some((x) => x.kid === place)).toBe(false);
  expect(days.some((x) => x.yaryna === place)).toBe(true);
});

test("a new worker is given the next hours they can come at", () => {
  const hours = (t: number) => {
    const { w } = opened({ mavka: { lvl: "friend" } });
    w.post(t, "hire", { id: "mavka" });
    return w.venue().staff[0].bands;
  };
  expect([hours(T0), hours(T0 + 6 * H), hours(T0 + 9 * H), hours(T0 + 13 * H)]).toEqual([[3, 4], [5, 6], [5, 6], [5, 6]]);
});

test("the page shows the plugin's numbers", async () => {
  const page = await import("../src/screens/city/venue-rules");
  expect(page.OPEN_COST).toBe(city.VENUE.open);
  expect(Object.keys(page.VENUE_KINDS).sort()).toEqual(Object.keys(city.VENUE_KINDS).sort());
  for (const [k, v] of Object.entries(page.VENUE_KINDS)) expect([k, v.icon, v.from, v.to, !!v.adult]).toEqual([k, city.VENUE_KINDS[k].icon, city.VENUE_KINDS[k].from, city.VENUE_KINDS[k].to, !!city.VENUE_KINDS[k].adult]);
  expect(page.bandsOf("bar")).toEqual([4, 5, 6, 7]);
  expect([page.jarLevel(0, 200), page.jarLevel(1, 200), page.jarLevel(100, 200), page.jarLevel(999, 200)]).toEqual([0, 0.12, 0.5, 1]);
});

test("a shift puts them at the place at once and in every band of theirs, unless they promised to be elsewhere; sleep and a job of their own grey a band", () => {
  const night = week("online").map((r, b) => (b === 3 ? r.map(() => "off") : r));
  const { w, place } = opened({ mavka: { lvl: "friend", schedule: night }, clerk: { lvl: "friend", workplace: "office", schedule: week("na") } });
  w.post(T0, "hire", { id: "mavka" });
  let me = w.view(T0).venue.staff[0];
  expect(me).toMatchObject({ id: "mavka", bands: [4, 5], can: [4, 5, 6] });
  const noon = T0 + 3 * H;
  w.tick(noon);
  expect(w.get("city/now.json").where.mavka).toBe(place);
  me = w.post(noon, "shifts", { id: "mavka", bands: [3, 4, 6, 7] }).json.venue.staff[0];
  expect(me.bands).toEqual([4, 6]);
  // the draw is not asked: every day the same
  for (let d = 1; d < 8; d++) expect(city.whereAll(w.fsx, T0 + d * 24 * H + 3 * H, 0).mavka).toBe(place);
  w.put("invites.json", { items: [{ id: "i", profile: "mavka", persona: "p1", place: "park", slot: Date.UTC(2026, 11, 17, 12), state: "asked" }] });
  expect(city.whereAll(w.fsx, T0 + 27 * H, 0).mavka).toBe("park");
  expect(city.bandsFor({ schedule: week("na"), workplace: "office" }, "cafe")).toEqual([6]);
  // hours given for now begin now
  w.stand(noon, { mavka: "home" });
  w.post(noon, "shifts", { id: "mavka", bands: [4] });
  expect(w.get("city/now.json").where.mavka).toBe(place);
});

test("a stranger never turns up; somebody who knows one of the staff may", () => {
  const { w, place } = opened({ mavka: { lvl: "friend" }, lone: {}, pal: { know: { mavka: "friend" } } });
  const visits = (id: string) => Array.from({ length: 120 }, (_, i) => city.whereAll(w.fsx, T0 + Math.floor(i / 4) * 24 * H + (i % 4) * 3 * H, 0)).filter((x) => x[id] === place).length;
  expect(visits("lone")).toBe(0);
  expect(visits("pal")).toBe(0);
  expect(visits("mavka")).toBeGreaterThan(5);
  w.post(T0, "hire", { id: "mavka" });
  expect(visits("pal")).toBeGreaterThan(2);
  expect(visits("lone")).toBe(0);
});

test("a band is settled once, when it is over: takings, wages into the purse, guests who can pay", () => {
  const { w, place } = opened({ mavka: { lvl: "friend" }, lis: { lvl: "friend" }, poor: { lvl: "friend" } });
  w.post(T0, "hire", { id: "mavka" });
  w.post(T0, "shifts", { id: "mavka", bands: [3] });
  w.put("city/purses.json", { v: 1, last: city.bandId(T0, 0), coins: { poor: 3, lis: 20, mavka: 10 } });
  w.stand(T0, { mavka: place, lis: place, poor: place });
  w.tick(T0 + H);
  expect(w.venue().till).toBe(0);
  w.tick(T0 + 3 * H);
  expect(w.venue().till).toBe(8 + 4 - 5);
  expect(w.get("city/purses.json").coins).toMatchObject({ mavka: 15, lis: 16, poor: 3 });
  expect(w.get("city/purses.json").work.mavka).toMatchObject([{ day: "2026-12-16", place, n: 1 }]);
  expect(w.venue().shifts).toMatchObject([{ staff: ["mavka"], owner: false }]);
  // the visit counts even for somebody who had nothing to pay with
  expect(Object.keys(w.venue().guests).sort()).toEqual(["lis", "poor"]);
  w.tick(T0 + 3 * H + 60000);
  expect(w.venue().till).toBe(7);
});

test("a band is always worth more than its wages, and nobody there means nothing happens", () => {
  for (let staff = 0; staff <= 3; staff++) for (const owner of [false, true]) for (let g = 0; g <= 8; g++) {
    const m = city.venueBand(staff, owner, g);
    expect(m.takings - m.wages).toBeGreaterThanOrEqual(0);
    if (staff || owner) expect(m.takings).toBeGreaterThan(m.wages);
  }
  expect(city.venueBand(0, false, 5)).toEqual({ people: 0, takings: 0, wages: 0 });
  // the table of docs/BUSINESS.md
  expect([[1, 0], [1, 1], [2, 2], [3, 4]].map(([s, g]) => 4 * (city.venueBand(s, false, g).takings - city.venueBand(s, false, g).wages))).toEqual([12, 28, 56, 100]);
});

test("a week with the app shut brings money up to a full till, and no visit, regular, gossip or shared hours", () => {
  const { w } = opened({ mavka: { lvl: "friend" }, lis: { lvl: "friend" } });
  w.post(T0, "hire", { id: "mavka" });
  w.post(T0, "shifts", { id: "mavka", bands: [3, 4, 5, 6] });
  w.tick(T0 + 60000);
  const before = w.venue();
  w.tick(T0 + 20 * 24 * H);
  const v = w.venue();
  expect(v.till).toBeGreaterThan(80);
  expect(v.till).toBeLessThanOrEqual(200);
  // the band the app was closed in did run; none of the others leaves a trace of people
  expect(v.shifts.length - before.shifts.length).toBeLessThanOrEqual(1);
  expect(v.ran.length).toBeLessThanOrEqual(1);
  expect(Object.values(v.guests).every((g: any) => g.visits.length <= 1 && !g.regular)).toBe(true);
  expect(v.staff).toHaveLength(1);
});

test("standing behind the counter is a shift that opens the place for its band; stopping takes it back", () => {
  const { w, place } = opened({ mavka: { lvl: "friend" } });
  w.put("city/residents/u-p1.json", { v: 1, wallet: 50, at: place });
  w.stand(T0, { mavka: "home" });
  expect(w.route(T0, "POST", "/city/act", { place, action: "counter" }).status).toBe(200);
  expect(w.view(T0).venue.behind).toBe(true);
  w.route(T0 + 60000, "POST", "/city/act/stop");
  expect(w.view(T0).venue.behind).toBe(false);
  w.route(T0 + 120000, "POST", "/city/act", { place, action: "counter" });
  expect(w.post(T0 + 180000, "close").status).toBe(409);
  w.tick(T0 + 3 * H);
  expect(w.view(T0 + 3 * H).you.wallet).toBe(75);
  expect(w.venue().till).toBe(8);
  expect(w.venue().shifts).toMatchObject([{ staff: [], owner: true }]);
});

test("four different days make a regular, for as long as the app runs; a break of the user's takes nobody away", () => {
  const { w, place } = opened({ mavka: { lvl: "friend" }, lis: { lvl: "friend" } });
  w.post(T0, "hire", { id: "mavka" });
  const day = (d: number, lis: string) => {
    w.stand(T0 + d * 24 * H, { mavka: place, lis });
    w.tick(T0 + d * 24 * H + 3 * H);
  };
  for (let d = 0; d < 3; d++) day(d, place);
  expect(w.view(T0 + 2 * 24 * H + 3 * H).venue.regulars).toEqual([]);
  day(3, place);
  expect(w.view(T0 + 3 * 24 * H + 3 * H).venue.regulars).toMatchObject([{ id: "lis", habit: "mornings" }]);
  // two months away
  day(63, "home");
  expect(w.venue().guests.lis.regular).toBe(true);
  // fourteen days the app ran and lis was not seen
  for (let d = 64; d < 77; d++) day(d, "home");
  expect(w.venue().guests.lis).toBeUndefined();
});

test("the till is taken whole, and closing the place gives it back but not the 300", () => {
  const { w, place } = opened({ mavka: { lvl: "friend" } });
  expect(w.post(T0, "take").status).toBe(409);
  w.patch({ till: 44 });
  expect(w.post(T0, "take").json).toMatchObject({ taken: 44, you: { wallet: 744 }, venue: { till: 0 } });
  w.patch({ till: 6 });
  w.stand(T0, { mavka: place });
  const r = w.post(T0, "close").json;
  expect(r).toMatchObject({ venue: null, you: { wallet: 750 } });
  expect(w.get("city/now.json").where.mavka).toBe("home");
  expect(city.readTown(w.fsx).places.some((x: any) => x.id === place)).toBe(false);
});

test("growth asks for regulars and coins; a small town asks for fewer; what is there already is changed for free", () => {
  const cast = Object.fromEntries(["mavka", "a", "b", "c", "d", "e"].map((x) => [x, { lvl: "friend" }]));
  const { w } = opened(cast);
  expect(w.post(T0, "grow", { step: "special", special: "Linden tea" }).status).toBe(409);
  const reg = (...ids: string[]) => w.patch({ guests: Object.fromEntries(ids.map((id) => [id, { regular: true, visits: [{ day: "2026-12-15", band: 6 }] }])) });
  reg("a", "b", "c");
  let v = w.post(T0, "grow", { step: "special", special: "Linden <b>tea</b>" }).json;
  expect([v.you.wallet, v.venue.special, v.venue.steps.special]).toEqual([600, "Linden tea", null]);
  v = w.post(T0, "grow", { step: "special", special: "Honey cake" }).json;
  expect([v.you.wallet, v.venue.special]).toEqual([600, "Honey cake"]);
  v = w.post(T0, "grow", { step: "evening", weekday: 4 }).json;
  expect([v.you.wallet, v.venue.evening]).toEqual([350, 4]);
  v = w.post(T0, "grow", { step: "hands" }).json;
  expect([v.you.wallet, v.venue.places, v.venue.steps.hands]).toEqual([200, 2, { cost: 300, need: 4, ready: false }]);
  const small = opened({ mavka: { lvl: "friend" }, lis: { lvl: "friend" } }).w;
  small.post(T0, "hire", { id: "mavka" });
  expect(small.view(T0).venue.steps.evening).toEqual({ cost: 250, need: 1, ready: false });
});

test("an evening of the place fills it with the regulars", () => {
  const { w, place } = opened({ mavka: { lvl: "friend" }, lis: { lvl: "friend" } });
  w.patch({ guests: { lis: { regular: true, visits: [{ day: "2026-12-15", band: 6 }] } }, grown: { evening: 4 } });
  const count = (weekday: number) => Array.from({ length: 40 }, (_, i) => city.whereAll(w.fsx, Date.UTC(2026, 11, 14 + weekday + i * 7, 18, 30), 0)).filter((x) => x.lis === place).length;
  expect(count(4)).toBeGreaterThan(22);
  expect(count(4)).toBeGreaterThan(count(1) * 2);
});

test("gossip over the counter: public things only, by one who knows, one a band, three a day, never twice", () => {
  const { w, place } = opened({ mavka: { lvl: "friend" }, lis: { lvl: "friend" }, yar: { lvl: "friend" } });
  const item = (id: string, kind: string, about: string[], by: string, told: string[], ago = 1) => ({ id, kind, about, by, told, at: T0 - ago * H });
  w.put("forum/gossip.json", { items: [item("g1", "sweet", ["lis", "yar"], "mavka", ["mavka"], 1), item("g2", "rift", ["lis", "yar"], "zed", ["mavka"], 2), item("g3", "rift", ["mavka", "yar"], "zed", ["mavka"], 1), item("g4", "close", ["lis", "yar"], "zed", ["zed"], 1)] });
  w.put("meetings.json", { items: [{ id: "m1", a: "mavka", b: "lis", state: "held", done: T0 - 3 * H, sum: "They argued about bread.", talk: [{ by: "mavka", text: "a secret" }] }] });
  w.put("settings.json", { tzOffset: 0, community: { tone: "none" } });
  w.stand(T0, { mavka: place });
  // nobody hears it from home
  expect(w.view(T0).venue.bubble).toBe("");
  expect(w.post(T0, "hear").status).toBe(409);
  w.put("city/residents/u-p1.json", { v: 1, wallet: 50, at: place });
  expect(w.view(T0).venue.bubble).toBe("mavka");
  expect(w.view(T0).venue.said).toBeNull();
  // a romance is not told at the tone "none", and what is about the teller is never told by them
  expect(w.post(T0, "hear").json.venue.said).toEqual({ by: "mavka", kind: "rift", name: "Mavka", about: ["Lis", "Yar"], text: "" });
  expect(w.post(T0, "hear").status).toBe(409);
  const next = T0 + 3 * H;
  w.stand(next, { mavka: place });
  expect(w.post(next, "hear").json.venue.said).toMatchObject({ kind: "met", text: "They argued about bread." });
  const later = T0 + 6 * H;
  w.stand(later, { mavka: place });
  expect(w.view(later).venue.bubble).toBe("");
  w.put("settings.json", { tzOffset: 0, community: { tone: "warm" } });
  expect(w.view(later).venue.bubble).toBe("mavka");
  w.put("settings.json", { tzOffset: 0, community: { gossip: false } });
  expect(w.view(later).venue.bubble).toBe("");
  expect(w.files.get("city/venues.json")).not.toContain("a secret");
});

test("another persona has a town without the place, and it comes back as it was", () => {
  const { w, place } = opened({ mavka: { lvl: "friend" } });
  w.post(T0, "hire", { id: "mavka" });
  w.route(T0, "POST", "/city/place", { id: place, text: "By the river." });
  w.stand(T0, { mavka: place });
  w.put("you.json", { ...w.get("you.json"), active: "p2" });
  const other = w.view(T0 + H);
  expect(other.venue).toBeNull();
  expect(w.files.get("city/places.json")).not.toContain(place);
  expect(w.get("city/now.json").where.mavka).toBe("home");
  expect(life.shiftsSince(w.fsx, "mavka", 0)).toEqual([]);
  w.tick(T0 + 5 * 24 * H);
  expect(w.venue().till).toBe(0);
  w.put("you.json", { ...w.get("you.json"), active: "p1" });
  const back = w.view(T0 + 5 * 24 * H + 60000);
  expect(back.venue).toMatchObject({ place, till: 0, staff: [{ id: "mavka" }] });
  expect(city.readTown(w.fsx).places.find((x: any) => x.id === place).text).toBe("By the river.");
  // nothing is earned for the days it stood shut
  w.tick(T0 + 5 * 24 * H + 120000);
  expect(w.venue().till).toBe(0);
});

test("a persona or a character that is gone goes from the file; a list that cannot be read removes nobody", () => {
  const { w, place } = opened({ mavka: { lvl: "friend" }, lis: { lvl: "friend" } });
  w.post(T0, "hire", { id: "mavka" });
  w.files.delete("profiles/mavka.json");
  w.tick(T0 + 60000);
  expect(w.venue().staff).toEqual([]);
  const you = w.files.get("you.json")!;
  w.files.delete("you.json");
  w.tick(T0 + 120000);
  expect(w.venue()).toBeTruthy();
  w.files.set("you.json", you);
  w.put("you.json", { active: "p2", personas: [{ id: "p2", name: "Olena" }] });
  w.tick(T0 + 180000);
  expect(w.get("city/venues.json").items).toEqual({});
  expect(w.files.get("city/places.json")).not.toContain(place);
});

test("a worker who has come to dislike the persona keeps coming, with a mark; only the user ends a job", () => {
  const { w } = opened({ mavka: { lvl: "friend" } });
  w.post(T0, "hire", { id: "mavka" });
  w.put("life/people/mavka.json", { people: [{ key: "u:p1", name: "Ann", lvl: "acquaintance", feel: -5 }] });
  w.tick(T0 + 3 * H);
  expect(w.view(T0 + 3 * H).venue.staff).toMatchObject([{ id: "mavka", word: true }]);
  expect(w.post(T0 + 3 * H, "release", { id: "mavka" }).json.venue.staff).toEqual([]);
});

test("hours worked together are a small talk; the user counts only when they stood there; no feeling moves", () => {
  const nameOf = (x: string) => ({ mavka: "Mavka", lis: "Lis" })[x] ?? "";
  const me = { key: "u:p1", name: "Ann" };
  const s = { at: T0, staff: ["mavka", "lis"], persona: "p1" };
  const talk = (o: object) => ({ at: T0, where: "scene", toMe: 1, fromMe: 1, tone: 0, said: "", ...o });
  expect(life.shiftEvents("mavka", { ...s, owner: false }, me, nameOf)).toMatchObject([talk({ key: "c:lis" })]);
  expect(life.shiftEvents("mavka", { ...s, owner: true }, me, nameOf)).toMatchObject([talk({ key: "c:lis" }), talk({ key: "u:p1" })]);
  expect(life.shiftEvents("mavka", { ...s, staff: ["mavka"], owner: false }, me, nameOf)).toEqual([]);
});

test("the people lists take the shared hours in once, by the Life scan", () => {
  const { w } = opened({ mavka: { lvl: "friend" }, lis: { lvl: "friend" } });
  const t = T0 + 3 * H;
  w.patch({ shifts: [{ id: "s1", at: T0 + H, staff: ["mavka", "lis"], owner: true }] });
  for (const id of ["mavka", "lis"]) w.put(`life/people/${id}.json`, { people: [], scanned: T0 });
  const host: any = { fs: w.fsx, llm: { results: {}, request() {} } };
  const talks = () => Object.fromEntries(w.get("life/people/mavka.json").people.map((p: any) => [p.key, [p.toMe, p.fromMe, p.feel ?? 0]]));
  at(t, () => life.onTick({}, host));
  expect(talks()).toEqual({ "c:lis": [1, 1, 0], "u:p1": [1, 1, 0] });
  at(t + 6 * 60000, () => life.onTick({}, host));
  expect(talks()).toEqual({ "c:lis": [1, 1, 0], "u:p1": [1, 1, 0] });
});

test("starting the personas over takes the place out of the town at the next look", () => {
  const { w, place } = opened({ mavka: { lvl: "friend" } });
  for (const p of ["you.json", "city/venues.json", "city/residents/u-p1.json"]) w.files.delete(p);
  w.tick(T0 + 60000);
  expect(w.files.get("city/places.json")).not.toContain(place);
  expect(w.view(T0 + 60000).venue).toBeNull();
});

test("what the characters are told: whose place it is in the chat and in a scene there, only the job in the public line", () => {
  const { w, place } = opened({ mavka: { lvl: "friend" }, lis: { lvl: "friend" }, lone: {} });
  w.post(T0, "hire", { id: "mavka" });
  w.patch({ guests: { lis: { regular: true, visits: [] } }, grown: { special: "Linden tea", hasSpecial: true } });
  const line = (id: string, p = "p1") => messenger.venueLine(w.fsx, id, p);
  expect(line("mavka")).toBe("They have a place of their own, a small cafe in the town, Lypa, and you work there (your hours: 9:00 to 12:00, 12:00 to 15:00). It is known for this: Linden tea.");
  expect(line("lis")).toBe("They have a place of their own, a small cafe in the town, Lypa, and you are a regular there. Mavka works there. It is known for this: Linden tea.");
  expect(line("lone")).toBe("");
  expect(line("mavka", "p2")).toBe("");
  const scene = { place: { id: place, name: "Lypa" }, persona: "p1", participants: ["mavka", "lis"] };
  expect(scenes.venueFact(w.fsx, scene)).toBe("\nThe place itself: it is Ann's own small cafe, and Ann is the owner here, not a guest; Mavka works here; Lis is a regular here; the house is known for this: Linden tea.");
  expect(scenes.venueFact(w.fsx, { ...scene, persona: "" })).not.toContain("Ann");
  expect(scenes.venueFact(w.fsx, { ...scene, place: { id: "cafe", name: "x" } })).toBe("");
  // the line every prompt reads, the forum's too, does not say whose place it is
  const src = fs.readFileSync(path.join(root, "plugins/city/plugin.js"), "utf8");
  const growthVenueLine = new Function("fsx", "id", "readJson", "isObj", src.slice(src.indexOf("function growthVenueLine(fsx, id) {") + 38, src.indexOf("/** How the character feels today (the life plugin's file")).trim().replace(/\}$/, ""));
  const say = (id: string) => growthVenueLine(w.fsx, id, (f: any, p: string) => JSON.parse(f.read(p)), (x: any) => !!x && typeof x === "object" && !Array.isArray(x));
  expect([say("mavka"), say("lis"), say("lone")]).toEqual(["They have a job at a small cafe in the town, Lypa.", "They are a regular at a small cafe in the town, Lypa.", ""]);
});
