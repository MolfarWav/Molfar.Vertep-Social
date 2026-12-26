// Characters meet each other in the City (docs/MEETINGS.md): who, where and when by code, the talk by one model call, and what the city, the
// diary, the relationships, the growth review and the prompts make of it.
import { expect, test } from "bun:test";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const load = (n: string) => import(path.join(root, `plugins/${n}/plugin.js`));
const [meet, city, life, growth, profiles] = await Promise.all(["meetings", "city", "life", "growth", "profiles"].map(load));

const HOUR = 3600000;
const DAY = 24 * HOUR;
/** A Monday, 10:00 UTC. */
const T0 = Date.UTC(2026, 0, 5, 10);
const ALL = Array.from({ length: 8 }, () => Array(7).fill(1));
const SHUT = Array.from({ length: 8 }, () => Array(7).fill(0));
const week = (s: string) => Array.from({ length: 8 }, () => Array(7).fill(s));

function world(ids = ["bo", "el"]) {
  const files = new Map<string, string>();
  const requests: { key: string; req: any }[] = [];
  const put = (p: string, v: unknown) => void files.set(p, JSON.stringify(v));
  const get = (p: string) => JSON.parse(files.get(p)!);
  let results: Record<string, unknown> = {};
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
  const host = { fs: fsx, get llm() { return { results, request: (key: string, req: any) => void requests.push({ key, req }) }; } };
  put("settings.json", { tzOffset: 0 });
  put("you.json", { active: "u1", personas: [{ id: "u1", name: "Vlad" }] });
  const names: Record<string, string> = { bo: "Bohdan", el: "Elvira", ka: "Kateryna", lu: "Luka" };
  for (const id of ids) put(`profiles/${id}.json`, { id, name: names[id], about: `${names[id]} lives here.`, schedule: week("online"), interests: [], habits: [], voice: {} });
  put("city/places.json", { v: 1, offered: ["library", "closed", "room"], districts: [{ id: "c", name: "Centre", kind: "centre" }, { id: "apt", name: "Flat", kind: "apartment", owner: "u:u1" }], places: [
    { id: "library", name: "The library", kind: "library", text: "Quiet shelves.", district: "c", open: ALL, seats: 4, tags: [], by: "stock" },
    { id: "closed", name: "The ruin", kind: "park", text: "", district: "c", open: SHUT, seats: 4, tags: [], by: "you" },
    { id: "room", name: "Kitchen", kind: "park", text: "", district: "apt", open: SHUT, seats: 4, tags: [], by: "you" },
  ] });
  const knows = (a: string, b: string, lvl: string, feel: number) => put(`life/people/${a}.json`, { people: [...(files.has(`life/people/${a}.json`) ? get(`life/people/${a}.json`).people : []), { key: "c:" + b, name: names[b], lvl, feel }] });
  const at = <T,>(ms: number, fn: () => T): T => {
    const real = Date.now;
    Date.now = () => ms;
    try {
      return fn();
    } finally {
      Date.now = real;
    }
  };
  const route = (now: number, method: string, p: string, body?: object) => at(now, () => meet.handleRoute({ method, path: p, body }, host));
  const tick = (now: number, r: Record<string, unknown> = {}) => {
    results = r;
    at(now, () => meet.onTick({}, host));
    results = {};
  };
  const items = () => get("meetings.json").items;
  return { files, requests, put, get, fsx, host, at, route, tick, knows, items };
}
type W = ReturnType<typeof world>;
const TALK = { talk: [{ who: "Bohdan", text: "You came." }, { who: "Elvira", text: "I said I would." }, { who: "Bohdan", text: "Taste this." }, { who: "Elvira", text: "Too much salt." }], sum: "Bohdan let Elvira taste his new loaf and she told him it was too salty.", feel: { Bohdan: -1, Elvira: 5 } };
const reply = (o: object) => ({ text: JSON.stringify(o) });
/** A meeting put into the file by hand: Bohdan and Elvira in the library at `slot`. */
const ahead = (w: W, slot: number, more: object = {}) => w.put("meetings.json", { items: [{ id: "me-1", a: "bo", b: "el", place: "library", name: "The library", slot, why: "miss", at: slot - DAY, state: "ahead", tries: 0, ...more }], lookAt: slot + 30 * DAY, day: "", made: 0, pending: null });
const held = (w: W, slot: number) => {
  ahead(w, slot);
  w.at(slot + HOUR, () => meet.fileTalk(w.fsx, "me-1", reply(TALK), slot + HOUR));
};

