// The resident's wallet on the page (pure): why an action of a place cannot be started now, and the time a busy action ends.
// The plugin checks the same rules again when the button is pressed (`actRoute` in plugins/city/plugin.js); this only says why a button is dimmed.
import type { CityAction, CityPlace, YouView } from "./api";

export type Blocked = "" | "skill" | "busy" | "away" | "closed" | "full" | "shifts" | "coins";

/** Why `a` cannot be started at `p` now ("" = it can). The order is the plugin's: skill, busy, away, closed, full, shifts, coins. */
export function blockedBy(p: Pick<CityPlace, "id" | "open" | "seats" | "people" | "mine">, a: CityAction, you: Pick<YouView, "wallet" | "busy" | "shiftsLeft" | "at" | "skills">): Blocked {
  if (missingSkill(a, you.skills)) return "skill";
  if (you.busy) return "busy";
  if (you.at !== p.id) return "away";
  if (!p.open) return "closed";
  // guests never take the place of the one the counter belongs to
  if (!p.mine && p.people.length >= p.seats) return "full";
  if (a.kind === "work" && you.shiftsLeft <= 0) return "shifts";
  if (a.kind === "buy" && priceFor(a, you.skills) > you.wallet) return "coins";
  return "";
}

/** The level a skill with `xp` has (0 to 10): level n needs 5n(n+1)/2. The plugin's `levelOf`; test/city-wallet-levels.test.ts pins them together. */
export function levelOf(xp: number): number {
  let n = 0;
  while (n < 10 && xp >= (5 * (n + 1) * (n + 2)) / 2) n++;
  return n;
}

/** The first skill `a` needs that this resident does not have at that level yet (null = nothing is missing). */
export function missingSkill(a: CityAction, skills: Record<string, number> = {}): { id: string; level: number } | null {
  const lack = Object.entries(a.need ?? {}).find(([k, n]) => levelOf(skills[k] ?? 0) < n);
  return lack ? { id: lack[0], level: lack[1] } : null;
}

/** What a work action pays this resident now: its pay plus 10% for each level of the skills it trains (the sum counts, at most +100%), plus 10% for the suit on work that trains business. The plugin's `payFor`. */
export function payFor(a: CityAction, skills: Record<string, number>, bag: Record<string, number> = {}): number {
  const sum = Object.keys(a.xp ?? {}).reduce((t, k) => t + levelOf(skills[k] ?? 0), 0);
  const suit = bag.suit && a.xp?.business ? 0.1 : 0;
  return Math.round((a.pay ?? 0) * (1 + Math.min(sum, 10) * 0.1 + suit));
}

/** What a buy costs this resident: 10% off for each level of business, at most half, never under 1 coin. The plugin's `priceFor`. */
export function priceFor(a: CityAction, skills: Record<string, number> = {}): number {
  const cost = a.cost ?? 0;
  const off = Math.min(levelOf(skills.business ?? 0), 5) * 0.1;
  return cost > 0 ? Math.max(1, Math.floor(cost * (1 - off) + 1e-9)) : 0;
}

/** What walking from `fromDistrict` to a place of `toDistrict` takes: nothing inside one quarter, else the plugin's coins and minutes. */
export function walkCost(fromDistrict: string, toDistrict: string, costs: YouView["costs"]): { coins: number; minutes: number } {
  return fromDistrict === toDistrict ? { coins: 0, minutes: 0 } : { coins: costs.walkCost, minutes: costs.walkMinutes };
}

/** "14:30": the local clock time of `ms`. */
export function clockText(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** What an action costs or pays, for its button: "+30" for work (with the skills' bonus when `skills` is given), "-5" for a buy (with the discount). */
export function coinsText(a: CityAction, skills?: Record<string, number>, bag?: Record<string, number>): string {
  return a.kind === "work" ? `+${skills ? payFor(a, skills, bag) : (a.pay ?? 0)}` : `-${priceFor(a, skills)}`;
}
