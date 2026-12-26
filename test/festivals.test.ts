// Festivals and the calendar (docs/FESTIVALS.md): when the town holds an evening, who goes and with whom, the user's own evenings, birthdays, and what the
// city, the meetings, the chats, the diary and the scenes make of it. No model call anywhere in the plugin.
import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const load = (n: string) => import(path.join(root, `plugins/${n}/plugin.js`));
const [fest, city, meet, life, growth, msgr, scenes, profiles] = await Promise.all(["festivals", "city", "meetings", "life", "growth", "messenger", "scenes", "profiles"].map(load));

const HOUR = 3600000;
const DAY = 24 * HOUR;
/** A Monday, 10:00 UTC. */
const T0 = Date.UTC(2026, 0, 5, 10);
const evening = (n: number) => Date.UTC(2026, 0, 5 + n, 18);
const week = (s: string) => Array.from({ length: 8 }, () => Array(7).fill(s));
const NAMES: Record<string, string> = { bo: "Bohdan", el: "Elvira", ka: "Kateryna", lu: "Luka" };

function world(ids = ["bo", "el", "ka"], settings: object = {}) {
  const files = new Map<string, string>();
  const put = (p: string, v: unknown) => void files.set(p, JSON.stringify(v));
  const get = (p: string) => JSON.parse(files.get(p)!);
  const fsx = {
    read: (p: string) => {
      if (!files.has(p)) throw new Error("ENOENT");
      return files.get(p)!;
    },
    write: (p: string, c: string) => void files.set(p, c),
    remove: (p: string) => void files.delete(p),
    list: (d: string) => {
      const out = [...files.keys()].filter((k) => k.startsWith(d + "/") && !k.slice(d.length + 1).includes("/")).map((k) => k.slice(d.length + 1));
      if (!out.length) throw new Error("ENOENT");
      return out;
    },
  };
  // a request to a model would throw: there is no llm on this host
  const host = { fs: fsx };
  put("settings.json", { tzOffset: 0, life: settings });
  put("you.json", { active: "u1", personas: [{ id: "u1", name: "Vlad" }, { id: "u2", name: "Ann" }] });
  const person = (id: string, more: object = {}) => put(`profiles/${id}.json`, { id, name: NAMES[id], hue: 10, schedule: week("online"), interests: ["festivals", "music"], ...more });
  for (const id of ids) person(id);
  const knows = (a: string, key: string, lvl = "friend", feel = 4, ties: string[] = []) => {
    const f = `life/people/${a}.json`;
    put(f, { people: [...(files.has(f) ? get(f).people : []), { key, name: NAMES[key.slice(2)] ?? "Vlad", lvl, feel, ties: ties.map((type) => ({ type })) }] });
  };
  const both = (a: string, b: string, ...more: any[]) => { (knows as any)(a, "c:" + b, ...more); (knows as any)(b, "c:" + a, ...more); };
  const town = city.stockTown();
  town.districts.push({ id: "flat", name: "Flat", kind: "apartment", owner: "u:u1", by: "you" });
  town.places.push({ id: "room", name: "Living room", kind: "custom", district: "flat", by: "you", open: week("0").map((r) => r.map(() => 0)), seats: 1, tags: [] });
  put("city/places.json", town);
  const at = <T,>(ms: number, fn: () => T): T => {
    const real = Date.now;
    Date.now = () => ms;
    try {
      return fn();
    } finally {
      Date.now = real;
    }
  };
  const tick = (now: number) => at(now, () => fest.onTick({}, host));
  const route = (now: number, p: string, body?: object) => at(now, () => fest.handleRoute({ method: body ? "POST" : "GET", path: p, body }, host));
  const view = (now: number) => route(now, "/calendar").json;
  const items = () => (files.has("festivals.json") ? get("festivals.json").items : []);
  /** An evening put there by hand: who goes is given. */
  const set = (x: object) => put("festivals.json", { items: [{ id: "ev-1", kind: "fair", by: "town", place: "square", name: "The clock tower square", slot: evening(0), at: T0, host: "", persona: "", state: "ahead", drawn: T0, people: [], ...x }] });
  return { files, put, get, fsx, host, person, knows, both, at, tick, route, view, items, set };
}
const yes = (id: string, w?: string) => ({ id, answer: "yes", why: "interest", ...(w ? { with: w } : {}) });
const names = (x: any) => x.people.filter((p: any) => p.answer === "yes").map((p: any) => p.id).sort();