test("two who know each other get a meeting: a free band of both, two hours to forty ahead, at an open place, never a room of a flat", () => {
  const w = world();
  w.knows("bo", "el", "friend", 4);
  w.tick(T0);
  const [m] = w.items();
  expect([m.a, m.b, m.place, m.why, m.state]).toEqual(["bo", "el", "library", "miss", "ahead"]);
  expect(m.slot % (3 * HOUR)).toBe(0);
  expect(m.slot - T0).toBeGreaterThanOrEqual(2 * HOUR);
  expect(m.slot - T0).toBeLessThanOrEqual(40 * HOUR);
  expect(new Date(m.slot).getUTCHours()).toBeGreaterThanOrEqual(6);
  expect(w.requests.length).toBe(0);
  // nobody gets a second one while the first is ahead
  w.tick(T0 + 2 * HOUR + 1);
  expect(w.items().length).toBe(1);
});

test("strangers with nothing between them stay strangers, a quarrel is a reason only for those who were close, and a switched off life keeps out of it", () => {
  const w = world();
  w.tick(T0);
  expect(w.items()).toEqual([]);
  expect(meet.reasonFor(w.fsx, "bo", "el")).toBeNull();
  for (const id of ["bo", "el"]) w.put(`profiles/${id}.json`, { ...w.get(`profiles/${id}.json`), interests: ["Fishing"] });
  expect(meet.reasonFor(w.fsx, "bo", "el")).toMatchObject({ why: "new", about: "fishing" });
  w.knows("bo", "el", "slight", -5);
  expect(meet.reasonFor(w.fsx, "bo", "el")).toBeNull();
  w.put("life/people/bo.json", { people: [{ key: "c:el", name: "Elvira", lvl: "friend", feel: -5 }] });
  expect(meet.reasonFor(w.fsx, "bo", "el")).toMatchObject({ why: "rift" });
  w.put("profiles/el.json", { ...w.get("profiles/el.json"), life: { on: false } });
  w.tick(T0 + 3 * HOUR);
  expect(w.items()).toEqual([]);
  w.put("settings.json", { tzOffset: 0, life: { meetings: false } });
  expect(w.route(T0, "POST", "/meetings/new", { profile: "bo", other: "el" }).status).toBe(409);
});

/** A forum topic with posts [by, quoted?, likers] at T0 - 1 hour. */
const topic = (w: W, title: string, ...posts: [string, string, string[]][]) =>
  w.put("forum/topics/t-1.json", { id: "t-1", title, lastAt: T0 - HOUR, posts: posts.map(([by, to, likes], i) => ({ id: "p" + i, by, name: by, at: T0 - HOUR, text: "x", ...(to ? { quote: { by: to, name: to, text: "x" } } : {}), react: { "\u{1F44D}": likes } })) });
const crossed = (w: W) => meet.reasonFor(w.fsx, "bo", "el", meet.tracesOf(w.fsx, T0));

