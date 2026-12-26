// Presets on the surfaces that reuse a slot (docs/PRESETS.md, step 6): the clubs and the characters' chats take the Messenger's preset, the journal
// and stories the Forum's. Classic is pinned to the prompts these plugins wrote by hand, and the requests take the preset the user chose.
import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { CHAT_CASES, CLUB_CASES, COMMENT_CASES, POST_CASES, STORY_CASES } from "./presets-side-cases";

const root = path.resolve(import.meta.dir, "..");
const load = (name: string) => import(path.join(root, `plugins/${name}/plugin.js`));
const presets = await load("presets");
const clubs = await load("clubs");
const chatter = await load("chatter");
const journal = await load("journal");
const stories = await load("stories");
const fixture: Record<string, Record<string, string>> = JSON.parse(fs.readFileSync(path.join(root, "test/fixtures/side-classic.json"), "utf8"));

const stock = (id: string) => presets.PRESET_STOCK.find((p: any) => p.id === id);
const active = (id: string, picks: Record<string, string> = {}) => ({ preset: stock(id), picks: presets.presetPicks(stock(id), picks) });
const mavka = { id: "mavka", name: "Mavka", about: "A forest spirit.", interests: ["reeds"], voice: { length: 1, emoji: 1 }, inner: { traits: { shyness: 90 }, wants: ["a quiet spring"] } };
const lis = { id: "lis", name: "Lisovyk" };
const others = [{ id: "lis", name: "Lisovyk", relation: "" }, { id: "domovyk", name: "Domovyk", relation: "You get on well with them." }];
const club = { name: "Reed club", interest: "reeds" };

function memFs(files = new Map<string, string>()) {
  return {
    files,
    read: (p: string) => {
      if (!files.has(p)) throw new Error("ENOENT");
      return files.get(p)!;
    },
    write: (p: string, c: string) => void files.set(p, c),
    remove: (p: string) => void files.delete(p),
    list: (d: string) => {
      const o = [...new Set([...files.keys()].filter((k) => k.startsWith(d + "/")).map((k) => k.slice(d.length + 1).split("/")[0]!))];
      if (!o.length) throw new Error("ENOENT");
      return o.sort();
    },
  } as any;
}

const builders: Record<string, { cases: any[]; plugin: any; classic: string; build: (c: any[], opts?: object) => string }> = {
  clubs: { cases: CLUB_CASES, plugin: clubs, classic: "classic-messenger", build: ([, me, c, o, opts], extra) => clubs.clubSystem(me, c, o, extra ? { ...opts, ...extra } : opts) },
  chatter: { cases: CHAT_CASES, plugin: chatter, classic: "classic-messenger", build: ([, me, other, rel, lore], extra) => chatter.chatSystem(me, other, rel, lore, extra) },
  post: { cases: POST_CASES, plugin: journal, classic: "classic-forum", build: ([, p, pictures], extra) => journal.postSystem(p, pictures, extra) },
  comment: { cases: COMMENT_CASES, plugin: journal, classic: "classic-forum", build: ([, p, owner, owed], extra) => journal.commentSystem(p, owner, owed, extra) },
  story: { cases: STORY_CASES, plugin: stories, classic: "classic-forum", build: ([, p], extra) => stories.storySystem(p, extra) },
};

test("Classic renders what these surfaces wrote by hand, byte for byte", () => {
  for (const [surface, b] of Object.entries(builders)) {
    expect(Object.keys(fixture[surface]!)).toEqual(b.cases.map((c) => c[0]));
    expect(b.plugin.PRESET_CLASSIC).toEqual(stock(b.classic));
    for (const c of b.cases) {
      expect([surface, c[0], b.build(c)]).toEqual([surface, c[0], fixture[surface]![c[0]]!]);
      expect([surface, c[0], b.build(c, { preset: active(b.classic) })]).toEqual([surface, c[0], fixture[surface]![c[0]]!]);
    }
  }
});

