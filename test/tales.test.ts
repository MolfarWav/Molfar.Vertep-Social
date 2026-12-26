// Town stories (docs/STORIES.md, step 1): the ready stories, who they happen to, the days and the talks, what the page is told and when, the
// endings, and what the city makes of it. No model call anywhere.
import { expect, test } from "bun:test";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const load = (n: string) => import(path.join(root, `plugins/${n}/plugin.js`));
const [tales, city, meet, profiles] = await Promise.all(["tales", "city", "meetings", "profiles"].map(load));

const HOUR = 3600000;
const DAY = 24 * HOUR;
/** A Monday, 10:00 UTC. */
const T0 = Date.UTC(2026, 0, 5, 10);
const week = (s: string) => Array.from({ length: 8 }, () => Array(7).fill(s));
const NAMES: Record<string, string> = { bo: "Bohdan", el: "Elvira", ka: "Kateryna", lu: "Luka" };

function world(ids = ["bo", "el", "ka"]) {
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
  put("settings.json", { tzOffset: 0 });
  put("you.json", { active: "u1", personas: [{ id: "u1", name: "Vlad" }, { id: "u2", name: "Ann" }] });
  for (const id of ids) put(`profiles/${id}.json`, { id, name: NAMES[id], hue: 10, schedule: week("online"), interests: [] });
  const knows = (a: string, b: string, lvl = "friend", feel = 2) => {
    const f = `life/people/${a}.json`;
    put(f, { people: [...(files.has(f) ? get(f).people : []), { key: "c:" + b, name: NAMES[b], lvl, feel }] });
  };
  put("city/places.json", city.stockTown());
  const at = <T,>(ms: number, fn: () => T): T => {
    const real = Date.now;
    Date.now = () => ms;
    try {
      return fn();
    } finally {
      Date.now = real;
    }
  };
  const tick = (now: number) => at(now, () => { city.onTick({}, host); tales.onTick({}, host); });
  const route = (now: number, p: string, body?: object) => at(now, () => tales.handleRoute({ method: body ? "POST" : "GET", path: p, body }, host));
  const view = (now: number, lang = "en") => route(now, "/tales?lang=" + lang).json;
  const file = () => get("tales.json").items;
  return { files, put, get, fsx, host, knows, at, tick, route, view, file };
}
/** Three who know each other through el, and a story that has begun: el is always in the middle. */
function going(stock = "kettle") {
  const w = world();
  w.knows("bo", "el");
  w.knows("el", "ka");
  w.tick(T0);
  const t = w.file()[0];
  Object.assign(t, { stock, cast: { a: "bo", b: "el", c: "ka" }, spots: [] });
  w.put("tales.json", { items: [t], nextAt: 0 });
  return { ...w, id: t.id as string };
}
const all = (v: unknown) => JSON.stringify(v);

test("every ready story is whole in both languages and keeps its secret until the end", () => {
  for (const [key, s] of Object.entries<any>(tales.STOCK)) {
    const ids = s.clues.map((c: any) => c.id);
    expect(new Set(ids).size, key).toBe(ids.length);
    expect(s.clues[0], key).toMatchObject({ day: 1 });
    expect(s.clues[0].place, key).toBeTruthy();
    // enough lies about without a talk being heard, and nothing comes on the last day
    expect(s.clues.filter((c: any) => c.place).length, key).toBeGreaterThanOrEqual(tales.ASK_FROM);
    for (const c of s.clues) {
      expect(c.day, key).toBeLessThan(s.days);
      if (c.talk) expect([["b", "c"], ["a", "b"]], key).toContainEqual(c.talk);
      else expect(s.needs[c.place], key + " " + c.place).toBeTruthy();
    }
    const stock = new Map(city.stockTown().places.map((p: any) => [p.id, p.kind]));
    for (const [id, kind] of Object.entries(s.needs)) expect(stock.get(id), key + " " + id).toBe(kind);
    for (const lang of ["en", "uk"]) {
      const t = s.text[lang];
      const at = key + "." + lang;
      expect(Object.keys(t.clues), at).toEqual(ids);
      for (const c of s.clues) expect(Array.isArray(t.clues[c.id]), at + c.id).toBe(!!c.talk);
      for (const c of s.clues.filter((x: any) => x.talk)) expect([...new Set(t.clues[c.id].map((l: any) => l[0]))].sort(), at).toEqual([...c.talk].sort());
      expect(t.options, at).toHaveLength(3);
      expect(Object.keys(t.endings).sort(), at).toEqual(["kept", "open", "quiet", "walked", "wrong"]);
      expect(t.news[0][0], at).toBe(1);
      // only the three parts are named, and only the right answer tells of a
      const said = all(t);
      expect(said.match(/\{(?![abc]\})[a-z]+\}/g), at).toBeNull();
      expect(t.options[0], at).toContain("{a}");
      for (const x of [t.title, t.ask, ...t.news.map((n: any) => n[1]).filter((n: string) => !n.includes("{b}"))]) expect(x, at).not.toContain("{a}");
    }
  }
});

