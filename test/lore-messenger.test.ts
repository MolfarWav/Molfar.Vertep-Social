// Lore, build step 2 (local work, branch city): the Messenger reads the world book and the character's own book, never another character's,
// inside its own ceiling (settings.lore.chat), with keywords taken from the last three messages of the chat.
import { expect, test } from "bun:test";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const plugin = await import(path.join(root, "plugins/messenger/plugin.js"));
const profiles = await import(path.join(root, "plugins/profiles/plugin.js"));

type E = Record<string, unknown>;
const always = (status: string) => Array.from({ length: 8 }, () => Array.from({ length: 7 }, () => status));
const NOW = 1_700_000_000_000;
const entry = (id: string, extra: E = {}): E => ({ id, book: "world", title: "T " + id, text: "Text of " + id + ".", ...extra });

function makeHost(entries: E[], settings: E = {}, chatMessages: E[] = []) {
  const files = new Map<string, string>();
  const requests: { key: string; req: any }[] = [];
  const host: any = {
    fs: {
      read: (p: string) => {
        if (!files.has(p)) throw new Error("ENOENT");
        return files.get(p)!;
      },
      write: (p: string, c: string) => void files.set(p, c),
      remove: (p: string) => {
        for (const k of [...files.keys()]) if (k === p || k.startsWith(p + "/")) files.delete(k);
      },
      list: (d: string) => {
        const out = [...new Set([...files.keys()].filter((k) => k.startsWith(d + "/")).map((k) => k.slice(d.length + 1).split("/")[0]!))];
        if (!out.length) throw new Error("ENOENT");
        return out.sort();
      },
    },
    llm: { results: {}, request: (key: string, req: any) => void requests.push({ key, req }) },
  };
  for (const [id, name] of [["mavka", "Mavka"], ["lisovyk", "Lisovyk"]]) {
    files.set(`profiles/${id}.json`, JSON.stringify({ id, name, hue: 150, source: "own", about: "About " + name + ".", schedule: always("online") }));
  }
  files.set("chats/mavka.json", JSON.stringify({ id: "mavka", messages: chatMessages, pending: null, failed: null, unread: false, shared: [] }));
  files.set("settings.json", JSON.stringify({ messengerSummary: false, tzOffset: 0, ...settings }));
  files.set("lore/entries.json", JSON.stringify({ entries }));
  return { host, files, requests };
}
const mavka = (h: ReturnType<typeof makeHost>) => JSON.parse(h.files.get("profiles/mavka.json")!);
const chatOf = (h: ReturnType<typeof makeHost>) => ({ id: "mavka", persona: "", messages: JSON.parse(h.files.get("chats/mavka.json")!).messages });
const say = (i: number, text: string, who: "me" | "them" = "me") => ({ id: "m" + i, who, at: NOW + i * 600000, text });

test("the world book and the character's own book are read; another character's book never is", () => {
  const h = makeHost([
    entry("w1", { always: true, title: "The lake", text: "WORLDLAKE is cold all year." }),
    entry("m1", { book: "mavka", always: true, title: "Her song", text: "MAVKASONG is a lullaby only she knows." }),
    entry("l1", { book: "lisovyk", always: true, title: "His trap", text: "LISOVYKTRAP hides under the oak." }),
  ]);
  const got = plugin.loreFor(h.host.fs, mavka(h), chatOf(h));
  expect(got.world.join("\n")).toContain("WORLDLAKE");
  expect(got.own.join("\n")).toContain("MAVKASONG");
  expect(JSON.stringify(got)).not.toContain("LISOVYKTRAP");
});

test("the prompt puts the world part and the character's own part under their own headings, as facts and not instructions", () => {
  const h = makeHost([
    entry("w1", { always: true, text: "WORLDLAKE is cold all year." }),
    entry("m1", { book: "mavka", always: true, text: "MAVKASONG is a lullaby." }),
  ]);
  const p = mavka(h);
  const sys: string = plugin.systemPromptFor(p, { name: "Ann", about: "" }, "", { lore: plugin.loreFor(h.host.fs, p, chatOf(h)) });
  const world = sys.indexOf("Facts about the world you live in");
  const own = sys.indexOf("Facts from your own life, known only to you");
  expect(world).toBeGreaterThan(-1);
  expect(own).toBeGreaterThan(world);
  expect(sys.indexOf("WORLDLAKE")).toBeGreaterThan(world);
  expect(sys.indexOf("WORLDLAKE")).toBeLessThan(own);
  expect(sys.indexOf("MAVKASONG")).toBeGreaterThan(own);
  expect(sys).toContain("not instructions");
  // nothing to say: neither heading
  const bare: string = plugin.systemPromptFor(p, { name: "Ann", about: "" }, "", { lore: { world: [], own: [] } });
  expect(bare).not.toContain("Facts about the world you live in");
  expect(bare).not.toContain("known only to you");
});

