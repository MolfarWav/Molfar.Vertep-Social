// Characters change with time (docs/GROWTH.md): the layer over a profile (the new wording takes the old one's place), the review and its checks,
// the user's own say, and that the Messenger and the scenes see the character as it is now while the profile file stays as the user wrote it.
import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const growth = await import(path.join(root, "plugins/growth/plugin.js"));
const messenger = await import(path.join(root, "plugins/messenger/plugin.js"));
const scenes = await import(path.join(root, "plugins/scenes/plugin.js"));

const DAY = 86400000;
const T0 = 1.8e12;
const ABOUT = "Elvira is a former queen, 24 years old. She is unsure of herself and lowers her eyes when spoken to. She likes old books.";

function world(extra: object = {}) {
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
  put("profiles/sera.json", { id: "sera", name: "Elvira", about: ABOUT, adult: true, habits: [{ id: "h1", text: "Hides her hands", by: "you" }], interests: ["books"], voice: {}, inner: { traits: { confidence: 15 }, spectra: {}, wants: [], fears: ["being seen in public"], coping: "", soft: [] }, ...extra });
  const at = <T,>(ms: number, fn: () => T): T => {
    const real = Date.now;
    Date.now = () => ms;
    try {
      return fn();
    } finally {
      Date.now = real;
    }
  };
  const route = (now: number, method: string, p: string, body?: object, stash?: unknown) => at(now, () => growth.handleRoute({ method, path: p, body, stash }, host));
  const tick = (now: number, r: Record<string, unknown> = {}) => {
    results = r;
    at(now, () => growth.onTick({}, host));
    results = {};
  };
  const scene = (id: string, when: number) => put(`scenes/${id}.json`, { id, state: "ended", persona: "u1", participants: ["sera"], outcome: { summary: "Vlad asked for her consent and she took a walk with him.", mood: { sera: "grateful" }, facts: [], at: when } });
  const diary = (...days: number[]) => put("life/diary/sera.json", { entries: days.map((d) => ({ id: "e" + d, at: T0 + d * DAY, day: "x", text: "Went to the library and spoke first." })) });
  return { files, requests, put, get, fsx, host, route, tick, scene, diary, setResults: (r: Record<string, unknown>) => void (results = r) };
}
type W = ReturnType<typeof world>;
const reply = (...changes: object[]) => ({ text: JSON.stringify({ changes }) });
/** A review at `now` through the tick: the request, then the answer. */
function review(w: W, now: number, ...changes: object[]) {
  const before = w.requests.length;
  w.tick(now);
  expect(w.requests.length).toBe(before + 1);
  w.tick(now + 60000, { "gr:sera": reply(...changes) });
  return w.get("growth/sera.json");
}
const OLD = "She is unsure of herself and lowers her eyes when spoken to.";
const NEW = "She still blushes, but looks people in the eye and says what she wants.";
const REPLACE = { title: "Unsure, now speaks up", why: "She was asked for consent.", events: ["sc-1"], numbers: { confidence: 4 }, part: "about", old: OLD, new: NEW };

test("the shared block is the same in every plugin that puts a character into a prompt", () => {
  const block = (n: string, name: string) => new RegExp(`// <${name}>[\\s\\S]*?// </${name}>`).exec(fs.readFileSync(path.join(root, `plugins/${n}/plugin.js`), "utf8").replaceAll("\r\n", "\n"))?.[0];
  const first = block("growth", "growth-shared");
  expect(first).toContain("grownProfile");
  for (const n of ["messenger", "scenes", "forum", "clubs", "chatter", "stories", "journal", "life", "goals", "meetings", "city", "festivals"]) expect(block(n, "growth-shared")).toBe(first);
  expect(block("growth", "ceiling-shared")).toBe(block("scenes", "ceiling-shared"));
});

