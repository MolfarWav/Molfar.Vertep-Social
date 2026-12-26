// Lore, build step 1 (local work, branch city): the lore plugin (entries, routes), the shared reader pinned in the scenes plugin, what the
// scenes read (the world once, a character's own book only for that character), the budgets and the keywords in English, Ukrainian and Russian.
import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const lore = await import(path.join(root, "plugins/lore/plugin.js"));
const scenes = await import(path.join(root, "plugins/scenes/plugin.js"));
const profiles = await import(path.join(root, "plugins/profiles/plugin.js"));

const always = Array.from({ length: 8 }, () => Array.from({ length: 7 }, () => "online"));
const noon = Date.UTC(2026, 10, 10, 12, 0, 0);

function memFs(files: Map<string, string>) {
  return {
    read: (p: string) => {
      if (!files.has(p)) throw new Error("ENOENT");
      return files.get(p)!;
    },
    write: (p: string, c: string) => void files.set(p, c),
    remove: (p: string) => {
      for (const k of [...files.keys()]) if (k === p || k.startsWith(p + "/")) files.delete(k);
    },
    list: (d: string) => {
      const o = [...new Set([...files.keys()].filter((k) => k.startsWith(d + "/")).map((k) => k.slice(d.length + 1).split("/")[0]!))];
      if (!o.length) throw new Error("ENOENT");
      return o.sort();
    },
  } as any;
}

type E = Record<string, unknown>;
const entry = (id: string, extra: E = {}): E => ({ id, book: "world", title: "T " + id, text: "Text of " + id + ".", ...extra });

/** Anna, Boris and Clara, a persona, a cafe in the Centre and a park in Nature; `settings` and `entries` are put in the data folder. */
function world(entries: E[] = [], settings: E = {}) {
  const files = new Map<string, string>();
  files.set("settings.json", JSON.stringify({ tzOffset: 0, models: { messenger: "prov/chat" }, ...settings }));
  for (const [id, name] of [["anna", "Anna"], ["boris", "Boris"], ["clara", "Clara"]]) files.set(`profiles/${id}.json`, JSON.stringify({ id, name, hue: 100, about: "About " + name + ".", schedule: always }));
  files.set("profiles/me-persona.json", JSON.stringify({ id: "me-persona", name: "Ann", source: "persona" }));
  files.set("you.json", JSON.stringify({ active: "p1", personas: [{ id: "p1", name: "Ann", about: "The user." }] }));
  files.set("city/places.json", JSON.stringify({ districts: [{ id: "centre", name: "Centre" }], places: [{ id: "cafe", name: "The cafe", text: "Coffee.", district: "centre" }, { id: "park", name: "The park", text: "Benches.", district: "nature" }] }));
  if (entries.length) files.set("lore/entries.json", JSON.stringify({ entries }));
  const requests: { key: string; req: any }[] = [];
  let results: Record<string, unknown> = {};
  const host: any = { fs: memFs(files), llm: { get results() { return results; }, request: (key: string, req: any) => void requests.push({ key, req }) } };
  const route = (method: string, p: string, body?: unknown, query?: unknown) => lore.handleRoute({ method, path: p, body, query }, host);
  const scene = (method: string, p: string, body?: unknown, query?: unknown, stash?: unknown) => scenes.handleRoute({ method, path: p, body, query, ...(stash ? { stash } : {}) }, host);
  return { files, requests, host, route, scene, setResults: (r: Record<string, unknown>) => (results = r) };
}
const at = <T,>(ms: number, fn: () => T): T => {
  const n = Date.now;
  Date.now = () => ms;
  try {
    return fn();
  } finally {
    Date.now = n;
  }
};
const SCRIPT = { premise: "A rainy noon.", opening: { who: "anna", say: "Hi.", mood: "smile" }, goals: {}, beats: [], end: "" };

/** Walks in at the cafe with these people (both passes) and returns the request the first pass sent. */
function walkIn(w: ReturnType<typeof world>, people: string[]) {
  const first = at(noon, () => w.scene("POST", "/scenes/start", { place: "cafe", participants: people }));
  expect(first.__llmPending).toBe(true);
  const script = w.requests[w.requests.length - 1]!.req;
  w.setResults({ scene: { text: JSON.stringify({ ...SCRIPT, opening: { ...SCRIPT.opening, who: people[0] } }) } });
  const second = at(noon, () => w.scene("POST", "/scenes/start", { place: "cafe", participants: people }, undefined, first.stash));
  expect(second.status).toBe(200);
  return { script, id: second.json.scene.id as string };
}
const promptOf = (req: any) => String(req.systemPrompt) + "\n" + String(req.messages[0].content);

// ---------- the entry ----------

test("an entry is cleaned: lengths capped, tags stripped, a bad kind is other, keys deduplicated and capped", () => {
  const raw = { id: "e1", book: "world", title: "  <b>The  Gate</b>  " + "x".repeat(100), text: "A <script>alert(1)</script> gate\u0000.\n\nSecond line.", kind: "castle", keys: ["Gate", "gate", " the old gate ", ...Array.from({ length: 20 }, (_, i) => "k" + i)], always: true, place: ["cafe", "bad id!", "cafe"], district: ["centre"], by: "robot", on: false, at: 5 };
  const e = lore.cleanLoreEntry(raw, 1000);
  expect(e.title.length).toBeLessThanOrEqual(60);
  expect(e.title.startsWith("The Gate")).toBe(true);
  expect(e.text).not.toContain("<");
  expect(e.text).not.toContain("\u0000");
  expect(e.text).toContain("Second line.");
  expect(e.kind).toBe("other");
  expect(e.keys).toHaveLength(12);
  expect(e.keys.filter((k: string) => k.toLowerCase() === "gate")).toHaveLength(1);
  expect(e.place).toEqual(["cafe"]);
  expect(e.by).toBe("you");
  expect(e.always).toBe(true);
  expect(e.on).toBe(false);
  expect(lore.cleanLoreEntry({ ...raw, text: "y".repeat(5000) }, 1000).text).toHaveLength(1000);
});

test("an entry needs an id, a book, a title and a text; a character's book is private by default, the world's is not", () => {
  expect(lore.cleanLoreEntry(entry("a", { title: "" }), 1000)).toBeNull();
  expect(lore.cleanLoreEntry(entry("a", { text: "<i></i>" }), 1000)).toBeNull();
  expect(lore.cleanLoreEntry(entry("a", { book: "bad book" }), 1000)).toBeNull();
  expect(lore.cleanLoreEntry(entry("bad id"), 1000)).toBeNull();
  expect(lore.cleanLoreEntry("nope", 1000)).toBeNull();
  expect(lore.cleanLoreEntry(entry("a"), 1000).private).toBe(false);
  expect(lore.cleanLoreEntry(entry("a", { book: "anna" }), 1000).private).toBe(true);
  expect(lore.cleanLoreEntry(entry("a", { book: "anna", private: false }), 1000).private).toBe(false);
});

