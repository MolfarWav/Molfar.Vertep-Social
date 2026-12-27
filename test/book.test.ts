// The book of life (Molfar.Vertep#747): weekly chapters from the diary, kept without a cap, read within the user's budgets.
import { expect, test } from "bun:test";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const life = await import(path.join(root, "plugins/life/plugin.js"));
const messenger = await import(path.join(root, "plugins/messenger/plugin.js"));
const forum = await import(path.join(root, "plugins/forum/plugin.js"));
const profiles = await import(path.join(root, "plugins/profiles/plugin.js"));
const read = async (p: string) => await Bun.file(path.join(root, p)).text();

type Req = { key: string; req: any };
function makeHost() {
  const files = new Map<string, string>();
  const requests: Req[] = [];
  const fs = {
    read: (p: string) => {
      if (!files.has(p)) throw new Error("ENOENT");
      return files.get(p)!;
    },
    write: (p: string, c: string) => void files.set(p, c),
    remove: (p: string) => {
      if (!files.has(p)) throw new Error("ENOENT");
      files.delete(p);
    },
    list: (d: string) => {
      const out = [...files.keys()].filter((k) => k.startsWith(d + "/") && !k.slice(d.length + 1).includes("/")).map((k) => k.slice(d.length + 1));
      if (!out.length) throw new Error("ENOENT");
      return out.sort();
    },
  };
  const hostWith = (results: Record<string, unknown> = {}) => ({ fs, llm: { results, request: (key: string, req: any) => void requests.push({ key, req }) } });
  const put = (p: string, v: unknown) => void files.set(p, JSON.stringify(v));
  const get = (p: string) => JSON.parse(files.get(p)!);
  return { files, requests, fs, hostWith, put, get };
}
type H = ReturnType<typeof makeHost>;
const always = (status: string) => Array.from({ length: 8 }, () => Array.from({ length: 7 }, () => status));
const seedProfile = (h: H, id: string) => h.put(`profiles/${id}.json`, { id, name: `Name ${id}`, hue: 100, about: "A quiet one.", interests: [], habits: [], voice: { text: "Quiet.", length: 0, emoji: 0 }, schedule: always("online"), forum: { frequency: 50 } });
const settings = (h: H, life: Record<string, unknown> = {}) => h.put("settings.json", { tzOffset: 0, life: { world: false, ...life } });
const at = (day: string, hour = 12) => Date.parse(`${day}T${String(hour).padStart(2, "0")}:00:00Z`);
const entry = (id: string, day: string, text: string) => ({ id, at: at(day), day, text, kind: "routine", by: "model" });
const chapter = (from: string, text: string, extra: Record<string, unknown> = {}) => ({ id: "w" + from.replace(/-/g, ""), from, to: life.weekEnd(from), title: "", text, days: [], by: "model", pinned: false, at: 1, ...extra });

// 2026-12-28 is a Monday
const MON = at("2026-12-28", 10);
const atTime = <T,>(ms: number, fn: () => T): T => {
  const real = Date.now;
  Date.now = () => ms;
  try {
    return fn();
  } finally {
    Date.now = real;
  }
};

test("the messenger, the forum and the life plugin carry the same book reader", async () => {
  const block = (s: string) => s.slice(s.indexOf("// <book-shared>"), s.indexOf("// </book-shared>"));
  const l = block(await read("plugins/life/plugin.js"));
  expect(l.length).toBeGreaterThan(1000);
  expect(block(await read("plugins/messenger/plugin.js"))).toBe(l);
  expect(block(await read("plugins/forum/plugin.js"))).toBe(l);
  for (const name of ["recentDays"]) expect(String(messenger[name]), name).toBe(String(forum[name]));
});

test("weeks: Monday to Sunday", () => {
  expect(life.weekStart("2026-12-28")).toBe("2026-12-28");
  expect(life.weekStart("2027-01-03")).toBe("2026-12-28");
  expect(life.weekStart("2026-12-24")).toBe("2026-12-21");
  expect(life.weekEnd("2026-12-21")).toBe("2026-12-27");
});

