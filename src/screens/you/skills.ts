// The rows of the skills popup (pure): the starting four and any other the resident has or some job in town trains, with its level, the way to the next one,
// the jobs that train it and what its levels open. The level rule is the City's (`wallet-rules.ts`, pinned against the plugin).
import type { CityAction, CityPlace } from "../city/api";
import { levelOf } from "../city/wallet-rules";

export interface SkillRow {
  id: string;
  xp: number;
  level: number;
  /** The experience the next level needs; null at the top level. */
  next: number | null;
  /** How far into this level, and how wide it is (for the bar; full at the top). */
  into: number;
  span: number;
  jobs: { place: CityPlace; action: CityAction }[];
  /** What a level of this skill opens in town, lowest level first. */
  unlocks: { place: CityPlace; action: CityAction; level: number }[];
}

/** The starting set, always listed and in this order; a place may train others, which follow. */
export const SKILLS = ["cooking", "craft", "business", "talk"];
const rank = (id: string): number => (SKILLS.indexOf(id) + 1 || SKILLS.length + 1);

const need = (level: number): number => (5 * level * (level + 1)) / 2;

export function skillRows(skills: Record<string, number>, places: CityPlace[]): SkillRow[] {
  const jobs = new Map<string, SkillRow["jobs"]>();
  const unlocks = new Map<string, SkillRow["unlocks"]>();
  for (const place of places) {
    for (const action of place.actions ?? []) {
      for (const [id, level] of Object.entries(action.need ?? {})) unlocks.set(id, [...(unlocks.get(id) ?? []), { place, action, level }]);
      if (action.kind !== "work") continue;
      for (const id of Object.keys(action.xp ?? {})) jobs.set(id, [...(jobs.get(id) ?? []), { place, action }]);
    }
  }
  const ids = [...new Set([...SKILLS, ...Object.keys(skills), ...jobs.keys(), ...unlocks.keys()])];
  return ids
    .map((id) => {
      const xp = skills[id] ?? 0;
      const level = levelOf(xp);
      const top = level >= 10;
      return { id, xp, level, next: top ? null : need(level + 1), into: top ? 1 : xp - need(level), span: top ? 1 : need(level + 1) - need(level), jobs: jobs.get(id) ?? [], unlocks: (unlocks.get(id) ?? []).sort((a, b) => a.level - b.level) };
    })
    .sort((a, b) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id));
}