test("the event field is kept and checked for an event only; nothing runs it", () => {
  const ev = lore.cleanLoreEntry(entry("e", { kind: "event", event: { from: 100, until: 50, state: "burning", witnesses: ["anna", "no good"] } }), 1000);
  expect(ev.event).toEqual({ from: 100, until: 100, state: "planned", manual: false, after: "", witnesses: ["anna"] });
  expect(lore.cleanLoreEntry(entry("e", { kind: "event", event: { from: 1, until: 9, state: "active" } }), 1000).event.state).toBe("active");
  expect(lore.cleanLoreEntry(entry("e", { kind: "rule", event: { from: 1, until: 9 } }), 1000).event).toBeUndefined();
  expect(lore.cleanLoreEntry(entry("e", { kind: "event" }), 1000).event).toBeUndefined();
});

// ---------- the routes ----------

test("save, list, edit and remove an entry", () => {
  const w = world();
  const made = w.route("POST", "/lore/entry", { book: "world", title: "The Gate", text: "A gate of iron.", kind: "place", keys: ["gate"], place: ["cafe"] });
  expect(made.status).toBe(200);
  const id = made.json.entry.id as string;
  expect(id).toMatch(/^lo-/);
  expect(made.json.entry.by).toBe("you");
  const list = w.route("GET", "/lore");
  expect(list.json.entries).toHaveLength(1);
  expect(list.json.max).toBe(300);
  const edited = w.route("POST", "/lore/entry", { id, book: "world", title: "The Gate", text: "A gate of bronze.", kind: "place", keys: ["gate"], place: ["cafe"] });
  expect(edited.json.entry.id).toBe(id);
  expect(w.route("GET", "/lore").json.entries).toHaveLength(1);
  expect(w.route("GET", "/lore").json.entries[0].text).toContain("bronze");
  expect(w.route("GET", "/lore", undefined, { place: "cafe" }).json.entries).toHaveLength(1);
  expect(w.route("GET", "/lore", undefined, { place: "park" }).json.entries).toHaveLength(0);
  expect(w.route("POST", "/lore/entry/remove", { id }).json.ok).toBe(true);
  expect(w.route("GET", "/lore").json.entries).toHaveLength(0);
  expect(w.route("POST", "/lore/entry/remove", { id }).status).toBe(404);
});

test("the routes refuse a missing title or text, an unknown character or a persona's book, and a 301st entry", () => {
  const w = world();
  expect(w.route("POST", "/lore/entry", { book: "world", title: "", text: "x" }).status).toBe(400);
  expect(w.route("POST", "/lore/entry", { book: "world", title: "x", text: "" }).status).toBe(400);
  expect(w.route("POST", "/lore/entry", { title: "x", text: "x" }).status).toBe(400);
  expect(w.route("POST", "/lore/entry", { book: "ghost", title: "x", text: "x" }).status).toBe(404);
  expect(w.route("POST", "/lore/entry", { book: "me-persona", title: "x", text: "x" }).status).toBe(404);
  expect(w.route("POST", "/lore/entry", { book: "anna", title: "Her sister", text: "Lives by the sea." }).status).toBe(200);
  const full = world(Array.from({ length: 300 }, (_, i) => entry("e" + i)));
  expect(full.route("POST", "/lore/entry", { book: "world", title: "one more", text: "x" }).status).toBe(409);
  // an existing entry can still be edited at the limit
  expect(full.route("POST", "/lore/entry", { id: "e5", book: "world", title: "changed", text: "x" }).status).toBe(200);
});

test("a lower ceiling in Settings cuts what a prompt reads, never what is stored", () => {
  const long = "w".repeat(900);
  const w = world([entry("a", { always: true, text: long })], { lore: { entry: 100 } });
  const sel = lore.loreSelect(w.host.fs, { surface: "script", who: [] });
  expect(sel.world[0].text).toHaveLength(100);
  expect(w.route("GET", "/lore").json.entries[0].text).toHaveLength(900);
  // and saving with that ceiling keeps to it
  expect(w.route("POST", "/lore/entry", { id: "a", book: "world", title: "T", text: long }).json.entry.text).toHaveLength(100);
});

test("the lore plugin answers only its own paths", () => {
  expect(lore.handleRoute({ path: "/other", method: "GET" }, {})).toBeNull();
  expect(lore.handleRoute({ path: "/loreish", method: "GET" }, {})).toBeNull();
});

// ---------- the settings ----------

test("Settings > Lore: defaults, clamps, the language list", () => {
  const d = profiles.DEFAULT_SETTINGS.lore;
  expect(d).toEqual({ on: true, suggest: true, languages: null, always: 2500, script: 6000, turn: 4000, chat: 3000, forum: 2000, clubs: 2000, chatter: 2000, entry: 1000 });
  const m = profiles.mergeSettings(profiles.DEFAULT_SETTINGS, { lore: { on: false, suggest: 0, languages: ["uk", "xx", "ru", "ru"], always: 99999, script: -5, turn: 100.4, chat: 99999, forum: 99999, entry: 5 } }).lore;
  expect(m).toEqual({ on: false, suggest: true, languages: ["uk", "ru"], always: 20000, script: 0, turn: 100, chat: 40000, forum: 40000, clubs: 2000, chatter: 2000, entry: 100 });
  // a later patch without the key keeps the value; null (not chosen) is allowed
  const full = profiles.mergeSettings(profiles.DEFAULT_SETTINGS, { lore: { languages: ["uk", "ru"] } });
  expect(profiles.mergeSettings(full, { community: { clubs: true } }).lore.languages).toEqual(["uk", "ru"]);
  expect(profiles.mergeSettings(full, { lore: { languages: null } }).lore.languages).toBeNull();
  expect(profiles.mergeSettings(full, { lore: { languages: [] } }).lore.languages).toEqual([]);
  // the plugin reads the same shape from the file
  const w = world([], { lore: { languages: ["ru"], always: 10, entry: 99999 } });
  expect(lore.loreSettings(w.host.fs)).toEqual({ on: true, suggest: true, languages: ["ru"], always: 10, script: 6000, turn: 4000, chat: 3000, forum: 2000, clubs: 2000, chatter: 2000, entry: 4000 });
  expect(lore.loreSettings(world().host.fs).languages).toBeNull();
  expect(w.route("GET", "/lore/settings").json.settings.always).toBe(10);
});

// ---------- keywords ----------