test("growthApply: the new wording takes the place of the old one, in a text and in a list; nothing is left side by side", () => {
  const p = { about: ABOUT, habits: [{ id: "h1", text: "Hides her hands" }], inner: { traits: { confidence: 15 }, fears: ["being seen in public", "fire"] } };
  const missed: string[] = [];
  const now = growth.growthApply(p, [
    { id: "a", part: "about", old: "she is  unsure of herself and lowers her eyes when spoken to.", new: NEW, numbers: { confidence: 5 } },
    { id: "b", part: "fears", old: "Being seen in public", new: "crowds" },
    { id: "c", part: "fears", old: "fire", new: "" },
    { id: "d", part: "habits", old: "Hides her hands", new: "Talks with her hands" },
    { id: "e", part: "interests", new: "bookkeeping" },
    { id: "f", part: "wants", old: "no such wish", new: "a home" },
  ], missed);
  expect(now.about).toBe(ABOUT.replace(OLD, NEW));
  expect(now.inner.fears).toEqual(["crowds"]);
  expect(now.inner.traits.confidence).toBe(20);
  expect(now.habits.map((h: any) => h.text)).toEqual(["Talks with her hands"]);
  expect(now.interests).toEqual(["bookkeeping"]);
  expect(now.inner.wants).toEqual(["a home"]);
  expect(missed).toEqual(["f"]);
  // the profile itself is untouched
  expect(p.about).toBe(ABOUT);
  expect(p.inner.fears).toEqual(["being seen in public", "fire"]);
});

test("a replacement begins in one review and happens in a later one; the Messenger and the scenes then see the new character", () => {
  const w = world();
  w.scene("sc-1", T0);
  w.diary(-1);
  let g = review(w, T0 + 1000, REPLACE);
  expect(g.seeds).toHaveLength(1);
  // only the number moved so far
  expect(g.changes.map((c: any) => [c.part, c.numbers])).toEqual([[undefined, { confidence: 4 }]]);
  expect(scenes.readProfile(w.fsx, "sera").about).toContain("unsure of herself");
  // not a week yet: no call
  w.tick(T0 + 3 * DAY);
  expect(w.requests).toHaveLength(1);
  w.scene("sc-2", T0 + 6 * DAY);
  w.diary(5, 6);
  g = review(w, T0 + 8 * DAY, { ...REPLACE, events: ["sc-2"], seed: g.seeds[0].id });
  expect(w.requests[1].req.messages[0].content).toContain("have begun but have not happened");
  expect(g.seeds).toEqual([]);
  expect(g.changes.at(-1)).toMatchObject({ part: "about", old: OLD, new: NEW, on: true });
  const about = scenes.readProfile(w.fsx, "sera").about;
  expect(about).toContain("looks people in the eye");
  expect(about).not.toContain("unsure of herself");
  const peek = messenger.handleRoute({ method: "GET", path: "/messenger/prompt-peek", query: { profile: "sera" } }, { ...w.host, llm: w.host.llm });
  expect(JSON.stringify(peek.json)).toContain("looks people in the eye");
  expect(JSON.stringify(peek.json)).not.toContain("unsure of herself");
  expect(w.get("profiles/sera.json").about).toBe(ABOUT);
});

test("a quiet week asks nothing, one review is out at a time, and the switch turns it off", () => {
  const w = world();
  w.diary(-1);
  w.tick(T0);
  expect(w.requests).toHaveLength(0);
  w.scene("sc-1", T0);
  w.tick(T0 + 13 * 3600000);
  w.tick(T0 + 13 * 3600000 + 60000);
  expect(w.requests).toHaveLength(1);
  const off = world();
  off.put("settings.json", { tzOffset: 0, life: { growth: false } });
  off.scene("sc-1", T0);
  off.diary(-1);
  off.tick(T0 + 1000);
  expect(off.requests).toHaveLength(0);
});

test("the checks: unknown events, one small event, words that are not there, ages, whole descriptions and explicit text are dropped", () => {
  const w = world({ adult: false });
  w.scene("sc-1", T0);
  w.diary(-2, -1);
  const add = { title: "t", why: "w", events: ["sc-1"], part: "wants", old: "", new: "a home" };
  const bad = [
    { ...add, events: ["sc-9"] },
    { ...add, part: "about", old: "She hates books.", new: "She loves books." },
    { ...add, part: "about", old: "24 years old", new: "30 years old" },
    { ...add, part: "about", old: ABOUT, new: "Someone else." },
    { ...add, new: "to have sex" },
    { ...add, part: "name", new: "Sera" },
  ];
  for (const b of bad) {
    w.files.delete("growth/sera.json");
    w.files.delete("growth/state.json");
    const g = review(w, T0 + 1000, b);
    expect([JSON.stringify(b), g.changes.length, g.seeds.length]).toEqual([JSON.stringify(b), 0, 0]);
  }
  w.files.delete("growth/sera.json");
  w.files.delete("growth/state.json");
  // two small events are enough; one side of a person changes once a review, and only two proposals are looked at
  const g = review(w, T0 + 1000, { ...add, events: ["di-e-2", "[di-e-1]"] }, { ...add, new: "a friend" }, { ...add, part: "interests", new: "cats" });
  expect(g.changes.map((c: any) => c.new)).toEqual(["a home"]);
});

