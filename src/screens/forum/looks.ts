// The look a forum category wears on its screens (#356), on top of the app theme: a hue for the buttons, the
// picked rows and the headings, and a soft wash at the top of the page. The plugin keeps the same list (FORUM_LOOKS).
export const FORUM_LOOKS = ["parchment", "night", "grove", "ember", "frost", "rose"] as const;
export type ForumLook = (typeof FORUM_LOOKS)[number];

/** A known look, or "" (the app theme). */
export const lookOf = (v: unknown): ForumLook | "" => (typeof v === "string" && (FORUM_LOOKS as readonly string[]).includes(v) ? (v as ForumLook) : "");

/** The classes a page or a category section takes for its look ("" when it has none). */
export const lookClass = (v: unknown): string => {
  const l = lookOf(v);
  return l ? ` fl fl-${l}` : "";
};
