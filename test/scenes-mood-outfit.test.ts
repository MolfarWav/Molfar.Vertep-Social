// The face (mood) a model names for a line, and the wardrobe a scene dresses a character in (local work, branch city).
import { expect, test } from "bun:test";
import path from "node:path";
import { MOOD_HELP as CLIENT_MOOD_HELP, ART_EXPRS, moodExpr } from "../src/screens/profiles/art";
import { exprFor, lineFor, roomStage } from "../src/screens/messenger/scene-rules";

const root = path.resolve(import.meta.dir, "..");
const scenes = await import(path.join(root, "plugins/scenes/plugin.js"));
const messenger = await import(path.join(root, "plugins/messenger/plugin.js"));
const clubs = await import(path.join(root, "plugins/clubs/plugin.js"));

const A = "/v1/assets/a1";
const B = "/v1/assets/b2";
const C = "/v1/assets/c3";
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

const ART = {
  bust: { neutral: A },
  outfits: {
    formal: { bust: { neutral: B }, note: "a navy work blazer" },
    swim: { bust: { neutral: C } },
    x1: { name: "Armour", note: "for fights", bust: { neutral: C } },
    home: { note: "a soft cardigan" }, // no pictures: never offered
    underwear: { bust: { neutral: C } }, // never in a place of the town
  },
  worn: "swim",
};