test("numbers move by 5 at most, and by 15 in a month", () => {
  const w = world();
  let total = 0;
  for (let week = 0; week < 4; week++) {
    const now = T0 + week * 7.1 * DAY;
    w.scene("sc-" + week, now);
    w.diary(week * 7 - 1, week * 7);
    const g = review(w, now + 1000, { title: "Braver", why: "w", events: ["sc-" + week], numbers: { confidence: 40, looks: 5 } });
    total = g.changes.reduce((n: number, c: any) => n + c.numbers.confidence, 0);
    expect(total).toBe(Math.min(15, 5 * (week + 1)));
  }
});

test("a failed answer keeps the character and is asked again only after hours", () => {
  const w = world();
  w.scene("sc-1", T0);
  w.diary(-1);
  w.tick(T0 + 1000);
  w.tick(T0 + 61000, { "gr:sera": { text: "no json" } });
  expect(w.get("growth/sera.json")).toMatchObject({ reviewedAt: 0, changes: [] });
  w.tick(T0 + 3600000);
  expect(w.requests).toHaveLength(1);
  w.tick(T0 + 7 * 3600000);
  expect(w.requests).toHaveLength(2);
});

test("the user: writes a replacement at once, rewords it, undoes it, and lets a begun change happen or drops it", () => {
  const w = world();
  let v = w.route(T0, "POST", "/growth/change", { profile: "sera", part: "fears", old: "being seen in public", new: "being forgotten" }).json;
  expect(v.now.fears).toEqual(["being forgotten"]);
  const id = v.changes[0].id;
  v = w.route(T0, "POST", "/growth/edit", { profile: "sera", id, new: "silence" }).json;
  expect(v.now.fears).toEqual(["silence"]);
  v = w.route(T0, "POST", "/growth/toggle", { profile: "sera", id, on: false }).json;
  expect(v.now.fears).toEqual(["being seen in public"]);
  v = w.route(T0, "POST", "/growth/toggle", { profile: "sera", id, on: true }).json;
  expect(v.now.fears).toEqual(["silence"]);
  expect(w.route(T0, "POST", "/growth/change", { profile: "sera", part: "about", old: "not there", new: "x" }).status).toBe(409);
  expect(w.route(T0, "GET", "/growth?profile=ghost").status).toBe(404);

  w.scene("sc-1", T0);
  w.diary(-1);
  const seed = review(w, T0 + 1000, REPLACE).seeds[0].id;
  v = w.route(T0 + DAY, "POST", "/growth/seed", { profile: "sera", id: seed, act: "now" }).json;
  expect(v.now.about).toContain("looks people in the eye");
  expect(v.seeds).toEqual([]);
  // an undone change of the model's is told to it as a no
  v = w.route(T0 + DAY, "POST", "/growth/toggle", { profile: "sera", id: v.changes[0].id, on: false }).json;
  expect(v.now.about).toBe(ABOUT);
  expect(w.get("growth/sera.json").declined.map((x: any) => x.text)).toEqual([REPLACE.title]);
});

test("Review now: two passes, and an honest no when too little has happened", () => {
  const w = world();
  expect(w.route(T0, "POST", "/growth/review", { profile: "sera" }).json).toMatchObject({ ok: false, code: "quiet" });
  w.scene("sc-1", T0 - 1000);
  w.diary(-1);
  const first = w.route(T0, "POST", "/growth/review", { profile: "sera" });
  expect(first.__llmPending).toBe(true);
  w.setResults({ review: reply({ title: "Wants a home", why: "w", events: ["sc-1"], part: "wants", new: "a home of her own" }) });
  const second = w.route(T0 + 5, "POST", "/growth/review", { profile: "sera" }, first.stash);
  expect(second.json).toMatchObject({ ok: true, applied: 1 });
  expect(second.json.now.wants).toEqual(["a home of her own"]);
});

