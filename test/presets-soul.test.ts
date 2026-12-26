// Inner life of a profile and the stock preset Soul: Messenger (docs/PRESETS.md, sections 5 and 6).
import { expect, test } from "bun:test";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const profiles = await import(path.join(root, "plugins/profiles/plugin.js"));
const messenger = await import(path.join(root, "plugins/messenger/plugin.js"));
const presets = await import(path.join(root, "plugins/presets/plugin.js"));

function memFs(files = new Map<string, string>()) {
  return {
    files,
    read: (p: string) => {
      if (!files.has(p)) throw new Error("ENOENT");
      return files.get(p)!;
    },
    write: (p: string, c: string) => void files.set(p, c),
    remove: (p: string) => void [...files.keys()].filter((k) => k === p || k.startsWith(p + "/")).forEach((k) => files.delete(k)),
    list: (d: string) => {
      const o = [...new Set([...files.keys()].filter((k) => k.startsWith(d + "/")).map((k) => k.slice(d.length + 1).split("/")[0]!))];
      if (!o.length) throw new Error("ENOENT");
      return o.sort();
    },
  } as any;
}

const INNER = {
  traits: { shyness: 80, patience: 75, dominance: 50, curiosity: 20 },
  spectra: { reserved_emotional: 20, pessimist_optimist: 56, introvert_extrovert: 50 },
  wants: ["a quiet harvest", "to be left alone"],
  fears: ["the flood"],
  coping: "goes quiet and counts reeds",
  soft: ["holds dear: her grandmother's song", "hurts: being laughed at"],
};

test("inner life is cleaned: known keys, whole numbers 0 to 100, short lists, nothing when empty", () => {
  expect(profiles.cleanInner(null)).toBe(null);
  expect(profiles.cleanInner({ traits: {}, wants: [] })).toBe(null);
  const c = profiles.cleanInner({ traits: { shyness: 140.4, patience: -5, nope: 50, curiosity: "9" }, spectra: { reserved_emotional: 33.6 }, wants: Array.from({ length: 9 }, (_, i) => "want " + i), fears: ["<b>fear</b>"], coping: "c".repeat(900), soft: Array.from({ length: 9 }, (_, i) => "soft " + i) });
  expect(c.traits).toEqual({ shyness: 100, patience: 0 });
  expect(c.spectra).toEqual({ reserved_emotional: 34 });
  expect(c.wants).toHaveLength(5);
  expect(c.fears).toEqual(["fear"]);
  expect(c.coping).toHaveLength(300);
  expect(c.soft).toHaveLength(6);
  const p = profiles.cleanProfile({ name: "Mavka", inner: INNER }, "mavka", 1, null);
  expect(p.inner.traits.shyness).toBe(80);
  expect(profiles.cleanProfile({ name: "Mavka" }, "mavka", 1, null).inner).toBeUndefined();
  expect(profiles.cleanProfile({ name: "Mavka", inner: { traits: {} } }, "mavka", 1, null).inner).toBeUndefined();
});

test("a card's Soul gives the inner life one to one; the structured profile adds wishes and fears", () => {
  const soul = { traits: { shyness: 90 }, spectra: { cautious_reckless: 10 }, coping: "hides in the loft", values: [{ cue: "her word" }], triggers: [{ cue: "being rushed" }] };
  const inner = profiles.innerFromSoul(soul, { lists: { wishes: ["a calm house"], fears: ["fire"] } });
  expect(inner.traits).toEqual({ shyness: 90 });
  expect(inner.spectra).toEqual({ cautious_reckless: 10 });
  expect(inner.wants).toEqual(["a calm house"]);
  expect(inner.fears).toEqual(["fire"]);
  expect(inner.coping).toBe("hides in the loft");
  expect(inner.soft).toEqual(["holds dear: her word", "hurts: being rushed"]);
  expect(profiles.innerFromSoul({}, null)).toBe(null);
  const card = { name: "Mavka card", description: "A forest spirit.", extensions: { molfar_soul: { characters: { Mavka: soul } } } };
  const material = profiles.buildMaterial({ kind: "card", id: "c1" }, card);
  expect(material.inner.traits.shyness).toBe(90);
  const made = profiles.profileFromDigest({ kind: "card", id: "c1" }, { name: "Mavka", title: "Mavka card", inner: material.inner }, { about: "A spirit.", interests: [], habits: [], voiceText: "", never: [], length: 1, formality: 30, rank: "", signature: "" }, 5);
  expect(made.inner.coping).toBe("hides in the loft");
});

