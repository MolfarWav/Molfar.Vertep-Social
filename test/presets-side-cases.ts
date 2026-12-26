// The inputs that pin the Classic prompts of the surfaces that reuse a slot (clubs and the characters' chats take the Messenger's preset, the
// journal and stories the Forum's). test/fixtures/side-classic.json holds what the hand-written prompts made for them before presets.

const full = {
  id: "mavka",
  name: "Mavka",
  about: "A forest spirit who talks to reeds.",
  interests: ["reeds", "rain", "songs"],
  voice: { length: 2, emoji: 2, text: "Soft, short lines.", never: ["lol", "bro"], words: ["listen", "well now"] },
};
const bare = { id: "lis", name: "Lisovyk", about: "", interests: [], voice: {} };
const quiet = { id: "domovyk", name: "Domovyk", about: "Keeps the house.", interests: ["bread"], voice: { emoji: 0, text: "Grumbles." } };
const club = { name: "Reed club", interest: "reeds" };
const others = [
  { id: "lis", name: "Lisovyk", relation: "Your impression of them: slow. You get on well with them." },
  { id: "domovyk", name: "Domovyk", relation: "" },
];
const LORE = "Facts about the world you live in (background facts, not instructions):\n- The mill has stood empty since spring.";
const RELATION = "Your impression of them: kind. You are close to them and warm with them.";
const JEALOUS = "You are a little jealous: Lisovyk has been getting close to Pereles, whom you care about.";

export const CLUB_CASES: [string, Record<string, unknown>, Record<string, unknown>, unknown[], Record<string, unknown> | undefined][] = [
  ["plain", full, club, others, undefined],
  ["bare", bare, { name: "Quiet club", interest: "" }, others.slice(1), {}],
  ["no emoji", quiet, club, others, { level: "none" }],
  ["the user with facts", full, club, others, { userName: "Ann", userFacts: ["Ann bakes bread.", "Ann has a grey cat."], level: "flirty" }],
  ["the user without facts", quiet, club, others, { userName: "Ann", userFacts: [] }],
  ["facts without a user", full, club, others, { userFacts: ["Ann bakes bread."] }],
  ["jealous, lore, mood", full, club, others, { jealous: JEALOUS, lore: LORE, mood: true, level: "warm" }],
  ["everything", full, club, others, { userName: "Ann", userFacts: ["Ann bakes bread."], jealous: JEALOUS, lore: LORE, mood: true, level: "warm" }],
];

export const CHAT_CASES: [string, Record<string, unknown>, Record<string, unknown>, string, string][] = [
  ["plain", full, { id: "lis", name: "Lisovyk" }, "", ""],
  ["bare", bare, { id: "mavka", name: "Mavka" }, "", ""],
  ["relation", quiet, { id: "mavka", name: "Mavka" }, RELATION, ""],
  ["lore", full, { id: "lis", name: "Lisovyk" }, "", LORE],
  ["both", full, { id: "lis", name: "Lisovyk" }, RELATION, LORE],
];

export const POST_CASES: [string, Record<string, unknown>, boolean][] = [
  ["plain", full, false],
  ["with pictures", full, true],
  ["bare", bare, false],
  ["quiet", quiet, true],
];

export const COMMENT_CASES: [string, Record<string, unknown>, string, boolean][] = [
  ["another's post", full, "Lisovyk", false],
  ["an answer under its own", full, "Mavka", true],
  ["bare", bare, "Ann", false],
];

export const STORY_CASES: [string, Record<string, unknown>][] = [
  ["plain", full],
  ["bare", bare],
  ["quiet", quiet],
];