test("paths that crossed bring strangers together: an answer or a topic on the forum, likes, a public journal, a group chat, a chat of their own", () => {
  const forum = world();
  topic(forum, "Salt in bread", ["bo", "", []], ["el", "bo", []]);
  expect(crossed(forum)).toMatchObject({ why: "forum", about: "Salt in bread" });
  const likes = world();
  topic(likes, "Salt in bread", ["bo", "", ["el"]]);
  expect(crossed(likes)).toBeNull();
  topic(likes, "Salt in bread", ["bo", "", ["el"]], ["bo", "", ["el"]]);
  expect(crossed(likes)).toMatchObject({ why: "likes", about: "Salt in bread" });
  const journal = world();
  const post = (visible: string) => journal.put("journal/bo.json", { posts: [{ id: "jp1", at: T0 - DAY, title: "First snow", text: "x", visible }] });
  journal.put("journal/comments/jp1.json", { comments: [{ id: "c", by: "el", at: T0 - HOUR, text: "x" }] });
  post("friends");
  expect(crossed(journal)).toBeNull();
  post("all");
  expect(crossed(journal)).toMatchObject({ why: "journal", about: "First snow" });
  const club = world();
  club.put("clubs/cl-1.json", { id: "cl-1", name: "Bakers", members: ["bo", "el", "ka"], messages: [{ id: "1", by: "bo", at: T0 - HOUR, text: "x" }, { id: "2", by: "el", at: T0 - HOUR, text: "x" }] });
  expect(crossed(club)).toMatchObject({ why: "club", about: "Bakers" });
  const talk = world();
  talk.put("chatter/bo__el.json", { a: "bo", b: "el", messages: [{ id: "1", by: "bo", at: T0 - HOUR, text: "x" }] });
  expect(crossed(talk)).toMatchObject({ why: "talk" });
  // a week later the trace has gone cold
  expect(meet.reasonFor(talk.fsx, "bo", "el", meet.tracesOf(talk.fsx, T0 + 8 * DAY))).toBeNull();
});

test("the trace becomes a meeting by itself, the request tells it, and the page may hurry it", () => {
  const w = world();
  topic(w, "Salt in bread", ["bo", "", ["el"]], ["el", "bo", ["bo"]]);
  expect(w.route(T0, "GET", "/meetings?profile=bo").json.maybe).toMatchObject([{ other: { id: "el" }, why: "forum", about: "Salt in bread" }]);
  w.tick(T0);
  const [m] = w.items();
  expect(m).toMatchObject({ why: "forum", about: "Salt in bread", state: "ahead" });
  expect(w.route(T0, "GET", "/meetings?profile=bo").json.maybe).toEqual([]);
  w.tick(m.slot + 61 * 60000);
  expect(w.requests[0]!.req.messages[0].content).toContain('lately in the topic "Salt in bread"');
  const by = world();
  topic(by, "Salt in bread", ["bo", "", []], ["el", "bo", []]);
  const real = by.route(T0, "POST", "/meetings/new", { profile: "bo", other: "el", trace: true }).json;
  expect(real.next[0]).toMatchObject({ why: "forum" });
});

test("a chance meeting: two at the same place in these hours start talking now and then, never two at odds", () => {
  const seen = (feel: number) => {
    const w = world();
    if (feel) for (const [a, b] of [["bo", "el"], ["el", "bo"]] as const) w.knows(a, b, "slight", feel);
    let n = 0;
    for (let i = 0; i < 60; i++) {
      const now = Date.UTC(2026, 0, 6 + i, 13);
      const id = new Date(now).toISOString().slice(0, 10) + "#4";
      w.put("city/now.json", { id, at: now, where: { bo: "library", el: "library" } });
      const m = meet.chanceMeeting(w.fsx, { items: [] }, now, 0, ["bo", "el"]);
      if (m) {
        n++;
        expect(m).toMatchObject({ why: "chance", place: "library", slot: Date.UTC(2026, 0, 6 + i, 12) });
      }
    }
    return n;
  };
  expect(seen(0)).toBeGreaterThan(8);
  expect(seen(0)).toBeLessThan(35);
  expect(seen(-5)).toBe(0);
});

test("a step of an own aim comes first and the other comes along; hours promised to the user are left alone", () => {
  const w = world();
  w.knows("bo", "el", "friend", 4);
  const slot = Date.UTC(2026, 0, 6, 12);
  w.put("goals/el.json", { goal: { title: "bind books", steps: [{ id: "s", text: "read about binding", place: "library", state: "wait", slot }], log: [] } });
  expect(meet.spotFor(w.fsx, "bo", "el", T0, 0, "x")).toMatchObject({ place: "library", slot, aim: { who: "el", text: "read about binding" } });
  w.put("invites.json", { items: [{ profile: "bo", persona: "u1", place: "library", slot, state: "yes" }] });
  for (let i = 0; i < 30; i++) expect(meet.spotFor(w.fsx, "bo", "el", T0, 0, "s" + i).slot).not.toBe(slot);
});