test("a chapter is due for the oldest finished week after `through`, after 06:00, with the switches on", () => {
  const s = { on: true, book: true };
  const p = { life: { on: true } };
  const diary = { entries: [entry("a", "2026-12-15", "Old."), entry("b", "2026-12-23", "Last week."), entry("c", "2026-12-28", "Today.")] };
  const book = life.emptyBook();
  expect(life.bookDue(s, p, diary, book, MON, 0)).toEqual({ from: "2026-12-14", to: "2026-12-20" });
  expect(life.bookDue(s, p, diary, { ...book, through: "2026-12-20" }, MON, 0)).toEqual({ from: "2026-12-21", to: "2026-12-27" });
  // this week is never due: it is not over
  expect(life.bookDue(s, p, diary, { ...book, through: "2026-12-27" }, MON, 0)).toBeNull();
  expect(life.bookDue(s, p, diary, book, at("2026-12-28", 5), 0)).toBeNull();
  expect(life.bookDue({ ...s, book: false }, p, diary, book, MON, 0)).toBeNull();
  expect(life.bookDue(s, { life: { on: false } }, diary, book, MON, 0)).toBeNull();
  expect(life.bookDue(s, p, diary, { ...book, failedAt: MON - 60000 }, MON, 0)).toBeNull();
});

test("the chapter prompt gives the week's lines with dates and the journal posts for everyone, never a private one", () => {
  const h = makeHost();
  h.put("journal/a.json", { posts: [{ id: "p1", at: at("2026-12-22"), title: "Snow", text: "It snowed.", visible: "all" }, { id: "p2", at: at("2026-12-23"), title: "Secret", text: "Only friends.", visible: "friends" }, { id: "p3", at: at("2026-12-10"), title: "Old", text: "Before.", visible: "all" }] });
  const posts = life.weekPosts(h.fs, "a", "2026-12-21", "2026-12-27", 0);
  expect(posts.map((x: { title: string }) => x.title)).toEqual(["Snow"]);
  const u = life.bookUser({ from: "2026-12-21", to: "2026-12-27" }, [entry("b", "2026-12-23", "Mended a net.")], posts, chapter("2026-12-14", "A grey week."));
  expect(u).toContain("- 2026-12-23: Mended a net.");
  expect(u).toContain("- 2026-12-22: Snow. It snowed.");
  expect(u).toContain("A grey week.");
  expect(u).toContain('"days"');
  expect(u).toContain('"thought"');
});

test("an answer becomes a chapter: JSON with dated lines inside the week, or a plain text; nothing usable is null", () => {
  const week = { from: "2026-12-21", to: "2026-12-27" };
  const c = life.parseChapter('```json\n{"title": "Snow week", "text": "It was a week of snow and nets.", "days": [{"day": "2026-12-23", "text": "Mended the big net."}, {"day": "2026-12-30", "text": "Outside the week."}]}\n```', week);
  expect(c).toMatchObject({ from: "2026-12-21", to: "2026-12-27", title: "Snow week", text: "It was a week of snow and nets.", days: [{ day: "2026-12-23", text: "Mended the big net." }], by: "model" });
  expect(life.parseChapter('{"text": "A week of nets and snow, nothing more.", "thought": "I am tired of <b>waiting</b>, but it was a good week."}', week)?.thought).toBe("I am tired of waiting , but it was a good week.");
  expect(life.parseChapter("A quiet week by the water, nets and snow and a long talk with a friend.", week)?.text).toContain("A quiet week");
  expect(life.parseChapter("{}", week)).toBeNull();
  expect(life.parseChapter("ok", week)).toBeNull();
});