test("a story comes to three who know each other, never to strangers or to two at odds", () => {
  const w = world(["bo", "el", "ka", "lu"]);
  w.tick(T0);
  expect(w.files.has("tales.json")).toBe(false);
  expect(w.view(T0)).toMatchObject({ on: true, why: "people", now: null });
  expect(w.route(T0, "/tales/start", {})).toMatchObject({ status: 409, json: { code: "people" } });
  w.knows("bo", "el");
  w.knows("ka", "el", "stranger", 0);
  w.knows("lu", "el", "friend", -5);
  w.tick(T0);
  expect(w.view(T0).why).toBe("people");
  w.knows("el", "ka", "acquaintance", 0);
  w.tick(T0);
  const t = w.file()[0];
  expect(t.cast.b).toBe("el");
  expect([t.cast.a, t.cast.c].sort()).toEqual(["bo", "ka"]);
  // the same tick again starts nothing
  w.tick(T0 + 60000);
  expect(w.file()).toHaveLength(1);
});

test("a town without the places of the stories has none, and a place that became something else does not count", () => {
  const w = world();
  w.knows("bo", "el");
  w.knows("el", "ka");
  const town = city.stockTown();
  w.put("city/places.json", { ...town, places: town.places.map((p: any) => (["shop", "station"].includes(p.id) ? { ...p, kind: "club" } : p)) });
  w.tick(T0);
  expect(w.files.has("tales.json")).toBe(false);
  expect(w.view(T0).why).toBe("places");
});

test("the page is told of a trace only when it is found, and nothing of the answer before the end", () => {
  const w = going();
  const v = w.view(T0);
  expect(v.now).toMatchObject({ title: "The missing kettle", day: 1, days: 6, left: 2, cast: [{ id: "bo", name: "Bohdan" }, { id: "el" }, { id: "ka" }] });
  expect(v.now.news).toContain("Elvira");
  expect(v.now.clues.map((c: any) => [c.state, c.place])).toEqual([["open", "cafe"], ["", ""], ["", ""], ["", ""]]);
  expect(all(v)).not.toContain("enamel");
  expect(Object.keys(v.now)).not.toContain("truth");
  expect(v.now.options.map((o: any) => o.id).sort()).toEqual([0, 1, 2]);
  // a language the stories are not written in reads the English
  expect(w.at(T0, () => tales.talesView(w.fsx, "de", T0))).toEqual(v);
  expect(w.view(T0, "uk").now.title).toBe("Зниклий чайник");
  // what has not come cannot be found
  expect(w.route(T0, "/tales/see", { id: w.id, clue: "k3" }).status).toBe(409);
  expect(w.route(T0, "/tales/see", { id: w.id, clue: "nope" }).status).toBe(409);
  expect(w.route(T0, "/tales/see", { id: "ta-other", clue: "k1" }).status).toBe(409);
  const f = w.route(T0, "/tales/see", { id: w.id, clue: "k1", lang: "uk" }).json.now;
  expect(f.clues[0]).toMatchObject({ state: "seen", place: "cafe" });
  expect(f.clues[0].text).toContain("емалі");
  expect(f.left).toBe(1);
  expect(w.route(T0, "/tales/answer", { id: w.id, option: 0, tell: "a" }).status).toBe(409);
  // another persona has found nothing
  w.put("you.json", { active: "u2", personas: [] });
  expect(w.view(T0).now.left).toBe(2);
});