test("the town holds one evening a week, on a Friday or a Saturday, fairs and concerts by turns, and never one that has begun", () => {
  const w = world();
  // every hour of six weeks
  for (let h = 0; h < 24 * 42; h++) w.tick(T0 + h * HOUR);
  const list = w.items();
  expect(list.length).toBeGreaterThanOrEqual(6);
  expect(list.length).toBeLessThanOrEqual(7);
  const weeks = list.map((x: any) => Math.floor((x.slot - evening(0)) / (7 * DAY)));
  expect(new Set(weeks).size).toBe(list.length);
  for (const x of list) {
    expect([4, 5]).toContain((new Date(x.slot).getUTCDay() + 6) % 7);
    expect(new Date(x.slot).getUTCHours()).toBe(18);
    expect(x.slot - x.at).toBeLessThanOrEqual(3 * DAY + HOUR);
    expect(x.slot).toBeGreaterThan(x.at);
    const place = w.get("city/places.json").places.find((p: any) => p.id === x.place);
    expect(place.kind).not.toBe("workplace");
    expect(place.district).not.toBe("flat");
  }
  list.slice(1).forEach((x: any, i: number) => expect(x.kind).not.toBe(list[i].kind));
  expect(list.filter((x: any) => x.slot + 3 * HOUR < T0 + 41 * DAY).every((x: any) => x.state === "held")).toBe(true);
});

test("the switches: all of it, or only the evenings the town holds by itself; an empty town holds nothing", () => {
  const off = world(undefined, { festivals: false });
  for (let d = 0; d < 7; d++) off.tick(T0 + d * DAY);
  expect(off.items()).toEqual([]);
  expect(off.view(T0).on).toBe(false);
  expect(off.route(T0, "/festivals/new", { kind: "fair", day: "2026-01-06", place: "square" }).status).toBe(409);
  const own = world(undefined, { festivalsTown: false });
  own.person("bo", { birthday: "01-08" });
  for (let d = 0; d < 7; d++) own.tick(T0 + d * DAY);
  expect(own.items().map((x: any) => x.kind)).toEqual(["birthday"]);
  const empty = world([]);
  empty.tick(T0 + 2 * DAY);
  expect(empty.items()).toEqual([]);
});

test("who goes is drawn a day before, once, and reads the character as it is: closed, asleep, angry or busy ones stay away", () => {
  const w = world(["bo", "el", "ka", "lu"]);
  w.set({ slot: evening(2), drawn: 0 });
  w.tick(evening(0));
  expect(w.items()[0].people).toEqual([]);
  // el sleeps in the evening, ka has given the hours to the user elsewhere
  const night = week("online");
  night[6] = Array(7).fill("off");
  w.person("el", { schedule: night });
  w.put("invites.json", { items: [{ id: "in-1", profile: "ka", persona: "u1", place: "cafe", slot: evening(2), state: "yes" }] });
  w.tick(evening(1) + HOUR);
  const x = w.items()[0];
  expect(x.people.find((p: any) => p.id === "el")).toMatchObject({ answer: "no", why: "busy" });
  expect(x.people.find((p: any) => p.id === "ka")).toMatchObject({ answer: "no", why: "busy" });
  const was = JSON.stringify(x.people);
  w.tick(evening(1) + 5 * HOUR);
  expect(JSON.stringify(w.items()[0].people)).toBe(was);
  // over many evenings the love of such things and the mood show
  const share = (interests: string[], level: string) => {
    let n = 0;
    const v = world(["bo"]);
    v.person("bo", { interests });
    v.put("life/spirits.json", { at: T0, by: { bo: { level, v: 0, why: "" } } });
    for (let i = 0; i < 200; i++) {
      const e: any = { id: "ev-" + i, kind: "fair", place: "square", slot: evening(0), host: "", persona: "", people: [] };
      v.at(T0, () => fest.drawPeople(v.fsx, e, fest.readSettings(v.fsx), T0));
      n += names(e).length;
    }
    return n / 200;
  };
  const [loves, plain, low] = [share(["festivals"], "even"), share(["chess"], "even"), share(["chess"], "low")];
  expect(loves).toBeGreaterThan(plain + 0.1);
  expect(plain).toBeGreaterThan(low + 0.1);
  expect(low).toBeGreaterThan(0);
});

