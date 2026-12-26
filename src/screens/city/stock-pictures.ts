// The stock pictures of the flat's four rooms (day, evening, night), bundled with the app and loaded only on demand, the way the
// Molfar sticker pack is (`src/stickers/molfar-files.ts`): the app frame has `connect-src 'none'`, so a bundled file reaches the page as a
// data URL, is uploaded as an asset of this app and filed on the room. A Bun build (preview, tests) has no glob, so nothing is offered there.
import { useEffect, useState } from "react";
import { PREVIEW } from "@/lib/api";
import { fileFromDataUrl } from "@/stickers/molfar-pack";
import { uploadPicture } from "../profiles/picture-api";
import { setRoomPictures, type CityPlace } from "./api";

let files: Record<string, () => Promise<string>> = {};
try {
  files = import.meta.glob<string>("./apartment-art/*.webp", { query: "?inline", import: "default" });
} catch {
  // Bun (preview, tests) has no glob
}

export const hasStockPictures = (): boolean => Object.keys(files).length > 0;

/** The room marks the set-up gives the four stock rooms; a room is known by its mark, whatever it was renamed to. */
export const ROOM_ICONS = { living: "\u{1F6CB}\uFE0F", kitchen: "\u{1F373}", bedroom: "\u{1F6CF}\uFE0F", bathroom: "\u{1F6C1}" } as const;
export type StockRoom = keyof typeof ROOM_ICONS;

const PARTS = [["background", "day"], ["backgroundEvening", "evening"], ["backgroundNight", "night"]] as const;

/** The server cuts a mark to 8 units and may drop the variation selector: compare without it. */
const bare = (s: string): string => s.replace(/\uFE0F/g, "");

export function stockRoomOf(icon: string): StockRoom | null {
  const hit = (Object.keys(ROOM_ICONS) as StockRoom[]).find((k) => bare(ROOM_ICONS[k]) === bare(icon));
  return hit ?? null;
}

/** The stock rooms that have no picture at all: a room with any picture is the user's own and is left alone. */
export function bareRooms<P extends Pick<CityPlace, "icon" | "background" | "backgroundEvening" | "backgroundNight">>(places: P[]): P[] {
  return places.filter((p) => stockRoomOf(p.icon) !== null && !p.background && !p.backgroundEvening && !p.backgroundNight);
}

/** Uploads the three pictures of each bare stock room and files them on it. Throws at the first failure; what is done stays. */
export async function addStockPictures(places: CityPlace[]): Promise<void> {
  for (const p of bareRooms(places)) {
    const room = stockRoomOf(p.icon)!;
    const pictures: Partial<Record<(typeof PARTS)[number][0], string>> = {};
    for (const [key, part] of PARTS) {
      const load = files[`./apartment-art/${room}-${part}.webp`];
      if (!load) continue;
      const file = fileFromDataUrl(await load(), `${room}-${part}.webp`);
      if (!file) continue;
      pictures[key] = await uploadPicture(file, { side: 1600, maxBytes: 1024 * 1024 });
    }
    if (Object.keys(pictures).length) await setRoomPictures(p.id, pictures);
  }
}

/** The stock living room as a tile's picture ("" while it loads); the preview reads the concept asset. */
export function useLivingRoom(): string {
  const [src, setSrc] = useState(PREVIEW ? "/concepts/assets/apartment/default/living-day.png" : "");
  useEffect(() => {
    let live = true;
    if (!PREVIEW) void files["./apartment-art/living-day.webp"]?.().then((url) => live && setSrc(url));
    return () => {
      live = false;
    };
  }, []);
  return src;
}
