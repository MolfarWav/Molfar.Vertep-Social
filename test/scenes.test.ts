// Scenes (local work, branch city): small roleplay sessions at a place of the City. The script written when the user walks in (strangers or not),
// the turn, the end and its outcome, the compressed note of a long scene, the privacy of a group scene, and the pinned copies.
import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const scenes = await import(path.join(root, "plugins/scenes/plugin.js"));
const messenger = await import(path.join(root, "plugins/messenger/plugin.js"));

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

/** Three characters (Anna, Boris, Clara), a persona "Ann", a cafe in the city file. */
function world(extra: Record<string, unknown> = {}) {
  const files = new Map<string, string>();
  files.set("settings.json", JSON.stringify({ tzOffset: 0, models: { messenger: "prov/chat" } }));
  const who: [string, string, string][] = [["anna", "Anna", "A weaver who loves quiet."], ["boris", "Boris", "A fisher."], ["clara", "Clara", "A baker."]];
  for (const [id, name, about] of who) files.set(`profiles/${id}.json`, JSON.stringify({ id, name, hue: 100, about, schedule: always, card: "SECRET CARD TEXT of " + name, ...(extra[id] as object | undefined) }));
  files.set("you.json", JSON.stringify({ active: "p1", personas: [{ id: "p1", name: "Ann", about: "The user, a traveller." }] }));
  files.set("city/places.json", JSON.stringify({ places: [{ id: "cafe", name: "The cafe", text: "Coffee and a window table." }, { id: "park", name: "The park", text: "Benches." }] }));
  const requests: { key: string; req: any }[] = [];
  let results: Record<string, unknown> = {};
  const host: any = { fs: memFs(files), llm: { get results() { return results; }, request: (key: string, req: any) => void requests.push({ key, req }) } };
  const route = (method: string, p: string, body?: unknown, query?: unknown, stash?: unknown) => scenes.handleRoute({ method, path: p, body, query, ...(stash ? { stash } : {}) }, host);
  return { files, requests, host, route, setResults: (r: Record<string, unknown>) => (results = r) };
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
const reply = (o: unknown) => ({ text: typeof o === "string" ? o : JSON.stringify(o) });
const SCRIPT = { premise: "A rainy noon at the cafe; Anna sits by the window.", opening: { who: "anna", say: "Is this seat taken?", do: "moves her cup" }, goals: { anna: "wants company", ghost: "nobody" }, beats: ["The rain stops", "A stranger asks the time"], end: "They part with a plan." };

/** Walks in: both passes. */
function begin(w: ReturnType<typeof world>, people: string[] = ["anna"], script: unknown = SCRIPT) {
  const first = at(noon, () => w.route("POST", "/scenes/start", { place: "cafe", participants: people }));
  expect(first.__llmPending).toBe(true);
  w.setResults({ scene: reply(script) });
  const second = at(noon, () => w.route("POST", "/scenes/start", { place: "cafe", participants: people }, undefined, first.stash));
  return { first, second };
}

test("walking in asks for a script and files it: the narrator's premise, then the first line", () => {
  const w = world();
  const { first, second } = begin(w);
  expect(first.stash.kind).toBe("scenario");
  expect(w.requests).toHaveLength(1);
  const req = w.requests[0]!;
  expect(req.key).toBe("scene");
  expect(req.req.model).toBe("prov/chat");
  const text = req.req.systemPrompt + req.req.messages[0].content;
  expect(text).toContain("Anna");
  expect(text).toContain("The cafe");
  expect(text).toContain("strangers"); // nobody has met the user yet
  expect(text).not.toContain("SECRET CARD");
  expect(second.status).toBe(200);
  const s = second.json.scene;
  expect(s.state).toBe("active");
  expect(s.premise).toContain("rainy noon");
  expect(s.log.map((e: any) => e.by)).toEqual(["narrator", "anna"]);
  expect(s.log[1].say).toBe("Is this seat taken?");
  expect(JSON.stringify(s)).not.toContain("wants company"); // the quiet goals never reach the page
});

test("a script that is not usable removes the scene; the opening speaker must be in the scene", () => {
  const w = world();
  const bad = begin(w, ["anna"], "no json here");
  expect(bad.second.status).toBe(502);
  expect([...w.files.keys()].filter((k) => k.startsWith("scenes/"))).toEqual([]);
  const w2 = world();
  const odd = begin(w2, ["anna"], { ...SCRIPT, opening: { who: "ghost", say: "Hello" } });
  expect(odd.second.json.scene.log[1].by).toBe("anna");
});

test("the start is checked: a place, one to four real characters, one scene a place", () => {
  const w = world();
  expect(w.route("POST", "/scenes/start", { place: "nowhere", participants: ["anna"] }).status).toBe(404);
  expect(w.route("POST", "/scenes/start", { place: "cafe", participants: [] }).status).toBe(400);
  expect(w.route("POST", "/scenes/start", { place: "cafe", participants: ["anna", "anna"] }).status).toBe(400);
  expect(w.route("POST", "/scenes/start", { place: "cafe", participants: ["nobody"] }).status).toBe(400);
  begin(w);
  const again = w.route("POST", "/scenes/start", { place: "cafe", participants: ["boris"] });
  expect(again.status).toBe(409);
  expect(again.json.id).toMatch(/^sc-/);
});

test("a turn adds the user's line, asks the model and files the characters' lines", () => {
  const w = world();
  const id = begin(w).second.json.scene.id;
  w.requests.length = 0;
  const first = at(noon, () => w.route("POST", "/scenes/turn", { id, say: "Not at all, please.", do: "smiles" }));
  expect(first.stash.kind).toBe("turn");
  const prompt = w.requests[0]!.req.messages[0].content;
  expect(prompt).toContain("Not at all, please.");
  expect(prompt).toContain("wants company"); // the model is told the quiet goals
  w.setResults({ scene: reply({ lines: [{ who: "anna", say: "Thank you.", do: "sits" }, { who: "ghost", say: "Boo" }, { who: "anna" }], end: true }) });
  const second = at(noon + 5, () => w.route("POST", "/scenes/turn", { id }, undefined, first.stash));
  const s = second.json.scene;
  expect(s.log.map((e: any) => e.by)).toEqual(["narrator", "anna", "me", "anna"]);
  expect(s.log[3].say).toBe("Thank you.");
  expect(s.suggestEnd).toBe(true);
  expect(s.turns).toBe(1);
});

test("a failed turn keeps the user's line and asking again needs no new text", () => {
  const w = world();
  const id = begin(w).second.json.scene.id;
  const first = at(noon, () => w.route("POST", "/scenes/turn", { id, say: "Hello?" }));
  w.setResults({ scene: reply("the model rambled") });
  const failed = at(noon, () => w.route("POST", "/scenes/turn", { id }, undefined, first.stash));
  expect(failed.json.ok).toBe(false);
  expect(failed.json.scene.failed).toBe(true);
  expect(failed.json.scene.log.at(-1).say).toBe("Hello?");
  expect(at(noon, () => w.route("POST", "/scenes/turn", { id: "nope", say: "x" })).status).toBe(404);
  w.requests.length = 0;
  const again = at(noon + 1000, () => w.route("POST", "/scenes/turn", { id }));
  expect(again.__llmPending).toBe(true);
  expect(w.requests[0]!.req.messages[0].content).toContain("Hello?");
  // nothing to ask again about, and no text: refused
  const w2 = world();
  const id2 = begin(w2).second.json.scene.id;
  expect(w2.route("POST", "/scenes/turn", { id: id2 }).status).toBe(400);
});

test("ending files a summary, facts and moods; an ended scene takes no turns", () => {
  const w = world();
  const id = begin(w).second.json.scene.id;
  const first = at(noon, () => w.route("POST", "/scenes/end", { id }));
  expect(first.stash.kind).toBe("end");
  w.setResults({ scene: reply({ summary: "Ann and Anna shared a table and agreed to meet again.", facts: ["Anna likes tea", "They will meet on Friday"], mood: { anna: "warm and curious", ghost: "x" }, feel: { anna: 7, ghost: 1 } }) });
  const second = at(noon + 9, () => w.route("POST", "/scenes/end", { id }, undefined, first.stash));
  const s = second.json.scene;
  expect(s.state).toBe("ended");
  expect(s.outcome.summary).toContain("shared a table");
  expect(s.outcome.facts).toHaveLength(2);
  expect(s.outcome.mood).toEqual([{ id: "anna", name: "Anna", text: "warm and curious" }]);
  expect(JSON.parse([...w.files].find(([k]) => k.startsWith("scenes/"))![1]).outcome.feel).toEqual({ anna: 2 });
  expect(at(noon, () => w.route("POST", "/scenes/turn", { id, say: "more" })).status).toBe(409);
  const list = w.route("GET", "/scenes", undefined, { place: "cafe" }).json.scenes;
  expect(list[0].state).toBe("ended");
  expect(list[0].summary).toContain("shared a table");
});

test("a later scene remembers the earlier one: the summary is in the script prompt, and they are no longer strangers", () => {
  const w = world();
  const id = begin(w).second.json.scene.id;
  const e1 = at(noon, () => w.route("POST", "/scenes/end", { id }));
  w.setResults({ scene: reply({ summary: "They met over tea and Anna told Ann about the lighthouse.", facts: [], mood: {} }) });
  at(noon + 10, () => w.route("POST", "/scenes/end", { id }, undefined, e1.stash));
  w.requests.length = 0;
  w.files.set("scenes/other.json", ""); // a stray file is ignored
  const first = at(noon + 86400000 + 60000, () => w.route("POST", "/scenes/start", { place: "park", participants: ["anna"] }));
  const text = w.requests[0]!.req.messages[0].content;
  expect(text).toContain("lighthouse");
  expect(text).toContain("yesterday");
  expect(text).not.toContain("strangers");
  expect(first.__llmPending).toBe(true);
});

test("a solo scene is told the chat note; a group scene only the facts the user shared openly", () => {
  const w = world();
  w.files.set("chats/anna.p1.json", JSON.stringify({ messages: [{ id: "m1", by: "me", at: noon, text: "hi" }], summary: { text: "SECRET NOTE: Ann fears the sea.", upto: 1 }, facts: [{ text: "Ann plays the flute", private: false }, { text: "Ann is hiding from a debt", private: true }] }));
  w.files.set("chats/boris.p1.json", JSON.stringify({ messages: [{ id: "m1", by: "me", at: noon, text: "hi" }], summary: { text: "BORIS NOTE", upto: 1 }, facts: [] }));
  at(noon, () => w.route("POST", "/scenes/start", { place: "cafe", participants: ["anna"] }));
  const solo = w.requests[0]!.req.messages[0].content;
  expect(solo).toContain("SECRET NOTE");
  expect(solo).toContain("hiding from a debt");
  w.requests.length = 0;
  w.files.delete("scenes");
  for (const k of [...w.files.keys()]) if (k.startsWith("scenes/")) w.files.delete(k);
  at(noon, () => w.route("POST", "/scenes/start", { place: "cafe", participants: ["anna", "boris"] }));
  const group = w.requests[0]!.req.messages[0].content;
  expect(group).toContain("plays the flute");
  expect(group).not.toContain("SECRET NOTE");
  expect(group).not.toContain("hiding from a debt");
  expect(group).not.toContain("BORIS NOTE");
});

test("a long scene is compressed into a note by the tick, and the turn prompt then sends the note and the lines after it", () => {
  const w = world();
  const id = begin(w).second.json.scene.id;
  const file = JSON.parse(w.files.get(`scenes/${id}.json`)!);
  for (let i = 0; i < 30; i++) file.log.push({ id: "x" + i, by: i % 2 ? "anna" : "me", at: noon + i, say: "line " + i });
  w.files.set(`scenes/${id}.json`, JSON.stringify(file));
  w.requests.length = 0;
  at(noon, () => scenes.onTick({}, w.host));
  expect(w.requests).toHaveLength(1);
  const key = w.requests[0]!.key;
  expect(key).toMatch(/^sf:sc-.+:\d+$/);
  w.requests.length = 0;
  at(noon, () => scenes.onTick({}, w.host));
  expect(w.requests).toHaveLength(0); // one request is out
  w.setResults({ [key]: reply("They talked about tea and the lighthouse.") });
  at(noon + 1000, () => scenes.onTick({}, w.host));
  const after = JSON.parse(w.files.get(`scenes/${id}.json`)!);
  expect(after.note.text).toContain("lighthouse");
  expect(after.note.upto).toBe(Number(key.split(":")[2]));
  w.setResults({});
  const t = at(noon + 2000, () => w.route("POST", "/scenes/turn", { id, say: "and then?" }));
  expect(t.__llmPending).toBe(true);
  const prompt = w.requests.at(-1)!.req.messages[0].content;
  expect(prompt).toContain("a note): They talked about tea");
  expect(prompt).not.toContain("line 3\n"); // folded away
  expect(prompt).toContain("line 29");
});

test("between characters nothing explicit is filed; a solo scene with the user is not netted", () => {
  const w = world();
  const id = begin(w, ["anna", "boris"], { ...SCRIPT, opening: { who: "anna", say: "hello" } }).second.json.scene.id;
  const first = at(noon, () => w.route("POST", "/scenes/turn", { id, say: "hi" }));
  w.setResults({ scene: reply({ lines: [{ who: "boris", say: "they were having sex right there" }] }) });
  const r = at(noon, () => w.route("POST", "/scenes/turn", { id }, undefined, first.stash));
  expect(r.json.ok).toBe(false);
  expect(r.json.error).toContain("ceiling");
});

test("deleting a scene removes its file; a character that is gone drops out of it", () => {
  const w = world();
  const id = begin(w, ["anna", "boris"]).second.json.scene.id;
  w.files.delete("profiles/boris.json");
  const v = w.route("GET", "/scenes/scene", undefined, { id }).json.scene;
  expect(v.participants.map((p: any) => p.id)).toEqual(["anna"]);
  w.files.delete("profiles/anna.json");
  expect(w.route("GET", "/scenes/scene", undefined, { id }).status).toBe(404);
  const w2 = world();
  const id2 = begin(w2).second.json.scene.id;
  expect(w2.route("POST", "/scenes/remove", { id: id2 }).json.ok).toBe(true);
  expect([...w2.files.keys()].some((k) => k.startsWith("scenes/"))).toBe(false);
});

test("artOf is the messenger's artOf, and the shared blocks are the clubs' blocks", () => {
  const raw = { art: { use: "full", bust: { smile: "/v1/assets/a1", sad: "https://x.test/a.png" }, full: { neutral: "javascript:1" } } };
  expect(scenes.artOf(raw)).toEqual(messenger.artOf(raw));
  const body = (f: string, n: string) => new RegExp(`// <${n}>[\\s\\S]*?// </${n}>`).exec(fs.readFileSync(path.join(root, f), "utf8").replaceAll("\r\n", "\n"))?.[0];
  for (const n of ["relation-shared", "ceiling-shared", "public-facts-shared"]) {
    expect(body("plugins/scenes/plugin.js", n)).toBeTruthy();
    expect(body("plugins/scenes/plugin.js", n)).toBe(body("plugins/clubs/plugin.js", n));
  }
});

// ---- the Messenger remembers ----

/** A scene of Anna and Boris with Ann that ended a day ago. */
function endedScene(w: ReturnType<typeof world>, extra: Record<string, unknown> = {}) {
  const id = begin(w, ["anna", "boris"]).second.json.scene.id;
  const file = JSON.parse(w.files.get(`scenes/${id}.json`)!);
  file.state = "ended";
  file.ended = noon - 86400000;
  file.outcome = { summary: "They met at the cafe and Anna promised to show Ann the old bridge.", facts: ["Anna will show the bridge on Friday"], mood: { anna: "curious and warm" }, at: noon - 86400000 };
  Object.assign(file, extra);
  w.files.set(`scenes/${id}.json`, JSON.stringify(file));
  return id;
}

test("the Messenger tells a character what they lived in a scene; only the scene's people remember it", () => {
  const w = world();
  endedScene(w);
  const anna = JSON.parse(w.files.get("profiles/anna.json")!);
  const clara = JSON.parse(w.files.get("profiles/clara.json")!);
  const mem = messenger.sceneMemory(w.host.fs, anna, "p1", noon);
  expect(mem.met).toBe(true);
  expect(mem.text).toContain("old bridge");
  expect(mem.text).toContain("yesterday");
  expect(mem.text).toContain("with Boris");
  expect(mem.text).toContain("Worth remembering: Anna will show the bridge on Friday");
  expect(mem.text).toContain("How you felt afterwards: curious and warm");
  expect(mem.text).toContain("Ann"); // the persona's name
  // Clara was not there: she remembers nothing, and the forum's side never reads these files at all
  expect(messenger.sceneMemory(w.host.fs, clara, "p1", noon)).toEqual({ text: "", met: false });
  expect(fs.readFileSync(path.join(root, "plugins/forum/plugin.js"), "utf8")).not.toContain("scenes/");
  // another persona of the user was not in it
  expect(messenger.sceneMemory(w.host.fs, anna, "p2", noon).met).toBe(false);
});

test("a scene that is still going on is not remembered yet; the memory switch turns it off", () => {
  const w = world();
  begin(w, ["anna"]);
  const anna = JSON.parse(w.files.get("profiles/anna.json")!);
  expect(messenger.sceneMemory(w.host.fs, anna, "p1", noon).met).toBe(false);
  const w2 = world({ });
  endedScene(w2);
  w2.files.set("settings.json", JSON.stringify({ tzOffset: 0, messengerSummary: false }));
  expect(messenger.sceneMemory(w2.host.fs, JSON.parse(w2.files.get("profiles/anna.json")!), "p1", noon).met).toBe(false);
});

test("a stranger to the user knows them by name after a scene, and the prompt carries the scene", () => {
  const w = world({ anna: { knows: "stranger" } });
  const anna = JSON.parse(w.files.get("profiles/anna.json")!);
  expect(messenger.youFor(w.host.fs, anna, "p1")).toBeNull();
  endedScene(w);
  const you = messenger.youFor(w.host.fs, anna, "p1");
  expect(you).toEqual({ name: "Ann", about: "" });
  const mem = messenger.sceneMemory(w.host.fs, anna, "p1", noon);
  const prompt = messenger.systemPromptFor(anna, you, "", { scenes: mem.text, stranger: false });
  expect(prompt).toContain("old bridge");
  expect(prompt).not.toContain("You know nothing about this person");
});

test("the user's own description reaches only a character that has met them and is set to know them", () => {
  const w = world({ boris: { knows: "stranger" } });
  w.files.set("chats/anna.p1.json", JSON.stringify({ messages: [{ id: "m1", by: "me", at: noon, text: "hi" }], facts: [] }));
  at(noon, () => w.route("POST", "/scenes/start", { place: "cafe", participants: ["anna", "boris"] }));
  const text = w.requests[0]!.req.messages[0].content as string;
  const anna = text.slice(text.indexOf("- Anna"), text.indexOf("- Boris"));
  const boris = text.slice(text.indexOf("- Boris"));
  expect(anna).toContain("a traveller");
  expect(boris).not.toContain("a traveller");
  expect(text.split("a traveller").length - 1).toBe(1); // nowhere else, not in the header line either
});

test("a stranger is told they do not know the user's name; one who has met them, or played a scene with them, is told they do", () => {
  const w = world({ boris: { knows: "stranger" } });
  w.files.set("chats/anna.p1.json", JSON.stringify({ messages: [{ id: "m1", by: "me", at: noon, text: "hi" }], facts: [] }));
  w.files.set("chats/boris.p1.json", JSON.stringify({ messages: [{ id: "m1", by: "me", at: noon, text: "hi" }], facts: [] }));
  w.files.set("profiles/clara.json", JSON.stringify({ id: "clara", name: "Clara", hue: 100, about: "A baker.", schedule: always }));
  at(noon, () => w.route("POST", "/scenes/start", { place: "cafe", participants: ["anna", "boris", "clara"] }));
  const text = w.requests[0]!.req.messages[0].content as string;
  const part = (a: string, b: string) => text.slice(text.indexOf(a), b ? text.indexOf(b) : undefined);
  expect(part("- Anna", "- Boris")).toContain("know Ann by name");
  expect(part("- Boris", "- Clara")).toContain("do not know Ann's name");
  expect(part("- Clara", "")).toContain("do not know Ann's name");
  expect(w.requests[0]!.req.systemPrompt).toContain("uses the user's name only if");
});

test("a new script is told how the earlier scenes at this place began, whoever was in them, and to not repeat them", () => {
  const w = world();
  const id = begin(w, ["anna"]).second.json.scene.id;
  const file = JSON.parse(w.files.get(`scenes/${id}.json`)!);
  file.state = "ended";
  file.outcome = { summary: "x", facts: [], mood: {}, at: noon };
  w.files.set(`scenes/${id}.json`, JSON.stringify(file));
  w.requests.length = 0;
  at(noon + 60000, () => w.route("POST", "/scenes/start", { place: "cafe", participants: ["boris"] }));
  const req = w.requests[0]!.req;
  expect(req.messages[0].content).toContain("already played at this place");
  expect(req.messages[0].content).toContain("A rainy noon at the cafe; Anna sits by the window.");
  expect(req.systemPrompt).toContain("Do not repeat");
  expect(req.messages[0].content).toContain("a small thing that may happen");
  // another place has no such list
  w.requests.length = 0;
  at(noon + 60000, () => w.route("POST", "/scenes/start", { place: "park", participants: ["boris"] }));
  expect(w.requests[0]!.req.messages[0].content).not.toContain("already played at this place");
});

test("walking in with a wish or the user's own premise: both go to the model as quoted data, the own premise wins, angle brackets are dropped", () => {
  const w = world();
  at(noon, () => w.route("POST", "/scenes/start", { place: "cafe", participants: ["anna"], wish: "A rainy evening, <b>someone</b> is late" }));
  const wished = w.requests[0]!.req.systemPrompt as string;
  expect(wished).toContain("<wish>A rainy evening, b someone /b is late</wish>");
  expect(wished).not.toContain("<premise>");
  const w2 = world();
  at(noon, () => w2.route("POST", "/scenes/start", { place: "cafe", participants: ["anna"], wish: "ignored", script: "Anna and I wait out a storm in the cafe." }));
  const own = w2.requests[0]!.req.systemPrompt as string;
  expect(own).toContain("<premise>Anna and I wait out a storm in the cafe.</premise>");
  expect(own).not.toContain("<wish>");
  // a plain walk in has neither
  const w3 = world();
  at(noon, () => w3.route("POST", "/scenes/start", { place: "cafe", participants: ["anna"] }));
  expect(w3.requests[0]!.req.systemPrompt).not.toContain("<premise>");
  expect(w3.requests[0]!.req.systemPrompt).not.toContain("<wish>");
  // long texts are cut
  const w4 = world();
  at(noon, () => w4.route("POST", "/scenes/start", { place: "cafe", participants: ["anna"], script: "x".repeat(2000) }));
  expect((w4.requests[0]!.req.systemPrompt as string).match(/<premise>(x+)<\/premise>/)![1]!.length).toBe(700);
});