test("who comes with whom: a couple of adults, then family, then those who know each other best; never strangers, never a couple against the tone", () => {
  const w = world(["bo", "el", "ka", "lu"]);
  w.both("bo", "el", "friend", 4);
  w.both("bo", "ka", "acquaintance", 1, ["partner"]);
  const pairs = () => {
    const e: any = { id: "ev-x", kind: "fair", place: "square", slot: evening(0), host: "", persona: "", people: [] };
    // everybody goes: a fair they all love, on a good day
    w.at(T0, () => { for (let i = 0; names(e).length < 4 && i < 400; i++) { e.id = "ev-" + i; fest.drawPeople(w.fsx, e, fest.readSettings(w.fsx), T0); } });
    expect(names(e)).toEqual(["bo", "el", "ka", "lu"]);
    return Object.fromEntries(e.people.map((p: any) => [p.id, p.with]));
  };
  // not marked as adults: the tie counts for nothing, the better friend goes along
  expect(pairs()).toEqual({ bo: "el", el: "bo", ka: undefined, lu: undefined });
  w.person("bo", { adult: true });
  w.person("ka", { adult: true });
  expect(pairs()).toMatchObject({ bo: "ka", ka: "bo" });
  w.put("settings.json", { tzOffset: 0, community: { tone: "none" } });
  expect(pairs()).toMatchObject({ bo: "el" });
});

test("a birthday: once a year, three days ahead, only for those who know the host, 29 February in every year", () => {
  const w = world(["bo", "el", "ka"], { festivalsTown: false });
  w.person("bo", { birthday: "01-09" });
  w.both("bo", "el", "close", 6);
  w.tick(T0);
  expect(w.items()).toEqual([]);
  w.tick(T0 + DAY);
  expect(w.items()[0]).toMatchObject({ id: "bd-2026-bo", host: "bo", slot: evening(4) });
  w.tick(evening(3) + HOUR);
  const people = w.items()[0].people;
  expect(people.find((p: any) => p.id === "bo")).toMatchObject({ answer: "yes", why: "host" });
  expect(people.some((p: any) => p.id === "ka")).toBe(false);
  // called off: it does not come back this year
  w.route(evening(3) + 2 * HOUR, "/festivals/off", { id: "bd-2026-bo" });
  w.tick(evening(4) - HOUR);
  expect(w.items().filter((x: any) => x.state !== "off")).toEqual([]);
  const no = (d: string) => Math.round(Date.parse(d + "T00:00:00Z") / DAY);
  expect(fest.bornOn("02-29", no("2027-02-28"))).toBe(true);
  expect(fest.bornOn("02-29", no("2028-02-28"))).toBe(false);
  expect(fest.bornOn("02-29", no("2028-02-29"))).toBe(true);
  expect(fest.bornOn("13-01", no("2028-01-13"))).toBe(false);
});