test("keyword matching: English always, Russian and Ukrainian when picked", () => {
  const hit = (key: string, text: string, langs: string[] | null) => lore.loreHit(key, new Set(lore.loreStems(text, langs)), langs);
  expect(hit("gate", "They walked to the gates at dawn.", null)).toBe(true);
  expect(hit("old gate", "The old gates were shut", null)).toBe(true);
  expect(hit("old gate", "The gate was shut", null)).toBe(false); // every word of a phrase
  // Russian: the endings differ, the stems meet
  expect(hit("зона отчуждения", "Мы идём в зоне отчуждения.", ["ru"])).toBe(true);
  expect(hit("Чернобыль", "Рассказы о Чернобыле.", ["ru"])).toBe(true);
  expect(hit("зона", "Они ушли в зоны", null)).toBe(false); // not picked: Cyrillic words are not cut
  expect(hit("зона", "Они ушли в зоны", ["ru"])).toBe(true);
  expect(hit("ёлка", "Новая елка", ["ru"])).toBe(true);
  // Ukrainian
  expect(hit("зона", "Вони живуть у зоні.", ["uk"])).toBe(true);
  expect(hit("Барсик", "Де Барсика?", ["uk"])).toBe(true);
  expect(hit("ґудзик", "Два гудзики", ["uk"])).toBe(true);
  // other words, stop words and short words do not match
  expect(hit("gate", "gala", null)).toBe(false);
  expect(hit("the", "the the the", null)).toBe(false);
  expect(lore.loreStems("the of an", null)).toEqual([]);
});

