// The shop's pictures: a thing (`art/<item id>.webp`, 256 px) and the banner (`art/hero.webp`), bundled and loaded on demand as data
// URLs, which the app frame may show. A Bun build (preview, tests) has no glob: the preview reads them from the concept assets instead.
import { useEffect, useState } from "react";
import { PREVIEW } from "@/lib/api";

let files: Record<string, () => Promise<string>> = {};
try {
  files = import.meta.glob<string>("./art/*.webp", { query: "?inline", import: "default" });
} catch {
  // Bun (preview, tests) has no glob
}

export const DRAWN = ["groceries", "thermos", "flowers", "sweets", "book", "record", "sneakers", "suit", "toolbox", "plant", "lamp", "turntable", "hero"];

/** The picture's address, "" while it loads or when there is none. */
export function useArt(id: string): string {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let live = true;
    setSrc("");
    if (!DRAWN.includes(id)) return;
    if (PREVIEW) setSrc(id === "hero" ? "/concepts/assets/scenes/market-street.png" : `/concepts/assets/items/${id}.webp`);
    else void files[`./art/${id}.webp`]?.().then((url) => live && setSrc(url));
    return () => {
      live = false;
    };
  }, [id]);
  return src;
}
