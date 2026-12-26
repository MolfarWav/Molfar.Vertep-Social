// The inputs of the Messenger's prompt that the Classic preset is pinned on (test/presets-classic.test.ts). Each case is
// [name, profile, you, recent, opts]. The expected texts are in test/fixtures/messenger-classic.json: they were captured from the
// hand-written `systemPromptFor` BEFORE the prompt was moved into a preset, so a change to Classic shows up as a diff there.

export type Case = [string, Record<string, unknown>, unknown, string, Record<string, unknown>];

const mavka = {
  id: "mavka",
  name: "Mavka",
  about: "A forest spirit who lives by the river and keeps a small shop of herbs.\nShe is dry-witted and notices everything.",
  interests: ["herbs", "old songs", "night walks"],
  habits: [{ id: "h1", text: "waters the moss at dawn", by: "you" }, { id: "h2", text: "hums when she lies", by: "self" }],
  voice: { text: "Short sentences. A little teasing.", length: 0, emoji: 1, formality: 20, never: ["lol", "sorry"], words: ["listen", "river", "herb"] },
};

const bare = { name: "A", voice: {} };

const full = {
  summary: "They talked about the festival. The person likes plums.",
  facts: "- likes plums\n- has a brother",
  elsewhere: "- said on the forum that they dislike winter",
  met: "You have talked with this person for three weeks and like them.",
  scenes: "You played a scene together at the cafe.",
  place: "Right now you are at the cafe.",
  lore: { world: ["- The river floods in spring."], own: ["- Your mother left the forest."] },
  wearing: "You are wearing your formal clothes right now.",
  vibe: "playful",
  gossip: "On the forum you have lately talked about this: X.",
  pinned: [{ when: "Tue", who: "me", text: "Remember the plums" }, { when: "Wed", who: "them", text: "I will" }],
  recall: [{ when: "Mon", who: "me", text: "I have a cat" }],
  images: true,
  mood: true,
  stickers: "You may send a sticker with [[sticker: pack/item]].",
};

export const CASES: Case[] = [
  ["bare profile, no user", bare, null, "", {}],
  ["bare profile, a name as a string", bare, "Ann", "", {}],
  ["bare profile, user object with about", bare, { name: "Ann", about: "A baker from Lviv." }, "", {}],
  ["mavka with a user", mavka, { name: "Serhii", about: "" }, "", {}],
  ["mavka with recent days", mavka, { name: "Serhii", about: "He writes poems." }, "What happened in your own recent days (it is true):\n- 2026-12-01: Found a stone.", {}],
  ["stranger", mavka, null, "", { stranger: true }],
  ["stranger with a name given", mavka, { name: "Serhii", about: "" }, "", { stranger: true, pinned: [{ when: "Tue", who: "me", text: "Hello" }], recall: [{ when: "Mon", who: "me", text: "Hi" }] }],
  ["everything at once", mavka, { name: "Serhii", about: "He writes poems." }, "What happened in your own recent days (it is true):\n- 2026-12-01: Found a stone.", full],
  ["length long, emoji often, formal", { ...mavka, voice: { ...mavka.voice, length: 2, emoji: 2, formality: 80, never: [], words: [] } }, { name: "Serhii", about: "" }, "", {}],
  ["length medium, emoji none, neutral", { ...mavka, voice: { ...mavka.voice, length: 1, emoji: 0, formality: 50, never: [], words: [] } }, { name: "Serhii", about: "" }, "", {}],
  ["odd voice values fall back", { ...mavka, voice: { length: 9, emoji: "x", formality: "y", never: "no", words: null } }, { name: "Serhii", about: "" }, "", {}],
  ["vibe only", mavka, { name: "Serhii", about: "" }, "", { vibe: "romantic" }],
  ["unknown vibe is ignored", mavka, { name: "Serhii", about: "" }, "", { vibe: "wild" }],
  ["lore with empty lists", mavka, { name: "Serhii", about: "" }, "", { lore: { world: [], own: [] } }],
  ["lore own only", mavka, { name: "Serhii", about: "" }, "", { lore: { world: [], own: ["- Secret."] } }],
  ["pictures, mood and stickers markers", mavka, { name: "Serhii", about: "" }, "", { images: true, mood: true, stickers: "Sticker hint." }],
  ["a long about is cut", { ...mavka, about: "x".repeat(2000), voice: { ...mavka.voice, text: "y".repeat(1000) } }, { name: "S", about: "z".repeat(900) }, "", { summary: "w".repeat(2000) }],
  ["many interests and habits are limited", { ...mavka, interests: Array.from({ length: 20 }, (_, i) => "i" + i), habits: Array.from({ length: 14 }, (_, i) => ({ text: "h" + i })) }, { name: "S", about: "" }, "", {}],
];
