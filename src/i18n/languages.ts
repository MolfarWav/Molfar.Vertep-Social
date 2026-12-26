// The languages of the UI, with their own names. English is the source, Ukrainian is written beside it in every `strings.ts`; the others are
// one file each in `locales/`, made and checked with `scripts/i18n.ts`, and loaded only when chosen. The list is the
// shell's 14 languages. To add one: its file, a line here and a line in LOADERS.
export const LANGUAGES = {
  en: "English",
  de: "Deutsch",
  es: "Español",
  fr: "Français",
  it: "Italiano",
  ja: "日本語",
  ko: "한국어",
  nl: "Nederlands",
  pl: "Polski",
  pt: "Português",
  ru: "Русский",
  tr: "Türkçe",
  uk: "Українська",
  zh: "中文",
} as const;

export type Lang = keyof typeof LANGUAGES;
export const LANGS = Object.keys(LANGUAGES) as Lang[];
export const isLang = (v: unknown): v is Lang => typeof v === "string" && Object.hasOwn(LANGUAGES, v);

export const LOADERS: Record<Exclude<Lang, "en" | "uk">, () => Promise<{ default: Record<string, string> }>> = {
  de: () => import("./locales/de.json"),
  es: () => import("./locales/es.json"),
  fr: () => import("./locales/fr.json"),
  it: () => import("./locales/it.json"),
  ja: () => import("./locales/ja.json"),
  ko: () => import("./locales/ko.json"),
  nl: () => import("./locales/nl.json"),
  pl: () => import("./locales/pl.json"),
  pt: () => import("./locales/pt.json"),
  ru: () => import("./locales/ru.json"),
  tr: () => import("./locales/tr.json"),
  zh: () => import("./locales/zh.json"),
};

/** The form of a counted noun ("1 topic", "2 теми", "5 тем"). A language without "few" or "many" uses "many" for everything but one. */
export function pluralForm(n: number, lang: Lang): "one" | "few" | "many" {
  const form = new Intl.PluralRules(lang).select(n);
  return form === "one" || form === "few" ? form : "many";
}
