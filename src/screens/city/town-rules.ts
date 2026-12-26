// The stock pictures of the town (the first map, the stock places, the market street and the fantasy quarter with its four places). Pure: no React, no API, so the plan and the way it is carried out are tested as they are (`test/city-town-pictures.test.ts`).
// A thing is found by a stable mark, never by its picture: the stock ids for the stock places, the icon and the district for the rest, and
// the kind "fantasy" for the quarter (the user can rename all of them). A picture the user set is never replaced: a place with any picture is left alone,
// except that a place whose day picture came from here (`stockArt`) gets the evening and the night of the same set when they are missing.

/** The stock places with a picture (the art has the id of the place); they are never made here. */
export const STOCK_PLACES = [
  "cafe", "library", "park", "shop", "cinema", "square", "arcade", "academy", "rooftop", "riverside", "sports", "glasshouse", "office", "workshop", "tower", "station",
  "undermarket", "springs",
] as const;
export type StockArt = (typeof STOCK_PLACES)[number];
/** The pictures of the quarters: the four stock ones by id, the fantasy one by its kind. */
export const QUARTER_PICTURES = ["quarter-centre", "quarter-nature", "quarter-work", "quarter-homes", "quarter-fantasy"] as const;
export type QuarterArt = (typeof QUARTER_PICTURES)[number];
export type TownArt = "map" | QuarterArt | StockArt | "market" | "elves" | "tavern" | "haunted" | "shadow";

/** The pictures of a place by the part of the day, and the key of the place each goes into. */
export type TownPart = "day" | "evening" | "night";
export const PART_KEY = { day: "background", evening: "backgroundEvening", night: "backgroundNight" } as const;
export type TownPictures = Partial<Record<(typeof PART_KEY)[TownPart], string>>;

const ALL_PARTS: TownPart[] = ["day", "evening", "night"];
/** The map and the quarters have a day picture only, every place has all three. */
export const townParts = (art: TownArt): TownPart[] => (art === "map" || art.startsWith("quarter-") ? ["day"] : ALL_PARTS);

const FILES: Partial<Record<TownArt, string>> = {
  elves: "fantasy-elves",
  tavern: "fantasy-tavern",
  haunted: "fantasy-haunted",
  shadow: "fantasy-shadow",
};
/** The bundled file of a picture: `town-art/<name>.webp`, `<name>-evening.webp`, `<name>-night.webp`. */
export const townArtFile = (art: TownArt, part: TownPart = "day"): string => (FILES[art] ?? art) + (part === "day" ? "" : `-${part}`);

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

/** What the places made here look like: the icon is the mark, the rest is what the preview town has. */
export type MadeArt = Exclude<TownArt, "map" | QuarterArt | StockArt>;
export const TOWN_SPEC: Record<MadeArt, { icon: string; kind: string; seats: number; tags: string[]; hours: { from: number; to: number; days: number[] } }> = {
  market: { icon: "\u{1F9FA}", kind: "shop", seats: 20, tags: [], hours: { from: 2, to: 7, days: ALL_DAYS } },
  elves: { icon: "\u{1F333}", kind: "park", seats: 10, tags: ["elves"], hours: { from: 0, to: 8, days: ALL_DAYS } },
  tavern: { icon: "\u{1F37B}", kind: "cafe", seats: 14, tags: ["tavern"], hours: { from: 5, to: 8, days: ALL_DAYS } },
  haunted: { icon: "\u{1F47B}", kind: "club", seats: 6, tags: ["ghosts"], hours: { from: 6, to: 8, days: ALL_DAYS } },
  shadow: { icon: "\u{1F319}", kind: "club", seats: 10, tags: ["night"], hours: { from: 6, to: 8, days: ALL_DAYS } },
};

/** The fantasy quarter's places, in the order they are made; the market street is in the stock centre. */
export const QUARTER_ARTS = ["elves", "tavern", "haunted", "shadow"] as const;
export const MARKET_DISTRICT = "centre";
export const QUARTER_KIND = "fantasy";

/** A picture is in use when any of its four keys is set. */
export interface TownPictured {
  picture?: string;
  background?: string;
  backgroundEvening?: string;
  backgroundNight?: string;
  /** The day picture is a stock one. */
  stockArt?: boolean;
  /** The parts of the day it was ever given a picture for (the city plugin keeps it). */
  pictured?: TownPart[];
}

