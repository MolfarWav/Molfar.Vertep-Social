import { currentLang, pluralForm } from "@/i18n/index";

type Translate = (key: string, vars?: Record<string, string | number>) => string;

/** "14 тем", "2 теми", "1 тема": the count and its noun in the right form. */
export function countLabel(t: Translate, kind: "posts" | "topics" | "replies" | "matches", n: number): string {
  return t(`forum.${kind}.${pluralForm(n, currentLang())}`, { n });
}