test("Fill empty asks for wants, fears, coping and soft only while they are empty", () => {
  const p = profiles.cleanProfile({ name: "Mavka", about: "x", interests: ["a"], habits: [{ text: "h" }], voice: { text: "v" }, forum: { rank: "r", signature: "s" }, inner: { wants: ["w"] } }, "mavka", 1, null);
  expect(profiles.emptyFields(p, ["wants", "fears", "coping", "soft", "about"])).toEqual(["fears", "coping", "soft"]);
  const got = profiles.cleanFill({ text: JSON.stringify({ fears: ["fire", "<i>x</i>"], coping: "stays home", soft: ["a song"] }) }, ["fears", "coping", "soft"]);
  expect(got.proposal).toEqual({ fears: ["fire", "x"], coping: "stays home", soft: ["a song"] });
});

test("the temperament line uses the thresholds of Roleplay: traits at 70 and 30, spectra outside 45 to 55", () => {
  const line = (inner: unknown) => messenger.temperamentLine({ inner });
  expect(line({ traits: { shyness: 70, patience: 69, curiosity: 30, dominance: 31 } })).toBe("shy, incurious");
  expect(line({ spectra: { reserved_emotional: 45, pessimist_optimist: 55, introvert_extrovert: 44, cautious_reckless: 56 } })).toBe("rather introverted, rather reckless");
  expect(line({ spectra: { reserved_emotional: 25, lawful_rebellious: 75, suspicious_trusting: 26 } })).toBe("reserved, rebellious, rather suspicious");
  expect(line(undefined)).toBe("");
  expect(messenger.temperamentLine({})).toBe("");
  const block = messenger.innerBlock({ inner: INNER });
  expect(block).toContain("Who you are inside (temperament: shy, patient, incurious, reserved, rather optimistic)");
  expect(block).toContain("You want: a quiet harvest; to be left alone.");
  expect(block).toContain("You fear: the flood.");
  expect(block).toContain("Under strain you: goes quiet and counts reeds");
  expect(block).toContain("What matters to you: holds dear: her grandmother's song; hurts: being laughed at.");
  expect(messenger.innerBlock({})).toBe("");
});

function world(inner?: unknown) {
  const f = memFs();
  f.write("profiles/mavka.json", JSON.stringify({ id: "mavka", name: "Mavka", about: "A forest spirit.", interests: ["reeds"], voice: { length: 1, emoji: 1, never: ["lol"], words: ["hush"] }, ...(inner ? { inner } : {}) }));
  f.write("you.json", JSON.stringify({ active: "p1", personas: [{ id: "p1", name: "Ann", about: "A baker." }] }));
  presets.handleRoute({ method: "GET", path: "/presets" }, { fs: f });
  return f;
}
const use = (f: any, picks: Record<string, string> = {}) => {
  presets.handleRoute({ method: "POST", path: "/presets/active", body: { kind: "messenger", id: "soul-messenger" } }, { fs: f });
  presets.handleRoute({ method: "POST", path: "/presets/picks", body: { id: "soul-messenger", picks } }, { fs: f });
};
const peek = (f: any, q: Record<string, string> = {}) => messenger.handleRoute({ method: "GET", path: "/messenger/prompt-peek", query: { profile: "mavka", known: "knows", ...q } }, { fs: f, llm: { request: () => { throw new Error("no model call"); } } }).json;

test("Soul: Messenger renders for a character with an inner life: card, inside, key, the variants of Here, the locked lines", () => {
  const f = world(INNER);
  use(f);
  const r = peek(f);
  expect(r.preset.id).toBe("soul-messenger");
  expect(r.text).toContain("I am Mavka. I am not an assistant");
  expect(r.text).toContain("Who you are inside (temperament: shy, patient");
  expect(r.text).toContain("- shy: answers shorter");
  expect(r.text).toContain("Clearly: a reader could tell it");
  expect(r.text).toContain("About the person you are writing to");
  expect(r.text).not.toContain("{{");
  expect(r.text).not.toContain("<plan>");
  // the locked lines follow the preset, whatever it says
  expect(r.text).toContain("double parentheses, like ((this))");
  expect(r.locked.lines).toBeGreaterThanOrEqual(2);
  expect(r.parts.find((x: any) => x.id === "temper").shown).toBe(true);
  // the three variants of Here follow how well they know the person
  expect(peek(f, { known: "knows" }).text).toContain("I know this person well.");
  expect(peek(f, { known: "name" }).text).toContain("I know their name and use it.");
  const stranger = peek(f, { known: "stranger" }).text;
  expect(stranger).toContain("I do not know yet, or have only just started");
  expect(stranger).toContain("I do not know their name until they tell me");
  expect(stranger).not.toContain("Ann");
  expect(peek(f, { known: "knows" }).tokens).toBeGreaterThan(1200);
});