test("an evening of the user's own: it takes the day, what stood there moves on, and one that has begun is refused", () => {
  const w = world();
  w.set({ slot: evening(4) });
  const r = w.route(T0, "/festivals/new", { kind: "concert", day: "2026-01-09", place: "rooftop" });
  expect(r.status).toBe(200);
  expect(w.items().map((x: any) => [x.kind, (x.slot - evening(0)) / DAY, x.by])).toEqual([["concert", 4, "you"], ["fair", 5, "town"]]);
  expect(w.route(T0, "/festivals/new", { kind: "fair", day: "2026-01-09", place: "square" }).json.code).toBe("taken");
  expect(w.route(evening(1) + HOUR, "/festivals/new", { kind: "fair", day: "2026-01-06", place: "square" }).json.code).toBe("late");
  expect(w.route(T0, "/festivals/new", { kind: "fair", day: "2026-02-20", place: "square" }).json.code).toBe("late");
  expect(w.route(T0, "/festivals/new", { kind: "fair", day: "2026-01-07", place: "room" }).status).toBe(404);
  expect(w.route(T0, "/festivals/new", { kind: "fair", day: "2026-13-07", place: "square" }).status).toBe(400);
  expect(w.view(T0).days[4]).toMatchObject({ day: "2026-01-09", free: false });
  // the week of the town is used up by the fair that moved
  for (let h = 0; h < 24 * 6; h++) w.tick(T0 + h * HOUR);
  expect(w.items().filter((x: any) => x.by === "town" && x.slot < evening(7)).length).toBe(1);
});

test("a party at home: the guests answer at once with a reason, it is a home of one persona, and another persona never sees it", () => {
  const w = world(["bo", "el", "ka", "lu"]);
  w.knows("bo", "u:u1", "close", 6);
  w.knows("el", "u:u1", "friend", -5);
  w.person("ka", { knows: "stranger" });
  expect(w.route(T0, "/festivals/new", { kind: "party", day: "2026-01-07", place: "room", people: [] }).status).toBe(400);
  const v = w.route(T0, "/festivals/new", { kind: "party", day: "2026-01-07", place: "room", people: ["bo", "el", "ka", "zz"] }).json;
  const x = v.items.find((y: any) => y.type === "event");
  expect(x).toMatchObject({ kind: "party", drawn: true, place: { id: "room" } });
  expect(x.people.map((p: any) => p.id).sort()).toEqual(["bo", "el", "ka"]);
  expect(x.people.find((p: any) => p.id === "el")).toMatchObject({ answer: "no", why: "cold" });
  expect(x.people.find((p: any) => p.id === "ka")).toMatchObject({ answer: "no", why: "stranger" });
  expect(v.noParty).toBe("ahead");
  expect(w.route(T0, "/festivals/new", { kind: "party", day: "2026-01-08", place: "room", people: ["bo"] }).json.code).toBe("ahead");
  w.put("you.json", { active: "u2", personas: [{ id: "u1", name: "Vlad" }, { id: "u2", name: "Ann" }] });
  expect(w.view(T0).items.some((y: any) => y.type === "event")).toBe(false);
  expect(w.view(T0).noParty).toBe("flat");
  // the persona is gone: so is the party
  w.put("you.json", { active: "u2", personas: [{ id: "u2", name: "Ann" }] });
  w.tick(T0);
  expect(w.items()[0].state).toBe("off");
});