export interface TownPlaceMark extends TownPictured {
  id: string;
  district: string;
  icon: string;
  by?: string;
}

export interface TownDistrictMark {
  id: string;
  kind: string;
  background?: string;
}

/** What the planner reads: the picture of the first map ("" = none) and the places and quarters as the page has them. */
export interface TownView {
  mapBackground?: string;
  districts: TownDistrictMark[];
  places: TownPlaceMark[];
}

export interface TownPlan {
  /** The first map has no picture: it gets the map picture. */
  map: boolean;
  /** Existing places that have no picture at all, or miss a part of the stock set they have: each gets those parts. */
  fill: { art: TownArt; id: string; parts: TownPart[] }[];
  /** The fantasy quarter is missing: it is made first (its places go into it). */
  makeQuarter: boolean;
  /** Quarters with no picture. */
  quarters: { art: QuarterArt; id: string }[];
  /** Places to make, in order: the market street (when the centre exists), then the quarter's places that are missing. */
  make: TownArt[];
}

const bare = (s: string): string => s.replace(/\uFE0F/g, "");
const sameIcon = (a: string, b: string): boolean => bare(a) === bare(b);

/** A place or quarter with no picture of its own: the stock pictures may go on it. */
export const noPicture = (p: TownPictured): boolean => !p.picture && !p.background && !p.backgroundEvening && !p.backgroundNight;

/** The day pictures that were put on before the mark existed: an asset's address is the hash of its file, so they are known by it. */
export const UNMARKED: Partial<Record<TownArt, string>> = {
  cafe: "5897903516c8289de9530280e896b0f1c46524405004d6c7656f88cf6630d392",
  library: "e66090d90151eb6e0b900275344425e3c7e59505b249827859fa4eb81f2713c6",
  park: "1ed6c6edc37a1eac185fa385122eb43fc711bcecfd0f7ce875f221e27947456b",
  market: "b2173594e68a5ed044cca9900e38c4d0b9e330930ab454d5f42f60fca944b0b2",
  elves: "5b82303515edc8833e553e632b4bddde2710bb75360e394615c44a7fcc9bb4ae",
  haunted: "c2f99c22275d405c4eda4a524bd7990e22775fba642aa136c546b1f15d5e862a",
  shadow: "5b3f43a6cc18c5723bab484653f4b77827d8cb28e6f31ee21929e8fec50f7d5e",
  tavern: "471ee785043ce62c8fe1a2035e1e169d566ff3f51f5336552fd9bb07b915e547",
};
const isStockDay = (art: TownArt, p: TownPictured): boolean => p.stockArt === true || (!!UNMARKED[art] && p.background === `/v1/assets/${UNMARKED[art]}`);

/** The stock pictures a place would get: all of them on a bare one, the missing parts where the day picture is a stock one, else none. */
export const partsFor = (art: TownArt, p: TownPictured): TownPart[] =>
  noPicture(p) ? townParts(art) : isStockDay(art, p) ? townParts(art).filter((x) => !p[PART_KEY[x]]) : [];

/** The marks of the places the plan looks for, found in a view. */
export function townMarks(v: TownView) {
  const market = v.places.find((p) => p.district === MARKET_DISTRICT && sameIcon(p.icon, TOWN_SPEC.market.icon));
  const quarter = v.districts.find((d) => d.kind === QUARTER_KIND);
  const placeOf = (art: (typeof QUARTER_ARTS)[number]) => (quarter ? v.places.find((p) => p.district === quarter.id && sameIcon(p.icon, TOWN_SPEC[art].icon)) : undefined);
  return { market, quarter, placeOf };
}

function bareQuarters(v: TownView): TownPlan["quarters"] {
  const out: TownPlan["quarters"] = [];
  for (const art of QUARTER_PICTURES) {
    const d = v.districts.find((x) => (art === "quarter-fantasy" ? x.kind === QUARTER_KIND : x.id === art.slice("quarter-".length)));
    if (d && !d.background) out.push({ art, id: d.id });
  }
  return out;
}

