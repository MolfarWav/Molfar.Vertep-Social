// The numbers of a place of the user's own that the page shows before the plugin is asked (docs/BUSINESS.md). The rules are the city plugin's
// (`VENUE`, `VENUE_KINDS` in plugins/city/plugin.js); test/city-venue.test.ts keeps these the same.
import type { StockArt } from "./town-rules";

export type VenueKind = "cafe" | "bar" | "workshop";

/** Each kind: its mark, its hours (bands of three hours) and the stock place whose pictures it starts with. */
export const VENUE_KINDS: Record<VenueKind, { icon: string; from: number; to: number; art: StockArt; adult?: true }> = {
  cafe: { icon: "\u2615", from: 3, to: 7, art: "cafe" },
  bar: { icon: "\u{1F378}", from: 4, to: 8, art: "rooftop", adult: true },
  workshop: { icon: "\u{1FA91}", from: 3, to: 7, art: "workshop" },
};
export const OPEN_COST = 300;

/** The bands a place of this kind is open in. */
export const bandsOf = (kind: VenueKind): number[] => Array.from({ length: VENUE_KINDS[kind].to - VENUE_KINDS[kind].from }, (_, i) => VENUE_KINDS[kind].from + i);
/** "9\u201312": the three hours of a band. */
export const bandText = (b: number): string => `${b * 3}\u2013${b * 3 + 3}`;
/** How full the jar is drawn, 0 to 1; one coin already shows. */
export const jarLevel = (till: number, max: number): number => (till <= 0 || max <= 0 ? 0 : Math.max(0.12, Math.min(1, till / max)));