test("the tick asks for one chapter after the diaries and files it; `through` moves, the user's chapter is never replaced", () => {
  const h = makeHost();
  settings(h);
  seedProfile(h, "a");
  h.put("life/diary/a.json", { entries: [entry("b", "2026-12-23", "Mended a net."), entry("c", "2026-12-24", "Snow.")], mood: "", plan: "", lastDay: "2026-12-28" });
  atTime(MON, () => life.onTick({}, h.hostWith()));
  expect(h.requests.map((r) => r.key)).toEqual(["bk:a:2026-12-21"]);
  expect(h.requests[0]!.req.messages[0].content).toContain("2026-12-23: Mended a net.");
  atTime(MON, () => life.onTick({}, h.hostWith({ "bk:a:2026-12-21": { text: '{"title": "Nets", "text": "A week of nets and snow.", "days": [{"day": "2026-12-24", "text": "The first snow."}]}' } })));
  const b = h.get("life/book/a.json");
  expect(b.through).toBe("2026-12-27");
  expect(b.chapters[0]).toMatchObject({ from: "2026-12-21", title: "Nets", days: [{ day: "2026-12-24", text: "The first snow." }] });
  // nothing more is due
  h.requests.length = 0;
  atTime(MON, () => life.onTick({}, h.hostWith()));
  expect(h.requests.filter((r) => r.key.startsWith("bk:"))).toEqual([]);
  // a result for a week the user has written by hand moves `through` but keeps the user's words
  const book = life.readBook(h.fs, "a");
  book.chapters[0].by = "you";
  book.chapters[0].text = "My words.";
  life.fileChapter(book, life.parseChapter('{"text": "The model again, longer than forty letters."}', { from: "2026-12-21", to: "2026-12-27" }), 5, true);
  expect(book.chapters[0].text).toBe("My words.");
});

test("a failed chapter waits half an hour", () => {
  const h = makeHost();
  settings(h);
  seedProfile(h, "a");
  h.put("life/diary/a.json", { entries: [entry("b", "2026-12-23", "Mended a net.")], mood: "", plan: "", lastDay: "2026-12-28" });
  atTime(MON, () => life.onTick({}, h.hostWith({ "bk:a:2026-12-21": { error: "boom" } })));
  expect(h.get("life/book/a.json").failedAt).toBeGreaterThan(0);
  atTime(MON + 60000, () => life.onTick({}, h.hostWith()));
  expect(h.requests.filter((r) => r.key.startsWith("bk:"))).toEqual([]);
});

test("diary lines that leave the diary before their week has a chapter wait in the book", () => {
  const h = makeHost();
  settings(h);
  seedProfile(h, "a");
  const entries = Array.from({ length: 21 }, (_, i) => entry("e" + i, "2026-12-2" + (i % 7), "Line " + i));
  h.put("life/diary/a.json", { entries, mood: "", plan: "", lastDay: "2026-12-27" });
  const r = life.handleRoute({ method: "PUT", path: "/life/diary/a/entry/new", body: { text: "One more." } }, h.hostWith());
  expect(r.status).toBe(200);
  expect(h.get("life/diary/a.json").entries.length).toBe(21);
  const b = life.readBook(h.fs, "a");
  expect(b.loose.map((e: { id: string }) => e.id)).toEqual(["e0"]);
  expect(life.weekEntries(life.readDiary(h.fs, "a"), b, "2026-12-14", "2026-12-20").some((e: { id: string }) => e.id === "e0")).toBe(true);
  // forgetting the diary forgets them too
  life.handleRoute({ method: "DELETE", path: "/life/diary/a" }, h.hostWith());
  expect(life.readBook(h.fs, "a").loose).toEqual([]);
});

