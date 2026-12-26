// The character's art (the scene editor's bottom row): three types, each with its own set of expressions, in one or more wardrobes. Pure rules, no React.
//
// The avatar-portrait's "neutral" picture is `form.picture`, the one picture the Messenger, the Forum, the roster and the map already read,
// so nothing that shows a character needed to change. Everything else lives in `form.art` (see ProfileArt in mock/profiles.ts): the sets there
// are the everyday wardrobe, `art.outfits` holds the other wardrobes and `art.worn` says which one the pictures show now.
import type { ArtExpr, ArtKind, OutfitArt, ProfileArt, ProfileForm } from "@/mock/profiles";

export type { ArtExpr, ArtKind, OutfitArt, ProfileArt };

export const ART_KINDS: ArtKind[] = ["bust", "portrait", "full"];
/** The first eight keep their order (the order uploads fill the free slots in); the last four are the later additions. */
export const ART_EXPRS: ArtExpr[] = ["neutral", "smile", "shy", "sad", "angry", "surprised", "laugh", "sleepy", "smirk", "love", "scared", "disgust"];

/** The four named wardrobes and the room for three of the user's own ("x1" to "x3"). Everything else is the everyday set. */
export const STOCK_OUTFITS = ["formal", "home", "underwear", "swim"] as const;
export const CUSTOM_OUTFITS = ["x1", "x2", "x3"] as const;
export const OUTFIT_IDS: string[] = [...STOCK_OUTFITS, ...CUSTOM_OUTFITS];
export const isStockOutfit = (id: string): boolean => (STOCK_OUTFITS as readonly string[]).includes(id);
export const NAME_MAX = 30;
export const NOTE_MAX = 120;

/**
 * What a stock wardrobe looks like, in words a model cannot mix up: one fixed line each, the same for every character. The plugins carry the
 * same table (`OUTFIT_LOOK`, pinned by a test) and tell it to the model for the wardrobe being worn.
 */
export const OUTFIT_LOOK: Record<(typeof STOCK_OUTFITS)[number], string> = {
  formal: "formal clothes: a suit, a dress shirt or an evening dress, tidy and official",
  home: "casual clothes for staying at home: soft, loose and comfortable",
  underwear: "underwear only, at home in private",
  swim: "a swimsuit, for the beach or the pool",
};

/** What each expression means, one short phrase, for the model that picks one (the same table as `MOOD_HELP` in the messenger, clubs and scenes plugins, pinned by a test). */
export const MOOD_HELP: Record<ArtExpr, string> = {
  neutral: "calm, nothing special",
  smile: "friendly and pleased",
  shy: "embarrassed, bashful",
  sad: "sad, hurt, close to tears",
  angry: "angry, annoyed",
  surprised: "startled, caught off guard",
  laugh: "laughing out loud",
  sleepy: "tired, drowsy",
  smirk: "sly, teasing, a knowing grin",
  love: "tender, smitten, affectionate",
  scared: "afraid, anxious, alarmed",
  disgust: "disgusted, repulsed",
};

/** The expression a model named, or null when it is not one of the twelve. */
export const moodExpr = (v: unknown): ArtExpr | null => (typeof v === "string" && (ART_EXPRS as string[]).includes(v) ? (v as ArtExpr) : null);

/** The underwear wardrobe is only for characters marked as adults (the repository's rule for anything intimate). */
export const outfitAllowed = (form: { adult?: boolean }, id: string): boolean => id !== "underwear" || form.adult === true;

type Art = { art?: ProfileArt; picture?: string; adult?: boolean };
type ExprSet = Partial<Record<ArtExpr, string>>;

/** The set of one type in one wardrobe ("" = the everyday one). */
const setOf = (form: Art, kind: ArtKind, outfit: string): ExprSet | undefined => (outfit ? form.art?.outfits?.[outfit]?.[kind] : form.art?.[kind]);