test("a talk is set for free hours at an open place; the city puts the two there, and it is heard only then", () => {
  const w = going();
  w.tick(T0 + DAY);
  const s = w.file()[0].spots[0];
  expect(s).toMatchObject({ id: "k2", who: ["el", "ka"] });
  expect(s.slot).toBeGreaterThan(T0 + DAY);
  expect(s.slot % (3 * HOUR)).toBe(0);
  expect(w.view(T0 + DAY).now.clues[1]).toMatchObject({ kind: "talk", state: "ahead", place: s.place, slot: s.slot });
  expect(w.route(T0 + DAY, "/tales/see", { id: w.id, clue: "k2" }).status).toBe(409);
  const during = s.slot + 60000;
  w.tick(during);
  expect(w.get("city/now.json").where).toMatchObject({ el: s.place, ka: s.place });
  const people = w.at(during, () => city.cityView(w.fsx, during)).districts.flatMap((d: any) => d.places).find((p: any) => p.id === s.place).people;
  expect(people.find((x: any) => x.id === "el").meets).toBe("Kateryna");
  // a meeting is not set for the same hours
  for (const seed of ["a", "b", "c", "d", "e", "f"]) expect(w.at(T0 + DAY, () => meet.spotFor(w.fsx, "bo", "el", T0 + DAY, 0, seed)).slot).not.toBe(s.slot);
  const heard = w.route(during, "/tales/see", { id: w.id, clue: "k2" }).json.now.clues[1];
  expect(heard.state).toBe("seen");
  expect(heard.lines[0]).toMatchObject({ by: "el", name: "Elvira" });
  // heard: it is not set again
  w.tick(during + 2 * DAY);
  expect(w.file()[0].spots.filter((x: any) => x.id === "k2")).toEqual([s]);
});

test("a talk nobody heard is set again, one of the two gone elsewhere is no talk, and those who sleep do not talk", () => {
  const w = going();
  w.tick(T0 + DAY);
  const s = w.file()[0].spots[0];
  w.tick(s.slot + 60000);
  w.put("city/now.json", { id: w.get("city/now.json").id, where: { el: "home", ka: s.place } });
  expect(w.view(s.slot + 60000).now.clues[1].state).toBe("");
  w.tick(s.slot + 3 * HOUR + 60000);
  expect(w.file()[0].spots[0].slot).toBeGreaterThan(s.slot);
  w.put("profiles/ka.json", { id: "ka", name: "Kateryna", schedule: week("off") });
  expect(w.at(T0, () => tales.talkSpot(w.fsx, ["el", "ka"], ["park"], T0, 0, "x"))).toBeNull();
  w.put("profiles/ka.json", { id: "ka", name: "Kateryna", schedule: week("online") });
  const free = w.at(T0, () => tales.talkSpot(w.fsx, ["el", "ka"], ["park"], T0, 0, "x"));
  w.put("invites.json", { items: [{ profile: "ka", state: "yes", slot: free.slot }] });
  expect(w.at(T0, () => tales.talkSpot(w.fsx, ["el", "ka"], ["park"], T0, 0, "x")).slot).toBeGreaterThan(free.slot);
});

test("the days wait for a closed app, and a story nobody solved ends by itself; the next one comes after a rest", () => {
  const w = going();
  w.tick(T0 + 9 * DAY);
  expect(w.file()[0]).toMatchObject({ state: "running", day: 2 });
  for (let i = 10; i < 15; i++) w.tick(T0 + i * DAY);
  const end = T0 + 14 * DAY;
  expect(w.file()[0]).toMatchObject({ state: "ended", ending: "walked", ended: end });
  const v = w.view(end);
  expect(v.now).toBeNull();
  expect(v.next).toBe(end + 3 * DAY);
  expect(v.past[0].ending.text).toContain("two kettles");
  expect(v.past[0].truth).toContain("Bohdan");
  expect(v.past[0].answer).toBeUndefined();
  w.tick(end + 2 * DAY);
  expect(w.file()).toHaveLength(1);
  w.tick(end + 3 * DAY);
  expect(w.file()[1]).toMatchObject({ state: "running", day: 1 });
  expect(w.file()[1].stock).not.toBe("kettle");
});

