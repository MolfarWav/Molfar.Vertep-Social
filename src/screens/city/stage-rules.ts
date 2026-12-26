// The city map's pure rules: the part of the day a band falls in (it tints the picture), where a district's medallion stands, and the crop
// of the map that a medallion shows. No React here, so the tests can reach it (test/city-stage.test.ts).

export type DayPart = "morning" | "day" | "evening" | "night";
export const DAY_PARTS: DayPart[] = ["morning", "day", "evening", "night"];

/** The part of the day for the hour a three-hour band starts at: 5 to 10 morning, 10 to 17 day, 17 to 21 evening, the rest night. */
export function dayPart(hour: number): DayPart {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h >= 5 && h < 10) return "morning";
  if (h >= 10 && h < 17) return "day";
  if (h >= 17 && h < 21) return "evening";
  return "night";
}

export interface Pos {
  x: number;
  y: number;
}

/** Where the stock kinds stand on the stock map picture (percent of the picture). */
const KIND_SPOT: Record<string, Pos> = {
  centre: { x: 43, y: 30 },
  work: { x: 67, y: 16 },
  nature: { x: 55, y: 62 },
  homes: { x: 30, y: 60 },
  fantasy: { x: 80, y: 58 },
};

/** Free spots, taken in order by the districts that have no place of their own and whose kind's own spot is taken. */
const FREE_SPOTS: Pos[] = [
  { x: 12, y: 22 },
  { x: 88, y: 24 },
  { x: 80, y: 56 },
  { x: 14, y: 52 },
  { x: 44, y: 82 },
  { x: 72, y: 80 },
  { x: 25, y: 34 },
  { x: 58, y: 38 },
  { x: 90, y: 78 },
  { x: 8, y: 80 },
  { x: 36, y: 14 },
  { x: 62, y: 90 },
];

export const clampPct = (n: number): number => Math.round(Math.min(100, Math.max(0, n)) * 10) / 10;

/**
 * The place of every district on the map. A saved place (`map`) wins; the rest take the spot of their kind (centre, work, nature, homes)
 * when it is free, else the next free spot. Stable: the same districts in the same order always stand in the same places.
 */
export function placeDistricts(list: { id: string; kind: string; map?: Pos }[]): Record<string, Pos> {
  const out: Record<string, Pos> = {};
  const near = (a: Pos, b: Pos) => Math.abs(a.x - b.x) < 6 && Math.abs(a.y - b.y) < 8;
  const taken: Pos[] = [];
  for (const d of list) {
    if (d.map) {
      out[d.id] = d.map;
      taken.push(d.map);
    }
  }
  let next = 0;
  for (const d of list) {
    if (out[d.id]) continue;
    const own = KIND_SPOT[d.kind];
    let pos = own && !taken.some((t) => near(t, own)) ? own : null;
    while (!pos && next < FREE_SPOTS.length) {
      const c = FREE_SPOTS[next++];
      if (!taken.some((t) => near(t, c))) pos = c;
    }
    // more districts than spots: stack the rest in a row along the bottom edge
    if (!pos) pos = { x: clampPct(8 + (Object.keys(out).length % 12) * 7.5), y: 94 };
    out[d.id] = pos;
    taken.push(pos);
  }
  return out;
}

/** CSS for a round crop of the map around `pos`: the picture is shown `zoom` times as large as the medallion and centred on the point. */
export function cropStyle(pos: Pos, zoom = 4): { backgroundSize: string; backgroundPosition: string } {
  // background-position p (in percent) puts the point at p of the picture on p of the box; solving for the point to sit in the middle
  const at = (v: number) => clampPct((((v / 100) * zoom - 0.5) / (zoom - 1)) * 100);
  return { backgroundSize: `${zoom * 100}% auto`, backgroundPosition: `${Math.min(100, Math.max(0, at(pos.x)))}% ${Math.min(100, Math.max(0, at(pos.y)))}%` };
}

/** The hue of a quarter by its kind: the tint of its medallion, its scene cards and its dialog. */
const KIND_HUE: Record<string, number> = { centre: 42, nature: 140, work: 212, homes: 24, fantasy: 165, custom: 285, apartment: 18 };
export const kindHue = (kind: string): number => KIND_HUE[kind] ?? KIND_HUE.custom;

/** The picture of a scene for a part of the day: night falls back to evening, evening to day; "" = the scene has no picture. */
export function sceneBackground(p: { background?: string; backgroundEvening?: string; backgroundNight?: string; picture?: string }, part: DayPart): string {
  const day = p.background || p.picture || "";
  if (part === "night") return p.backgroundNight || p.backgroundEvening || day;
  if (part === "evening") return p.backgroundEvening || day;
  return day;
}

/** Whether the picture shown for `part` was drawn in that light (its own evening or night picture): then the page adds no tint of its own. */
export const sceneIsLit = (p: { backgroundEvening?: string; backgroundNight?: string }, part: DayPart): boolean => (part === "night" ? !!p.backgroundNight : part === "evening" && !!p.backgroundEvening);

export interface HoursNote {
  key: "until" | "opens" | "open" | "closed";
  at?: string;
}

/**
 * What a scene card says about the hours. `hours` are bands of three hours (from, to exclusive); `weekday` counts from Monday (0).
 * Open: until the end; closed on a day it keeps hours: when it opens; closed on a day it does not: just closed.
 */
export function hoursNote(hours: { from: number; to: number; days: number[] } | null, open: boolean, weekday: number): HoursNote {
  if (!hours) return { key: open ? "open" : "closed" };
  const at = (band: number) => `${String(band * 3).padStart(2, "0")}:00`;
  if (open) return { key: "until", at: at(hours.to) };
  return hours.days.includes(weekday) ? { key: "opens", at: at(hours.from) } : { key: "closed" };
}