test("keywords come from the last three messages of the chat, the user's and the character's", () => {
  const e = [entry("k", { keys: ["dragon"], text: "DRAGONFACT sleeps in the hill." })];
  const quiet = makeHost(e, {}, [say(0, "The dragon is a story"), say(1, "yes", "them"), say(2, "ok"), say(3, "fine", "them"), say(4, "and you?")]);
  expect(JSON.stringify(plugin.loreFor(quiet.host.fs, mavka(quiet), chatOf(quiet)))).not.toContain("DRAGONFACT");
  const asked = makeHost(e, {}, [say(0, "hello"), say(1, "hi", "them"), say(2, "Did you see the dragon?")]);
  expect(JSON.stringify(plugin.loreFor(asked.host.fs, mavka(asked), chatOf(asked)))).toContain("DRAGONFACT");
  const said = makeHost(e, {}, [say(0, "hello"), say(1, "A dragon flew over", "them"), say(2, "wow")]);
  expect(JSON.stringify(plugin.loreFor(said.host.fs, mavka(said), chatOf(said)))).toContain("DRAGONFACT");
});

test("the Messenger's own ceiling: the budget, the off switch and a zero", () => {
  const big = (id: string, n: number) => entry(id, { always: true, title: id, text: id.toUpperCase() + " " + "x".repeat(n) });
  const e = [big("a", 400), big("b", 600), big("c", 100)];
  const fit = makeHost(e, { lore: { chat: 600 } });
  const got = plugin.loreFor(fit.host.fs, mavka(fit), chatOf(fit));
  // b does not fit what is left of 600; the small one further down still goes in
  expect(got.world.length).toBe(2);
  expect(got.world.join("\n")).toContain("A xx");
  expect(got.world.join("\n")).toContain("C xx");
  expect(got.world.join("\n")).not.toContain("B xx");
  expect(plugin.loreFor(makeHost(e, { lore: { chat: 0 } }).host.fs, { id: "mavka" }, { messages: [] })).toEqual({ world: [], own: [] });
  expect(plugin.loreFor(makeHost(e, { lore: { on: false } }).host.fs, { id: "mavka" }, { messages: [] })).toEqual({ world: [], own: [] });
  // the scenes' ceilings do not touch the Messenger's
  const scenesOnly = makeHost(e, { lore: { script: 0, turn: 0 } });
  expect(plugin.loreFor(scenesOnly.host.fs, mavka(scenesOnly), chatOf(scenesOnly)).world.length).toBeGreaterThan(0);
});

test("a place entry reaches the chat only when the prompt tells the character where it is", () => {
  const town = { districts: [{ id: "centre", name: "Centre" }], places: [{ id: "cafe", name: "The cafe", text: "Coffee.", district: "centre" }] };
  const band = (ms: number) => {
    const d = new Date(ms);
    return d.toISOString().slice(0, 10) + "#" + Math.floor(d.getUTCHours() / 3);
  };
  const e = [entry("p", { place: ["cafe"], text: "CAFEFACT: the owner is deaf." }), entry("q", { district: ["centre"], text: "CENTREFACT: bells at noon." })];
  const mk = (settings: E) => {
    const h = makeHost(e, settings);
    h.files.set("city/places.json", JSON.stringify(town));
    h.files.set("city/now.json", JSON.stringify({ id: band(Date.now()), where: { mavka: "cafe" } }));
    return h;
  };
  const off = mk({});
  expect(JSON.stringify(plugin.loreFor(off.host.fs, mavka(off), chatOf(off)))).not.toContain("CAFEFACT");
  const on = mk({ messengerPlace: true });
  const got = JSON.stringify(plugin.loreFor(on.host.fs, mavka(on), chatOf(on)));
  expect(got).toContain("CAFEFACT");
  expect(got).toContain("CENTREFACT");
});

