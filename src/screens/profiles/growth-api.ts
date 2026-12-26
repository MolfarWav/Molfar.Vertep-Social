// "How they changed" talks to the `growth` plugin (docs/GROWTH.md): the changes of one profile. Everything is saved at once. In the design
// preview (`?screen=`) the same calls work on an in-memory fake.
import { PREVIEW, call } from "@/lib/api";

export const GROWTH_PARTS = ["about", "coping", "lived", "self", "blind", "think", "habits", "interests", "wants", "fears", "soft"] as const;
export type GrowthPart = (typeof GROWTH_PARTS)[number];

/** Where a change came from, and the others who were in it. */
export type GrowthSource = "diary" | "scene" | "chat" | "forum" | "talk" | "club" | "journal" | "rumour" | "people" | "work" | "goal" | "meet" | "fest" | "roleplay";
export type GrowthFrom = { src: GrowthSource; who: string[] }[];

export interface GrowthChange {
  id: string;
  at: number;
  by: "model" | "you";
  /** false = undone: the old wording is back. */
  on: boolean;
  title: string;
  why: string;
  part?: GrowthPart;
  /** The wording it replaced ("" = something new) and the wording in its place ("" = it is over). */
  old?: string;
  new?: string;
  /** Traits and spectra that moved, by how much. */
  numbers?: Record<string, number>;
  from?: GrowthFrom;
  /** The old wording is no longer in the profile (the user rewrote it): the new one was added instead. */
  missed?: boolean;
}

/** A replacement that has begun: it happens when a later review confirms it. */
export interface GrowthSeed {
  id: string;
  at: number;
  seen: number;
  title: string;
  why: string;
  part: GrowthPart;
  old: string;
  new: string;
  from?: GrowthFrom;
}

/** What the character has learned. The points come from practice; `level` 0 = only tried it, 1 beginner, 2 able, 3 good, 4 master. */
export interface GrowthSkill {
  id: string;
  name: string;
  xp: number;
  level: number;
  /** Points where this level starts and where the next one does (0 = there is none). */
  floor: number;
  next: number;
  by: "model" | "you";
  at: number;
  last: number;
  why: string;
  from: GrowthFrom;
  /** When each level was reached or set, oldest first. */
  steps: { level: number; at: number }[];
}
export const SKILL_LEVELS = [1, 2, 3, 4] as const;
export const SKILLS_MAX = 8;

export interface GrowthView {
  /** The app's switch (Settings > Life). */
  on: boolean;
  paused: boolean;
  failed: string;
  reviewedAt: number;
  nextAt: number;
  /** Enough has happened for a review now. */
  ready: boolean;
  changes: GrowthChange[];
  seeds: GrowthSeed[];
  skills: GrowthSkill[];
  numbers: { key: string; from: number; to: number }[];
  /** What each part says now, with the changes in it. */
  now: Record<GrowthPart, string | string[]>;
}

export interface GrowthAnswer extends GrowthView {
  ok: boolean;
  error?: string;
  /** "quiet": too little has happened. */
  code?: string;
  applied?: number;
  begun?: number;
  learned?: number;
}