test("the talk is asked for once inside the hours, filed with who said what, and a bad answer is tried twice", () => {
  const w = world();
  w.knows("bo", "el", "friend", 4);
  const slot = Date.UTC(2026, 0, 6, 12);
  ahead(w, slot);
  w.tick(slot + 5 * 60000);
  expect(w.requests.length).toBe(0);
  w.tick(slot + 61 * 60000);
  w.tick(slot + 62 * 60000);
  expect(w.requests.map((r) => r.key)).toEqual(["mt:me-1"]);
  const text = w.requests[0]!.req.messages[0].content;
  expect(text).toContain("Where: The library. Quiet shelves.");
  expect(text).toContain("You are friends.");
  expect(text).not.toContain("Vlad");
  w.tick(slot + 63 * 60000, { "mt:me-1": reply(TALK) });
  const [m] = w.items();
  expect(m.state).toBe("held");
  expect(m.talk.map((l: any) => l.by)).toEqual(["bo", "el", "bo", "el"]);
  expect(m.feel).toEqual({ bo: -1, el: 2 });
  ahead(w, slot);
  w.tick(slot + 61 * 60000, { "mt:me-1": { text: "no" } });
  expect(w.items()[0]).toMatchObject({ state: "ahead", tries: 1 });
  w.tick(slot + 62 * 60000, { "mt:me-1": reply({ ...TALK, sum: "They had sex in the library." }) });
  expect(w.items()[0].state).toBe("off");
});

test("how it goes is drawn: a quarrel is not always made up, an ordinary meeting is mostly left alone", () => {
  const share = (why: string, has: string) => Array.from({ length: 1000 }, (_, i) => meet.turnOf({ id: "me-" + i, why })).filter((s: string) => (has ? s.includes(has) : !s)).length / 1000;
  expect(share("miss", "")).toBeCloseTo(0.6, 1);
  expect(share("rift", "a way back")).toBeCloseTo(0.4, 1);
  expect(share("rift", "gets worse")).toBeCloseTo(0.25, 1);
});

test("a scene with the user makes the meeting wait; an app that was shut tells it within a day, later it never was", () => {
  const w = world();
  const slot = Date.UTC(2026, 0, 6, 12);
  ahead(w, slot);
  w.put("scenes/sc-1.json", { id: "sc-1", state: "active", participants: ["el"], started: slot, log: [{ by: "me", say: "hi", at: slot + HOUR }] });
  w.tick(slot + 70 * 60000);
  expect(w.requests.length).toBe(0);
  w.tick(slot + 2.5 * HOUR);
  expect(w.requests.length).toBe(1);
  ahead(w, slot);
  w.tick(slot + 20 * HOUR);
  expect(w.requests.length).toBe(2);
  ahead(w, slot);
  w.tick(slot + 40 * HOUR);
  expect(w.items()[0].state).toBe("off");
  expect(w.requests.length).toBe(2);
});

test("the city puts both there and says whom they meet; the talk is overheard, and afterwards the place keeps one line", () => {
  const w = world(["bo", "el", "ka"]);
  const slot = Date.UTC(2026, 0, 6, 12);
  ahead(w, slot);
  w.at(slot + 60000, () => {
    expect(city.whereAll(w.fsx, slot + 60000, 0)).toMatchObject({ bo: "library", el: "library" });
    const view = city.cityView(w.fsx, slot + 60000);
    const people = view.districts.flatMap((d: any) => d.places).find((p: any) => p.id === "library").people;
    expect(people.find((p: any) => p.id === "bo").meets).toBe("Elvira");
    expect(people.find((p: any) => p.id === "el").meets).toBe("Bohdan");
  });
  held(w, slot);
  const now = slot + 1.5 * HOUR;
  const heard = w.at(now, () => city.listenView(w.fsx, "library", now));
  expect(heard.lines.map((l: any) => l.text)).toEqual(TALK.talk.map((l) => l.text));
  expect(heard.met).toEqual([]);
  const later = w.at(slot + DAY, () => city.listenView(w.fsx, "library", slot + DAY));
  expect(later.lines).toEqual([]);
  expect(later.met).toMatchObject([{ names: ["Bohdan", "Elvira"], text: TALK.sum }]);
});

