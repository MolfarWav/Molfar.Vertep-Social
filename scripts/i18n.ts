// The languages that live in files of their own (src/i18n/locales/<lang>.json). Run with bun.
//
//   bun scripts/i18n.ts check [lang]            what is missing, stale or broken (exit 1 on anything)
//   bun scripts/i18n.ts export <lang> <dir>     the missing and stale strings as parts to translate: <dir>/<lang>-01.json {key: English}
//   bun scripts/i18n.ts merge <lang> <dir>      reads the translated <dir>/<lang>-01.out.json ... into the language file
//
// `locales/source.json` keeps a short hash of the English each language was translated from: {lang: {key: hash}}. A string whose English
// changed later is stale: it still shows, and `export` offers it again. A merge refuses a string with other placeholders than the English.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { dictionary } from "../src/i18n/index";
import { LOADERS } from "../src/i18n/languages";

type Strings = Record<string, string>;
const dir = path.resolve(import.meta.dir, "../src/i18n/locales");
const PART = 7000; // characters of English in one part
const en: Strings = dictionary.en;
const langs = Object.keys(LOADERS);
const readJson = <T>(file: string, none: T): T => (fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as T) : none);
const hash = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 8);
export const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(" ");

export interface Report { missing: string[]; stale: string[]; extra: string[]; broken: string[] }

export function report(lang: string): Report {
  const own = readJson<Strings>(path.join(dir, `${lang}.json`), {});
  const from = readJson<Record<string, Strings>>(path.join(dir, "source.json"), {})[lang] ?? {};
  const keys = Object.keys(en);
  return {
    missing: keys.filter((k) => !(k in own)),
    stale: keys.filter((k) => k in own && from[k] !== hash(en[k])),
    extra: Object.keys(own).filter((k) => !(k in en)),
    broken: keys.filter((k) => k in own && (typeof own[k] !== "string" || !own[k].trim() || holes(own[k]) !== holes(en[k]))),
  };
}

function exportParts(lang: string, out: string): void {
  const { missing, stale } = report(lang);
  const parts: Strings[] = [{}];
  let size = 0;
  for (const k of [...missing, ...stale]) {
    if (size > PART) {
      parts.push({});
      size = 0;
    }
    parts[parts.length - 1][k] = en[k];
    size += en[k].length;
  }
  fs.mkdirSync(out, { recursive: true });
  parts.forEach((p, i) => fs.writeFileSync(path.join(out, `${lang}-${String(i + 1).padStart(2, "0")}.json`), JSON.stringify(p, null, 1) + "\n"));
  console.log(`${lang}: ${parts.length} parts, ${missing.length} missing, ${stale.length} stale`);
}

function merge(lang: string, from: string): void {
  const file = path.join(dir, `${lang}.json`);
  const srcFile = path.join(dir, "source.json");
  const own = readJson<Strings>(file, {});
  const source = readJson<Record<string, Strings>>(srcFile, {});
  const mine = { ...(source[lang] ?? {}) };
  let taken = 0;
  for (const f of fs.readdirSync(from).filter((x) => x.startsWith(`${lang}-`) && x.endsWith(".out.json")).sort()) {
    for (const [k, v] of Object.entries(readJson<Strings>(path.join(from, f), {}))) {
      if (!(k in en)) console.log(`${f}: unknown key ${k}`);
      else if (typeof v !== "string" || !v.trim() || holes(v) !== holes(en[k])) console.log(`${f}: ${k}: placeholders differ or empty: ${JSON.stringify(v)}`);
      else {
        own[k] = v;
        mine[k] = hash(en[k]);
        taken++;
      }
    }
  }
  const keys = Object.keys(en).filter((k) => k in own);
  fs.writeFileSync(file, JSON.stringify(Object.fromEntries(keys.map((k) => [k, own[k]])), null, 1) + "\n");
  source[lang] = Object.fromEntries(keys.filter((k) => k in mine).map((k) => [k, mine[k]]));
  fs.writeFileSync(srcFile, JSON.stringify(Object.fromEntries(Object.entries(source).sort(([a], [b]) => a.localeCompare(b))), null, 1) + "\n");
  console.log(`${lang}: ${taken} strings taken, ${keys.length} of ${Object.keys(en).length}`);
}

if (import.meta.main) {
  const [cmd, lang, folder] = process.argv.slice(2);
  if (cmd === "export" && langs.includes(lang) && folder) exportParts(lang, folder);
  else if (cmd === "merge" && langs.includes(lang) && folder) merge(lang, folder);
  else if (cmd === "check") {
    for (const l of lang ? [lang] : langs) {
      const r = report(l);
      console.log(`${l}: ${r.missing.length} missing, ${r.stale.length} stale, ${r.extra.length} extra, ${r.broken.length} broken`);
      for (const [kind, keys] of Object.entries(r)) for (const k of (keys as string[]).slice(0, 10)) console.log(`  ${kind}: ${k}`);
      if (Object.values(r).some((x) => x.length)) process.exitCode = 1;
    }
  } else {
    console.log("usage: bun scripts/i18n.ts check [lang] | export <lang> <dir> | merge <lang> <dir>");
    process.exitCode = 2;
  }
}
