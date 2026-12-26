import { expect, test } from "bun:test";
import { langFromLocale, pluralForm, resolveLang } from "../src/i18n/index";

test("a shell locale reads as its language, one without strings as English, garbage as nothing", () => {
  expect(langFromLocale("uk")).toBe("uk");
  expect(langFromLocale("uk-UA")).toBe("uk");
  expect(langFromLocale("en")).toBe("en");
  expect(langFromLocale("de")).toBe("de");
  expect(langFromLocale("es-MX")).toBe("es");
  expect(langFromLocale("pl_PL")).toBe("pl");
  expect(langFromLocale("pt-BR")).toBe("pt");
  expect(langFromLocale("zh-Hans-CN")).toBe("zh");
  expect(langFromLocale("fi")).toBe("en");
  expect(langFromLocale("constructor")).toBe("en");
  expect(langFromLocale("")).toBeNull();
  expect(langFromLocale(null)).toBeNull();
  expect(langFromLocale(5)).toBeNull();
});

test("auto follows the app, the browser is never asked, a fixed choice wins over the app", () => {
  expect(resolveLang({ pinned: null, pref: "auto", appLang: "en" })).toBe("en");
  expect(resolveLang({ pinned: null, pref: "auto", appLang: "uk" })).toBe("uk");
  // the engine has not answered yet and nothing is cached: English, not the device language
  expect(resolveLang({ pinned: null, pref: "auto", appLang: null })).toBe("en");
  expect(resolveLang({ pinned: null, pref: "uk", appLang: "en" })).toBe("uk");
  expect(resolveLang({ pinned: null, pref: "en", appLang: "uk" })).toBe("en");
});

test("?lang= pins the language over everything", () => {
  expect(resolveLang({ pinned: "uk", pref: "en", appLang: "en" })).toBe("uk");
});

test("a count takes the form its language needs", () => {
  expect([1, 2, 5].map((n) => pluralForm(n, "en"))).toEqual(["one", "many", "many"]);
  expect([1, 2, 5, 11, 21, 22].map((n) => pluralForm(n, "uk"))).toEqual(["one", "few", "many", "many", "one", "few"]);
  expect([1, 3, 5, 21, 22].map((n) => pluralForm(n, "pl"))).toEqual(["one", "few", "many", "many", "few"]);
  expect([1, 2].map((n) => pluralForm(n, "de"))).toEqual(["one", "many"]);
  expect([1, 2, 5].map((n) => pluralForm(n, "ru"))).toEqual(["one", "few", "many"]);
  expect([1, 2].map((n) => pluralForm(n, "ja"))).toEqual(["many", "many"]);
});