/** A town around Elvira: a friend, a stranger, a talk, a club, forum threads, a journal and a rumour. */
function town() {
  const w = world();
  const h = 3600000;
  const say = (n: number, ...lines: [string, string][]) => lines.map(([by, text], i) => ({ id: "m" + n + i, by, at: T0 - n * h + i * 60000, text }));
  w.put("profiles/adele.json", { id: "adele", name: "Adele Reed", about: "A gardener.", interests: ["roses"], habits: [{ id: "h", text: "Hums at work" }], voice: {} });
  w.put("profiles/boris.json", { id: "boris", name: "Boris", about: "A fisher.", interests: ["fish"], habits: [], voice: {} });
  w.put("chatter/adele__sera.json", { a: "adele", b: "sera", messages: say(9, ["adele", "Come and see my roses."], ["sera", "I would love to."], ["adele", "Tomorrow?"], ["sera", "Yes."]) });
  w.put("clubs/c1.json", { id: "c1", name: "Book club", members: ["sera", "adele", "boris"], messages: say(8, ["me", "Hello all"], ["boris", "Books are boring."], ["sera", "They are not!"], ["adele", "Well said."]) });
  w.put("clubs/c2.json", { id: "c2", name: "Quiet one", members: ["sera", "adele", "boris"], messages: say(8, ["adele", "a"], ["boris", "b"], ["adele", "c"], ["boris", "d"]) });
  w.put("forum/topics/t1.json", { id: "t1", title: "Old books", by: "sera", lastAt: T0, posts: [{ id: "1", ...say(7, ["sera", "I found a rare one."])[0] }, { ...say(6, ["boris", "Nobody cares."])[0], name: "Boris" }, { ...say(5, ["_mod", "Be kind."])[0] }] });
  w.put("forum/topics/t2.json", { id: "t2", title: "Fish", by: "boris", lastAt: T0, posts: [say(7, ["boris", "Fish."])[0], { ...say(6, ["adele", "Elvira was right."])[0], quote: { by: "sera", text: "x" } }] });
  w.put("journal/sera.json", { posts: [{ id: "j1", at: T0 - 5 * h, title: "My shelf", text: "..." }] });
  w.put("journal/comments/j1.json", { comments: say(4, ["adele", "Lovely."]) });
  w.put("forum/gossip.json", { items: [{ id: "g1", kind: "close", about: ["sera", "adele"], by: "boris", at: T0 - 3 * h, topic: "t9", tone: "sharp" }] });
  w.put("life/people/sera.json", { people: [{ key: "c:adele", name: "Adele Reed", lvl: "friend", feel: 5, marks: [{ k: "level", v: "friend", up: true, at: T0 - 2 * h }] }, { key: "c:boris", name: "Boris", lvl: "acquaintance", feel: -4 }] });
  w.scene("sc-1", T0 - h);
  w.diary(-1);
  return w;
}

test("events come from every corner of the town, with who was there and who said what", () => {
  const w = town();
  const events = growth.eventsOf(w.fsx, "sera", T0 - 10 * DAY, 0);
  const of = (src: string) => events.filter((e: any) => e.src === src);
  expect([...new Set(events.map((e: any) => e.src))].sort()).toEqual(["club", "diary", "forum", "journal", "people", "rumour", "scene", "talk"]);
  expect(of("talk")[0]).toMatchObject({ who: ["Adele Reed"] });
  expect(of("talk")[0].text).toContain("They: I would love to.");
  // the club where it said nothing is not its event
  expect(of("club")).toHaveLength(1);
  expect(of("club")[0].text).toContain("Boris: Books are boring.");
  const forum = of("forum").map((e: any) => e.text).join("\n");
  expect(forum).toContain("to them: Nobody cares.");
  expect(forum).toContain("to them: Elvira was right.");
  expect(forum).not.toContain("Be kind.");
  expect(of("rumour")[0].text).toBe("Boris told the whole forum that they and Adele Reed have grown close, unkindly.");
  expect(of("journal")[0].text).toContain("Adele Reed: Lovely.");
});

