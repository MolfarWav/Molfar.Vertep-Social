// A line of a scene with its accents drawn (see emotion.ts): every tag is a span with the class `em-<tag>`, styled in city.css. Text only, never HTML.
import type { ReactNode } from "react";
import { parseEmotion, type EmoNode } from "./emotion";

const draw = (nodes: EmoNode[]): ReactNode[] =>
  nodes.map((n, i) => (typeof n === "string" ? n : <b key={i} className={`em-${n.tag}`}>{draw(n.children)}</b>));

export function EmoText({ text }: { text: string }) {
  return <>{draw(parseEmotion(text))}</>;
}