function world(adult = true) {
  const files = new Map<string, string>();
  files.set("settings.json", JSON.stringify({ tzOffset: 0, models: { messenger: "prov/chat" } }));
  files.set("profiles/anna.json", JSON.stringify({ id: "anna", name: "Anna", hue: 100, about: "A weaver.", schedule: always, adult, art: ART }));
  files.set("profiles/boris.json", JSON.stringify({ id: "boris", name: "Boris", hue: 20, about: "A fisher.", schedule: always }));
  files.set("you.json", JSON.stringify({ active: "p1", personas: [{ id: "p1", name: "Ann", about: "The user." }] }));
  files.set("city/places.json", JSON.stringify({ places: [{ id: "cafe", name: "The cafe", text: "Coffee." }, { id: "office", name: "The office", text: "Desks and a quiet hum." }] }));
  const requests: { key: string; req: any }[] = [];
  let results: Record<string, unknown> = {};
  const host: any = { fs: memFs(files), llm: { get results() { return results; }, request: (key: string, req: any) => void requests.push({ key, req }) } };
  const route = (method: string, p: string, body?: unknown, query?: unknown, stash?: unknown) => scenes.handleRoute({ method, path: p, body, query, ...(stash ? { stash } : {}) }, host);
  return { files, requests, route, setResults: (r: Record<string, unknown>) => (results = r) };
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
const reply = (o: unknown) => ({ text: JSON.stringify(o) });

function begin(w: ReturnType<typeof world>, script: unknown, place = "office", people = ["anna"]) {
  const first = at(noon, () => w.route("POST", "/scenes/start", { place, participants: people }));
  w.setResults({ scene: reply(script) });
  const second = at(noon, () => w.route("POST", "/scenes/start", { place, participants: people }, undefined, first.stash));
  return second.json.scene;
}
const SCRIPT = { premise: "A quiet morning at the office.", opening: { who: "anna", say: "Morning.", do: "puts down a folder", mood: "smirk" }, goals: {}, beats: [], end: "" };

test("the mood table is the same in the client and in the three plugins, and names exactly the twelve faces", () => {
  expect(Object.keys(CLIENT_MOOD_HELP)).toEqual([...ART_EXPRS]);
  for (const p of [scenes, messenger, clubs]) {
    expect(p.MOOD_HELP).toEqual(CLIENT_MOOD_HELP);
    expect(p.MOOD_LIST).toBe(scenes.MOOD_LIST);
    expect(p.moodId(" Love ")).toBe("love");
    expect(p.moodId("happy")).toBe("");
    expect(p.moodId(5)).toBe("");
  }
  expect(moodExpr("scared")).toBe("scared");
  expect(moodExpr("happy")).toBeNull();
});

test("the face the model chose wins over the emoji; the emoji is the way for a line with none", () => {
  expect(exprFor("гарного дня 😍", "scared")).toBe("scared");
  expect(exprFor("гарного дня 😍", "nonsense")).toBe("love");
  expect(exprFor("Привіт.", "disgust")).toBe("disgust");
  expect(exprFor("Привіт.")).toBe("neutral");
  const items = [{ kind: "msg" as const, who: "mavka", time: "10:00", text: "ну-ну", mood: "smirk" }];
  expect(lineFor(items, "mavka")?.mood).toBe("smirk");
  const stage = roomStage([{ id: "1", by: "a", text: "hm", mood: "sad", mine: false }], [{ id: "a" }]);
  expect(stage.line).toEqual({ text: "hm", mood: "sad", answered: false });
});

test("the messenger cuts the mood marker from a reply and keeps the face; an unknown face is cut and not kept", () => {
  expect(messenger.takeMood("Ну привіт 😏 [[mood: smirk]]")).toEqual({ text: "Ну привіт 😏", mood: "smirk" });
  expect(messenger.takeMood("a [[Mood:LOVE]] b [[mood: sad]]")).toEqual({ text: "a b", mood: "love" });
  expect(messenger.takeMood("Hi [[mood: happy]]")).toEqual({ text: "Hi", mood: "" });
  expect(messenger.takeMood("no marker")).toEqual({ text: "no marker", mood: "" });
  expect(clubs.takeMood("Hi [[mood: scared]]")).toEqual(messenger.takeMood("Hi [[mood: scared]]"));
  // asked for only when the character has art, and only once, with every id named
  const hint = messenger.MOOD_HINT();
  for (const e of ART_EXPRS) expect(hint).toContain(e + " (");
  const withArt = messenger.systemPromptFor({ name: "A", voice: {}, art: {} }, { name: "Ann" }, [], { mood: true });
  const without = messenger.systemPromptFor({ name: "A", voice: {} }, { name: "Ann" }, [], {});
  expect(withArt).toContain("[[mood: id]]");
  expect(without).not.toContain("[[mood:");
});

test("a scene script carries the opening face and, for a character with wardrobes, what they wear here", () => {
  const w = world();
  const s = begin(w, { ...SCRIPT, outfits: { anna: "formal", ghost: "swim" } });
  const prompt = w.requests[0]!.req.systemPrompt + w.requests[0]!.req.messages[0].content;
  // the model sees the ids with the words it can tell apart, only for wardrobes that have pictures, never underwear
  expect(prompt).toContain("Wardrobes to choose from for this scene: everyday = their usual clothes; formal = formal clothes");
  expect(prompt).toContain("(a navy work blazer)");
  expect(prompt).toContain("x1 = Armour: for fights");
  expect(prompt).not.toContain("home =");
  expect(prompt).not.toContain("underwear =");
  expect(prompt).toContain("\"outfits\"");
  expect(prompt).toContain(scenes.MOOD_LIST);
  expect(s.log[1].mood).toBe("smirk");
  // the stage reads the wardrobe the scene chose, not the one worn in the chats (swim)
  const anna = s.participants[0];
  expect(anna.art.bust.neutral).toBe(B);
  expect(anna.art.outfit).toBe("formal");
  // a turn is told what they have on
  const turn = at(noon, () => w.route("POST", "/scenes/turn", { id: s.id, say: "Hi" }));
  expect(w.requests.at(-1)!.req.messages[0].content).toContain("What you are wearing right now: formal clothes");
  w.setResults({ scene: reply({ lines: [{ who: "anna", say: "Hello.", mood: "love" }, { who: "anna", say: "Really.", mood: "nonsense" }] }) });
  const done = at(noon + 5, () => w.route("POST", "/scenes/turn", { id: s.id }, undefined, turn.stash));
  expect(done.json.scene.log.filter((e: any) => e.by === "anna").map((e: any) => e.mood)).toEqual(["smirk", "love", undefined]);
  // it is kept in the file: reading the scene again gives the same wardrobe
  const again = at(noon + 9, () => w.route("GET", "/scenes/scene", undefined, { id: s.id }));
  expect(again.json.scene.participants[0].art.outfit).toBe("formal");
});

test("a bad choice falls back: unknown, wardrobe without pictures, underwear; \"everyday\" is a choice; none keeps the chats' wardrobe", () => {
  for (const choice of ["home", "underwear", "x2", "nonsense", 5]) {
    const s = begin(world(), { ...SCRIPT, outfits: { anna: choice } });
    expect(s.participants[0].art.outfit).toBe("swim"); // what they wear in the chats
  }
  expect(begin(world(), { ...SCRIPT, outfits: { anna: "everyday" } }).participants[0].art.outfit).toBeUndefined();
  expect(begin(world(), { ...SCRIPT, outfits: { anna: " Swim " } }).participants[0].art.outfit).toBe("swim");
  expect(begin(world(), SCRIPT).participants[0].art.outfit).toBe("swim");
  // a character with no wardrobes is not asked
  const w = world();
  begin(w, SCRIPT, "office", ["boris"]);
  expect(w.requests[0]!.req.systemPrompt + w.requests[0]!.req.messages[0].content).not.toContain("Wardrobes to choose from");
});

test("wardrobeOptions lists wardrobes with pictures only, in the model's words", () => {
  const opts = scenes.wardrobeOptions({ art: ART, adult: true });
  expect(opts.map((o: any) => o.id)).toEqual(["formal", "swim", "x1"]);
  expect(opts[0].what).toContain(`${"formal clothes"}`);
  expect(scenes.wardrobeOptions({})).toEqual([]);
});

// ---- the mood (vibe) of a scene and of a chat, scenes at a home, underwear only for an explicit scene at a home

import { VIBES as CLIENT_VIBES, vibesOpen } from "../src/screens/city/scene-rules";

const start = (w: ReturnType<typeof world>, body: Record<string, unknown>, script: unknown = SCRIPT) => {
  const first = at(noon, () => w.route("POST", "/scenes/start", body));
  if (!first.__llmPending) return first;
  w.setResults({ scene: reply(script) });
  return at(noon, () => w.route("POST", "/scenes/start", body, undefined, first.stash));
};

test("the moods are one table in the client, the scenes plugin and the messenger; romantic and explicit need one adult character", () => {
  expect([...CLIENT_VIBES]).toEqual(scenes.VIBES);
  expect(messenger.VIBES).toEqual(scenes.VIBES);
  expect(messenger.VIBE_LINE).toEqual(scenes.VIBE_LINE);
  expect(Object.keys(scenes.VIBE_LINE)).toEqual(scenes.VIBES);
  expect(vibesOpen([{ adult: true }])).toEqual([...CLIENT_VIBES]);
  expect(vibesOpen([{ adult: false }])).toEqual(["calm", "playful", "work", "tense"]);
  expect(vibesOpen([{ adult: true }, { adult: true }])).toEqual(["calm", "playful", "work", "tense"]);
  expect(messenger.vibesOf({ adult: true })).toEqual(scenes.VIBES);
  expect(messenger.vibesOf({})).toEqual(["calm", "playful", "work", "tense"]);
});

test("a scene's mood is checked, goes into the script and the turns, and is kept", () => {
  const w = world();
  expect(start(w, { place: "cafe", participants: ["anna"], vibe: "nonsense" }).status).toBe(400);
  expect(start(world(false), { place: "cafe", participants: ["anna"], vibe: "explicit" }).status).toBe(400);
  expect(start(world(), { place: "cafe", participants: ["anna", "boris"], vibe: "romantic" }).status).toBe(400); // only a scene of one
  const done = start(w, { place: "office", participants: ["anna"], vibe: "work" });
  expect(done.status).toBe(200);
  expect(done.json.scene.vibe).toBe("work");
  const prompt = w.requests[0]!.req.systemPrompt;
  expect(prompt).toContain("The user chose the mood of this scene: working");
  const turn = at(noon, () => w.route("POST", "/scenes/turn", { id: done.json.scene.id, say: "Hi" }));
  expect(turn.__llmPending).toBe(true);
  expect(w.requests.at(-1)!.req.systemPrompt).toContain("Keep every line in this mood.");
  expect(at(noon, () => w.route("GET", "/scenes/scene", undefined, { id: done.json.scene.id })).json.scene.vibe).toBe("work");
  // none chosen: no line
  const w2 = world();
  start(w2, { place: "office", participants: ["anna"] });
  expect(w2.requests[0]!.req.systemPrompt).not.toContain("chose the mood");
});

test("a home is a place: the user's own flat takes one to four guests, a character's flat needs its owner", () => {
  const w = world();
  const mine = start(w, { place: "home:me", participants: ["anna", "boris"] });
  expect(mine.status).toBe(200);
  expect(mine.json.scene.place).toEqual({ id: "home:me", name: "Ann's home" });
  expect(w.requests[0]!.req.messages[0].content).toContain("Place: Ann's home (The flat where Ann lives. The characters are their guests.)");
  const theirs = start(world(), { place: "home:anna", participants: ["anna"] });
  expect(theirs.status).toBe(200);
  expect(theirs.json.scene.place.name).toBe("Anna's home");
  expect(start(world(), { place: "home:anna", participants: ["boris"] }).status).toBe(400); // the owner must be there
  expect(start(world(), { place: "home:ghost", participants: ["boris"] }).status).toBe(404);
  // two scenes at one home are not going on at once
  const again = at(noon, () => w.route("POST", "/scenes/start", { place: "home:me", participants: ["boris"] }));
  expect(again.status).toBe(409);
});

test("underwear is a wardrobe to choose only in an explicit scene at a home with an adult character", () => {
  const UW = { ...SCRIPT, outfits: { anna: "underwear" } };
  const offered = (w: ReturnType<typeof world>) => w.requests[0]!.req.messages[0].content.includes("underwear =");
  // explicit + home + adult: offered, and taken when chosen
  const w = world();
  const ok = start(w, { place: "home:anna", participants: ["anna"], vibe: "explicit" }, UW);
  expect(offered(w)).toBe(true);
  expect(ok.json.scene.participants[0].art.outfit).toBe("underwear");
  // the same at a place of the town, a calm scene at a home, or a character who is not an adult: not offered, the choice is dropped
  const elsewhere = world();
  const a = start(elsewhere, { place: "office", participants: ["anna"], vibe: "explicit" }, UW);
  expect(offered(elsewhere)).toBe(false);
  expect(a.json.scene.participants[0].art.outfit).toBe("swim");
  const calm = world();
  const b = start(calm, { place: "home:anna", participants: ["anna"], vibe: "calm" }, UW);
  expect(offered(calm)).toBe(false);
  expect(b.json.scene.participants[0].art.outfit).toBe("swim");
  const kid = world(false);
  expect(start(kid, { place: "home:anna", participants: ["anna"], vibe: "explicit" }, UW).status).toBe(400);
  const kidCalm = world(false);
  const c = start(kidCalm, { place: "home:anna", participants: ["anna"], vibe: "calm" }, UW);
  expect(offered(kidCalm)).toBe(false);
  expect(c.json.scene.participants[0].art.outfit).toBe("swim");
});

test("a chat has its own mood: set by a route that checks it, shown in the view and told to the model", () => {
  const files = new Map<string, string>();
  const requests: { key: string; req: any }[] = [];
  const host: any = {
    fs: memFs(files),
    llm: { results: {}, request: (key: string, req: any) => void requests.push({ key, req }) },
    net: { results: {}, request: () => {} },
  };
  files.set("settings.json", JSON.stringify({ tzOffset: 0, models: { messenger: "prov/chat" } }));
  files.set("profiles/anna.json", JSON.stringify({ id: "anna", name: "Anna", hue: 100, about: "A weaver.", schedule: always, adult: true }));
  files.set("profiles/boris.json", JSON.stringify({ id: "boris", name: "Boris", hue: 20, about: "A fisher.", schedule: always }));
  files.set("you.json", JSON.stringify({ active: "p1", personas: [{ id: "p1", name: "Ann", about: "The user." }] }));
  const call = (method: string, p: string, body?: unknown) => messenger.handleRoute({ method, path: p, ...(method === "GET" ? { query: body } : { body }) }, host);
  const set = (id: string, vibe: string) => call("POST", "/messenger/vibe", { id, vibe });
  expect(set("ghost", "calm").status).toBe(404);
  expect(set("anna", "nonsense").status).toBe(400);
  expect(set("boris", "explicit").status).toBe(400); // not marked as an adult
  expect(set("boris", "romantic").status).toBe(400);
  const ok = set("anna", "explicit");
  expect(ok.status).toBe(200);
  expect(ok.json.chat.vibe).toBe("explicit");
  expect(ok.json.chat.vibes).toEqual(scenes.VIBES);
  expect(set("boris", "work").json.chat.vibes).toEqual(["calm", "playful", "work", "tense"]);
  // kept in the chat file, and read back
  expect(call("GET", "/messenger/chat", { id: "anna" }).json.chat.vibe).toBe("explicit");
  expect(set("anna", "").json.chat.vibe).toBe("");
  // the prompt line, only while a mood is set
  const line = messenger.systemPromptFor({ name: "Anna", voice: {} }, { name: "Ann" }, [], { vibe: "playful" });
  expect(line).toContain("The user chose the mood of this conversation: playful: light, jokes, teasing, small mischief. Write in that mood.");
  expect(messenger.systemPromptFor({ name: "Anna", voice: {} }, { name: "Ann" }, [], {})).not.toContain("chose the mood");
  expect(messenger.systemPromptFor({ name: "Anna", voice: {} }, { name: "Ann" }, [], { vibe: "bogus" })).not.toContain("chose the mood");
});