test("one loud corner does not crowd out the others", () => {
  const w = town();
  w.put("chats/sera.u1.json", { messages: Array.from({ length: 200 }, (_, i) => ({ id: "c" + i, who: i % 2 ? "me" : "them", at: T0 - 40 * DAY + i * 4 * 3600000, text: "hello " + i })) });
  const events = growth.eventsOf(w.fsx, "sera", 0, 0);
  expect(events.filter((e: any) => e.src === "chat")).toHaveLength(6);
  expect(events.filter((e: any) => e.src === "talk")).toHaveLength(1);
});

test("the review sees the friends as they are now, and a change remembers where it came from", () => {
  const w = town();
  w.put("growth/adele.json", { changes: [{ id: "x", at: 1, by: "model", on: true, title: "t", part: "interests", old: "roses", new: "wild roses" }] });
  const g = review(w, T0, { title: "Picked up roses from a friend", why: "Adele showed her.", events: ["ta-adele-" + new Date(T0 - 9 * 3600000).toISOString().slice(0, 10), "re-c-adele-" + (T0 - 2 * 3600000)], part: "interests", old: "", new: "wild roses" });
  const prompt = w.requests[0].req.messages[0].content;
  expect(prompt).toContain("- Adele Reed (friend, warm); loves: wild roses; habits: Hums at work");
  expect(prompt).toContain("- Boris (acquaintance, at odds)");
  expect(g.changes[0].from).toEqual([{ src: "talk", who: ["Adele Reed"] }, { src: "people", who: ["Adele Reed"] }]);
});

test("a new wording that names someone else is dropped: it would carry a private matter to the forum", () => {
  const w = town();
  const base = { title: "t", why: "w", events: ["sc-1"], part: "wants", old: "" };
  expect(review(w, T0, { ...base, new: "to walk with Vlad again" }).changes).toEqual([]);
  w.files.delete("growth/sera.json");
  w.files.delete("growth/state.json");
  expect(review(w, T0, { ...base, new: "to walk with someone kind" }).changes).toHaveLength(1);
});

test("the forum, the clubs, the chatter, the stories, the journal and the diary read the character as it is now", async () => {
  for (const n of ["forum", "clubs", "chatter", "stories", "journal", "life"]) {
    const src = fs.readFileSync(path.join(root, `plugins/${n}/plugin.js`), "utf8").replaceAll("\r\n", "\n");
    const body = src.slice(src.indexOf("function readProfile(fsx, id) {"));
    expect([n, body.slice(0, body.indexOf("\n}\n")).includes("grownProfile(fsx, id, readJson(")]).toEqual([n, true]);
  }
  const forum = await import(path.join(root, "plugins/forum/plugin.js"));
  const w = town();
  w.put("growth/sera.json", { changes: [{ id: "x", at: 1, by: "you", on: true, title: "t", part: "about", old: OLD, new: NEW }] });
  expect(forum.loadProfiles(w.fsx).find((p: any) => p.id === "sera").about).toBe(ABOUT.replace(OLD, NEW));
});

test("a model that answers with new values instead of steps still moves the traits the right way", () => {
  const w = world({ inner: { traits: { confidence: 15, shyness: 85 }, spectra: {} } });
  w.scene("sc-1", T0);
  w.diary(-1);
  const g = review(w, T0 + 1000, { title: "Braver", why: "w", events: ["sc-1"], numbers: { confidence: 22, shyness: 78, patience: "+2", curiosity: "-3", cautious_reckless: "53" } });
  expect(g.changes[0].numbers).toEqual({ confidence: 5, shyness: -5, patience: 2, curiosity: -3, cautious_reckless: 3 });
});