test("the prompt reads the pinned and the newest chapters first, then older ones that share words with the talk, within the budget", () => {
  const ch = [chapter("2026-10-05", "The week the boat sank in the storm."), chapter("2026-11-02", "A week of bread.", { pinned: true }), chapter("2026-11-30", "Snow came."), chapter("2026-12-07", "A quiet week."), chapter("2026-12-14", "Nets and more nets.", { days: [{ day: "2026-12-15", text: "Found a stone." }] })];
  const all = life.bookPick(ch, 10000, "");
  expect(all.map((x: { c: { from: string } }) => x.c.from)).toEqual(["2026-10-05", "2026-11-02", "2026-11-30", "2026-12-07", "2026-12-14"]);
  // a small budget: pinned and the two newest
  const lines = (from: string) => life.chapterLines(ch.find((c) => c.from === from), true).join("\n").length + 1;
  const small = lines("2026-11-02") + lines("2026-12-14") + lines("2026-12-07");
  expect(life.bookPick(ch, small, "").map((x: { c: { from: string } }) => x.c.from)).toEqual(["2026-11-02", "2026-12-07", "2026-12-14"]);
  // a word of the talk brings the old storm back in place of the next newest
  const hinted = life.bookPick(ch, small + lines("2026-10-05"), "Do you remember the storm?");
  expect(hinted.map((x: { c: { from: string } }) => x.c.from)).toEqual(["2026-10-05", "2026-11-02", "2026-12-07", "2026-12-14"]);
  // a chapter that does not fit whole goes without its dated lines
  const short = life.chapterLines(ch[4], false).join("\n").length + 1;
  expect(life.bookPick([ch[4]], short, "")).toEqual([{ c: ch[4], full: false }]);
  expect(life.bookPick(ch, 0, "")).toEqual([]);
});

test("recentDays carries the book before the diary, by the surface's budget; off, life off or 0 reads nothing", () => {
  const h = makeHost();
  settings(h);
  seedProfile(h, "a");
  h.put("life/diary/a.json", { entries: [entry("c", "2026-12-28", "Today.")], mood: "", plan: "", lastDay: "2026-12-28" });
  h.put("life/book/a.json", { chapters: [chapter("2026-12-21", "A week of nets.")], through: "2026-12-27", loose: [] });
  const p = { id: "a" };
  const block = messenger.recentDays(h.fs, p, MON, { surface: "chat", hint: "" });
  expect(block.indexOf("A week of nets.")).toBeGreaterThan(-1);
  expect(block.indexOf("A week of nets.")).toBeLessThan(block.indexOf("Today."));
  expect(block).toContain("- 2026-12-21 to 2026-12-27: A week of nets.");
  settings(h, { bookForum: 0 });
  expect(forum.recentDays(h.fs, p, MON, { surface: "forum" })).not.toContain("nets");
  expect(forum.recentDays(h.fs, p, MON, { surface: "chat" })).toContain("nets");
  settings(h, { book: false });
  expect(messenger.recentDays(h.fs, p, MON)).not.toContain("nets");
  settings(h, { on: false });
  expect(messenger.recentDays(h.fs, p, MON)).toBe("");
  // a book with no diary is still told
  settings(h);
  h.put("life/diary/a.json", { entries: [], mood: "", plan: "", lastDay: "" });
  expect(messenger.recentDays(h.fs, p, MON)).toContain("nets");
});

test("the character's own thoughts on the week go with the full chapter, never with the short one; the view counts tokens", () => {
  const c = chapter("2026-12-21", "A week of nets.", { thought: "I liked it more than I thought.", days: [{ day: "2026-12-22", text: "A day." }] });
  const clean = life.cleanChapter(c);
  expect(life.chapterLines(clean, true).join("\n")).toContain("What you made of that week, inside: I liked it more than I thought.");
  expect(life.chapterLines(clean, false).join("\n")).not.toContain("liked");
  expect(life.bookTokens("abcdefg")).toBe(2);
  expect(life.bookTokens("абвг")).toBe(2);
  const h = makeHost();
  settings(h, { bookForum: 0 });
  seedProfile(h, "a");
  h.put("life/book/a.json", { chapters: [c], through: "2026-12-27", loose: [] });
  const v = life.handleRoute({ method: "GET", path: "/life/book/a" }, h.hostWith()).json.book;
  expect(v.chapters[0].tokens).toBe(life.bookTokens(life.chapterLines(clean, true).join("\n")));
  expect(v.reads.chat).toEqual({ weeks: 1, tokens: v.chapters[0].tokens });
  expect(v.reads.forum).toEqual({ weeks: 0, tokens: 0 });
  const ed = life.handleRoute({ method: "PUT", path: "/life/book/a/chapter/w20261221", body: { thought: "Mine now." } }, h.hostWith());
  expect(ed.json.chapter).toMatchObject({ thought: "Mine now.", by: "you" });
});