test("the city: they are there that evening whatever the hours and the seats, a party's room is never told, and it ends with the band", () => {
  const w = world(["bo", "el", "ka"]);
  w.set({ people: [yes("bo", "el"), yes("el", "bo"), { id: "ka", answer: "no", why: "stay" }] });
  const p = w.get("city/places.json");
  Object.assign(p.places.find((x: any) => x.id === "square"), { open: week("0").map((r) => r.map(() => 0)), seats: 1 });
  w.put("city/places.json", p);
  const see = (now: number) => w.at(now, () => { city.onTick({}, w.host); return city.handleRoute({ method: "GET", path: "/city" }, w.host).json; });
  const square = (v: any) => v.districts.flatMap((d: any) => d.places).find((x: any) => x.id === "square");
  const v = see(evening(0) + HOUR);
  expect(v.fest).toEqual({ kind: "fair", place: "square" });
  expect(square(v)).toMatchObject({ open: true });
  expect(square(v).people.map((x: any) => [x.id, x.fest, x.along])).toEqual([["bo", "fair", "Elvira"], ["el", "fair", "Bohdan"]]);
  const later = see(evening(0) + 4 * HOUR);
  expect(later.fest).toBeUndefined();
  expect(square(later).people).toEqual([]);
  // a party: the room shows the guests to the host, the town's file keeps only the word
  w.set({ kind: "party", persona: "u1", place: "room", name: "Living room", slot: evening(1), people: [yes("bo")] });
  const h = see(evening(1) + HOUR);
  expect(h.districts.flatMap((d: any) => d.places).find((x: any) => x.id === "room").people.map((x: any) => x.id)).toEqual(["bo"]);
  expect(w.get("city/now.json").where.bo).toBe("party");
  w.put("you.json", { active: "u2", personas: [{ id: "u1", name: "Vlad" }, { id: "u2", name: "Ann" }] });
  const other = see(evening(1) + HOUR);
  expect(other.fest).toBeUndefined();
  expect(JSON.stringify(other.districts)).not.toContain('"room"');
});

test("meetings: the evening keeps its hours free of other plans, and two at the same fair may well start talking", () => {
  const w = world(["bo", "el"]);
  w.both("bo", "el", "acquaintance", 2);
  w.set({ people: [yes("bo"), yes("el")] });
  let met: any = null;
  for (let m = 0; m < 150 && !met; m += 10) {
    const now = evening(0) + 5 * 60000 + m * 60000;
    w.at(now, () => { city.onTick({}, w.host); });
    const llm = { requestText: () => undefined, request: () => undefined };
    w.at(now, () => meet.onTick({}, { ...w.host, llm }));
    met = w.files.has("meetings.json") ? w.get("meetings.json").items.find((x: any) => x.why === "fest") ?? null : null;
  }
  expect(met).toMatchObject({ place: "square", slot: evening(0), about: "fair" });
});

test("what the characters know: the public evenings everywhere, a party only in the chat with its host, and nothing while it is off", () => {
  const w = world(["bo", "el"]);
  w.set({ people: [yes("bo", "el"), yes("el", "bo")] });
  const about = (now: number, id = "bo") => w.at(now, () => msgr.partyLine(w.fsx, id, "u1", now));
  const profile = (now: number) => w.at(now, () => JSON.stringify(scenes.readProfile ? scenes.readProfile(w.fsx, "bo") : growth.grownProfile?.(w.fsx, "bo", w.get("profiles/bo.json"))));
  expect(profile(T0)).toContain("the town's fair");
  expect(profile(T0)).toContain("Elvira");
  expect(about(T0)).toBe("");
  w.set({ kind: "party", persona: "u1", place: "room", name: "Living room", people: [yes("bo"), { id: "el", answer: "no", why: "busy" }] });
  expect(profile(T0)).not.toContain("party");
  expect(about(T0)).toContain("you said you will come");
  expect(about(T0, "el")).toContain("you have other plans");
  expect(w.at(T0, () => msgr.partyLine(w.fsx, "bo", "u2", T0))).toBe("");
  expect(about(evening(0) + HOUR)).toContain("right now");
  expect(about(evening(0) + 5 * HOUR)).toContain("you were there");
  expect(about(evening(4))).toBe("");
  w.put("settings.json", { tzOffset: 0, life: { festivals: false } });
  expect(about(T0)).toBe("");
});

test("afterwards: the diary has a day for it, the mood rises a little, growth counts it once, a party is not named as the user's", () => {
  const w = world(["bo", "el"]);
  const done = evening(0) + 3 * HOUR;
  w.set({ state: "held", done, people: [yes("bo", "el"), yes("el", "bo")] });
  const now = evening(1);
  const d = w.at(now, () => life.festDay(w.fsx, "bo", { entries: [] }, now));
  expect(d).toMatchObject({ kind: "fest" });
  expect(d.line).toContain("the town's fair");
  expect(d.line).toContain("Elvira");
  expect(w.at(now, () => life.festDay(w.fsx, "bo", { entries: [{ at: done + 1 }] }, now))).toBe(null);
  const ev = w.at(now, () => growth.eventsOf(w.fsx, "bo", T0 - DAY, 0)).filter((x: any) => x.src === "fest");
  expect(ev.length).toBe(1);
  w.set({ kind: "party", persona: "u1", place: "room", name: "Living room", state: "held", done, people: [yes("bo")] });
  const p = w.at(now, () => life.festDay(w.fsx, "bo", { entries: [] }, now));
  expect(p.line).not.toContain("Vlad");
  expect(p.line).not.toContain("Living room");
});