test("Soul: Messenger in a club and between two characters", () => {
  const group = clubs.clubSystem(mavka, club, others, { preset: active("soul-messenger"), userName: "Ann", userFacts: ["Ann bakes."], mood: true, level: "warm" });
  expect(group).toContain("I am Mavka.");
  expect(group).toContain("into the group chat of a club");
  expect(group).toContain('This is the group chat of a club, "Reed club", about reeds. The others in it are Lisovyk, Domovyk.');
  expect(group).toContain("Ann is a real person who has joined the club");
  expect(group).toContain("- Ann bakes.");
  expect(group).toContain("Who you are inside (temperament: shy)");
  expect(group).toContain("One to three sentences.");
  expect(group).toContain("Keep anything romantic between you gentle");
  expect(group).toContain("this chat is a part of my day");
  expect(group).not.toContain("{{");
  expect(group).not.toContain("the forum");
  expect(group).not.toContain("this person I do not know");
  const tail = group.slice(group.indexOf("Write in the language of the chat so far"));
  expect(tail).toContain("Do not invent big events.\nYour picture shows your mood.");
  expect(tail).toContain("out of character");

  const two = chatter.chatSystem(mavka, lis, "You get on well with them.", "", { preset: active("soul-messenger", { size: "longer" }) });
  expect(two).toContain("I am writing to Lisovyk, another person I know.");
  expect(two).toContain("This is a private chat with Lisovyk, someone I know.");
  expect(two).toContain("You get on well with them.");
  expect(two).toContain("Two to four sentences.");
  expect(two).not.toContain("{{");
  expect(two.endsWith("Do not invent big events.")).toBe(true);
});

test("Soul: Forum in the journal and in a story keeps the shape of the answer", () => {
  const post = journal.postSystem(mavka, true, { preset: active("soul-forum") });
  expect(post).toContain("right now I am writing a post in my own journal");
  expect(post).toContain("This is my own journal");
  expect(post).toContain("Two to five sentences, at most 700 characters.");
  expect(post).toContain("write only the journal post");
  expect(post).toContain("my journal is a part of my day");
  expect(post).toContain("Say something true to the diary lines below");
  expect(post.endsWith('"for": "everyone", "picture": ""}')).toBe(true);
  const comment = journal.commentSystem(mavka, "Lisovyk", false, { preset: active("soul-forum") });
  expect(comment).toContain("a comment under a post in the journal of Lisovyk");
  expect(comment).toContain("A comment is short and direct");
  expect(comment).toContain("at most 280 characters");
  const owed = journal.commentSystem(mavka, "Mavka", true, { preset: active("soul-forum") });
  expect(owed).toContain("a comment under a post in my own journal");
  expect(owed.endsWith("reply to them.")).toBe(true);
  const story = stories.storySystem(mavka, { preset: active("soul-forum") });
  expect(story).toContain("This is a story: one short line with a picture");
  expect(story).toContain("write only the story");
  expect(story.endsWith('no names"}')).toBe(true);
  for (const text of [post, comment, owed, story]) {
    expect(text).not.toContain("{{");
    expect(text).not.toContain("this chat");
    expect(text).not.toContain("This is a public forum");
  }
});

test("a preset of your own that places nothing still gets the rules, the ceiling and the shape", () => {
  const empty = { preset: { id: "u-x", kind: "messenger", sections: [{ id: "a", on: true, text: "Be {{char}}.", when: "" }], variables: [] }, picks: {} };
  const group = clubs.clubSystem(mavka, club, others, { preset: empty, level: "none" }).split("\n");
  expect(group[0]).toBe("Be Mavka.");
  expect(group[1]).toContain("nothing romantic between the members");
  expect(group[2]).toContain("Write in the language of the chat so far");
  expect(chatter.chatSystem(mavka, lis, "", "", { preset: empty })).toBe("Be Mavka.\nWrite in the language of the chat so far; when there is none, in the language of your description above. Do not invent big events.");
  expect(stories.storySystem(mavka, { preset: empty })).toContain("Answer with JSON only");
});

const always = Array.from({ length: 8 }, () => Array.from({ length: 7 }, () => "online"));
const noon = Date.UTC(2026, 10, 10, 12, 0, 0);
const at = <T,>(fn: () => T): T => {
  const n = Date.now;
  const r = Math.random;
  Date.now = () => noon;
  Math.random = () => 0;
  try {
    return fn();
  } finally {
    Date.now = n;
    Math.random = r;
  }
};

