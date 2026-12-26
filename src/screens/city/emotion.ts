// The accents of a scene's text (docs/PRESETS.md, section 8.4): eight tags a line or a narration may carry, drawn on the stage as styled spans.
// Pure, `test/scene-emotion.test.ts`. The scenes plugin keeps the same list (`EMOTION_TAGS` there, pinned by the test) and strips the tags before
// text goes anywhere but the screen. Nothing here makes HTML: the parser gives a small tree and `EmoText` draws it.

export const EMOTION_TAGS = ["whisper", "bite", "trembling", "steady", "heavy", "shake", "stretch", "echo"] as const;
export type Emotion = (typeof EMOTION_TAGS)[number];
export type EmoNode = string | { tag: Emotion; children: EmoNode[] };

/** Anything shaped like a tag: a "<" followed by a letter or "/". "a < b" and "<3" are text. */
const TAG = /<(\/?)([a-zA-Z][A-Za-z0-9_-]*)(?:\s[^<>]*)?\/?>/g;
const known = (name: string): name is Emotion => (EMOTION_TAGS as readonly string[]).includes(name);

/** The text as a tree. Only the eight tags become nodes: any other tag is dropped (its words stay), a tag left open or closed without its pair changes nothing. */
export function parseEmotion(text: string): EmoNode[] {
  const root: EmoNode[] = [];
  const open: { tag: Emotion; children: EmoNode[] }[] = [];
  const here = () => (open.length ? open[open.length - 1]!.children : root);
  const push = (s: string) => {
    if (s) here().push(s);
  };
  // a tag that never closes gives its words back to the node around it
  const unwrap = () => {
    const node = open.pop()!;
    const parent = here();
    parent.splice(parent.indexOf(node), 1, ...node.children);
  };
  let last = 0;
  for (const m of text.matchAll(TAG)) {
    push(text.slice(last, m.index));
    last = m.index + m[0].length;
    const name = m[2]!.toLowerCase();
    if (!known(name)) continue;
    if (!m[1]) {
      const node = { tag: name, children: [] as EmoNode[] };
      here().push(node);
      open.push(node);
    } else {
      const i = open.map((n) => n.tag).lastIndexOf(name);
      if (i < 0) continue;
      while (open.length > i + 1) unwrap();
      open.pop();
    }
  }
  push(text.slice(last));
  while (open.length) unwrap();
  return root;
}

/** The words alone, without any tag. */
export function stripEmotion(text: string): string {
  const flat = (nodes: EmoNode[]): string => nodes.map((n) => (typeof n === "string" ? n : flat(n.children))).join("");
  return flat(parseEmotion(text));
}
