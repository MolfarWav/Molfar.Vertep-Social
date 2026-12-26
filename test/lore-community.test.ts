// Lore, build step 5: the forum, the clubs and the chatter read the world book, and only that: no character's own book, nothing marked private,
// an event only some characters saw only for those characters; their own ceilings in Settings > Lore.
import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const load = (n: string) => import(path.join(root, `plugins/${n}/plugin.js`));
const forum = await load("forum");
const clubs = await load("clubs");
const chatter = await load("chatter");
const lore = await load("lore");

const noon = Date.UTC(2026, 10, 10, 12, 0, 0);
const DAY = 24 * 3600 * 1000;
const always = Array.from({ length: 8 }, () => Array.from({ length: 7 }, () => "online"));
type E = Record<string, any>;

function memFs(files: Map<string, string>) {
  return {
    read: (p: string) => {
      if (!files.has(p)) throw new Error("ENOENT");
      return files.get(p)!;
    },
    write: (p: string, c: string) => void files.set(p, c),
    remove: (p: string) => void files.delete(p),
    list: (d: string) => {
      const o = [...files.keys()].filter((k) => k.startsWith(d + "/") && !k.slice(d.length + 1).includes("/")).map((k) => k.slice(d.length + 1));
      if (!o.length) throw new Error("ENOENT");
      return o.sort();
    },
  } as any;
}
const L = (id: string, extra: E = {}): E => ({ id, book: "world", title: "T " + id, text: "Text of " + id + ".", kind: "other", keys: [], always: false, place: [], district: [], by: "you", private: false, on: true, at: 1, ...extra });

/** The lore every test starts from: one public always-on entry and the three that must never reach these prompts. */
const ENTRIES = [
  L("pub", { always: true, text: "PUBFACT the gate is shut at ten." }),
  L("priv", { always: true, private: true, text: "SECRETWORLD hidden." }),
  L("own", { book: "anna", always: true, text: "ANNAOWN her own life." }),
  L("wit", { kind: "event", always: false, text: "BORISONLY a stranger came.", event: { from: noon - DAY, until: noon + DAY, state: "active", witnesses: ["boris"] } }),
];

function base(entries: E[], settings: E) {
  const files = new Map<string, string>();
  files.set("settings.json", JSON.stringify({ tzOffset: 0, models: { messenger: "prov/chat" }, ...settings }));
  files.set("lore/entries.json", JSON.stringify({ entries }));
  for (const [id, name] of [["anna", "Anna"], ["boris", "Boris"], ["clara", "Clara"]]) files.set(`profiles/${id}.json`, JSON.stringify({ id, name, hue: 100, about: "About " + name + ".", schedule: always, interests: ["tea", "books", "rivers"], voice: {}, forum: {} }));
  return files;
}
function host(files: Map<string, string>) {
  const requests: { key: string; req: any }[] = [];
  return { requests, host: { fs: memFs(files), llm: { results: {}, request: (key: string, req: any) => void requests.push({ key, req }) } } as any };
}
const at = <T,>(ms: number, fn: () => T): T => {
  const n = Date.now;
  const r = Math.random;
  Date.now = () => ms;
  Math.random = () => 0;
  try {
    return fn();
  } finally {
    Date.now = n;
    Math.random = r;
  }
};

// ---------- clubs ----------

const speaker = (id: string, name: string) => ({ id, name, about: "About " + name + ".", interests: [], voice: { text: "", emoji: 1 }, model: "", freq: 35 });
function clubPrompt(entries: E[], settings: E, who = "anna", messages: string[] = []) {
  const files = base(entries, { community: { clubs: true, clubsPerDay: 5, clubsMod: false }, ...settings });
  const h = host(files);
  const made = clubs.handleRoute({ method: "POST", path: "/clubs/club", body: { name: "Weavers", interest: "weaving", members: ["anna", "boris", "clara"] } }, h.host);
  const club = clubs.readClub(h.host.fs, made.json.club.id, noon, 0);
  club.messages = messages.map((text, i) => ({ id: "m" + i, by: "boris", at: noon + i, text }));
  const name = { anna: "Anna", boris: "Boris", clara: "Clara" }[who]!;
  return at(noon, () => clubs.buildRequest(h.host.fs, clubs.readSettings(h.host.fs), club, speaker(who, name)).systemPrompt as string);
}