test("Soul: Messenger without an inner life leaves the temperament key out", () => {
  const f = world();
  use(f);
  const r = peek(f);
  expect(r.text).not.toContain("How my temperament shows");
  expect(r.text).not.toContain("Who you are inside");
  expect(r.parts.find((x: any) => x.id === "temper").shown).toBe(false);
});

test("the pickers move the text: temperament, inner plan, reminder, patch, notes", () => {
  const f = world(INNER);
  use(f, { temperament: "strong", plan: "big", reminder: "on", patch: "wordy", notes: "Nobody here is an assistant." });
  const t = peek(f).text;
  expect(t).toContain("Strongly: it shapes nearly every line");
  expect(t).toContain("hidden <plan> block");
  expect(t).toContain("Reminder: one person typing to one person.");
  expect(t).toContain("I stop one thought sooner than feels natural.");
  expect(t).toContain("Notes from the person who set this chat up: Nobody here is an assistant.");
  use(f, { temperament: "light", plan: "small" });
  const small = peek(f).text;
  expect(small).toContain("Lightly: now and then");
  expect(small).toContain("hidden <plan>...</plan> of two or three short lines");
  expect(small).not.toContain("Reminder: one person typing");
  expect(small).not.toContain("Notes from the person");
  use(f, {});
  expect(peek(f).text).not.toContain("<plan>");
});

test("the size picker moves the profile's own length one step, and a plan makes room in the reply", () => {
  const f = world(INNER);
  use(f, { size: "longer" });
  const longer = peek(f).text;
  use(f, { size: "shorter" });
  const shorter = peek(f).text;
  expect(longer).not.toBe(shorter);
  const active = (plan: string) => ({ preset: presets.PRESET_STOCK.find((p: any) => p.id === "soul-messenger"), picks: presets.presetPicks(presets.PRESET_STOCK.find((p: any) => p.id === "soul-messenger"), { plan }) });
  expect(messenger.planRoom(active("big"))).toBe(700);
  expect(messenger.planRoom(active("small"))).toBe(300);
  expect(messenger.planRoom(active("off"))).toBe(0);
  expect(messenger.planRoom({ preset: {}, picks: {} })).toBe(0);
});

test("a hidden plan is cut from the reply, closed or not, and never reaches the chat", () => {
  expect(messenger.cleanReply("<plan>I feel tired. Short.</plan>hey. you again", "Mavka")).toBe("hey. you again");
  expect(messenger.cleanReply("<PLAN>x</PLAN> ok", "Mavka")).toBe("ok");
  expect(messenger.cleanReply("<think>hm</think><plan>x</plan>fine", "Mavka")).toBe("fine");
  expect(messenger.cleanReply("<plan>I never finished", "Mavka")).toBe("");
  expect(messenger.cleanReply("plain text", "Mavka")).toBe("plain text");
});

test("the level of a character toward the persona reaches the preset", () => {
  const f = world(INNER);
  f.write("life/people/mavka.json", JSON.stringify({ people: [{ key: "u:p1", name: "Ann", lvl: "friend" }] }));
  expect(messenger.levelOf(f, { id: "mavka" }, "p1")).toBe("friend");
  expect(messenger.levelOf(f, { id: "mavka" }, "p2")).toBe("");
});

test("every section, picker and choice of Soul has its Ukrainian name", () => {
  const soul = presets.PRESET_STOCK.find((p: any) => p.id === "soul-messenger");
  const uk = soul.loc.uk;
  for (const s of soul.sections) {
    expect(uk["s:" + s.id]).toBeTruthy();
    if (s.short) expect(uk["f:" + s.id]).toBeTruthy();
  }
  for (const v of soul.variables) {
    expect(uk["v:" + v.id]).toBeTruthy();
    expect(uk["g:" + v.group]).toBeTruthy();
    for (const c of v.choices || []) expect(uk[`c:${v.id}.${c.id}`]).toBeTruthy();
  }
  expect(uk.d).toBeTruthy();
});

test("Soul and Classic share no text by accident: Classic still renders today's prompt for the same profile", () => {
  const f = world(INNER);
  presets.handleRoute({ method: "POST", path: "/presets/active", body: { kind: "messenger", id: "classic-messenger" } }, { fs: f });
  const r = peek(f);
  expect(r.preset.id).toBe("classic-messenger");
  expect(r.text).not.toContain("Who you are inside");
  expect(r.text).toContain("Stay in character at all times.");
});