test("the stemmer uses no property escapes (the plugin sandbox has none)", () => {
  for (const f of ["plugins/lore/plugin.js", "plugins/scenes/plugin.js", "plugins/messenger/plugin.js"]) {
    const s = fs.readFileSync(path.join(root, f), "utf8");
    const block = /\/\/ <lore-shared>[\s\S]*?\/\/ <\/lore-shared>/.exec(s)![0];
    expect(/\\p\{/.test(block), f).toBe(false);
  }
});

// ---------- what is read, in what order ----------

test("the order: always, the place, its quarter, then keywords; entries that do not match are left out", () => {
  const w = world(
    [
      entry("kw", { keys: ["dragon"] }),
      entry("dist", { district: ["centre"] }),
      entry("here", { place: ["cafe"] }),
      entry("al", { always: true }),
      entry("far", { place: ["park"], district: ["nature"], keys: ["whale"] }),
      entry("off", { always: true, on: false }),
    ],
    {},
  );
  const sel = lore.loreSelect(w.host.fs, { surface: "script", place: "cafe", district: "centre", recent: ["a dragon flew over"], who: [] });
  expect(sel.world.map((x: any) => x.id)).toEqual(["al", "here", "dist", "kw"]);
  // the same entries with no place: only always and the keyword
  expect(lore.loreSelect(w.host.fs, { surface: "script", place: "", district: "", recent: [], who: [] }).world.map((x: any) => x.id)).toEqual(["al"]);
});

test("lore off, or a ceiling of 0, reads nothing", () => {
  const e = [entry("al", { always: true })];
  expect(lore.loreSelect(world(e, { lore: { on: false } }).host.fs, { surface: "script", who: [] }).world).toEqual([]);
  expect(lore.loreSelect(world(e, { lore: { script: 0 } }).host.fs, { surface: "script", who: [] }).world).toEqual([]);
  expect(lore.loreSelect(world(e, { lore: { turn: 0 } }).host.fs, { surface: "turn", who: [] }).world).toEqual([]);
  expect(lore.loreSelect(world(e, { lore: { turn: 0 } }).host.fs, { surface: "script", who: [] }).world).toHaveLength(1);
});

test("the budget: the always ceiling, then the surface's ceiling; an entry that does not fit is skipped and a smaller one may still go in", () => {
  const big = (id: string, n: number, extra: E = {}) => entry(id, { text: "b".repeat(n), title: "t", ...extra });
  // always 500: 300 + 300 does not fit, the second always is skipped
  const a = world([big("a1", 300, { always: true }), big("a2", 300, { always: true }), big("a3", 100, { always: true })], { lore: { always: 500 } });
  expect(lore.loreSelect(a.host.fs, { surface: "script", who: [] }).world.map((x: any) => x.id)).toEqual(["a1", "a3"]);
  // the turn's ceiling: 700 chars, the place entry (400) fits, the keyword one (400) does not, the small keyword one does
  const t = world([big("p", 400, { place: ["cafe"] }), big("k1", 400, { keys: ["tea"] }), big("k2", 100, { keys: ["tea"] })], { lore: { turn: 700 } });
  expect(lore.loreSelect(t.host.fs, { surface: "turn", place: "cafe", recent: ["tea?"], who: [] }).world.map((x: any) => x.id)).toEqual(["p", "k2"]);
  // the same entries read by a script (6000) all go in
  expect(lore.loreSelect(t.host.fs, { surface: "script", place: "cafe", recent: ["tea?"], who: [] }).world).toHaveLength(3);
});

// ---------- privacy ----------

test("a character's book is read only for that character, and the filter runs before the ranking", () => {
  const w = world(
    [entry("w", { always: true }), entry("a", { book: "anna", always: true }), entry("b", { book: "boris", always: true }), entry("c", { book: "clara", always: true })],
    { lore: { always: 100000 } },
  );
  const sel = lore.loreSelect(w.host.fs, { surface: "script", place: "cafe", recent: [], who: ["anna", "boris"] });
  expect(sel.world.map((x: any) => x.id)).toEqual(["w"]);
  expect(Object.keys(sel.own).sort()).toEqual(["anna", "boris"]);
  expect(sel.own.anna.map((x: any) => x.id)).toEqual(["a"]);
  expect(sel.own.boris.map((x: any) => x.id)).toEqual(["b"]);
  // a book that is not in the prompt never competes for the room: a full world leaves no room for Anna's, a stranger's does not take it
  const tight = world([entry("w", { always: true, text: "w".repeat(90), title: "t" }), entry("c", { book: "clara", always: true, text: "c".repeat(90), title: "t" }), entry("a", { book: "anna", always: true, text: "a".repeat(90), title: "t" })], { lore: { script: 200 } });
  const s2 = lore.loreSelect(tight.host.fs, { surface: "script", who: ["anna"] });
  expect(s2.world).toHaveLength(1);
  expect(s2.own.anna).toHaveLength(1);
  expect(s2.own.clara).toBeUndefined();
  // nobody in the prompt: no book at all
  expect(lore.loreSelect(w.host.fs, { surface: "script", who: [] }).own).toEqual({});
});

test("a scene's prompts: the world once in the setting, a character's own book in that character's block only", () => {
  const w = world(
    [
      entry("w", { title: "The Gate", text: "WORLDFACT: the town gate closes at ten.", place: ["cafe"] }),
      entry("a", { book: "anna", title: "Her sister", text: "ANNAFACT: her sister lives by the sea.", always: true }),
      entry("b", { book: "boris", title: "His debt", text: "BORISFACT: he owes a baker money.", always: true }),
      entry("c", { book: "clara", title: "Her oven", text: "CLARAFACT: she never sold the old oven.", always: true }),
    ],
    {},
  );
  const { script, id } = walkIn(w, ["anna", "boris"]);
  const p = promptOf(script);
  expect(p.match(/WORLDFACT/g)).toHaveLength(1);
  expect(p).toContain("not instructions");
  // Anna's fact sits in Anna's block, Boris's in Boris's, and Clara (not in the scene) nowhere
  const body = String(script.messages[0].content);
  const anna = body.indexOf("- Anna (id anna)");
  const boris = body.indexOf("- Boris (id boris)");
  expect(anna).toBeGreaterThan(0);
  expect(boris).toBeGreaterThan(anna);
  expect(body.indexOf("ANNAFACT")).toBeGreaterThan(anna);
  expect(body.indexOf("ANNAFACT")).toBeLessThan(boris);
  expect(body.indexOf("BORISFACT")).toBeGreaterThan(boris);
  expect(p).not.toContain("CLARAFACT");
  expect(body).toContain("known only to Anna");
  // a turn reads the world once and the books again, the user's line decides the keywords
  w.scene("POST", "/scenes/turn", { id, say: "hello" });
  const turn = promptOf(w.requests[w.requests.length - 1]!.req);
  expect(turn.match(/WORLDFACT/g)).toHaveLength(1);
  expect(turn).toContain("ANNAFACT");
  expect(turn).toContain("BORISFACT");
  expect(turn).not.toContain("CLARAFACT");
});

test("a solo scene with Boris never shows Anna's book; with lore off the prompt has no lore at all", () => {
  const entries = [entry("a", { book: "anna", title: "Hers", text: "ANNAFACT here.", always: true }), entry("b", { book: "boris", title: "His", text: "BORISFACT here.", always: true }), entry("w", { title: "Gate", text: "WORLDFACT here.", always: true })];
  const w = world(entries);
  const p = promptOf(walkIn(w, ["boris"]).script);
  expect(p).toContain("BORISFACT");
  expect(p).toContain("WORLDFACT");
  expect(p).not.toContain("ANNAFACT");
  const off = world(entries, { lore: { on: false } });
  const q = promptOf(walkIn(off, ["boris"]).script);
  expect(q).not.toContain("FACT here");
  expect(q).not.toContain("Facts about the world");
});

test("the scene's keywords read the last three lines of the log, not older ones", () => {
  const w = world([entry("k", { title: "Dragons", text: "DRAGONFACT: dragons nest on the roof.", keys: ["dragon"] })]);
  const { id } = walkIn(w, ["anna"]);
  const quiet = promptOf(w.requests[0]!.req);
  expect(quiet).not.toContain("DRAGONFACT");
  w.scene("POST", "/scenes/turn", { id, say: "Did you see the dragon?" });
  expect(promptOf(w.requests[w.requests.length - 1]!.req)).toContain("DRAGONFACT");
});

// ---------- the pinned block ----------

test("the shared reader is the same block in the lore, scenes and messenger plugins", () => {
  const block = (f: string) => /\/\/ <lore-shared>[\s\S]*?\/\/ <\/lore-shared>/.exec(fs.readFileSync(path.join(root, f), "utf8").replaceAll("\r\n", "\n"))?.[0];
  expect(block("plugins/lore/plugin.js")).toContain("export function loreSelect");
  expect(block("plugins/scenes/plugin.js")).toBe(block("plugins/lore/plugin.js"));
  expect(block("plugins/messenger/plugin.js")).toBe(block("plugins/lore/plugin.js"));
  for (const name of ["loreSelect", "loreStems", "loreHit", "loreLines", "cleanLoreEntry", "loreRead", "loreSettings"]) {
    expect(typeof scenes[name], name).toBe("function");
    expect(typeof lore[name], name).toBe("function");
  }
  // the helpers the block calls are the scenes' own, copied: the same text in both plugins
  for (const name of ["plain", "cut", "noControls", "readJson", "str", "isObj"]) {
    const grab = (f: string) => new RegExp("^(?:export )?(?:const|function) " + name + "\\b[^\\n]*(?:\\n(?:  |\\}).*)*", "m").exec(fs.readFileSync(path.join(root, f), "utf8").replaceAll("\r\n", "\n"))?.[0];
    expect(grab("plugins/lore/plugin.js"), name).toBeTruthy();
    expect(grab("plugins/lore/plugin.js"), name).toBe(grab("plugins/scenes/plugin.js"));
    if (name !== "cut") expect(grab("plugins/lore/plugin.js"), name).toBe(grab("plugins/messenger/plugin.js"));
  }
});

// ---------- the page's side of the settings ----------

test("the page merges a Lore patch key by key and starts from the plugin's defaults", async () => {
  const { mergePatch, REAL_DEFAULTS } = await import(path.join(root, "src/screens/settings/real.ts"));
  expect(REAL_DEFAULTS.lore).toEqual(profiles.DEFAULT_SETTINGS.lore);
  const one = mergePatch({ lore: { ...REAL_DEFAULTS.lore, on: false } }, { lore: { ...REAL_DEFAULTS.lore, always: 3000 } });
  expect(one.lore.always).toBe(3000);
  const both = mergePatch({ lore: { languages: ["uk"] } }, { lore: { turn: 5000 } });
  expect(both.lore).toEqual({ languages: ["uk"], turn: 5000 });
});

test("a place's linked lore: made, changed and removed through the same routes", async () => {
  const w = world();
  const g = globalThis as unknown as { fetch: unknown };
  const real = g.fetch;
  // the page's `saveLinked` calls the engine; here the calls go straight to the plugin
  g.fetch = async (url: string, init?: { method?: string; body?: string }) => {
    const u = new URL(String(url), "http://x");
    const r = lore.handleRoute({ method: init?.method ?? "GET", path: u.pathname.replace(/^\/v1\/apps\/[^/]+/, ""), body: init?.body ? JSON.parse(init.body) : undefined, query: Object.fromEntries(u.searchParams) }, w.host);
    return { ok: r.status < 400, status: r.status, json: async () => r.json } as Response;
  };
  try {
    const api = await import(path.join(root, "src/screens/lore/api.ts"));
    await api.saveLinked({ kind: "place", target: "cafe", title: "The cafe", text: "Run by a sailor." });
    const made = await api.loadLinked("place", "cafe");
    expect(made.text).toBe("Run by a sailor.");
    expect(made.place).toEqual(["cafe"]);
    expect(made.book).toBe("world");
    await api.saveLinked({ kind: "place", target: "cafe", id: made.id, title: "The Cafe", text: "Run by a retired sailor." });
    expect((await api.loadLinked("place", "cafe")).text).toBe("Run by a retired sailor.");
    expect(w.route("GET", "/lore").json.entries).toHaveLength(1);
    // a quarter is tied by its own list, and the two never mix
    await api.saveLinked({ kind: "quarter", target: "centre", title: "Centre", text: "The old square." });
    expect((await api.loadLinked("quarter", "centre")).district).toEqual(["centre"]);
    expect(await api.loadLinked("quarter", "cafe")).toBeNull();
    // an empty text removes the entry
    await api.saveLinked({ kind: "place", target: "cafe", id: made.id, title: "The Cafe", text: "  " });
    expect(await api.loadLinked("place", "cafe")).toBeNull();
    expect(w.route("GET", "/lore").json.entries).toHaveLength(1);
  } finally {
    g.fetch = real;
  }
});

// ---------- build step 3: the suggestions inbox (scene ends) ----------

const PROPOSALS = [
  { about: "world", title: "The cafe cat", text: "A grey cat sleeps on the counter.", keys: ["cat"], kind: "place" },
  { about: "anna", title: "Anna's flat", text: "Anna lives above the bakery.", keys: ["bakery"], kind: "other" },
  { about: "world", title: "A third one", text: "Only two a scene are read.", keys: [], kind: "rule" },
];

/** A scene at the cafe with these people, ended with a summary and these lore proposals; returns the world and the end request. */
function endScene(w: ReturnType<typeof world>, people: string[], proposals: unknown) {
  const { id } = walkIn(w, people);
  const first = at(noon + 1, () => w.scene("POST", "/scenes/end", { id }));
  expect(first.__llmPending).toBe(true);
  const req = w.requests[w.requests.length - 1]!.req;
  w.setResults({ scene: { text: JSON.stringify({ summary: "They talked.", facts: [], mood: {}, ...(proposals === undefined ? {} : { lore: proposals }) }) } });
  const second = at(noon + 2, () => w.scene("POST", "/scenes/end", { id }, undefined, first.stash));
  expect(second.status).toBe(200);
  return { id, req, scene: id };
}
const inbox = (w: ReturnType<typeof world>) => w.route("GET", "/lore/inbox").json.items as any[];

test("the end of a scene may propose lore: at most two, only for the world or a character who was there, filed in the scenes' own file", () => {
  const w = world();
  const end = endScene(w, ["anna", "boris"], [...PROPOSALS, { about: "clara", title: "Not there", text: "Clara was not in the scene.", keys: [] }]);
  const items = inbox(w);
  expect(items.map((x) => x.title).sort()).toEqual(["Anna's flat", "The cafe cat"]);
  expect(items.find((x) => x.title === "Anna's flat")).toMatchObject({ book: "anna", source: "scenes", kind: "other", keys: ["bakery"] });
  expect(items.find((x) => x.title === "The cafe cat").book).toBe("world");
  expect(w.files.has("lore/inbox/scenes.json")).toBe(true);
  // the lore plugin wrote nothing yet: no entry, no decision
  expect(w.files.has("lore/entries.json")).toBe(false);
  expect(w.files.has("lore/decisions.json")).toBe(false);
  expect(end.id).toBeTruthy();
  // a character who was not in the scene is refused even when named first
  const w2 = world();
  endScene(w2, ["anna"], [{ about: "boris", title: "Boris's secret", text: "Not here.", keys: [] }]);
  expect(inbox(w2)).toEqual([]);
});

test("the end request asks for lore and shows the existing titles only when suggestions are on", () => {
  const w = world([entry("e1", { title: "The old well" })]);
  const on = endScene(w, ["anna"], undefined).req;
  expect(on.systemPrompt).toContain('"lore"');
  expect(on.messages[0].content).toContain("e1 [world]: The old well");
  for (const off of [{ lore: { suggest: false } }, { lore: { on: false } }]) {
    const x = endScene(world([entry("e1", { title: "The old well" })], off), ["anna"], undefined).req;
    expect(x.systemPrompt).not.toContain('"lore"');
    expect(x.messages[0].content).not.toContain("The old well");
  }
  // and nothing is filed while it is off
  const quiet = world([], { lore: { suggest: false } });
  endScene(quiet, ["anna"], PROPOSALS);
  expect(quiet.files.has("lore/inbox/scenes.json")).toBe(false);
});

test("a suggestion is not read by any prompt until it is accepted", () => {
  const w = world();
  endScene(w, ["anna"], [{ about: "world", title: "Secret well", text: "WELLFACT is under the cafe.", keys: ["cafe"], kind: "place" }]);
  expect(inbox(w)).toHaveLength(1);
  const next = walkIn(w, ["anna"]);
  expect(promptOf(next.script)).not.toContain("WELLFACT");
  expect(JSON.stringify(lore.loreSelect(w.host.fs, { surface: "turn", place: "cafe", recent: ["cafe"], who: ["anna"] }))).not.toContain("WELLFACT");
});

test("accepting makes an entry by the model, with the user's edits, and takes it off the list; rejecting is remembered", () => {
  const w = world();
  endScene(w, ["anna"], [{ about: "anna", title: "Anna's flat", text: "Anna lives above the bakery.", keys: ["bakery"] }, { about: "world", title: "The cafe cat", text: "A grey cat.", keys: ["cat"], kind: "place" }]);
  const [flat, cat] = [inbox(w).find((x) => x.title === "Anna's flat"), inbox(w).find((x) => x.title === "The cafe cat")];
  // accepted as written: it lands in Anna's own book, private
  const a = w.route("POST", "/lore/inbox/accept", { id: flat.id });
  expect(a.status).toBe(200);
  expect(a.json.entry).toMatchObject({ book: "anna", title: "Anna's flat", by: "model", private: true, on: true });
  expect(inbox(w).map((x) => x.id)).toEqual([cat.id]);
  // accepted with edits and moved to the world book
  const b = w.route("POST", "/lore/inbox/accept", { id: cat.id, entry: { title: "The cat", text: "A very grey cat.", keys: ["cat", "кіт"] } });
  expect(b.json.entry).toMatchObject({ book: "world", title: "The cat", text: "A very grey cat.", by: "model" });
  expect(inbox(w)).toEqual([]);
  expect(w.route("POST", "/lore/inbox/accept", { id: cat.id }).status).toBe(404);
  // a character's suggestion may go to the world book, never to another character
  const w2 = world();
  endScene(w2, ["anna"], [{ about: "anna", title: "Her song", text: "Anna hums a lullaby.", keys: [] }]);
  const moved = w2.route("POST", "/lore/inbox/accept", { id: inbox(w2)[0].id, entry: { book: "world" } });
  expect(moved.json.entry.book).toBe("world");
  const w3 = world();
  endScene(w3, ["anna"], [{ about: "anna", title: "Her song", text: "Anna hums a lullaby.", keys: [] }]);
  expect(w3.route("POST", "/lore/inbox/accept", { id: inbox(w3)[0].id, entry: { book: "boris" } }).json.entry.book).toBe("anna");
});

test("a rejected title is not proposed again, nor is one an entry already has; a replacement rewrites the entry and keeps its places", () => {
  const w = world([entry("e1", { title: "The old well", text: "A well.", always: true, place: ["cafe"], keys: ["well"] })]);
  endScene(w, ["anna"], [{ about: "world", title: "Cafe ghost", text: "A ghost.", keys: [] }, { about: "world", title: "The old well", text: "A duplicate.", keys: [] }]);
  // the duplicate of an existing entry is not filed
  expect(inbox(w).map((x) => x.title)).toEqual(["Cafe ghost"]);
  expect(w.route("POST", "/lore/inbox/reject", { id: inbox(w)[0].id }).status).toBe(200);
  expect(inbox(w)).toEqual([]);
  endScene(w, ["anna"], [{ about: "world", title: "  CAFE   ghost ", text: "The ghost again.", keys: [] }]);
  expect(inbox(w)).toEqual([]);
  expect(JSON.parse(w.files.get("lore/decisions.json")!).rejected).toEqual(["world|cafe ghost"]);
  // a proposal that names the entry it corrects
  endScene(w, ["anna"], [{ about: "world", title: "The old well", text: "The well dried up.", keys: ["well", "dry"], replaces: "e1" }]);
  const item = inbox(w)[0];
  expect(item).toMatchObject({ replaces: "e1", replacesTitle: "The old well" });
  const done = w.route("POST", "/lore/inbox/accept", { id: item.id });
  expect(done.json.entry).toMatchObject({ id: "e1", text: "The well dried up.", always: true, place: ["cafe"], by: "model" });
  expect(w.route("GET", "/lore").json.entries).toHaveLength(1);
});

test("the inbox holds thirty, forgets a character who is gone, and the same answer filed twice adds nothing", () => {
  const w = world();
  const items = Array.from({ length: 32 }, (_, i) => ({ id: "s-x-" + i, book: "world", title: "Item " + i, text: "Text " + i + ".", kind: "other", keys: [], replaces: "", ref: "x", at: i }));
  w.files.set("lore/inbox/scenes.json", JSON.stringify({ items }));
  expect(inbox(w)).toHaveLength(30);
  expect(inbox(w)[0].title).toBe("Item 31");
  // full: a new one is not filed
  expect(lore.loreFileSuggestions(w.host.fs, "messenger", "mavka-1", [{ book: "anna", title: "New", text: "New text." }], ["anna"], noon)).toBe(0);
  // a character that is gone takes its suggestions out of sight
  const v = world();
  endScene(v, ["anna"], [{ about: "anna", title: "Her flat", text: "Above the bakery.", keys: [] }]);
  expect(inbox(v)).toHaveLength(1);
  v.files.delete("profiles/anna.json");
  expect(inbox(v)).toEqual([]);
  // the same answer twice: one item
  const u = world();
  expect(lore.loreFileSuggestions(u.host.fs, "scenes", "sc1", [{ about: "world", title: "Once", text: "Only once." }], ["world"], noon)).toBe(1);
  expect(lore.loreFileSuggestions(u.host.fs, "scenes", "sc1", [{ about: "world", title: "Once", text: "Only once." }], ["world"], noon)).toBe(0);
  expect(inbox(u)).toHaveLength(1);
});

test("a proposal is cleaned like an entry: tags stripped, texts cut, an event kind becomes other, a bad book dropped", () => {
  const w = world();
  lore.loreFileSuggestions(w.host.fs, "scenes", "sc2", [{ about: "world", title: "<b>Bold</b> title", text: "<script>x</script>Plain " + "y".repeat(2000), kind: "event", keys: ["a", "a", "b"] }, { about: "../etc", title: "Bad", text: "Bad book." }], ["world"], noon);
  const items = inbox(w);
  expect(items).toHaveLength(1);
  expect(items[0]!.title).toBe("Bold title");
  expect(items[0]!.text).not.toContain("<");
  expect(items[0]!.text.length).toBeLessThanOrEqual(1000);
  expect(items[0]).toMatchObject({ kind: "other", keys: ["a", "b"] });
});

test("the inbox block is the same in the lore, scenes and messenger plugins", () => {
  const block = (f: string) => /\/\/ <lore-inbox-shared>[\s\S]*?\/\/ <\/lore-inbox-shared>/.exec(fs.readFileSync(path.join(root, f), "utf8").replaceAll("\r\n", "\n"))?.[0];
  expect(block("plugins/lore/plugin.js")).toContain("export function loreFileSuggestions");
  expect(block("plugins/scenes/plugin.js")).toBe(block("plugins/lore/plugin.js"));
  expect(block("plugins/messenger/plugin.js")).toBe(block("plugins/lore/plugin.js"));
  expect(/\\p\{/.test(block("plugins/lore/plugin.js")!)).toBe(false);
});

test("deleting a character takes its waiting suggestions too; the world's stay", () => {
  const w = world();
  endScene(w, ["anna"], [{ about: "anna", title: "Her flat", text: "Above the bakery.", keys: [] }, { about: "world", title: "The cafe cat", text: "A grey cat.", keys: [] }]);
  expect(inbox(w)).toHaveLength(2);
  expect(profiles.removeLoreBook(w.host.fs, "anna")).toBe(0);
  expect(inbox(w).map((x) => x.title)).toEqual(["The cafe cat"]);
  expect(JSON.parse(w.files.get("lore/inbox/scenes.json")!).items.map((x: any) => x.book)).toEqual(["world"]);
});

// ---------- build step 4: events (a window, a state from the clock) and the runner's log ----------

const DAY = 24 * 3600 * 1000;
const ev = (id: string, from: number, until: number, extra: E = {}, evExtra: E = {}): E => entry(id, { kind: "event", title: "Event " + id, text: "FULL " + id + ".", event: { from, until, ...evExtra }, ...extra });
const pick = (w: ReturnType<typeof world>, o: E = {}) => lore.loreSelect(w.host.fs, { surface: "turn", now: noon, who: ["anna"], recent: [], ...o });
const titles = (r: { world: { title: string }[] }) => r.world.map((x) => x.title);

test("an event's state follows the clock unless the user fixed it", () => {
  const e = (extra: E) => lore.cleanLoreEntry(ev("x", noon - DAY, noon + DAY, {}, extra), 1000);
  expect(lore.loreEventState(e({}), noon)).toBe("active");
  expect(lore.loreEventState(e({}), noon - 2 * DAY)).toBe("planned");
  expect(lore.loreEventState(e({}), noon + 2 * DAY)).toBe("over");
  expect(lore.loreEventState(e({ manual: true, state: "over" }), noon)).toBe("over");
  expect(lore.loreEventState(e({ state: "over" }), noon)).toBe("active"); // a stored state without `manual` is only what was shown at the save
  expect(lore.loreEventState(lore.cleanLoreEntry(entry("p"), 1000), noon)).toBe("");
});

test("an active or just ended event is read like an always-on entry; a planned one never; an old one only by place or keywords", () => {
  const w = world([
    ev("active", noon - DAY, noon + DAY),
    ev("planned", noon + DAY, noon + 2 * DAY),
    ev("recent", noon - 5 * DAY, noon - 2 * DAY),
    ev("old", noon - 20 * DAY, noon - 10 * DAY, { place: ["cafe"], keys: ["flood"] }),
    ev("oldquiet", noon - 20 * DAY, noon - 10 * DAY),
    entry("al", { always: true }),
  ]);
  expect(titles(pick(w))).toEqual(["T al", "Event active", "Event recent"]);
  expect(titles(pick(w, { place: "cafe" }))).toContain("Event old");
  expect(titles(pick(w, { recent: ["the flood came"] }))).toContain("Event old");
  expect(titles(pick(w, { place: "cafe" }))).not.toContain("Event oldquiet");
  // an event that is over is told by its one line of "what happened"
  const over = world([ev("done", noon - 5 * DAY, noon - 2 * DAY, {}, { after: "The river went down; the bridge stayed." })]);
  expect(pick(over).world[0]).toMatchObject({ text: "The river went down; the bridge stayed.", when: "recent" });
  expect(pick(w).world.find((x: any) => x.title === "Event active").when).toBe("now");
  // the lines say when
  expect(lore.loreLines(pick(w).world).join("\n")).toContain("Event active (happening now): FULL active.");
  expect(lore.loreLines(pick(w).world).join("\n")).toContain("T al: Text of al.");
});

test("an event with witnesses is read only in a prompt that has one of them, and a scene says who knows", () => {
  const w = world([ev("quake", noon - DAY, noon + DAY, {}, { witnesses: ["boris"] })]);
  expect(titles(pick(w, { who: ["anna"] }))).toEqual([]);
  expect(titles(pick(w, { who: ["anna", "boris"] }))).toEqual(["Event quake"]);
  expect(pick(w, { who: ["boris"] }).world[0].witnesses).toEqual(["boris"]);
  const scene = world([ev("quake", noon - DAY, noon + DAY, {}, { witnesses: ["boris"] })]);
  expect(promptOf(walkIn(scene, ["anna"]).script)).not.toContain("FULL quake");
  const mixed = promptOf(walkIn(world([ev("quake", noon - DAY, noon + DAY, {}, { witnesses: ["boris"] })]), ["anna", "boris"]).script);
  expect(mixed).toContain("FULL quake.");
  expect(mixed).toContain("Only Boris know of it");
});

test("the runner's log adds events as entries of the world book, by day, newest 50; broken rows are skipped", () => {
  const w = world();
  const events = [
    { id: "e1", title: "The lamps went out", text: "All the lamps of the old quarter went dark at midnight.", at: noon - DAY, district: "centre" },
    { id: "e2", title: "Old news", text: "Something long ago.", at: noon - 30 * DAY, place: "park" },
    { id: "bad id!", title: "Bad", text: "Bad id.", at: noon },
    { id: "e3", title: "", text: "No title.", at: noon },
    { id: "e4", title: "No time", text: "No time.", at: "yesterday" },
    { id: "e5", title: "Seen by Clara", text: "Only Clara saw it.", at: noon - DAY, witnesses: ["clara", "no good"] },
  ];
  w.files.set("worldevents/log.json", JSON.stringify({ events }));
  const got = lore.loreLogEntries(w.host.fs);
  expect(got.map((x: any) => x.id)).toEqual(["ev-e1", "ev-e2", "ev-e5"]);
  expect(got[0]).toMatchObject({ book: "world", kind: "event", by: "runner", private: false, text: "On 2026-11-09: All the lamps of the old quarter went dark at midnight." });
  expect(got[2].event.witnesses).toEqual(["clara"]);
  // a recent one rides along with no place or keyword; an old one waits for its place; a witnessed one only for its witness
  expect(titles(pick(w))).toEqual(["The lamps went out"]);
  expect(titles(pick(w, { place: "park" }))).toEqual(["The lamps went out", "Old news"]);
  expect(titles(pick(w, { who: ["clara"] }))).toEqual(["The lamps went out", "Seen by Clara"]);
  expect(titles(pick(w, { recent: ["Old news?"] }))).toContain("Old news");
  // the list is the editor's: the log is shown apart, read only, and only without filters
  const view = w.route("GET", "/lore").json;
  expect(view.logged.map((x: any) => [x.id, x.state])).toEqual([["ev-e1", "over"], ["ev-e2", "over"], ["ev-e5", "over"]]);
  expect(view.entries).toEqual([]);
  expect(w.route("GET", "/lore", undefined, { book: "world" }).json.logged).toBeUndefined();
  // the newest 50 only
  w.files.set("worldevents/log.json", JSON.stringify({ events: Array.from({ length: 60 }, (_, i) => ({ id: "n" + i, title: "N" + i, text: "Text.", at: noon - i * 1000 })) }));
  expect(lore.loreLogEntries(w.host.fs)).toHaveLength(50);
  w.files.delete("worldevents/log.json");
  expect(lore.loreLogEntries(w.host.fs)).toEqual([]);
});

test("saving an event stores the state the clock gives, or the one the user fixed", () => {
  const w = world();
  const now = Date.now();
  const a = w.route("POST", "/lore/entry", { book: "world", title: "Fair", text: "A fair.", kind: "event", event: { from: now - DAY, until: now + DAY, state: "over" } }).json.entry;
  expect(a.event).toMatchObject({ state: "active", manual: false });
  const b = w.route("POST", "/lore/entry", { book: "world", title: "Fair 2", text: "A fair.", kind: "event", event: { from: now - DAY, until: now + DAY, state: "over", manual: true, after: "It rained." } }).json.entry;
  expect(b.event).toMatchObject({ state: "over", manual: true, after: "It rained." });
});

test("the Messenger reads events too: a witnessed one only for its witness", () => {
  const w = world([ev("quake", Date.now() - DAY, Date.now() + DAY, { title: "The quake" }, { witnesses: ["boris"] }), ev("fair", Date.now() - DAY, Date.now() + DAY, { title: "The fair" })]);
  expect(JSON.stringify(lore.loreSelect(w.host.fs, { surface: "chat", who: ["anna"], recent: [] }))).not.toContain("The quake");
  expect(JSON.stringify(lore.loreSelect(w.host.fs, { surface: "chat", who: ["boris"], recent: [] }))).toContain("The quake");
  expect(JSON.stringify(lore.loreSelect(w.host.fs, { surface: "chat", who: ["anna"], recent: [] }))).toContain("The fair");
});

// ---------- build step 4, the model part: the line "what happened" for an event that is over ----------

const tick = (w: ReturnType<typeof world>, ms = noon) => at(ms, () => lore.onTick({}, w.host));
const done = (id: string) => ev(id, noon - 5 * DAY, noon - 2 * DAY, { title: "Event " + id }, {});

test("when an event is over the plugin asks the model once for one line, with the Lore model, else the Messenger's", () => {
  const w = world([done("flood"), ev("live", noon - DAY, noon + DAY), entry("rule1")]);
  tick(w);
  expect(w.requests.map((r) => r.key)).toEqual(["la:flood"]);
  const req = w.requests[0]!.req;
  expect(req.model).toBe("prov/chat"); // models.messenger of the test world
  expect(req.systemPrompt).toContain("ONE line");
  expect(req.messages[0].content).toContain("Event: Event flood");
  expect(req.messages[0].content).toContain("FULL flood.");
  expect(req.messages[0].content).toContain("2026-11-05 to 2026-11-08");
  // asked once: the next ticks wait (the 10 minute gap, then nothing is due)
  tick(w, noon + 60000);
  tick(w, noon + 3600000);
  expect(w.requests).toHaveLength(1);
  // a model picked for Lore wins
  const own = world([done("flood")], { models: { messenger: "prov/chat", lore: "prov/lore" } });
  tick(own);
  expect(own.requests[0]!.req.model).toBe("prov/lore");
});

test("the answer is filed as a suggestion for the event; accepting fills the event's line and nothing else; the user may edit it", () => {
  const w = world([done("flood")]);
  tick(w);
  w.setResults({ "la:flood": { text: "<think>hm</think>\n\"What happened: The river rose to the first step and went down within a week.\"\nSecond line is dropped." } });
  tick(w, noon + 60000);
  const items = inbox(w);
  expect(items).toHaveLength(1);
  expect(items[0]).toMatchObject({ source: "lore", after: true, replaces: "flood", replacesTitle: "Event flood", book: "world", text: "The river rose to the first step and went down within a week." });
  // nothing reads it yet
  expect(pick(w, { place: "cafe" }).world.some((x: any) => x.text.includes("river rose"))).toBe(false);
  const before = w.route("GET", "/lore").json.entries[0];
  const a = w.route("POST", "/lore/inbox/accept", { id: items[0]!.id, entry: { text: "The river rose, then fell." } });
  expect(a.status).toBe(200);
  expect(a.json.entry).toMatchObject({ id: "flood", text: before.text, title: before.title, by: "you", event: { after: "The river rose, then fell." } });
  expect(inbox(w)).toEqual([]);
  // an event with a line is not asked about again, and the line is what a prompt tells afterwards
  w.setResults({});
  tick(w, noon + 7 * 3600000);
  expect(w.requests).toHaveLength(1);
  expect(pick(w, { now: noon + 3 * DAY, place: "cafe", recent: [] }).world.find((x: any) => x.title === "Event flood")).toBeUndefined();
  expect(pick(w, { recent: ["flood"], now: noon }).world[0]!.text).toBe("The river rose, then fell.");
});

test("no question while the event is on, planned, has a line, is switched off, is long over, or Suggestions are off", () => {
  const quiet = (entries: E[], settings: E = {}) => {
    const w = world(entries, settings);
    tick(w);
    return w.requests.length;
  };
  expect(quiet([ev("a", noon - DAY, noon + DAY)])).toBe(0);
  expect(quiet([ev("p", noon + DAY, noon + 2 * DAY)])).toBe(0);
  expect(quiet([ev("l", noon - 5 * DAY, noon - 2 * DAY, {}, { after: "Done." })])).toBe(0);
  expect(quiet([{ ...done("off"), on: false }])).toBe(0);
  expect(quiet([ev("old", noon - 80 * DAY, noon - 60 * DAY)])).toBe(0);
  expect(quiet([done("x")], { lore: { suggest: false } })).toBe(0);
  expect(quiet([done("x")], { lore: { on: false } })).toBe(0);
  expect(quiet([entry("r", { kind: "rule" })])).toBe(0);
  expect(quiet([done("ok")])).toBe(1);
  // one that was fixed as over by hand counts too
  expect(quiet([ev("m", noon - DAY, noon + 10 * DAY, {}, { manual: true, state: "over" })])).toBe(1);
});

test("a failed answer is tried again after six hours, not before; a rejected line is not asked for again", () => {
  const w = world([done("flood")]);
  tick(w);
  w.setResults({ "la:flood": { error: "no model" } });
  tick(w, noon + 60000);
  expect(inbox(w)).toEqual([]);
  w.setResults({});
  tick(w, noon + 3 * 3600000);
  expect(w.requests).toHaveLength(1);
  tick(w, noon + 7 * 3600000);
  expect(w.requests).toHaveLength(2);
  w.setResults({ "la:flood": { text: "It flooded and passed." } });
  tick(w, noon + 7 * 3600000 + 60000);
  expect(w.route("POST", "/lore/inbox/reject", { id: inbox(w)[0]!.id }).status).toBe(200);
  expect(JSON.parse(w.files.get("lore/decisions.json")!).rejected).toEqual(["world|event flood|after"]);
  w.setResults({});
  tick(w, noon + 2 * DAY);
  expect(w.requests).toHaveLength(2);
});

test("only the lore plugin's own line is an \"after\"; a proposal from a scene or a fold that says so is an ordinary one", () => {
  const w = world([done("flood")]);
  lore.loreFileSuggestions(w.host.fs, "scenes", "sc9", [{ about: "world", title: "Event flood", text: "A rewrite.", kind: "other", replaces: "flood", after: true }], ["world"], noon);
  expect(inbox(w)[0]).toMatchObject({ after: false, replaces: "flood" });
  // and an "after" for something that is not an event is dropped
  const v = world([entry("r1", { title: "A rule" })]);
  expect(lore.loreFileSuggestions(v.host.fs, "lore", "r1", [{ book: "world", title: "A rule", text: "Line.", replaces: "r1", after: true }], ["world"], noon)).toBe(0);
});

test("the line is cleaned: think notes, quotes, a label, extra lines, tags; an empty or failed answer is nothing", () => {
  expect(lore.afterLine({ text: "  <b>The bridge held.</b>  " })).toBe("The bridge held.");
  expect(lore.afterLine({ text: "After: «The bridge held»\nMore." })).toBe("The bridge held");
  expect(lore.afterLine({ text: "x".repeat(500) })!.length).toBe(200);
  expect(lore.afterLine({ text: "<think>only thoughts" })).toBeNull();
  expect(lore.afterLine({ error: "no" })).toBeNull();
  expect(lore.afterLine(null)).toBeNull();
});

test("the Lore model is a setting the profiles plugin carries: a model reference, \"\" for the Messenger's", () => {
  const full = profiles.DEFAULT_SETTINGS;
  expect(full.models.lore).toBe("");
  expect(profiles.mergeSettings(full, { models: { lore: "prov/small" } }).models.lore).toBe("prov/small");
  expect(profiles.mergeSettings(full, { models: { lore: "has spaces" } }).models.lore).toBe("");
  expect(profiles.mergeSettings(profiles.mergeSettings(full, { models: { lore: "prov/small" } }), { models: { forum: "prov/f" } }).models.lore).toBe("prov/small");
});