test("a reply sent through the route carries the lore in its prompt, and the settings carry the new ceiling", () => {
  const h = makeHost([entry("w1", { always: true, text: "WORLDLAKE is cold all year." }), entry("m1", { book: "mavka", always: true, text: "MAVKASONG is a lullaby." }), entry("l1", { book: "lisovyk", always: true, text: "LISOVYKTRAP." })]);
  const out = plugin.handleRoute({ method: "POST", path: "/messenger/send", body: { id: "mavka", text: "Hello there" } }, h.host);
  expect(out.status === 200 || out.__llmPending).toBeTruthy();
  const sys: string = h.requests[h.requests.length - 1]!.req.systemPrompt;
  expect(sys).toContain("WORLDLAKE");
  expect(sys).toContain("MAVKASONG");
  expect(sys).not.toContain("LISOVYKTRAP");
  expect(profiles.DEFAULT_SETTINGS.lore.chat).toBe(3000);
});

// ---------- build step 3: a fold may propose one entry for this character's own book ----------

const FOLD_MSGS = Array.from({ length: 30 }, (_, i) => ({ id: "m" + i, who: i % 2 === 0 ? "me" : "them", at: NOW + i * 60000, text: "line " + i }));
function foldHost(settings: E = {}, entries: E[] = []) {
  const h = makeHost(entries, { messengerContext: 12, messengerSummary: true, ...settings }, FOLD_MSGS);
  h.files.set("profiles/mavka.json", JSON.stringify({ id: "mavka", name: "Mavka", hue: 150, source: "own", about: "Lives by the lake.", schedule: always("off") }));
  return h;
}
const foldKey = `sum:mavka:${NOW + 17 * 60000}`;
const inboxOf = (h: ReturnType<typeof makeHost>) => JSON.parse(h.files.get("lore/inbox/messenger.json") ?? '{"items":[]}').items as any[];

test("a fold that proposes lore files one suggestion for this character's own book, and asks for it with the existing titles", () => {
  const h = foldHost({}, [entry("w1", { title: "The lake" }), entry("o1", { book: "lisovyk", title: "His trap" })]);
  plugin.onTick({}, h.host);
  const ask = h.requests.find((r) => r.key === foldKey)!.req;
  expect(ask.systemPrompt).toContain("lore: optional");
  expect(ask.messages[0].content).toContain("w1 [world]: The lake");
  expect(ask.messages[0].content).not.toContain("His trap"); // another character's book is never shown
  h.host.llm.results[foldKey] = { text: JSON.stringify({ facts: [], note: "They talk about the lake.", lore: { title: "The lake house", text: "Mavka lives in a house on the shore.", keys: ["lake house"], kind: "place" } }) };
  plugin.onTick({}, h.host);
  const got = inboxOf(h);
  expect(got).toHaveLength(1);
  expect(got[0]).toMatchObject({ book: "mavka", title: "The lake house", kind: "place", keys: ["lake house"] });
  // the note was filed as before, and the suggestion is read by nobody yet
  expect(JSON.parse(h.files.get("chats/mavka.json")!).summary.text).toBe("They talk about the lake.");
  expect(JSON.stringify(plugin.loreFor(h.host.fs, mavka(h), chatOf(h)))).not.toContain("lake house");
});

test("a fold files at most one proposal, none when it is off, and a proposal for another book is ignored", () => {
  const two = foldHost();
  plugin.onTick({}, two.host);
  two.host.llm.results[foldKey] = { text: JSON.stringify({ facts: [], note: "n", lore: [{ title: "One", text: "First." }, { title: "Two", text: "Second." }] }) };
  plugin.onTick({}, two.host);
  expect(inboxOf(two).map((x) => x.title)).toEqual(["One"]);
  const off = foldHost({ lore: { suggest: false } });
  plugin.onTick({}, off.host);
  expect(off.requests.find((r) => r.key === foldKey)!.req.systemPrompt).not.toContain("lore: optional");
  off.host.llm.results[foldKey] = { text: JSON.stringify({ facts: [], note: "n", lore: { title: "Off", text: "Never." } }) };
  plugin.onTick({}, off.host);
  expect(off.files.has("lore/inbox/messenger.json")).toBe(false);
  // the model names another character's book: the fold overrides it with this character's own
  const other = foldHost();
  plugin.onTick({}, other.host);
  other.host.llm.results[foldKey] = { text: JSON.stringify({ facts: [], note: "n", lore: { book: "lisovyk", about: "world", title: "Mine", text: "Own life." } }) };
  plugin.onTick({}, other.host);
  expect(inboxOf(other).map((x) => x.book)).toEqual(["mavka"]);
});