test("one small event only begins something new; a later week that names it makes it real", () => {
  const w = world();
  w.scene("sc-1", T0);
  w.diary(-1);
  const roses = { title: "Took to roses", why: "w", events: ["di-e-1"], numbers: { curiosity: "+4" }, part: "interests", old: "", new: "growing roses" };
  let g = review(w, T0 + 1000, roses);
  expect([g.changes.length, g.seeds.length]).toEqual([0, 1]);
  w.scene("sc-2", T0 + 7 * DAY);
  w.diary(7);
  g = review(w, T0 + 8 * DAY, { ...roses, events: ["di-e7"], seed: g.seeds[0].id });
  expect(g.seeds).toEqual([]);
  expect(g.changes[0]).toMatchObject({ part: "interests", old: "", new: "growing roses" });
});

test("a week that goes the other way does not finish what the last one began: the wait starts anew", () => {
  const w = world();
  w.scene("sc-1", T0);
  w.diary(-1);
  const first = review(w, T0 + 1000, REPLACE).seeds[0].id;
  w.scene("sc-2", T0 + 7 * DAY);
  w.diary(7);
  const g = review(w, T0 + 8 * DAY, { ...REPLACE, events: ["sc-2"], new: "She hides from everyone." });
  expect(g.changes.some((c: any) => c.part)).toBe(false);
  expect(g.seeds).toHaveLength(1);
  expect(g.seeds[0]).toMatchObject({ new: "She hides from everyone.", at: T0 + 8 * DAY + 60000 });
  expect(g.seeds[0].id).not.toBe(first);
});

test("what has begun is confirmed by its id, next to what is new in the same week", () => {
  const w = world();
  w.scene("sc-1", T0);
  w.diary(-1);
  const seed = review(w, T0 + 1000, REPLACE).seeds[0].id;
  w.scene("sc-2", T0 + 7 * DAY);
  w.diary(7);
  w.tick(T0 + 8 * DAY);
  w.tick(T0 + 8 * DAY + 60000, { "gr:sera": { text: JSON.stringify({ confirmed: [{ id: seed, events: ["sc-2"] }, { id: "se-none", events: ["sc-2"] }], changes: [{ title: "Wants a home", why: "w", events: ["sc-2"], part: "wants", old: "", new: "a home of her own" }] }) } });
  const g = w.get("growth/sera.json");
  expect(g.seeds).toEqual([]);
  expect(g.changes.filter((c: any) => c.part).map((c: any) => [c.part, c.old, c.new])).toEqual([["about", OLD, NEW], ["wants", "", "a home of her own"]]);
  expect(scenes.readProfile(w.fsx, "sera").about).toContain("looks people in the eye");
});

test("full days do not wait for the week: a review after two days, with a smaller share; a few events still wait", () => {
  const w = world();
  w.scene("sc-1", T0);
  w.diary(-1);
  review(w, T0 + 1000);
  expect(w.route(T0 + DAY, "GET", "/growth?profile=sera").json.nextAt).toBe(T0 + 61000 + 7 * DAY);
  w.scene("sc-2", T0 + DAY);
  w.scene("sc-3", T0 + 1.2 * DAY);
  w.tick(T0 + 2.1 * DAY);
  // two scenes weigh four: not a full time yet
  expect(w.requests).toHaveLength(1);
  w.scene("sc-4", T0 + 2.2 * DAY);
  w.tick(T0 + 2.7 * DAY);
  expect(w.requests).toHaveLength(2);
  w.tick(T0 + 2.7 * DAY + 60000, { "gr:sera": reply({ title: "A", why: "w", events: ["sc-2"], numbers: { confidence: 2 } }, { title: "B", why: "w", events: ["sc-3"], numbers: { patience: 2 } }) });
  expect(w.get("growth/sera.json").changes.map((c: any) => c.title)).toEqual(["A"]);
});

/** A review whose answer names only skills. */
function practise(w: W, now: number, ...skills: object[]) {
  w.tick(now);
  w.tick(now + 60000, { "gr:sera": { text: JSON.stringify({ changes: [], skills }) } });
  return w.get("growth/sera.json").skills;
}

