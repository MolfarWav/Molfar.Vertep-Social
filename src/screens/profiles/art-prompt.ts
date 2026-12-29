// The prompts of a character's art drawn by an image model: one shared description of the character, then the framing of the type and the
// face of the expression. Every picture of a set gets the same description word for word, so the set stays one character; only the
// framing and the face change. Pure, no React (test/profile-art-draw.test.ts).
import { ART_EXPRS, OUTFIT_LOOK, artUrl, isStockOutfit, outfitAllowed, type ArtExpr, type ArtKind, type ProfileArt } from "./art";

const LOOK_MAX = 1200;
const ABOUT_MAX = 600;

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n).replace(/\s+\S*$/, "") + "…" : s);
const sentence = (s: string) => (/[.!?…]$/.test(s) ? s : s + ".");

/** What a face looks like, in words an image model draws from. */
export const EXPR_FACE: Record<ArtExpr, string> = {
  neutral: "a calm, neutral face, relaxed, mouth closed",
  smile: "a warm, friendly smile",
  shy: "a shy, embarrassed look, blushing cheeks, eyes glancing aside",
  sad: "a sad face, brows raised in the middle, wet eyes, close to tears",
  angry: "an angry face, frowning brows, tight lips",
  surprised: "a surprised face, wide eyes, mouth a little open",
  laugh: "laughing out loud, eyes squinting, mouth open",
  sleepy: "a sleepy, tired face, half-closed eyes, a small yawn",
  smirk: "a sly smirk, one corner of the mouth raised, a knowing look",
  love: "a tender, loving look, soft eyes, a gentle smile, a light blush",
  scared: "a scared face, wide eyes, raised brows, a tense mouth",
  disgust: "a disgusted face, wrinkled nose, upper lip raised",
};

/** The same faces as tags, for a model that wants tags (a local ComfyUI or A1111 checkpoint). */
export const EXPR_TAGS: Record<ArtExpr, string> = {
  neutral: "neutral expression, closed mouth",
  smile: "smile",
  shy: "shy, blush, looking away",
  sad: "sad, tears, frown",
  angry: "angry, frown",
  surprised: "surprised, wide-eyed, open mouth",
  laugh: "laughing, open mouth, closed eyes",
  sleepy: "sleepy, half-closed eyes, yawning",
  smirk: "smirk, smug",
  love: "loving gaze, gentle smile, blush",
  scared: "scared, wide-eyed, worried",
  disgust: "disgust, wrinkled nose",
};

/** How each type is framed. Waist-up and full-length are sprites: a plain background is easy to cut away. */
export const KIND_FRAME: Record<ArtKind, string> = {
  portrait: "Head and shoulders, facing the viewer, centred, square composition.",
  bust: "Waist-up view from the head down to the waist, facing the viewer, centred, plain light background.",
  full: "Full-length figure from head to feet, standing, facing the viewer, centred, nothing cut off, plain light background.",
};
export const KIND_TAGS: Record<ArtKind, string> = {
  portrait: "portrait, head and shoulders, looking at viewer",
  bust: "upper body, looking at viewer, simple background, white background",
  full: "full body, standing, looking at viewer, simple background, white background",
};
/** The shape asked of the engine (a wish: a model that cannot take it still draws). */
export const KIND_ASPECT: Record<ArtKind, "square" | "tall"> = { portrait: "square", bust: "tall", full: "tall" };

/** The first description of the character, built from the profile; the user edits it in the dialog and it is kept per profile. */
export function lookPrompt(profile: { name: string; about: string; interests: string[] }): string {
  const about = cut(profile.about.replace(/\s+/g, " ").trim(), ABOUT_MAX);
  const interests = profile.interests.map((x) => x.trim()).filter(Boolean).slice(0, 6);
  const parts = [`${profile.name.trim() || "A character"}.`];
  if (about) parts.push(sentence(about));
  if (interests.length) parts.push(`Interests: ${interests.join(", ")}.`);
  return cut(parts.join(" "), LOOK_MAX);
}

/** What the character wears in a wardrobe ("" = everyday, nothing said). Underwear only for an adult: anything else gets "". */
export function wearOf(form: { adult?: boolean; art?: ProfileArt }, outfit: string): string {
  if (!outfit || !outfitAllowed(form, outfit)) return "";
  const o = form.art?.outfits?.[outfit];
  const note = (o?.note ?? "").trim();
  if (isStockOutfit(outfit)) return note ? `${OUTFIT_LOOK[outfit as keyof typeof OUTFIT_LOOK]}; ${note}` : OUTFIT_LOOK[outfit as keyof typeof OUTFIT_LOOK];
  const name = (o?.name ?? "").trim();
  return [name, note].filter(Boolean).join(": ");
}

export interface ArtPromptInput {
  look: string;
  kind: ArtKind;
  expr: ArtExpr;
  /** `wearOf` of the wardrobe being drawn. */
  wear?: string;
}

/** The prompt of one picture, for a model that reads a description. */
export function artPrompt({ look, kind, expr, wear }: ArtPromptInput): string {
  const base = cut(look.replace(/\s+/g, " ").trim(), LOOK_MAX);
  return [
    base ? sentence(base) : "A character.",
    wear ? `Clothes: ${sentence(wear)}` : "",
    KIND_FRAME[kind],
    `Facial expression: ${EXPR_FACE[expr]}.`,
    "One person. The same face, hair, body, clothes and art style as in the character's other pictures; only the expression changes.",
    "No text, no watermark.",
  ]
    .filter(Boolean)
    .join(" ");
}

/** The description a tags model gets turned into tags, once per run: the character and the clothes, nothing about framing or face. */
export function lookForTags(look: string, wear = ""): string {
  const base = cut(look.replace(/\s+/g, " ").trim(), LOOK_MAX);
  return [base ? sentence(base) : "A character.", wear ? `Clothes: ${sentence(wear)}` : ""].filter(Boolean).join(" ");
}

/** The prompt of one picture for a tags model: the tags of `lookForTags` (the same for the whole set), then the fixed framing and face. */
export function artTags({ lookTags, kind, expr }: { lookTags: string; kind: ArtKind; expr: ArtExpr }): string {
  return [lookTags.trim(), "solo", KIND_TAGS[kind], EXPR_TAGS[expr]].filter(Boolean).join(", ");
}

/** The expressions a run starts with: the one asked for, else the empty ones of the set, else the calm face. */
export function firstChoice(form: { picture?: string; art?: ProfileArt }, kind: ArtKind, outfit: string, expr?: ArtExpr): ArtExpr[] {
  if (expr) return [expr];
  const empty = ART_EXPRS.filter((e) => !artUrl(form, kind, e, outfit));
  return empty.length ? empty : ["neutral"];
}