test("the ending follows from the answer and from whom the user tells", () => {
  for (const [option, tell, ending] of [[0, "a", "quiet"], [0, "b", "open"], [0, "", "kept"], [1, "a", "wrong"], [2, "", "wrong"]] as const) {
    const w = going("light");
    w.put("tales.json", { items: [{ ...w.file()[0], day: 3, seen: { u1: ["l1", "l3"] } }], nextAt: 0 });
    expect(w.route(T0, "/tales/answer", { id: w.id, option: 7, tell }).status).toBe(400);
    expect(w.route(T0, "/tales/answer", { id: w.id, option, tell: "c" }).status).toBe(400);
    const v = w.route(T0, "/tales/answer", { id: w.id, option, tell }).json;
    expect(v.now).toBeNull();
    expect(v.past[0]).toMatchObject({ ending: { id: ending }, right: option === 0 });
    expect(v.past[0].ending.text).toBe(tales.STOCK.light.text.en.endings[ending].replace(/\{([abc])\}/g, (_: string, r: "a" | "b" | "c") => ({ a: "Bohdan", b: "Elvira", c: "Kateryna" })[r]));
    // once
    expect(w.route(T0, "/tales/answer", { id: w.id, option: 0, tell: "a" }).status).toBe(409);
  }
});

test("each story comes by itself once; the button tells one again; one may be stopped", () => {
  const w = going();
  const old = w.file()[0];
  w.put("tales.json", { items: Object.keys(tales.STOCK).map((stock, i) => ({ ...old, id: "ta-" + i, stock, state: "ended", ending: "kept", ended: T0 })), nextAt: T0 });
  w.tick(T0 + 9 * DAY);
  expect(w.file()).toHaveLength(3);
  expect(w.view(T0 + 9 * DAY)).toMatchObject({ next: 0, why: "" });
  const v = w.route(T0 + 9 * DAY, "/tales/start", {}).json;
  expect(v.now.title).toBe(tales.STOCK[Object.keys(tales.STOCK)[0]].text.en.title);
  expect(w.route(T0 + 9 * DAY, "/tales/start", {}).status).toBe(409);
  const stopped = w.route(T0 + 9 * DAY, "/tales/drop", { id: v.now.id }).json;
  expect(stopped.now).toBeNull();
  expect(stopped.past).toHaveLength(3);
});

test("switched off it stands still, and a deleted character takes its stories along", () => {
  const w = going();
  w.tick(T0 + DAY);
  const s = w.file()[0].spots[0];
  w.put("settings.json", { tzOffset: 0, life: { tales: false } });
  w.tick(T0 + 5 * DAY);
  expect(w.file()[0].day).toBe(2);
  expect(w.view(T0)).toMatchObject({ on: false, now: null });
  expect(city.taleNow(w.fsx, "el", s.slot + 1)).toBeNull();
  w.put("settings.json", { tzOffset: 0 });
  expect(city.taleNow(w.fsx, "el", s.slot + 1)).toEqual({ place: s.place, with: "ka" });
  w.put("profiles/ka.json", { id: "ka", name: "Kateryna", schedule: week("online"), life: { on: false } });
  w.tick(T0 + 5 * DAY);
  expect(w.file()[0].state).toBe("dropped");
  profiles.removeTales(w.fsx, "lu");
  expect(w.file()).toHaveLength(1);
  profiles.removeTales(w.fsx, "ka");
  expect(w.file()).toHaveLength(0);
});

test("a broken file does not stop the town", () => {
  const w = world();
  w.files.set("tales.json", "{");
  expect(w.view(T0).past).toEqual([]);
  w.put("tales.json", { items: [null, { id: "x", stock: "constructor", cast: {} }, { id: "y", stock: "kettle", cast: { a: "bo" } }] });
  expect(w.view(T0).past).toEqual([]);
  w.tick(T0);
});
