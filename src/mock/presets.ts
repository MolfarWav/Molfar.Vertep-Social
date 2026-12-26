// The data of the design preview of Settings > Presets (`?screen=settings`): the presets of the concept board `docs/concepts/presets.html`,
// invented, with its numbers. The real app reads the presets plugin; nothing here reaches it.
import type { Preset, PresetKind, PresetSection, PresetVariable } from "@/screens/settings/presets-api";
import { STOCK_TEXTS } from "./preset-texts";

const sec = (id: string, name: string, short: string, tokens: number, extra: Partial<PresetSection> = {}): PresetSection => ({ id, name, short, on: true, text: `The text of "${name}".`, when: "", credit: "", where: "head", tokens, ...extra });
const data = (id: string, name: string, short: string): PresetSection => sec(id, name, short, 0, { data: true, locked: true, text: `{{block:${id}}}` });
const choice = (id: string, label: string, step?: number) => ({ id, label, value: "", hint: "", ...(step ? { step } : {}) });
const pick = (id: string, label: string, group: string, choices: [string, string][], dflt: string, effect?: "size"): PresetVariable => ({ id, label, type: "choice", group, question: "", default: dflt, choices: choices.map(([i, l]) => choice(i, l)), ...(effect ? { effect } : {}) });
const notes = (text = ""): PresetVariable => ({ id: "notes", label: "Your notes", type: "text", group: "Your notes, added to every prompt", question: "", default: text });

const base = { v: 1 as const, credits: [] as string[] };

const soulMessenger: Preset = {
  ...base,
  id: "soul-messenger",
  name: "Soul: Messenger",
  kind: "messenger",
  stock: true,
  description: "The model is the character: it lives in the text as a person, with a temperament, and writes as a person types to another person.",
  sections: [
    sec("who", "Who I am", "who I am", 310),
    sec("wins", "Who wins when things disagree", "who wins", 180),
    sec("card", "My card is what I know about myself", "", 120),
    data("self", "The card", "about"),
    data("habits", "Interests, habits", "interests, habits"),
    sec("temper", "Temperament: how it acts", "temperament", 420),
    data("world", "Memory, place, lore, facts", "relation, memory, place, lore, diary"),
    sec("read", "How I read what I know", "how I read it", 350),
    sec("living", "Living as a person", "living", 380),
    sec("writing", "Writing in a chat", "writing", 240),
    sec("here", "Here: a chat (stranger, name known, close)", "here", 200),
    sec("plan", "Inner plan", "inner plan", 0, { on: false }),
    sec("reply", "This reply: size, language, form", "this reply", 150, { where: "tail" }),
    sec("anchor", "Anchor: I am {{char}}", "anchor", 90, { where: "tail" }),
  ],
  variables: [
    pick("temperament", "Temperament shows", "How they live in the text", [["light", "Light"], ["clear", "Clear"], ["strong", "Strong"]], "clear"),
    pick("plan", "Inner plan (hidden)", "How they live in the text", [["off", "Off"], ["small", "Small"], ["big", "Big"]], "off"),
    pick("size", "Relative to the character", "Reply size", [["shorter", "Shorter"], ["as_set", "As set"], ["longer", "Longer"]], "as_set", "size"),
    pick("reminder", "Reminder at the end", "For the model", [["off", "Off"], ["on", "On"]], "on"),
    pick("patch", "Patch for this model", "For the model", [["off", "Off"], ["a", "Family A"], ["b", "Family B"]], "off"),
    notes("Nobody here is an assistant..."),
  ],
};

const classicMessenger: Preset = {
  ...base,
  id: "classic-messenger",
  name: "Classic: Messenger",
  kind: "messenger",
  stock: true,
  description: "Today's prompt, kept exactly as it was.",
  sections: [sec("head", "Who you are writing as", "who", 40), data("self", "The card", "card"), data("world", "Memory, place, lore, facts", "memory, place, lore, facts"), sec("style", "Length, emoji, tone", "size", 60, { where: "tail" }), sec("write", "Writing", "writing", 40, { where: "tail" })],
  variables: [],
};

const myCopy: Preset = { ...soulMessenger, id: "u-copy1", name: "Soul: Messenger, my copy", stock: false, base: "soul-messenger" };