const DAY = 86400000;
const fakes = new Map<string, GrowthView>();
function fakeOf(id: string): GrowthView {
  let v = fakes.get(id);
  if (!v) {
    const now = Date.now();
    v = {
      on: true,
      paused: false,
      failed: "",
      reviewedAt: now - 2 * DAY,
      nextAt: now + 5 * DAY,
      ready: true,
      changes: [
        { id: "g2", at: now - 2 * DAY, by: "model", on: true, title: "Була невпевнена, тепер говорить прямо", why: "Двічі за тиждень її спитали про згоду, і вона сама сказала, чого хоче.", part: "about", old: "Невпевнена в собі, опускає очі, коли до неї звертаються.", new: "Ще червоніє, але дивиться в очі й каже, чого хоче.", numbers: { confidence: 5 }, from: [{ src: "scene", who: ["Сергій"] }, { src: "forum", who: ["Лісовик", "Ярина"] }] },
        { id: "g1", at: now - 9 * DAY, by: "model", on: true, title: "Навчилася вести облік", why: "Кілька днів поспіль допомагала в бібліотеці.", part: "habits", old: "", new: "Записує витрати в маленький зошит", from: [{ src: "talk", who: ["Домовик"] }, { src: "diary", who: [] }] },
        { id: "g0", at: now - 16 * DAY, by: "you", on: false, title: "Більше не боїться води", why: "", part: "fears", old: "глибока вода", new: "" },
      ],
      seeds: [{ id: "s1", at: now - 2 * DAY, seen: 1, title: "Натовп лякає менше", why: "Пройшла через ринок сама.", part: "fears", old: "натовп", new: "натовп, коли поруч нікого свого", from: [{ src: "club", who: ["Ярина", "Горпина"] }] }],
      skills: [
        { id: "k1", name: "ведення обліку", xp: 11, level: 2, floor: 8, next: 20, by: "model", at: now - 30 * DAY, last: now - 2 * DAY, why: "Три дні поспіль вела книгу обліку в бібліотеці.", from: [{ src: "work", who: [] }, { src: "diary", who: [] }], steps: [{ level: 1, at: now - 30 * DAY }, { level: 2, at: now - 9 * DAY }] },
        { id: "k2", name: "садівництво", xp: 4, level: 1, floor: 2, next: 8, by: "model", at: now - 9 * DAY, last: now - 2 * DAY, why: "Адель показала, як садити троянди.", from: [{ src: "talk", who: ["Адель"] }], steps: [{ level: 1, at: now - 9 * DAY }] },
        { id: "k3", name: "випікання хліба", xp: 1, level: 0, floor: 0, next: 2, by: "model", at: now - 2 * DAY, last: now - 2 * DAY, why: "Уперше замісила тісто.", from: [{ src: "diary", who: [] }], steps: [] },
      ],
      numbers: [{ key: "confidence", from: 15, to: 24 }],
      now: { about: "Ще червоніє, але дивиться в очі й каже, чого хоче. Любить старі книги.", coping: "Мовчить і йде до води.", lived: "Дев’ять років при дворі. Ніколи не жила сама.", self: "Вважає себе тягарем.", blind: "Не помічає, що їй довіряють.", think: "Спершу рахує, потім вірить.", habits: ["Записує витрати в маленький зошит", "Збирає камінці"], interests: ["книги"], wants: ["власний дім"], fears: ["натовп", "глибока вода"], soft: [] },
    };
    fakes.set(id, v);
  }
  return v;
}
/** The preview's plugin: enough of the rules to press every button. */
function fake(what: string, id: string, b: Record<string, unknown>): GrowthAnswer {
  const v = fakeOf(id);
  const c = v.changes.find((x) => x.id === b.id);
  if (what === "toggle" && c) c.on = b.on === true;
  if (what === "remove") v.changes = v.changes.filter((x) => x !== c);
  if (what === "edit" && c) Object.assign(c, typeof b.new === "string" ? { new: b.new } : {});
  if (what === "pause") v.paused = b.paused === true;
  if (what === "change") v.changes.unshift({ id: `g${Date.now()}`, at: Date.now(), by: "you", on: true, title: String(b.title || b.new || b.old), why: "", part: b.part as GrowthPart, old: String(b.old ?? ""), new: String(b.new ?? "") });
  if (what === "skill") {
    const XP = [0, 2, 8, 20, 45, 0];
    const k = v.skills.find((x) => x.id === b.id);
    const level = Number(b.level) || 1;
    if (b.remove) v.skills = v.skills.filter((x) => x !== k);
    else if (k) Object.assign(k, b.name ? { name: b.name } : {}, b.level ? { level, xp: XP[level], floor: XP[level], next: XP[level + 1], steps: [...k.steps, { level, at: Date.now() }] } : {});
    else v.skills.unshift({ id: `k${Date.now()}`, name: String(b.name), xp: XP[level], level, floor: XP[level], next: XP[level + 1], by: "you", at: Date.now(), last: Date.now(), why: "", from: [], steps: [{ level, at: Date.now() }] });
    v.skills = [...v.skills].sort((x, y) => y.xp - x.xp);
  }
  if (what === "seed") {
    const s = v.seeds.find((x) => x.id === b.id);
    v.seeds = v.seeds.filter((x) => x !== s);
    if (s && b.act === "now") v.changes.unshift({ ...s, id: `g${Date.now()}`, at: Date.now(), by: "model", on: true });
  }
  return { ok: true, ...(what === "review" ? { applied: 0, begun: 0 } : {}), ...v, changes: [...v.changes], seeds: [...v.seeds] };
}

export async function loadGrowth(id: string): Promise<GrowthView> {
  if (PREVIEW) return fake("", id, {});
  return call<GrowthView>("GET", `/growth?profile=${encodeURIComponent(id)}`);
}

const post = (what: string, id: string, body: Record<string, unknown> = {}): Promise<GrowthAnswer> =>
  PREVIEW ? Promise.resolve(fake(what, id, body)) : call<GrowthAnswer>("POST", `/growth/${what}`, { profile: id, ...body });

/** Looks at what happened now (one model call). */
export const reviewNow = (id: string) => post("review", id);
/** The user's own change: `old` gives way to `next`. */
export const addChange = (id: string, c: { part: GrowthPart; old: string; next: string }) => post("change", id, { part: c.part, old: c.old, new: c.next });
export const editChange = (id: string, change: string, next: string) => post("edit", id, { id: change, new: next });
export const toggleChange = (id: string, change: string, on: boolean) => post("toggle", id, { id: change, on });
export const removeChange = (id: string, change: string) => post("remove", id, { id: change });
export const settleSeed = (id: string, seed: string, act: "now" | "drop") => post("seed", id, { id: seed, act });
export const addSkill = (id: string, name: string, level: number) => post("skill", id, { name, level });
export const editSkill = (id: string, skill: string, c: { name?: string; level?: number }) => post("skill", id, { id: skill, ...c });
export const removeSkill = (id: string, skill: string) => post("skill", id, { id: skill, remove: true });
export const pauseGrowth = (id: string, paused: boolean) => post("pause", id, { paused });

/** The short pieces of a part the user can pick as the old wording: the lines of a list, the sentences of a text. */
export function piecesOf(value: string | string[] | undefined): string[] {
  if (Array.isArray(value)) return value;
  return (value ?? "").split(/(?<=[.!?…])\s+|\n+/).map((x) => x.trim()).filter((x) => x.length > 0 && x.length <= 400);
}
