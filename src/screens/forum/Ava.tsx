import { createContext, useContext, type CSSProperties } from "react";
import { useBrokenPictures } from "@/lib/broken-pictures";

// The boards set the letter avatar's size and font per place (28, 40, 96 px ...),
// so the forum draws its own with the shared `.av` class instead of <Avatar>.
export const MY_BG = "hsl(210 45% 38%)";
export const bgOf = (hue: number): string => `hsl(${hue} 40% 32%)`;
export const initial = (name: string): string => name.trim().slice(0, 1).toUpperCase();

/** Pictures by shown name, for the rows that carry a name and no picture of their own (the plugin's `faces`). */
export const Faces = createContext<Record<string, string>>({});

export function Ava({ text, bg, size, font, radius = 6, picture, who }: { text: string; bg: string; size: number; font: number; radius?: number; picture?: string; who?: string }) {
  const faces = useContext(Faces);
  const pics = useBrokenPictures();
  const src = picture || (who ? faces[who] : undefined);
  const style: CSSProperties = { width: size, height: size, fontSize: font, borderRadius: radius, background: bg };
  return (
    <div className="av" style={style} aria-hidden="true">
      {pics.shown(src) ? <img className="av-img" src={src} alt="" draggable={false} onError={() => pics.failed(src)} /> : text}
    </div>
  );
}