const soulForum: Preset = {
  ...base,
  id: "soul-forum",
  name: "Soul: Forum",
  kind: "forum",
  stock: true,
  description: "The model is the character writing on a public board.",
  sections: [sec("who", "Who I am", "who I am", 310), data("self", "The card", "about"), sec("here", "Here: a forum", "here", 220), sec("writing", "Writing a post", "writing", 260), sec("reply", "This post: size, language, form", "this post", 150, { where: "tail" })],
  variables: [pick("size", "Relative to the character", "Post size", [["shorter", "Shorter"], ["as_set", "As set"], ["longer", "Longer"]], "as_set", "size"), notes()],
};
const classicForum: Preset = { ...base, id: "classic-forum", name: "Classic: Forum", kind: "forum", stock: true, description: "Today's prompt of the forum.", sections: [sec("head", "Who you are writing as", "who", 40)], variables: [] };

const narrator: Preset = {
  ...base,
  id: "narrator-scenes",
  name: "Narrator: Scenes",
  kind: "scene",
  stock: true,
  description: "One narrator tells the scene and wears each person in turn.",
  credits: ["The emotional text is adapted from a preset by Pyrxpia, used with the owner's permission."],
  sections: [
    sec("who", "I tell this scene, and I wear each person in turn", "narrator", 360),
    sec("owns", "Who owns what: the sentence, the events, the size", "who owns what", 160),
    data("place", "Place, world lore", "place, world lore"),
    sec("cast", "Each person: card, temperament, how they act under strain", "each person", 420),
    sec("read", "How I read what each person knows", "how I read it", 300),
    sec("prose", "Prose: what happens around them", "prose", 260),
    sec("emo", "Emotional text: voice set", "emotional text", 380, { credit: "credit: Pyrxpia" }),
    sec("engine", "Scene engine: events, reach, no repeats", "scene engine", 520),
    sec("muse", "Muse: small things that may happen", "muse", 180),
    data("log", "The premise, the beats, the note and the scene so far", "premise, beats, note, the scene so far"),
    sec("reply", "This reply: lines, prose, size, form (JSON)", "this reply", 220, { where: "tail" }),
    sec("anchor", "Anchor: I am the narrator, they are themselves", "anchor", 90, { where: "tail" }),
  ],
  variables: [
    pick("pov", "Point of view", "How the story is told", [["third", "Third, close"], ["first", "First, the speaker"]], "third"),
    pick("prose", "Prose", "How the story is told", [["off", "Off"], ["light", "Light"], ["normal", "Normal"], ["rich", "Rich"]], "normal"),
    pick("emo", "Emotional text", "How the story is told", [["off", "Off"], ["voice", "Voice"]], "voice"),
    pick("drive", "Drive", "Scene engine", [["off", "Off"], ["gentle", "Gentle"], ["story", "Storyteller"], ["anti", "Antagonist"]], "story"),
    pick("idle", "Idle after (turns)", "Scene engine", [["2", "2"], ["3", "3"], ["4", "4"], ["6", "6"]], "3"),
    pick("lines", "Lines a turn", "Reply size", [["1", "1"], ["2", "1 to 2"], ["3", "1 to 3"]], "2"),
    pick("plan", "Inner plan (hidden)", "For the model", [["off", "Off"], ["small", "Small"], ["big", "Big"]], "off"),
    pick("reminder", "Reminder at the end", "For the model", [["off", "Off"], ["on", "On"]], "on"),
    notes(),
  ],
};
const classicScenes: Preset = { ...base, id: "classic-scenes", name: "Classic: Scenes", kind: "scene", stock: true, description: "Today's prompt of the scenes.", sections: [sec("head", "The director", "director", 80)], variables: [] };

/** The board's sections with the texts that really ship (the names and numbers stay the board's). A section the stock preset has no twin of keeps its stand-in line. */
const real = (p: Preset): Preset => {
  const texts = STOCK_TEXTS[p.base || p.id] || {};
  return { ...p, sections: p.sections.map((s) => ({ ...s, text: texts[s.id === "emo" ? "sola_emo" : s.id] ?? s.text })) };
};

export const MOCK_PRESETS: Preset[] = [soulMessenger, classicMessenger, myCopy, soulForum, classicForum, narrator, classicScenes].map(real);
export const MOCK_ACTIVE: Record<PresetKind, string> = { messenger: "soul-messenger", forum: "soul-forum", scene: "narrator-scenes" };
export const MOCK_CHARACTERS = [
  { id: "mavka", name: { en: "Mavka", uk: "Мавка" } },
  { id: "yaryna", name: { en: "Yaryna", uk: "Ярина" } },
  { id: "lisovyk", name: { en: "Lisovyk", uk: "Лісовик" } },
];