/** The picture of a type and an expression in a wardrobe; "" when there is none. */
export function artUrl(form: Art, kind: ArtKind, expr: ArtExpr, outfit = ""): string {
  // the everyday avatar-portrait is `picture`; the art of a worn wardrobe carries its own neutral one
  if (!outfit && kind === "portrait" && expr === "neutral") return form.art?.portrait?.neutral || form.picture || "";
  return setOf(form, kind, outfit)?.[expr] ?? "";
}

/** The expressions of a type that have a picture, in the fixed order. */
export function artHave(form: Art, kind: ArtKind, outfit = ""): ArtExpr[] {
  return ART_EXPRS.filter((e) => artUrl(form, kind, e, outfit) !== "");
}

export const artCount = (form: Art, kind: ArtKind, outfit = ""): number => artHave(form, kind, outfit).length;

/** The first expression of a type with no picture yet (where an upload goes); null when the set is full. */
export function nextFree(form: Art, kind: ArtKind, outfit = ""): ArtExpr | null {
  return ART_EXPRS.find((e) => artUrl(form, kind, e, outfit) === "") ?? null;
}

/** The wardrobes that have a picture or a note, in the fixed order (everyday not included). */
export const outfitsHave = (form: Art): string[] => OUTFIT_IDS.filter((id) => !!form.art?.outfits?.[id]);

/** Pictures in a wardrobe, all types together. */
export const outfitCount = (form: Art, outfit: string): number => ART_KINDS.reduce((n, k) => n + artCount(form, k, outfit), 0);

/** The first custom wardrobe slot nobody uses yet; null when all three are taken. */
export const customFree = (form: Art): string | null => CUSTOM_OUTFITS.find((id) => !form.art?.outfits?.[id]) ?? null;

/**
 * The form as the stage sees it: the worn wardrobe's pictures in place of the everyday ones. A wardrobe that is not allowed (underwear of a
 * character who is not an adult), has no pictures or does not exist is not worn, and the everyday set stays.
 */
export function wornForm<T extends Art>(form: T): T {
  const w = form.art?.worn;
  const o = w ? form.art?.outfits?.[w] : undefined;
  if (!w || !o || !outfitAllowed(form, w) || outfitCount(form, w) === 0) return form;
  return { ...form, picture: o.portrait?.neutral || form.picture, art: { ...(form.art?.use ? { use: form.art.use } : {}), ...(o.bust ? { bust: o.bust } : {}), ...(o.portrait ? { portrait: o.portrait } : {}), ...(o.full ? { full: o.full } : {}) } };
}

/** The wardrobe worn now ("" = everyday). */
export const wornId = (form: Art): string => (wornForm(form) === form ? "" : (form.art?.worn ?? ""));

/** The type the scene conversations use: the chosen one if it has a picture, else the first type that has one, else the avatar-portrait. */
export function kindInUse(form: Art): ArtKind {
  const f = wornForm(form);
  const want = f.art?.use;
  if (want && artCount(f, want) > 0) return want;
  return ART_KINDS.find((k) => artCount(f, k) > 0) ?? "portrait";
}

/** The picture the stage shows: the type in use, the wanted expression, else that type's neutral, else its first picture; "" for none. */
export function stageUrl(form: Art, expr: ArtExpr = "neutral"): string {
  const f = wornForm(form);
  const kind = kindInUse(f);
  const have = artHave(f, kind);
  const pick = have.includes(expr) ? expr : have.includes("neutral") ? "neutral" : have[0];
  return pick ? artUrl(f, kind, pick) : "";
}

const cleanSet = (src: ExprSet | undefined, skipPortraitNeutral: boolean, kind: ArtKind): ExprSet => {
  const set: ExprSet = {};
  for (const e of ART_EXPRS) {
    if (skipPortraitNeutral && kind === "portrait" && e === "neutral") continue;
    const u = src?.[e];
    if (u) set[e] = u;
  }
  return set;
};