test("a scene at the place that evening knows what is going on; at another place and another hour it does not", () => {
  const w = world(["bo", "el"]);
  w.set({ people: [yes("bo"), yes("el")] });
  const scene = (place: string) => ({ participants: ["bo"], place: { id: place, name: place } });
  expect(scenes.festFact(w.fsx, scene("square"), evening(0) + HOUR)).toContain("fair is on right here");
  expect(scenes.festFact(w.fsx, scene("square"), evening(0) + HOUR)).toContain("Elvira");
  expect(scenes.festFact(w.fsx, scene("cafe"), evening(0) + HOUR)).toBe("");
  expect(scenes.festFact(w.fsx, scene("square"), T0)).toBe("");
});

test("the calendar: evenings, birthdays, the user's invitations and the meetings by time; only this persona's; the past keeps what was said", () => {
  const w = world(["bo", "el"]);
  w.person("el", { birthday: "01-12" });
  w.set({ slot: evening(2) });
  w.put("invites.json", { items: [{ id: "i1", profile: "bo", persona: "u1", place: "cafe", name: "x", slot: evening(1), state: "yes" }, { id: "i2", profile: "bo", persona: "u2", place: "cafe", name: "x", slot: evening(1), state: "asked" }] });
  w.put("meetings.json", { items: [{ id: "m1", a: "bo", b: "el", place: "park", name: "x", slot: evening(3), state: "ahead" }] });
  expect(w.view(T0).items.map((x: any) => [x.type, x.day])).toEqual([["invite", "2026-01-06"], ["event", "2026-01-07"], ["meeting", "2026-01-08"], ["birthday", "2026-01-12"]]);
  w.set({ slot: evening(0), state: "held", people: [yes("bo")] });
  w.put("meetings.json", { items: [{ id: "m1", a: "bo", b: "el", place: "square", name: "x", slot: evening(0), state: "held", sum: "They shared a waffle." }] });
  expect(w.view(evening(1)).past[0]).toMatchObject({ state: "held", said: ["They shared a waffle."] });
  // foreign paths belong to other plugins
  expect(w.route(T0, "/calendars")).toBe(null);
  expect(w.route(T0, "/city")).toBe(null);
});

test("profiles: the birthday is a real day or nothing; a deleted character leaves the evenings", () => {
  const clean = (birthday: unknown) => profiles.cleanProfile({ name: "X", birthday }, "x", 1, null).birthday;
  expect(clean("02-29")).toBe("02-29");
  for (const bad of ["02-30", "2-3", "13-01", "00-10", 5, "", null]) expect(clean(bad)).toBeUndefined();
  const w = world(["bo", "el"]);
  w.set({ people: [yes("bo", "el"), yes("el", "bo")] });
  profiles.removeFestivals(w.fsx, "el");
  expect(w.items()[0].people).toEqual([{ id: "bo", answer: "yes", why: "interest" }]);
});

test("the reader is the same in every plugin", () => {
  const block = (n: string) => /\/\/ <fest-shared>[\s\S]*?\/\/ <\/fest-shared>/.exec(fs.readFileSync(path.join(root, `plugins/${n}/plugin.js`), "utf8").replaceAll("\r\n", "\n"))?.[0];
  const first = block("city");
  expect(first).toContain("festivalsOf");
  for (const n of ["meetings", "goals", "tales", "growth", "life", "messenger"]) expect(block(n)).toBe(first);
});
