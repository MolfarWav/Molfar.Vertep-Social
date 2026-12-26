import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { LANGUAGES, LOADERS } from "../src/i18n/languages";
import { report } from "../scripts/i18n";

// Missing and stale strings do not fail here (English or the older text shows): `bun scripts/i18n.ts check` lists them before a release.
test("every language has a file, and no file is left over", () => {
  const files = fs.readdirSync(path.resolve(import.meta.dir, "../src/i18n/locales")).filter((f) => f !== "source.json").map((f) => f.replace(".json", "")).sort();
  expect(files).toEqual(Object.keys(LOADERS).sort());
  expect([...files, "en", "uk"].sort()).toEqual(Object.keys(LANGUAGES).sort());
});

test("a translation has no unknown keys, no empty text and the placeholders of the English", () => {
  for (const lang of Object.keys(LOADERS)) {
    const { extra, broken } = report(lang);
    expect({ lang, extra, broken }).toEqual({ lang, extra: [], broken: [] });
  }
});
