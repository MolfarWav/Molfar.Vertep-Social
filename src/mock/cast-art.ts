// The design preview's real art: the stand-in cast and the town's places have pictures in docs/concepts/assets/ (cut from the owner's
// sheets, see docs/CITY-ISSUES.md). `preview-city.ts` serves that folder at /concepts/, so only the preview can show them: a bundled
// file does not reach the page of the real app (see AGENTS.md, "Stickers"). Off outside the preview and with `?art=none`
// (a server that has no /concepts/ shows the letter avatars and the plain places).
import { PREVIEW } from "@/lib/api";
import { PART_KEY, QUARTER_ARTS, QUARTER_PICTURES, STOCK_PLACES, townArtFile, townParts, type TownArt, type TownPictures } from "@/screens/city/town-rules";
import type { ProfileArt } from "@/mock/profiles";

const ROOT = "/concepts/assets/";
const CAST = new Set(["mavka", "yaryna", "lisovyk", "pereles", "berehynia", "domovyk", "horpyna"]);

const on = (): boolean => {
  if (!PREVIEW) return false;
  try {
    return new URLSearchParams(location.search).get("art") !== "none";
  } catch {
    return false;
  }
};

/** The avatar-portrait of a cast member (the picture every list reads); "" for anyone else. */
export const castPicture = (id: string): string => (on() && CAST.has(id) ? `${ROOT}cast/${id}/portrait.png` : "");

/** Cast members that have a wardrobe besides the everyday one (the files are in `cast/<id>/outfits/<outfit>/`). */
const WARDROBES: Record<string, string[]> = { mavka: ["home"] };

/** Waist-up pictures of the four expressions and the full-length one; undefined for anyone else. `?wear=home` puts the wardrobe on (preview only). */
export function castArt(id: string): ProfileArt | undefined {
  if (!on() || !CAST.has(id)) return undefined;
  const f = (n: string) => `${ROOT}cast/${id}/${n}.png`;
  const art: ProfileArt = { use: "bust", bust: { neutral: f("neutral"), smile: f("smile"), shy: f("shy"), sad: f("sad") }, full: { neutral: f("full") } };
  const outfits: Record<string, NonNullable<ProfileArt["outfits"]>[string]> = {};
  for (const w of WARDROBES[id] ?? []) {
    const o = (n: string) => `${ROOT}cast/${id}/outfits/${w}/${n}.png`;
    outfits[w] = { bust: { neutral: o("neutral"), smile: o("smile"), shy: o("shy"), sad: o("sad") }, portrait: { neutral: o("portrait") }, full: { neutral: o("full") } };
  }
  if (Object.keys(outfits).length) art.outfits = outfits;
  let wear = "";
  try {
    wear = new URLSearchParams(location.search).get("wear") ?? "";
  } catch {
    /* no location outside a page */
  }
  if (wear && outfits[wear]) art.worn = wear;
  return art;
}

/** The same person with the cast's picture and art filled in (one that has its own keeps it). */
export function withCast<T extends { id: string; picture?: string }>(p: T): T & { art?: ProfileArt } {
  const picture = p.picture || castPicture(p.id);
  const art = (p as { art?: ProfileArt }).art ?? castArt(p.id);
  return { ...p, ...(picture ? { picture } : {}), ...(art ? { art } : {}) };
}

/** The wide picture of a place of the preview's town (`ids` of the stock and the fantasy quarter); "" for any other. */
const SCENES: Record<string, string> = {
  cafe: "cafe-lipa",
  library: "bookshop-storinka",
  park: "park-pond",
  market: "market-street",
  "grove-elves": "elven-grove",
  "grove-tavern": "tavern-broken-horn",
  "grove-haunted": "haunted-house",
  "grove-shadow": "shadow-club",
};
/** The stock pictures of a place of the preview's town (`preview-city.ts` serves the bundled ones at /town-art/); {} for any other. */
export const stockScene = (placeId: string): TownPictures => {
  const art = placeId.replace(/^grove-/, "") as Exclude<TownArt, "map">;
  if (!on() || !([...STOCK_PLACES, "market", ...QUARTER_ARTS] as string[]).includes(art)) return {};
  return Object.fromEntries(townParts(art).map((part) => [PART_KEY[part], `/town-art/${townArtFile(art, part)}.webp`]));
};
/** The stock picture of a quarter by its kind (the stock ids are their kinds). */
export const stockQuarter = (kind: string): { background?: string; stockArt?: boolean } =>
  on() && (QUARTER_PICTURES as readonly string[]).includes(`quarter-${kind}`) ? { background: `/town-art/quarter-${kind}.webp`, stockArt: true } : {};
export const scenePicture = (placeId: string): string => (on() && SCENES[placeId] ? `${ROOT}scenes/${SCENES[placeId]}.png` : "");