test("a club message reads the public world book; not a private entry, not a character's own book, not an event others saw", () => {
  const sys = clubPrompt(ENTRIES, {});
  expect(sys).toContain("Facts about the world you live in");
  expect(sys).toContain("PUBFACT the gate is shut at ten.");
  for (const x of ["SECRETWORLD", "ANNAOWN", "BORISONLY"]) expect(sys, x).not.toContain(x);
});

test("an event only some characters saw is told to those characters, marked as happening now", () => {
  const sys = clubPrompt(ENTRIES, {}, "boris");
  expect(sys).toContain("T wit (happening now): BORISONLY a stranger came.");
  expect(sys).not.toContain("ANNAOWN");
});

test("keywords are looked for in the club's name, its interest and the last messages; the ceiling and the switch work", () => {
  const dragon = [L("d", { keys: ["dragon"], text: "DRAGONFACT old tale." })];
  expect(clubPrompt(dragon, {})).not.toContain("DRAGONFACT");
  expect(clubPrompt(dragon, {}, "anna", ["Did anyone see the dragon?"])).toContain("DRAGONFACT");
  expect(clubPrompt(ENTRIES, { lore: { clubs: 0 } })).not.toContain("Facts about the world");
  expect(clubPrompt(ENTRIES, { lore: { on: false } })).not.toContain("Facts about the world");
  // the clubs have a ceiling of their own: 40 characters admit the 33-character entry but not a second one
  const two = [L("a", { always: true, text: "A".repeat(40) }), L("b", { always: true, text: "B".repeat(40) })];
  const sys = clubPrompt(two, { lore: { clubs: 60 } });
  expect(sys).toContain("AAAA");
  expect(sys).not.toContain("BBBB");
});

// ---------- chatter ----------

function chatterPrompt(entries: E[], settings: E, first = "anna") {
  const files = base(entries, { community: { chats: true, chatsPerDay: 2 }, ...settings });
  const h = host(files);
  chatter.handleRoute({ method: "POST", path: "/chatter/pair", body: { a: "anna", b: "boris" } }, h.host);
  if (first === "boris") {
    const k = "chatter/anna__boris.json";
    const p = JSON.parse(files.get(k)!);
    p.messages = [{ id: "x", by: "anna", at: noon - 10 * 60000, text: "Hi" }];
    files.set(k, JSON.stringify(p));
  }
  at(noon, () => chatter.onTick({}, h.host));
  return h.requests[0] ? (h.requests[0].req.systemPrompt as string) : "";
}

test("characters writing to each other read the public world book, for the speaker's eyes only", () => {
  const a = chatterPrompt(ENTRIES, {});
  expect(a).toContain("PUBFACT");
  for (const x of ["SECRETWORLD", "ANNAOWN", "BORISONLY"]) expect(a, x).not.toContain(x);
  const b = chatterPrompt(ENTRIES, {}, "boris");
  expect(b).toContain("You are Boris");
  expect(b).toContain("BORISONLY");
  expect(chatterPrompt(ENTRIES, { lore: { chatter: 0 } })).not.toContain("PUBFACT");
});

// ---------- forum ----------

function forumRequests(entries: E[], settings: E, topicText = "Hello there") {
  const files = base(entries, { autonomous: true, activity: "moderate", postsPerDay: 30, postsPerAuthor: 6, newTopicShare: 100, quietFrom: "00:00", quietTo: "00:00", ...settings });
  files.set("forum/boards.json", JSON.stringify({ categories: [{ id: "c1", name: "General", boards: [{ id: "b1", name: "Guest", desc: "Hello" }] }] }));
  const p = JSON.parse(files.get("profiles/anna.json")!);
  files.set("profiles/anna.json", JSON.stringify({ ...p, forum: { rank: "Elder", signature: "s", frequency: 50, opensOwn: true, repliesYou: true, repliesOthers: true, favourites: [] }, createdAt: 1000, habits: [], voice: { text: "Quiet.", length: 0, emoji: 0, formality: 20, never: [] } }));
  files.delete("profiles/boris.json");
  files.delete("profiles/clara.json");
  const h = host(files);
  at(noon, () => forum.onTick({}, h.host));
  return h.requests;
}

