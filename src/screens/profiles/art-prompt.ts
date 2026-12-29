// The prompts of a character's art drawn by an image model: one shared description of the character, then the framing of the type and the
// face of the expression. Every picture of a set gets the same description word for word, so the set stays one character; only the
// framing and the face change. Pure, no React (test/profile-art-draw.test.ts).
import { ART_EXPRS, OUTFIT_LOOK, artUrl, isStockOutfit, outfitAllowed, type ArtExpr, type ArtKind, type ProfileArt } from "./art";

const LOOK_MAX = 1200;
const ABOUT_MAX = 600;

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n).replace(/\s+\S*$/, "") + "…" : s);
const sentence = (s: string) => (/[.!?…]$/.test(s) ? s : s + ".");

/**
 * What a face looks like, in words an image model draws from. Strong and visible on purpose: a model keeps the calm face of the description
 * unless the expression is plain (the first release said it mildly, at the end, and the faces came out calm).
 */
export const EXPR_FACE: Record<ArtExpr, string> = {
  neutral: "a calm, neutral face, relaxed, mouth closed",
  smile: "a big warm smile, cheerful eyes",
  shy: "a shy, flustered look, deep blush on the cheeks, eyes glancing away, a nervous little smile",
  sad: "a sad, crying face, tears running down the cheeks, brows raised in the middle, mouth turned down",
  angry: "a furious, angry face, deeply furrowed brows, glaring eyes, teeth clenched",
  surprised: "a shocked, surprised face, eyes wide open, raised brows, mouth open in an O",
  laugh: "laughing out loud, mouth wide open, eyes squeezed shut with joy",
  sleepy: "a sleepy, drowsy face, heavy half-closed eyes, yawning",
  smirk: "a sly, smug smirk, one corner of the mouth raised, narrowed knowing eyes",
  love: "a lovestruck, adoring look, soft dreamy eyes, a gentle smile, flushed cheeks",
  scared: "a terrified, scared face, eyes wide with fear, raised brows, trembling open mouth",
  disgust: "a disgusted face, wrinkled nose, upper lip curled, squinting eyes",
};

/** The expression in a word or two, said again at the end of the prompt. */
export const EXPR_WORD: Record<ArtExpr, string> = {
  neutral: "calm",
  smile: "smiling",
  shy: "shy and blushing",
  sad: "sad and crying",
  angry: "angry",
  surprised: "surprised",
  laugh: "laughing",
  sleepy: "sleepy",
  smirk: "smirking",
  love: "in love",
  scared: "scared",
  disgust: "disgusted",
};

/** The same faces as tags, for a model that wants tags (a local ComfyUI or A1111 checkpoint); the first tag is weighted up. */
export const EXPR_TAGS: Record<ArtExpr, string> = {
  neutral: "(neutral expression:1.2), closed mouth",
  smile: "(smile:1.3), happy",
  shy: "(blush:1.3), shy, embarrassed, looking away",
  sad: "(crying:1.3), sad, tears, frown",
  angry: "(angry:1.3), furrowed brow, clenched teeth, glaring",
  surprised: "(surprised:1.3), wide-eyed, open mouth",
  laugh: "(laughing:1.3), open mouth, closed eyes, happy",
  sleepy: "(sleepy:1.3), half-closed eyes, yawning",
  smirk: "(smirk:1.3), smug, half-closed eyes",
  love: "(heart-shaped pupils:1.1), (blush:1.2), loving gaze, gentle smile",
  scared: "(scared:1.3), wide-eyed, worried, open mouth, sweat",
  disgust: "(disgust:1.3), wrinkled nose, frown",
};

/** What the expression must not look like: a negative prompt the engine hands a diffusion model as its own ("(Avoid: …)"). */
const AVOID_CALM = "neutral expression, expressionless, blank face";

/** How each type is framed. Waist-up and full-length are sprites: a plain background is easy to cut away. */
export const KIND_FRAME: Record<ArtKind, string> = {
  portrait: "Head and shoulders, facing the viewer, centred, square composition.",
  bust: "Waist-up view from the head down to the waist, facing the viewer, face clearly visible, centred, plain light background.",
  full: "Full-length figure from head to feet, standing, facing the viewer, face clearly visible, centred, nothing cut off, plain light background.",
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

/**
 * The prompt of one picture, for a model that reads a description. The face comes first and is said again at the end: the description of
 * the character (shared by the whole set) sits between them, so it cannot drown the expression. A face other than the calm one asks the
 * engine to avoid a calm face (`(Avoid: …)` on its own last line: a diffusion endpoint gets it as the negative prompt).
 */
export function artPrompt({ look, kind, expr, wear }: ArtPromptInput): string {
  const base = cut(look.replace(/\s+/g, " ").trim(), LOOK_MAX);
  const text = [
    `Facial expression: ${EXPR_FACE[expr]}.`,
    KIND_FRAME[kind],
    `The character: ${base ? sentence(base) : "a character."}`,
    wear ? `Clothes: ${sentence(wear)}` : "",
    `One person, clearly ${EXPR_WORD[expr]}. No text, no watermark.`,
  ]
    .filter(Boolean)
    .join(" ");
  return expr === "neutral" ? text : `${text}\n(Avoid: ${AVOID_CALM})`;
}

/** The description a tags model gets turned into tags, once per run: the character and the clothes, nothing about framing or face. */
export function lookForTags(look: string, wear = ""): string {
  const base = cut(look.replace(/\s+/g, " ").trim(), LOOK_MAX);
  return [base ? sentence(base) : "A character.", wear ? `Clothes: ${sentence(wear)}` : ""].filter(Boolean).join(" ");
}

/** The prompt of one picture for a tags model: the face first (weighted), the framing, then the tags of `lookForTags` (the same for the whole set). */
export function artTags({ lookTags, kind, expr }: { lookTags: string; kind: ArtKind; expr: ArtExpr }): string {
  const tags = ["solo", EXPR_TAGS[expr], KIND_TAGS[kind], lookTags.trim()].filter(Boolean).join(", ");
  return expr === "neutral" ? tags : `${tags}\n(Avoid: ${AVOID_CALM})`;
}

/** The expressions a run starts with: the one asked for, else the empty ones of the set, else the calm face. */
export function firstChoice(form: { picture?: string; art?: ProfileArt }, kind: ArtKind, outfit: string, expr?: ArtExpr): ArtExpr[] {
  if (expr) return [expr];
  const empty = ART_EXPRS.filter((e) => !artUrl(form, kind, e, outfit));
  return empty.length ? empty : ["neutral"];
}