test("both remember it: the diary, the relationship, the growth review and one sentence in the prompts", () => {
  const w = world();
  const slot = Date.UTC(2026, 0, 6, 12);
  held(w, slot);
  const now = slot + 5 * HOUR;
  const day = life.dayNews(w.fsx, "el", { entries: [] }, now);
  expect(day.kind).toBe("met");
  expect(day.line).toContain("You met Bohdan (at: The library)");
  expect(life.dayNews(w.fsx, "el", { entries: [{ at: now }] }, now)).toBeNull();
  const events = life.meetingEvents("bo", w.items()[0], (id: string) => (id === "el" ? "Elvira" : ""));
  expect(events.filter((e: any) => e.fromMe).length).toBe(2);
  expect(events.filter((e: any) => e.toMe).length).toBe(2);
  expect(events[events.length - 1].tone).toBe(-1);
  expect(growth.eventsOf(w.fsx, "el", 0, 0).find((e: any) => e.src === "meet")).toMatchObject({ id: "me-1", who: ["Bohdan"] });
  const about = (ms: number) => w.at(ms, () => meet.talkRequest(w.fsx, meet.readSettings(w.fsx), w.items()[0], { items: [] }).messages[0].content);
  expect(about(now)).toContain("In the last day they met Bohdan (at: The library): Bohdan let Elvira taste");
  expect(about(slot + 8 * DAY)).not.toContain("they met Bohdan");
});

test("the user arranges one, sees it from both sides and calls it off; a removed character takes its meetings", () => {
  const w = world(["bo", "el", "ka"]);
  const r = w.route(T0, "POST", "/meetings/new", { profile: "el", other: "bo", about: "the old bridge." });
  expect(r.json.next[0]).toMatchObject({ other: { id: "bo" }, why: "you", about: "the old bridge", place: { id: "library", by: "stock" } });
  expect(r.json.people.map((p: any) => p.id)).toEqual(["bo", "ka"]);
  expect(w.route(T0, "POST", "/meetings/new", { profile: "ka", other: "bo" }).json.code).toBe("busy");
  const seen = w.route(T0, "GET", "/meetings?profile=bo").json.next[0];
  expect(seen.other.id).toBe("el");
  expect(w.route(T0, "POST", "/meetings/off", { profile: "el", id: seen.id }).json.next).toEqual([]);
  expect(w.route(T0, "POST", "/meetings/off", { profile: "el", id: seen.id }).status).toBe(404);
  profiles.removeMeetings(w.fsx, "bo");
  expect(w.items()).toEqual([]);
  expect(profiles.RESET_PARTS.diaries).toContain("meetings.json");
});

test("a month of a small town: at most three a day, a day between one's meetings, four between the same two", () => {
  const w = world(["bo", "el", "ka", "lu"]);
  for (const a of ["bo", "el", "ka", "lu"]) for (const b of ["bo", "el", "ka", "lu"]) if (a !== b) w.knows(a, b, "friend", 3);
  const all = new Map<string, any>();
  for (let t = T0; t < T0 + 30 * DAY; t += 20 * 60000) {
    const n = w.requests.length;
    w.tick(t);
    const asked = w.requests.slice(n);
    for (const q of asked) {
      const m = w.items().find((x: any) => "mt:" + x.id === q.key);
      const name = (id: string) => w.get(`profiles/${id}.json`).name;
      w.tick(t + 60000, { [q.key]: reply({ talk: [0, 1, 2, 3].map((i) => ({ who: name(i % 2 ? m.b : m.a), text: "Well." })), sum: "They met.", feel: {} }) });
    }
    for (const m of w.items()) all.set(m.id, m);
  }
  const list = [...all.values()].filter((m) => m.state === "held").sort((a, b) => a.slot - b.slot);
  expect(list.length).toBeGreaterThan(12);
  expect(list.length).toBeLessThan(60);
  for (const id of ["bo", "el", "ka", "lu"]) {
    const mine = list.filter((m) => m.a === id || m.b === id);
    for (let i = 1; i < mine.length; i++) expect(mine[i].slot - mine[i - 1].slot).toBeGreaterThanOrEqual(20 * HOUR);
  }
  for (const m of list) for (const n of list) if (m !== n && [m.a, m.b].sort().join() === [n.a, n.b].sort().join()) expect(Math.abs(m.slot - n.slot)).toBeGreaterThanOrEqual(4 * DAY);
});
