// Inputs that pin "Classic: Forum" to the prompt the forum wrote by hand before presets (docs/PRESETS.md, section 4.5).
// The expected strings are test/fixtures/forum-classic.json, captured from that function before it was moved.
const full = {
  name: "Mavka",
  about: "A forest spirit who minds the reeds.",
  interests: ["reeds", "old songs"],
  habits: [{ text: "hums at dusk" }, { text: "" }],
  voice: { length: 2, emoji: 2, formality: 80, text: "Softly, with pauses.", never: ["lol", "bro"], words: ["hush", "meadow"] },
};
const bare = { name: "Lisovyk", about: "", interests: [], habits: [], voice: {} };
const rude = { ...bare, voice: { length: 0, emoji: 0, formality: 10 } };

export const CASES: [string, unknown, string | undefined, unknown][] = [
  ["bare", bare, "", undefined],
  ["bare without arguments", bare, undefined, undefined],
  ["informal and short", rude, "", {}],
  ["full card", full, "", {}],
  ["recent days", full, "Recently: the reeds froze.", {}],
  ["user known", full, "", { user: { name: "Ann", about: "A baker.", facts: ["has a cat", "bakes rye"] } }],
  ["user by name", full, "", { user: { name: "Ann", about: "", facts: [], met: "You have talked with Ann for a while." } }],
  ["user a stranger", full, "", { user: { name: "", about: "" } }],
  ["met and lore", full, "Recently: rain.", { met: "You know Lisovyk well.", lore: "Facts about the world you live in:\n- The mill is closed." }],
  ["pictures and stickers", full, "", { images: true, stickers: "You may end with [[sticker: cats/sleep]]." }],
  [
    "everything",
    full,
    "Recently: the reeds froze.",
    { images: true, stickers: "STICKERS", user: { name: "Ann", about: "A baker.", met: "Met.", facts: ["has a cat"] }, met: "You know Lisovyk.", lore: "LORE" },
  ],
];
