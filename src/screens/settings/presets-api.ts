// The calls of Settings > Presets to the presets plugin (`plugins/presets/plugin.js`) and the Messenger's Prompt peek. In the design preview
// (`?screen=settings`) they answer from a fake kept in the page, built from the concept board's data (`src/mock/presets.ts`).
import { PREVIEW, call } from "@/lib/api";
import { currentLang, translate, type Lang } from "@/i18n/index";
import { MOCK_ACTIVE, MOCK_CHARACTERS, MOCK_PRESETS } from "@/mock/presets";

export type PresetKind = "messenger" | "forum" | "scene";
export const PRESET_KINDS: PresetKind[] = ["messenger", "forum", "scene"];

export interface PresetSection {
  id: string;
  name: string;
  /** The label of its chip in the Prompt peek. */
  short: string;
  on: boolean;
  /** A section of the scenes that goes into their message rather than the system prompt. */
  msg?: boolean;
  /** A section of the surface's own data (the card, the memory...): never switched off, not listed. */
  data?: boolean;
  locked?: boolean;
  text: string;
  when: string;
  credit: string;
  where: "head" | "tail";
  tokens: number;
  /** A preset of your own: macros the app does not know (they show as nothing). */
  unknown?: string[];
  /** A preset of your own: an {{#if}} of the text does not work, so the section cannot be switched on. */
  broken?: boolean;
}

export interface PresetChoice {
  id: string;
  label: string;
  value: string;
  hint: string;
  step?: number;
}

export interface PresetVariable {
  id: string;
  label: string;
  type: "choice" | "toggle" | "text";
  group: string;
  question: string;
  default: string;
  effect?: "size";
  choices?: PresetChoice[];
}

export interface Preset {
  v: 1;
  id: string;
  name: string;
  kind: PresetKind;
  stock: boolean;
  base?: string;
  description: string;
  credits: string[];
  /** Names in another language: "s:<section>", "f:<section>", "v:<picker>", "g:<group>", "c:<picker>.<choice>", "d". */
  loc?: { uk?: Record<string, string> };
  sections: PresetSection[];
  variables: PresetVariable[];
}

export interface PresetsView {
  presets: Preset[];
  active: Record<PresetKind, string>;
  picks: Record<string, Record<string, string>>;
  /** The surfaces whose plugin reads a preset (the others have no row). */
  wired: PresetKind[];
  max: number;
}

export type Known = "stranger" | "name" | "knows";
export const KNOWN: Known[] = ["stranger", "name", "knows"];

export interface PeekPart {
  id: string;
  name: string;
  short: string;
  where: "head" | "tail";
  data: boolean;
  shown: boolean;
  tokens: number;
}

export interface Peek {
  preset: { id: string; name: string; stock: boolean };
  profile: { id: string; name: string };
  known: Known;
  text: string;
  tokens: number;
  parts: PeekPart[];
  locked: { lines: number; tokens: number };
}

export interface Character {
  id: string;
  name: string;
}

/** The mock data of the preview is written in two languages. */
const mockLang = (): "en" | "uk" => (currentLang() === "uk" ? "uk" : "en");

/** A name of a preset's part in the page's language, from the preset's own `loc`, else as written in the file. */
export function locName(p: Preset, key: string, fallback: string, lang: Lang = currentLang()): string {
  return (lang === "uk" && p.loc?.uk?.[key]) || fallback;
}

/** The text of a failed call for a notice. */
export function failText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

// ---- the design preview's fake ----
const fake = {
  // `?yours=0`: no preset of the user's own (the board's tile says "3 stock")
  presets: MOCK_PRESETS.filter((p) => p.stock || !(PREVIEW && new URLSearchParams(window.location.search).get("yours") === "0")).map((p) => ({ ...p })),
  active: { ...MOCK_ACTIVE } as Record<PresetKind, string>,
  picks: {} as Record<string, Record<string, string>>,
};
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const fakeView = (): PresetsView => ({ presets: clone(fake.presets), active: { ...fake.active }, picks: clone(fake.picks), wired: [...PRESET_KINDS], max: 40 });
const fakeFind = (id: string) => {
  const p = fake.presets.find((x) => x.id === id);
  if (!p) throw new Error("no such preset");
  return p;
};
let fakeN = 0;

export async function loadPresets(): Promise<PresetsView> {
  if (PREVIEW) return fakeView();
  return call<PresetsView>("GET", "/presets");
}

