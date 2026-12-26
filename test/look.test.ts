// One look for the whole app: sizes come from the scale in tokens.css, what is picked never wears the brand red, a question before a loss is
// the shared <Ask>, and the Ukrainian text says "ти".
import { expect, test } from "bun:test";
import fs from "node:fs";
import { Glob } from "bun";
import { dictionary } from "../src/i18n/index";

const read = (p: string) => fs.readFileSync(p, "utf8");
const css = [...new Glob("src/**/*.css").scanSync(".")].map((f) => f.replaceAll("\\", "/"));
const rules = css.flatMap((f) => [...read(f).replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ f, sel: m[1].trim(), dec: m[2] })));

test("text sizes and corners come from the scale", () => {
  // figures from 40 px up are art: a clock, a big letter
  const text = rules.filter((r) => [...r.dec.matchAll(/(?:font-size:\s*|font:[^;]*?)([\d.]+)px/g)].some((m) => Number(m[1]) < 40));
  const corners = rules.filter((r) => [...r.dec.matchAll(/radius:([^;]*)/g)].some((m) => [...m[1].matchAll(/([\d.]+)px/g)].some((n) => Number(n[1]) < 30)));
  expect([...text, ...corners].map((r) => `${r.f} ${r.sel}`)).toEqual([]);
});

test("what is picked, a switch that is on and the focus ring are never the brand red", () => {
  const bad = rules.filter((r) => /var\(--accent\)/.test(r.dec) && (/\.(on|is-on)(?![\w-])|aria-(checked|pressed|selected|current)="true"/.test(r.sel) || /outline: 2px[^;]*--accent|accent-color/.test(r.dec)));
  // the bars of a story count what was seen; they are no choice
  expect(bad.map((r) => r.sel).filter((s) => !s.includes(".story-bars"))).toEqual([]);
});

test("a question before a loss is the shared one", () => {
  const own = [...new Glob("src/**/*.tsx").scanSync(".")].map((f) => f.replaceAll("\\", "/")).filter((f) => read(f).includes('role="alertdialog"'));
  // a scene's way out has three choices
  expect(own.sort()).toEqual(["src/components/Ask.tsx", "src/screens/city/place-scene.tsx"]);
});

test("a button that deletes is never the loud one of its place", () => {
  const files = [...new Glob("src/**/*.tsx").scanSync(".")].map((f) => f.replaceAll("\\", "/"));
  const bad = files.flatMap((f) => [...read(f).matchAll(/className="btn cta[^"]*"[^\n]*?>\{t\("([^"]+)"/g)].map((m) => m[1]).filter((k) => /(delete|remove|forget|erase)/i.test(k)));
  expect(bad).toEqual([]);
});

test("a comment, an agreement and a logged event ask before they are gone", () => {
  for (const f of ["src/screens/journal/index.tsx", "src/screens/messenger/agreements.tsx", "src/screens/lore/rules-dialog.tsx"]) {
    expect(read(f)).not.toMatch(/onClick=\{[^\n]*(remove\(c\)|"delete"\)|removeHappened\()/);
    expect(read(f)).toMatch(/<Ask [^\n]*(remove\(c\)|"delete"\)|removeHappened\()/);
  }
});

test("the Ukrainian text says «ти»; «ви» is only for two people together", () => {
  const uk = dictionary.uk as Record<string, string>;
  const formal = Object.keys(uk).filter((k) => /(?<![\p{L}’'])(ви|вас|вам|вами|ваш\p{L}*)(?![\p{L}’'])/iu.test(uk[k]));
  expect(formal.sort()).toEqual(["city.fest.no.cold", "city.fest.no.stranger", "crossings.intro", "crossings.line.none", "profiles.goals.helped", "settings.messenger.recall.hint"]);
});

test("a setting says what it costs in replies, not in calls, requests or tokens", () => {
  for (const lang of ["en", "uk"] as const) {
    const d = dictionary[lang] as Record<string, string>;
    const bad = Object.keys(d).filter((k) => k.startsWith("settings.") && !k.startsWith("settings.presets.") && /model call|\brequests?\b|\btokens?\b|\bprompt\b|виклик\p{L}* моделі|запит\p{L}* до моделі|токен|промпт/iu.test(d[k]));
    expect(bad).toEqual([]);
  }
});