/** What is missing, and what to make: the same town gives the same plan, and a plan that was carried out is empty. */
export function planTown(v: TownView): TownPlan {
  const fill: TownPlan["fill"] = [];
  const look = (art: TownArt, p: TownPlaceMark | undefined) => {
    const parts = p ? partsFor(art, p) : [];
    if (p && parts.length) fill.push({ art, id: p.id, parts });
  };
  for (const id of STOCK_PLACES) look(id, v.places.find((x) => x.id === id));
  const { market, quarter, placeOf } = townMarks(v);
  const make: TownArt[] = [];
  const centre = v.districts.some((d) => d.id === MARKET_DISTRICT);
  if (centre) {
    if (!market) make.push("market");
    else look("market", market);
  }
  for (const art of QUARTER_ARTS) {
    const p = placeOf(art);
    if (!p) make.push(art);
    else look(art, p);
  }
  return { map: !v.mapBackground, fill, quarters: bareQuarters(v), makeQuarter: !quarter, make };
}

/** What goes on without being asked: the parts missing on a place whose day picture is a stock one, and the whole set on a bare place that is still
 *  a stock one. Nothing is made, and a part the place once had stays away: the user took it off. */
export const autoFill = (v: TownView): TownPlan["fill"] =>
  planTown(v).fill.flatMap((f) => {
    const p = v.places.find((x) => x.id === f.id)!;
    const had = p.pictured ?? [];
    if (noPicture(p) && (p.by !== "stock" || had.length > 0)) return [];
    const parts = f.parts.filter((x) => !had.includes(x));
    return parts.length ? [{ ...f, parts }] : [];
  });

/** A town nobody has put a picture on: no map picture and none on the stock places. It gets the ready pictures by itself. */
export const townIsFresh = (v: TownView): boolean =>
  !v.mapBackground && STOCK_PLACES.every((id) => v.places.every((p) => p.id !== id || noPicture(p)));

/** The button shows while the first map or a quarter has no picture, or one of the stock places misses a stock one. */
export function townNeedsArt(v: TownView): boolean {
  if (!v.mapBackground || bareQuarters(v).length > 0) return true;
  return STOCK_PLACES.some((id) => {
    const p = v.places.find((x) => x.id === id);
    return !!p && partsFor(id, p).length > 0;
  });
}

export const planIsEmpty = (p: TownPlan): boolean => !p.map && p.fill.length === 0 && p.quarters.length === 0 && !p.makeQuarter && p.make.length === 0;

/** What carrying the plan out needs from the page or from a test: a picture is uploaded here, a place or quarter is saved there. */
export interface TownOps {
  upload(art: TownArt, part: TownPart): Promise<string>;
  setMap(url: string): Promise<void>;
  fill(id: string, pictures: TownPictures): Promise<void>;
  makeQuarter(url: string): Promise<string>;
  fillQuarter(id: string, url: string): Promise<void>;
  makePlace(art: MadeArt, district: string, pictures: TownPictures): Promise<void>;
  /** The id of the quarter that is there now (made or not). */
  quarterId(): string | null;
}

/** Carries the plan out in order: map, the stock places, the quarters, the market, the quarter, its places. Stops at the first failure; what is done stays,
 *  and planning again gives the rest (a quarter made before a failure is found by its kind, a place by its icon). */
export async function runTownPlan(plan: TownPlan, ops: TownOps): Promise<void> {
  const uploaded = async (art: TownArt, parts: TownPart[]): Promise<TownPictures> => {
    const out: TownPictures = {};
    for (const part of parts) out[PART_KEY[part]] = await ops.upload(art, part);
    return out;
  };
  if (plan.map) await ops.setMap(await ops.upload("map", "day"));
  for (const f of plan.fill) await ops.fill(f.id, await uploaded(f.art, f.parts));
  for (const q of plan.quarters) await ops.fillQuarter(q.id, await ops.upload(q.art, "day"));
  let quarter: string | null = plan.makeQuarter ? null : ops.quarterId();
  for (const art of plan.make) {
    let district: string;
    if (art === "market") {
      district = MARKET_DISTRICT;
    } else {
      if (!quarter) quarter = await ops.makeQuarter(await ops.upload("quarter-fantasy", "day"));
      district = quarter;
    }
    await ops.makePlace(art as MadeArt, district, await uploaded(art, townParts(art)));
  }
}