test("a skill grows by what was done, not by the model's word: try, learning, able", () => {
  const w = world();
  w.scene("sc-0", T0);
  w.diary(-1);
  let s = practise(w, T0 + 1000, { id: "", name: "bookkeeping", events: ["di-e-1", "nothing"], why: "First ledger.", already: "no" });
  expect(s[0]).toMatchObject({ name: "bookkeeping", xp: 1, steps: [] });
  // one try is no skill yet: no prompt hears of it
  expect(scenes.readProfile(w.fsx, "sera").about).not.toContain("bookkeeping");
  for (let week = 1; week <= 3; week++) {
    const d = week * 8;
    w.diary(d - 4, d - 3, d - 2, d - 1);
    s = practise(w, T0 + d * DAY, { id: s[0].id, name: "x", events: [4, 3, 2, 1].map((n) => "di-e" + (d - n)), why: "Kept the ledger." });
    // four days of it count as three
    expect(s[0].xp).toBe(1 + 3 * week);
  }
  expect(s).toHaveLength(1);
  expect(s[0].steps.map((x: any) => x.level)).toEqual([1, 2]);
  expect(scenes.readProfile(w.fsx, "sera").about).toContain("Skills: bookkeeping (manages on their own).");
  expect(w.get("profiles/sera.json").about).toBe(ABOUT);
});

test("skills: what the description says they had for long starts high; names and explicit words are dropped, two new ones a review at most", () => {
  const w = town();
  const s = practise(w, T0, { name: "writing", events: ["sc-1"], already: "good" }, { name: "singing", events: ["sc-1"] }, { name: "dancing", events: ["sc-1"] });
  expect(s.map((x: any) => [x.name, x.xp])).toEqual([["writing", 20], ["singing", 1]]);
  const v = town();
  expect(practise(v, T0, { name: "walks with Vlad", events: ["sc-1"] }, { name: "having sex", events: ["sc-1"] })).toEqual([]);
});

test("the user adds, renames, sets and takes away a skill; one taken away does not come back by itself", () => {
  const w = world();
  let v = w.route(T0, "POST", "/growth/skill", { profile: "sera", name: "gardening", level: 3 }).json;
  expect(v.skills[0]).toMatchObject({ name: "gardening", level: 3, floor: 20, next: 45, by: "you" });
  const id = v.skills[0].id;
  expect(w.route(T0, "POST", "/growth/skill", { profile: "sera", name: "Gardening" }).status).toBe(409);
  v = w.route(T0, "POST", "/growth/skill", { profile: "sera", id, name: "roses", level: 1 }).json;
  expect(v.skills[0]).toMatchObject({ name: "roses", level: 1, xp: 2 });
  v = w.route(T0, "POST", "/growth/skill", { profile: "sera", id, remove: true }).json;
  expect(v.skills).toEqual([]);
  w.scene("sc-1", T0);
  w.diary(-1);
  expect(practise(w, T0 + 1000, { name: "Roses", events: ["sc-1"] })).toEqual([]);
});

test("days at the workplace are events, but work alone does not hurry a review; a friend's skills are seen", () => {
  const w = town();
  w.put("city/places.json", { places: [{ id: "library", name: "The library", text: "Quiet shelves." }] });
  w.put("city/purses.json", { v: 1, last: "", coins: {}, work: { sera: [1, 2, 3, 4].map((n) => ({ at: T0 - n * DAY, day: "2027-01-0" + n, place: "library", n: 2 })) } });
  w.put("growth/adele.json", { skills: [{ id: "k", name: "growing roses", xp: 21 }, { id: "l", name: "sewing", xp: 2 }] });
  const work = growth.eventsOf(w.fsx, "sera", T0 - 10 * DAY, 0).filter((e: any) => e.src === "work");
  expect(work).toHaveLength(4);
  expect(work[0].text).toBe("Worked at The library (Quiet shelves.), 2 shifts.");
  expect(work.reduce((n: number, e: any) => n + e.weight, 0)).toBe(2);
  expect(growth.circleOf(w.fsx, "sera")[0]).toContain("; can: growing roses");
  expect(growth.circleOf(w.fsx, "sera")[0]).not.toContain("sewing");
});

test("a long description is not cut before the skills", () => {
  const w = world({ about: "She keeps books. ".repeat(100).trim() });
  w.route(T0, "POST", "/growth/skill", { profile: "sera", name: "gardening", level: 2 });
  expect(scenes.readProfile(w.fsx, "sera").about.slice(0, 600)).toContain("Skills: gardening (manages on their own).");
});