test("a forum post reads the public world book, and the board's words find a keyword entry", () => {
  const reqs = forumRequests(ENTRIES, {});
  expect(reqs).toHaveLength(1);
  const sys = reqs[0]!.req.systemPrompt as string;
  expect(sys).toContain("You are Anna");
  expect(sys).toContain("PUBFACT the gate is shut at ten.");
  for (const x of ["SECRETWORLD", "ANNAOWN", "BORISONLY"]) expect(sys, x).not.toContain(x);
  // the board is "Guest", described "Hello": a keyword of the board's description is found
  expect(forumRequests([L("g", { keys: ["hello"], text: "HELLOFACT" })], {})[0]!.req.systemPrompt).toContain("HELLOFACT");
  expect(forumRequests(ENTRIES, { lore: { forum: 0 } })[0]!.req.systemPrompt).not.toContain("Facts about the world");
});

test("the Moderator's event reads the world book", () => {
  const run = (key: string) => {
    const files = base(ENTRIES, { autonomous: true, community: { events: "daily" }, quietFrom: "00:00", quietTo: "00:00", postsPerDay: 0 });
    files.set("forum/boards.json", JSON.stringify({ categories: [{ id: "c1", name: "General", boards: [{ id: "b1", name: "Guest", desc: "Hello" }] }] }));
    files.set("forum/events.json", JSON.stringify({ last: noon - 3 * DAY, kind: "", lastComment: noon, lastClose: noon, pendingAt: 0, failedAt: 0, lastChronicle: noon, chronicleTry: 0 }));
    const h = host(files);
    at(noon, () => forum.onTick({}, h.host));
    return h.requests.find((r) => r.key.startsWith(key));
  };
  const ev = run("ev:");
  expect(ev).toBeTruthy();
  expect(ev!.req.systemPrompt).toContain("PUBFACT the gate is shut at ten.");
  for (const x of ["SECRETWORLD", "ANNAOWN", "BORISONLY"]) expect(ev!.req.systemPrompt, x).not.toContain(x);
});

// ---------- the pinned copies ----------

const norm = (f: string) => fs.readFileSync(path.join(root, f), "utf8").replaceAll("\r\n", "\n");
const block = (f: string) => /\/\/ <lore-shared>[\s\S]*?\/\/ <\/lore-shared>/.exec(norm(f))?.[0];
const PLUGINS = ["lore", "scenes", "messenger", "forum", "clubs", "chatter"];

test("the shared reader is the same block in all six plugins, with no property escapes (the sandbox has none)", () => {
  for (const n of PLUGINS) {
    expect(block(`plugins/${n}/plugin.js`), n).toBe(block("plugins/lore/plugin.js"));
    expect(/\\p\{/.test(block(`plugins/${n}/plugin.js`)!), n).toBe(false);
  }
  expect(block("plugins/lore/plugin.js")).toContain("LORE_OPEN");
});

test("the helpers the block calls and the public reader are the same text in the forum, clubs and chatter", () => {
  const grab = (f: string, name: string) => new RegExp("^(?:export )?(?:const|function) " + name + "\\b[^\\n]*(?:\\n(?:  |\\}).*)*", "m").exec(norm(f))?.[0];
  for (const name of ["plain", "noControls", "readJson", "str", "isObj", "loreWorldFor"]) {
    for (const n of ["forum", "clubs", "chatter"]) {
      expect(grab(`plugins/${n}/plugin.js`, name), n + " " + name).toBeTruthy();
      expect(grab(`plugins/${n}/plugin.js`, name), n + " " + name).toBe(grab("plugins/forum/plugin.js", name));
    }
  }
  expect(grab("plugins/forum/plugin.js", "plain")).toBe(grab("plugins/lore/plugin.js", "plain"));
});

test("the page and the plugin agree on the new ceilings", async () => {
  const { LORE_DEFAULTS } = await import(path.join(root, "src/mock/settings.ts"));
  expect(LORE_DEFAULTS).toEqual(lore.loreSettings(memFsHost()));
});
function memFsHost() {
  return memFs(new Map());
}