/** An art with nothing in it is no art: the saved copy and a copy put back by hand then compare equal. */
export function normArt(art: ProfileArt | undefined): ProfileArt | undefined {
  if (!art) return undefined;
  const out: ProfileArt = {};
  for (const kind of ART_KINDS) {
    const set = cleanSet(art[kind], true, kind);
    if (Object.keys(set).length > 0) out[kind] = set;
  }
  if (art.use) out.use = art.use;
  const outfits: Record<string, OutfitArt> = {};
  for (const id of OUTFIT_IDS) {
    const o = art.outfits?.[id];
    if (!o) continue;
    const item: OutfitArt = {};
    const name = (o.name ?? "").trim().slice(0, NAME_MAX);
    const note = (o.note ?? "").trim().slice(0, NOTE_MAX);
    if (!isStockOutfit(id) && name) item.name = name;
    if (note) item.note = note;
    for (const kind of ART_KINDS) {
      const set = cleanSet(o[kind], false, kind);
      if (Object.keys(set).length > 0) item[kind] = set;
    }
    if (Object.keys(item).length > 0) outfits[id] = item;
  }
  if (Object.keys(outfits).length > 0) {
    out.outfits = outfits;
    if (art.worn && outfits[art.worn] && ART_KINDS.some((k) => outfits[art.worn!]![k])) out.worn = art.worn;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** The change that sets (or, with "", removes) one picture, in the everyday wardrobe or in the one named. */
export function withArt(form: Art, kind: ArtKind, expr: ArtExpr, url: string, outfit = ""): Partial<ProfileForm> {
  if (!outfit && kind === "portrait" && expr === "neutral") {
    // a neutral kept in the art would hide the new picture (artUrl reads it first): it goes
    if (!form.art?.portrait?.neutral) return { picture: url };
    const { neutral: _old, ...portrait } = form.art.portrait;
    return { picture: url, art: normArt({ ...form.art, portrait }) };
  }
  if (outfit) {
    const cur = form.art?.outfits?.[outfit] ?? {};
    const set = { ...(cur[kind] ?? {}) };
    if (url) set[expr] = url;
    else delete set[expr];
    return { art: normArt({ ...form.art, outfits: { ...form.art?.outfits, [outfit]: { ...cur, [kind]: set } } }) };
  }
  const set = { ...(form.art?.[kind] ?? {}) };
  if (url) set[expr] = url;
  else delete set[expr];
  return { art: normArt({ ...form.art, [kind]: set }) };
}

/** The change that picks the type scene conversations use. */
export function withUse(form: Art, kind: ArtKind): Partial<ProfileForm> {
  return { art: normArt({ ...form.art, use: kind }) };
}

/** The change that sets a wardrobe's name (a custom one) and note; empty text takes it away again. */
export function withOutfitInfo(form: Art, outfit: string, info: { name?: string; note?: string }): Partial<ProfileForm> {
  const cur = form.art?.outfits?.[outfit] ?? {};
  return { art: normArt({ ...form.art, outfits: { ...form.art?.outfits, [outfit]: { ...cur, ...info } } }) };
}

/** The change that puts a wardrobe on ("" = back to everyday). */
export function withWorn(form: Art, outfit: string): Partial<ProfileForm> {
  const art = { ...form.art };
  if (outfit) art.worn = outfit;
  else delete art.worn;
  return { art: normArt(art) };
}

/** The change that takes a whole wardrobe away. */
export function withoutOutfit(form: Art, outfit: string): Partial<ProfileForm> {
  const outfits = { ...form.art?.outfits };
  delete outfits[outfit];
  const art: ProfileArt = { ...form.art, outfits };
  if (art.worn === outfit) delete art.worn;
  return { art: normArt(art) };
}


// ---------- sorting an upload of many files ----------

/** Words of a file name that say the expression; the first word of each list is the expression itself. Roleplay sprites are named this way. */
const EXPR_WORDS: Record<ArtExpr, string[]> = {
  neutral: ["neutral", "calm", "default"],
  smile: ["smile", "joy", "happy", "approval", "optimism", "relief", "gratitude"],
  shy: ["shy", "embarrassed", "embarrassment", "blush", "flustered"],
  sad: ["sad", "sadness", "grief", "disappointment", "remorse", "hurt", "cry"],
  angry: ["angry", "anger", "annoyed", "annoyance", "disapproval", "rage", "mad"],
  surprised: ["surprised", "surprise", "shock", "shocked", "realization"],
  laugh: ["laugh", "laughing", "amusement", "excitement"],
  sleepy: ["sleepy", "tired"],
  smirk: ["smirk", "smug", "pride"],
  love: ["love", "desire", "caring", "admiration"],
  scared: ["scared", "fear", "afraid", "nervous", "nervousness"],
  disgust: ["disgust", "disgusted"],
};
const KIND_WORDS: Record<ArtKind, string[]> = { portrait: ["portrait", "avatar", "face"], bust: ["bust", "halfbody", "waist"], full: ["full", "fullbody"] };

const wordsOf = (name: string): string[] => name.replace(/\.[^.]*$/, "").toLowerCase().split(/[^a-z]+/).filter(Boolean);

/** The expression a file name says (its last such word wins) and whether it is the expression's own word; null when it says none. */
export function exprFromName(name: string): { expr: ArtExpr; own: boolean } | null {
  for (const word of wordsOf(name).reverse()) {
    const expr = ART_EXPRS.find((e) => EXPR_WORDS[e].includes(word));
    if (expr) return { expr, own: EXPR_WORDS[expr][0] === word };
  }
  return null;
}

/** The type a file name says; null when it says none. */
export function kindFromName(name: string): ArtKind | null {
  const words = wordsOf(name);
  return ART_KINDS.find((k) => KIND_WORDS[k].some((w) => words.includes(w))) ?? null;
}

/** What the model saw in a picture; "" = it could not say. */
export interface Seen {
  view: ArtKind | "";
  mood: ArtExpr | "";
}

export interface Slot {
  kind: ArtKind;
  expr: ArtExpr;
}

/**
 * Where each file of an upload goes: the type and the expression from the file name, else from what the model saw, else the type in view
 * and the next free expression. No picture already there is replaced: a file whose slot is taken gets null. A file named with the
 * expression's own word is placed before a synonym of it ("smile" before "joy"), and a named one before a guessed one.
 */
export function planSorted(form: Art, names: string[], seen: (Seen | null)[], view: ArtKind, outfit = ""): (Slot | null)[] {
  const taken = new Set<string>(ART_KINDS.flatMap((k) => artHave(form, k, outfit).map((e) => `${k}/${e}`)));
  const want = names.map((name, i) => {
    const named = exprFromName(name);
    return { i, kind: kindFromName(name) ?? (seen[i]?.view || view), expr: named?.expr ?? (seen[i]?.mood || null), rank: named ? (named.own ? 0 : 1) : seen[i]?.mood ? 2 : 3 };
  });
  const out: (Slot | null)[] = names.map(() => null);
  for (const w of [...want].sort((a, b) => a.rank - b.rank || a.i - b.i)) {
    const expr = w.expr ?? ART_EXPRS.find((e) => !taken.has(`${w.kind}/${e}`));
    if (!expr || taken.has(`${w.kind}/${expr}`)) continue;
    taken.add(`${w.kind}/${expr}`);
    out[w.i] = { kind: w.kind, expr };
  }
  return out;
}

/** Part of the day, for the tint of a stage or a scene. */
export function dayPart(hour: number): "morning" | "day" | "evening" | "night" {
  return hour >= 5 && hour < 11 ? "morning" : hour >= 11 && hour < 17 ? "day" : hour >= 17 && hour < 22 ? "evening" : "night";
}