export async function setActive(kind: PresetKind, id: string): Promise<void> {
  if (PREVIEW) {
    fake.active[kind] = fakeFind(id).id;
    return;
  }
  await call("POST", "/presets/active", { kind, id });
}

export async function setPicks(id: string, picks: Record<string, string>): Promise<void> {
  if (PREVIEW) {
    fake.picks[id] = picks;
    return;
  }
  await call("POST", "/presets/picks", { id, picks });
}

/** A copy of any preset that can be edited. */
export async function duplicatePreset(id: string): Promise<Preset> {
  if (PREVIEW) {
    const src = fakeFind(id);
    const copy: Preset = { ...clone(src), id: "u-copy" + ++fakeN + "x", name: `${src.name}, my copy`, stock: false, base: src.stock ? src.id : src.base };
    fake.presets.push(copy);
    return clone(copy);
  }
  return (await call<{ preset: Preset }>("POST", "/presets/save", { from: id })).preset;
}

export async function savePreset(preset: Preset): Promise<Preset> {
  if (PREVIEW) {
    const i = fake.presets.findIndex((x) => x.id === preset.id && !x.stock);
    if (i < 0) throw new Error("a stock preset cannot be changed: duplicate it first");
    if (preset.sections.some((s) => /\{\{#if[^}]*\}\}(?![\s\S]*\{\{\/if\}\})/.test(s.text))) throw new Error("the text does not work: an {{#if}} is not closed with {{/if}}");
    fake.presets[i] = { ...clone(preset), sections: preset.sections.map((s) => ({ ...s, tokens: Math.ceil(s.text.length / 4) })) };
    return clone(fake.presets[i]!);
  }
  return (await call<{ preset: Preset }>("POST", "/presets/save", { id: preset.id, preset })).preset;
}

export async function removePreset(id: string): Promise<void> {
  if (PREVIEW) {
    fake.presets = fake.presets.filter((p) => p.id !== id);
    for (const k of PRESET_KINDS) if (fake.active[k] === id) fake.active[k] = fake.presets.find((p) => p.kind === k)?.id ?? "";
    return;
  }
  await call("POST", "/presets/remove", { id });
}

export interface Imported {
  preset: Preset;
  /** Macros the app does not know. */
  unknown: string[];
  /** A preset of another app: how many of its texts were copied (switched off) and how many did not fit. */
  foreign?: boolean;
  copied?: number;
  left?: number;
}

/** True for a preset file of Roleplay or SillyTavern: it does not say which surface it is for, so the page asks. */
export function isForeignPreset(text: string): boolean {
  try {
    const raw = JSON.parse(text) as { prompts?: unknown; sections?: unknown };
    return !!raw && Array.isArray(raw.prompts) && !Array.isArray(raw.sections);
  } catch {
    return false;
  }
}

/** A preset file (JSON text) becomes a preset of your own. `kind` is the surface for a preset of another app. */
export async function importPreset(text: string, kind?: PresetKind): Promise<Imported> {
  if (PREVIEW) {
    let raw: Partial<Preset> & { prompts?: { name?: string; content?: string }[] };
    try {
      raw = JSON.parse(text) as typeof raw;
    } catch {
      throw new Error("that file is not JSON");
    }
    if (kind && isForeignPreset(text)) return fakeForeign(raw, kind);
    if (!raw || !raw.kind || !Array.isArray(raw.sections)) throw new Error("that is not a preset file");
    const copy = { ...clone(raw as Preset), id: "u-file" + ++fakeN + "x", stock: false, base: undefined };
    fake.presets.push(copy);
    return { preset: clone(copy), unknown: [] };
  }
  return call<Imported>("POST", "/presets/import", { text, ...(kind ? { kind } : {}) });
}

/** The preview's copy of the plugin's import of another app's preset: the surface's Classic plus the file's texts, switched off. */
function fakeForeign(raw: { name?: string; prompts?: { name?: string; content?: string }[] }, kind: PresetKind): Imported {
  const base = fake.presets.find((p) => p.kind === kind && p.id.startsWith("classic-"))!;
  const texts = (raw.prompts ?? []).filter((x) => x.content?.trim());
  const sections: PresetSection[] = texts.map((x, i) => {
    const unknown = [...new Set([...x.content!.matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g)].map((m) => m[1]!.split("::")[0]!).filter((n) => n !== "char" && n !== "user"))];
    return { id: "rp" + (i + 1), name: x.name || "Text", short: "", on: false, text: x.content!, when: "", credit: "", where: "head", tokens: Math.ceil(x.content!.length / 4), ...(unknown.length ? { unknown } : {}) };
  });
  const copy: Preset = { ...clone(base), id: "u-file" + ++fakeN + "x", name: raw.name || "From Roleplay", stock: false, base: undefined, sections: [...clone(base.sections), ...sections] };
  fake.presets.push(copy);
  return { preset: clone(copy), unknown: [...new Set(sections.flatMap((s) => s.unknown ?? []))], foreign: true, copied: sections.length, left: 0 };
}

export async function exportPreset(id: string): Promise<{ preset: Preset; file: string }> {
  if (PREVIEW) return { preset: { ...clone(fakeFind(id)), stock: false }, file: `${id}.preset.json` };
  return call<{ preset: Preset; file: string }>("GET", `/presets/export?id=${encodeURIComponent(id)}`);
}

export async function resetPreset(id: string): Promise<Preset> {
  if (PREVIEW) {
    delete fake.picks[id];
    const p = fakeFind(id);
    const base = p.base ? fake.presets.find((x) => x.id === p.base) : null;
    if (!p.stock && base) Object.assign(p, { sections: clone(base.sections), variables: clone(base.variables) });
    return clone(p);
  }
  return (await call<{ preset: Preset }>("POST", "/presets/reset", { id })).preset;
}

/** The characters the Prompt peek can show: [{id, name}]. */
export async function loadCharacters(): Promise<Character[]> {
  if (PREVIEW) return MOCK_CHARACTERS.map((c) => ({ id: c.id, name: c.name[mockLang()] }));
  const r = await call<{ profiles: { id: string; name: string }[] }>("GET", "/profiles");
  return r.profiles.map((p) => ({ id: p.id, name: p.name }));
}

/** The scenes the Prompt peek of the Scenes preset can show, the going ones first: [{id, name: "place, how many people"}]. */
export async function loadScenes(): Promise<Character[]> {
  if (PREVIEW) return [{ id: "cafe", name: currentLang() === "uk" ? "Кафе, 2 людини" : "Cafe, 2 people" }];
  const r = await call<{ scenes: { id: string; place: { name: string }; participants: unknown[] }[] }>("GET", "/scenes");
  return r.scenes.map((s) => ({ id: s.id, name: translate(s.participants.length === 1 ? "settings.presets.peek.scene.one" : "settings.presets.peek.scene.many", { place: s.place.name, n: s.participants.length }) }));
}

/** The assembled prompt of one surface, no model call: for a character (`profile`), or for a scene of the Scenes (`profile` = the scene's id). `known` is the Messenger's choice; the forum uses what the profile says. */
export async function loadPeek(kind: PresetKind, presetId: string, profile: string, known: Known): Promise<Peek> {
  if (PREVIEW) {
    const p = fakeFind(presetId);
    const shown = p.sections.filter((s) => (s.on || s.data) && s.short !== "");
    const parts = shown.map((s) => ({ id: s.id, name: s.name, short: s.short, where: s.where, data: !!s.data, shown: true, tokens: s.tokens }));
    const tokens = parts.reduce((n, x) => n + x.tokens, 0) + 120;
    const name = MOCK_CHARACTERS.find((c) => c.id === profile)?.name[mockLang()] ?? profile;
    return {
      preset: { id: p.id, name: p.name, stock: p.stock },
      profile: { id: profile, name },
      known,
      text: shown.map((s) => (s.data ? `[${s.short}]` : s.text)).join("\n"),
      tokens: kind === "scene" ? 3900 : kind === "messenger" && p.id === "soul-messenger" ? 2300 : tokens,
      parts,
      locked: { lines: 4, tokens: 120 },
    };
  }
  if (kind === "scene") return call<Peek>("GET", `/scenes/prompt-peek?scene=${encodeURIComponent(profile)}&preset=${encodeURIComponent(presetId)}`);
  const how = kind === "messenger" ? `&known=${known}` : "";
  return call<Peek>("GET", `/${kind}/prompt-peek?profile=${encodeURIComponent(profile)}${how}&preset=${encodeURIComponent(presetId)}`);
}
