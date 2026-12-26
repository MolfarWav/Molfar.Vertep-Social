// Inputs that pin "Classic: Scenes" to the two prompts the scenes wrote by hand before presets (docs/PRESETS.md, sections 4.5 and 8).
// The expected requests are test/fixtures/scenes-classic.json, captured from `scenarioRequest` and `turnRequest` before they were moved.
// The clock and the dice are fixed, so the same input always gives the same bytes.

export const NOW = Date.UTC(2026, 10, 10, 19, 30, 0);
const DAY = 86400000;

export function memFs(files = new Map<string, string>()) {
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

const asset = (n: string) => "/v1/assets/" + n;

/** A town: Anna (adult, wardrobes, chats, a relation), Boris (a rival of hers), Clara (nothing but a name), a persona, two places, lore, an earlier scene. */
export function town(change: { settings?: Record<string, unknown>; you?: null; anna?: Record<string, unknown> } = {}) {
  const f = memFs();
  const put = (p: string, v: unknown) => f.write(p, JSON.stringify(v));
  put("settings.json", { tzOffset: -120, models: { messenger: "prov/chat", scene: "prov/scene" }, ...change.settings });
  put("profiles/anna.json", {
    id: "anna", name: "Anna", hue: 100, about: "A weaver who loves quiet.", interests: ["looms", "rain", "old maps"], adult: true,
    voice: { text: "Short, dry, kind.", never: ["lol", "bro"], length: 1 },
    inner: { traits: { shyness: 90, patience: 80 }, spectra: { reserved_emotional: 20 }, wants: ["a quiet spring"], fears: ["crowds"], coping: "goes silent", soft: ["holds dear: her loom"] },
    art: { portrait: { neutral: asset("a1") }, outfits: { formal: { portrait: { neutral: asset("a2") } }, home: { portrait: { neutral: asset("a3") }, note: "a grey sweater" } } },
    ...change.anna,
  });
  put("profiles/boris.json", { id: "boris", name: "Boris", about: "A fisher.", interests: ["nets"], adult: true, voice: {} });
  put("profiles/clara.json", { id: "clara", name: "Clara", about: "", voice: {} });
  if (change.you !== null) put("you.json", { active: "p1", personas: [{ id: "p1", name: "Ann", about: "A traveller." }] });
  put("city/places.json", {
    districts: [{ id: "old", name: "Old quarter" }],
    places: [
      { id: "cafe", name: "The cafe", text: "Coffee and a window table.", district: "old" },
      { id: "park", name: "The park", text: "", district: "old" },
    ],
  });
  put("chats/anna.p1.json", { persona: "p1", messages: [{ id: "m1", from: "user", at: NOW - DAY, text: "hi" }], summary: { text: "They spoke about the harbour." }, facts: [{ text: "Ann has a cat", private: false }, { text: "Ann is afraid of the dark", private: true }] });
  put("life/people/anna.json", { people: [{ key: "u:p1", name: "Ann", note: "curious, a little loud", feel: 4, lvl: "friend" }, { key: "c:boris", name: "Boris", note: "owes me a net", feel: -4, lvl: "acquaintance" }] });
  put("lore/entries.json", {
    entries: [
      { id: "l1", book: "world", title: "The bridge", text: "The old bridge is closed at night.", kind: "rule", always: true, on: true },
      { id: "l2", book: "anna", title: "Her mother", text: "Anna's mother taught her to weave.", kind: "other", always: true, private: true, on: true },
      { id: "l3", book: "boris", title: "The boat", text: "Boris sank his father's boat.", kind: "other", keys: ["boat"], private: true, on: true },
    ],
  });
  put("scenes/sc-old.json", {
    id: "sc-old", place: { id: "cafe", name: "The cafe" }, participants: ["anna"], persona: "p1", state: "ended", started: NOW - 3 * DAY, ended: NOW - 3 * DAY + 1000,
    scenario: { premise: "A foggy morning; Anna counts her change at the counter.", goals: {}, beats: [], end: "" }, log: [], note: { text: "", upto: 0 },
    outcome: { summary: "They shared a pot of tea and spoke of maps.", facts: [], mood: {}, at: NOW - 3 * DAY },
  });
  return f;
}

const entry = (i: number, by: string, extra: Record<string, unknown>) => ({ id: "e" + i, by, at: NOW - 1000 + i, ...extra });
const empty = { premise: "", goals: {}, beats: [], end: "" };
const played = { premise: "A rainy evening at the cafe; Anna sits by the window.", goals: { anna: "wants company", boris: "wants his net back" }, beats: ["The rain stops", "A stranger asks the time"], end: "They part with a plan." };
const log = [
  entry(1, "narrator", { do: played.premise }),
  entry(2, "anna", { say: "Is this seat taken?", do: "moves her cup", mood: "shy" }),
  entry(3, "me", { say: "No, sit. Is the boat still out?" }),
  entry(4, "anna", { say: "Boats are Boris's trouble." }),
  entry(5, "me", { do: "pours the tea" }),
];
const longLog = Array.from({ length: 30 }, (_, i) => entry(i + 1, i % 2 ? "me" : "anna", { say: "line " + (i + 1) }));

const scene = (extra: Record<string, unknown>) => ({
  id: "sc-new", place: { id: "cafe", name: "The cafe" }, participants: ["anna"], persona: "p1", state: "active", started: NOW,
  scenario: played, log, note: { text: "", upto: 0 }, outcome: null, pending: 0, failedAt: 0, suggestEnd: false, ...extra,
});

export interface SceneCase {
  name: string;
  /** Builds the files and the scene object of one request ("script" writes the set-up, "turn" plays on). */
  make: (mode: "script" | "turn") => { fs: any; scene: any };
}

const simple = (name: string, extra: Record<string, unknown>, change?: Parameters<typeof town>[0], files?: (f: any) => void): SceneCase => ({
  name,
  make: (mode) => {
    const fs = town(change);
    files?.(fs);
    return { fs, scene: scene(mode === "script" ? { state: "setup", scenario: empty, log: [], ...extra } : extra) };
  },
});

export const CASES: SceneCase[] = [
  simple("one who knows the user", {}),
  simple("a stranger at a place with no story", { place: { id: "park", name: "The park" }, participants: ["clara"], log: [log[0]] }),
  simple("a group, a wish, a flirty town", { participants: ["anna", "boris", "clara"], wish: "a parcel arrives" }, { settings: { community: { tone: "flirty" } } }),
  simple("the user's own premise, romantic, at home", { vibe: "romantic", script: "We meet by the stove.", place: { id: "home:anna", name: "Anna's home" }, outfits: { anna: "home" } }),
  simple("a long scene with a note", { log: longLog, note: { text: "They argued about maps and made up.", upto: 18 }, scenario: { premise: "Night.", goals: {}, beats: [], end: "" } }),
  simple("nobody in Your profile", { persona: "" }, { you: null }),
  simple("no model chosen, lore off", { participants: ["boris", "clara"] }, { settings: { models: {}, lore: { on: false }, community: { tone: "none" } } }),
];

/** Runs one request with the clock and the dice fixed. */
export function capture(plugin: any, c: SceneCase, mode: "script" | "turn") {
  const { fs, scene } = c.make(mode);
  const now = Date.now;
  const random = Math.random;
  Date.now = () => NOW;
  Math.random = () => 0.42;
  try {
    const build = mode === "script" ? plugin.scenarioRequest : plugin.turnRequest;
    return build(fs, plugin.readSettings(fs), scene, NOW);
  } finally {
    Date.now = now;
    Math.random = random;
  }
}