test("the diary's own prompt reads the book within its budget", () => {
  const u = life.dayUser({ schedule: always("online") }, { entries: [], mood: "", plan: "" }, { kind: { kind: "routine", line: "An ordinary day." } }, MON, 0, "Earlier weeks of your life: nets.");
  expect(u).toContain("Earlier weeks of your life: nets.");
});

test("routes: list, edit, pin (which keeps the model's mark), the user's own week, delete, forget", () => {
  const h = makeHost();
  settings(h);
  seedProfile(h, "a");
  h.put("life/book/a.json", { chapters: [chapter("2026-12-21", "A week of nets.")], through: "2026-12-27", loose: [] });
  const r = (method: string, p: string, body?: unknown) => life.handleRoute({ method, path: p, body }, h.hostWith());
  expect(r("GET", "/life/book/a").json.book.chapters.length).toBe(1);
  expect(r("GET", "/life/book/nobody").status).toBe(404);
  const pin = r("PUT", "/life/book/a/chapter/w20261221", { pinned: true });
  expect(pin.json.chapter).toMatchObject({ pinned: true, by: "model" });
  const ed = r("PUT", "/life/book/a/chapter/w20261221", { text: "My <b>words</b>.", days: [{ day: "2026-12-22", text: "A day." }, { day: "2027-01-05", text: "Not this week." }] });
  expect(ed.json.chapter).toMatchObject({ text: "My words .", by: "you", pinned: true, days: [{ day: "2026-12-22", text: "A day." }] });
  expect(r("PUT", "/life/book/a/chapter/new", { from: "2026-12-21", to: "2026-12-27", text: "Twice." }).status).toBe(409);
  const mine = r("PUT", "/life/book/a/chapter/new", { from: "2026-11-02", to: "2026-11-08", text: "A week I tell myself." });
  expect(mine.json.book.chapters.map((c: { from: string }) => c.from)).toEqual(["2026-12-21", "2026-11-02"]);
  expect(r("PUT", "/life/book/a/chapter/nope", { text: "x" }).status).toBe(404);
  expect(r("DELETE", "/life/book/a/chapter/w20261221").json.book.chapters.length).toBe(1);
  expect(r("DELETE", "/life/book/a").json.book.chapters).toEqual([]);
});

test("write now: the due week, else this week so far; with no lines it says so", () => {
  const h = makeHost();
  settings(h);
  seedProfile(h, "a");
  const now = Date.now();
  const today = life.localDay(now, 0);
  const host = h.hostWith();
  const empty = life.handleRoute({ method: "POST", path: "/life/book/a/write" }, host);
  expect(empty.json).toMatchObject({ ok: false, code: "empty" });
  h.put("life/diary/a.json", { entries: [entry("c", today, "Today.")], mood: "", plan: "", lastDay: today });
  const first = life.handleRoute({ method: "POST", path: "/life/book/a/write" }, host);
  expect(first.__llmPending).toBe(true);
  expect(first.stash).toMatchObject({ from: life.weekStart(today), to: today, done: false });
  const done = life.handleRoute({ method: "POST", path: "/life/book/a/write", stash: first.stash }, h.hostWith({ book: { text: '{"text": "This week so far: nets, snow and a long talk."}' } }));
  expect(done.json.ok).toBe(true);
  const b = life.readBook(h.fs, "a");
  expect(b.chapters[0]).toMatchObject({ from: life.weekStart(today), to: today });
  // this week is not finished: `through` does not move, so the weekly pass writes it again in full
  expect(b.through).toBe("");
});

test("settings: the book's switch and budgets are kept and bounded; Start over and deleting a profile take the book", () => {
  const s = profiles.mergeSettings(profiles.DEFAULT_SETTINGS, { life: { book: false, bookChat: 99999, bookForum: -5 } });
  expect(s.life).toMatchObject({ book: false, bookChat: 40000, bookForum: 0, bookDiary: 1200 });
  expect(profiles.RESET_PARTS.diaries).toContain("life/book");
});