/** A town with two characters, the stock preset files written, and the model calls collected. */
function world() {
  const f = memFs();
  f.write("settings.json", JSON.stringify({ tzOffset: 0, community: { chats: true, chatsPerDay: 3, journalPosts: true, journalPerDay: 1, stories: true, storiesPerDay: 1 }, images: { on: true } }));
  for (const [id, name] of [["mavka", "Mavka"], ["lis", "Lisovyk"]] as const) f.write(`profiles/${id}.json`, JSON.stringify({ ...mavka, id, name, hue: 100, schedule: always }));
  f.write("life/diary/mavka.json", JSON.stringify({ entries: [{ id: "e1", at: noon - 3600000, day: "2026-11-10", text: "Mended the net by the reeds.", by: "model" }] }));
  presets.onTick({}, { fs: f });
  const requests: { key: string; req: any }[] = [];
  let results: Record<string, unknown> = {};
  const host: any = { fs: f, llm: { get results() { return results; }, request: (key: string, req: any) => void requests.push({ key, req }) } };
  const choose = (kind: string, id: string) => presets.handleRoute({ method: "POST", path: "/presets/active", body: { kind, id } }, { fs: f });
  const picks = (id: string, v: Record<string, string>) => presets.handleRoute({ method: "POST", path: "/presets/picks", body: { id, picks: v } }, { fs: f });
  const ask = (plugin: any) => {
    requests.length = 0;
    results = {};
    at(() => plugin.onTick({}, host));
    return requests[0]?.req;
  };
  return { f, host, requests, choose, picks, ask, answer: (plugin: any, key: string, text: string) => { results = { [key]: { text } }; at(() => plugin.onTick({}, host)); } };
}

test("a request between two characters takes the Messenger's preset, and a hidden plan is never filed", () => {
  const w = world();
  chatter.handleRoute({ method: "POST", path: "/chatter/pair", body: { a: "lis", b: "mavka" } }, w.host);
  w.picks("soul-messenger", { plan: "big" });
  const req = w.ask(chatter);
  expect(req.systemPrompt).toContain("This is a private chat with");
  expect(req.systemPrompt).toContain("hidden <plan> block");
  const key = w.requests[0]!.key;
  w.answer(chatter, key, "<plan>I am tired.</plan>Evening by the reeds.");
  expect(JSON.parse(w.f.read("chatter/lis__mavka.json")).messages.map((m: any) => m.text)).toEqual(["Evening by the reeds."]);

  const classic = world();
  chatter.handleRoute({ method: "POST", path: "/chatter/pair", body: { a: "lis", b: "mavka" } }, classic.host);
  classic.choose("messenger", "classic-messenger");
  expect(classic.ask(chatter).systemPrompt).toContain("Write one chat message: plain text");
});

test("a journal post and a story take the Forum's preset", () => {
  const w = world();
  expect(w.ask(journal).systemPrompt).toContain("This is my own journal");
  w.answer(journal, w.requests[0]!.key, '<plan>{maybe}</plan>{"title": "Nets", "text": "Mended it.", "for": "everyone"}');
  expect(JSON.parse(w.f.read("journal/mavka.json")).posts[0]).toMatchObject({ title: "Nets", text: "Mended it." });
  expect(stories.parseJsonReply('<plan>a {b}</plan>{"caption": "Reeds"}')).toEqual({ caption: "Reeds" });

  const s = world();
  expect(s.ask(stories).systemPrompt).toContain("This is a story");

  const classic = world();
  classic.choose("forum", "classic-forum");
  expect(classic.ask(journal).systemPrompt).toContain("You are Mavka, a character. You are writing a post in your own journal");
  const cs = world();
  cs.choose("forum", "classic-forum");
  expect(cs.ask(stories).systemPrompt).toContain("You are posting a story");
});

test("a club request takes the Messenger's preset", () => {
  const w = world();
  w.f.write("profiles/dora.json", JSON.stringify({ ...mavka, id: "dora", name: "Dora", schedule: always }));
  const c = { name: "Reed club", interest: "reeds", members: ["mavka", "lis", "dora"], messages: [], answered: 0 };
  const speaker = { ...mavka, model: "" };
  const settings = clubs.readSettings(w.f);
  expect(clubs.buildRequest(w.f, settings, c, speaker).systemPrompt).toContain("This is the group chat of a club");
  w.choose("messenger", "classic-messenger");
  expect(clubs.buildRequest(w.f, settings, c, speaker).systemPrompt).toContain('You are Mavka, a character, in a group chat called "Reed club" about reeds.');
});
