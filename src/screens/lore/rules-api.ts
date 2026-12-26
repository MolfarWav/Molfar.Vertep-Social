// The calls of the event rules (plugin `worldevents`, local work on branch `city`). In the design preview (`?screen=lore`) they answer from a fake kept in the page.
import { PREVIEW, call } from "@/lib/api";

/** One rule of the world runner: an event, how likely it is on a day, in which hours, where, and who sees it. */
export interface Rule {
  id: string;
  title: string;
  text: string;
  on: boolean;
  /** Percent a day, 1 to 100. */
  chance: number;
  /** The hours the event may fall in: from 0 to 23, to 1 to 24 (after from). */
  from: number;
  to: number;
  /** "" = anywhere. */
  place: string;
  district: string;
  /** Empty = everyone knows. */
  witnesses: string[];
}
export type RuleInput = Omit<Rule, "id"> & { id?: string };

/** An event the runner wrote. */
export interface Happened {
  id: string;
  title: string;
  text: string;
  at: number;
  rule: string;
  manual?: boolean;
}

export interface RulesView {
  rules: Rule[];
  log: Happened[];
  max: { rules: number; log: number };
}

let fake: RulesView | null = null;
const view = (): RulesView =>
  (fake ??= {
    rules: [
      { id: "we-1", title: "Energy emission", text: "A wave of raw energy crossed the zone; the lamps flickered and every compass spun.", on: true, chance: 20, from: 18, to: 23, place: "", district: "centre", witnesses: [] },
      { id: "we-2", title: "Morning mist", text: "A thick mist covered the old quarter until noon.", on: false, chance: 40, from: 5, to: 9, place: "", district: "", witnesses: ["mavka"] },
    ],
    log: [{ id: "we-1-20261218", title: "Energy emission", text: "A wave of raw energy crossed the zone; the lamps flickered and every compass spun.", at: Date.now() - 30 * 3600000, rule: "we-1" }],
    max: { rules: 20, log: 100 },
  });

const fail = (e: unknown): never => {
  throw e instanceof Error ? e : new Error(String(e));
};

export async function loadRules(): Promise<RulesView> {
  if (PREVIEW) return JSON.parse(JSON.stringify(view())) as RulesView;
  return call<RulesView>("GET", "/worldevents").catch(fail);
}

export async function saveRule(v: RuleInput): Promise<Rule> {
  if (PREVIEW) {
    const s = view();
    const old = v.id ? s.rules.find((r) => r.id === v.id) : undefined;
    const r: Rule = { ...v, id: old ? old.id : "we-" + Math.random().toString(36).slice(2, 8) };
    s.rules = old ? s.rules.map((x) => (x.id === r.id ? r : x)) : [...s.rules, r];
    return r;
  }
  const r = await call<{ rule: Rule }>("POST", "/worldevents/rule", v).catch(fail);
  return r.rule;
}

export async function removeRule(id: string): Promise<void> {
  if (PREVIEW) {
    const s = view();
    s.rules = s.rules.filter((r) => r.id !== id);
    return;
  }
  await call("POST", "/worldevents/rule/remove", { id }).catch(fail);
}

/** Makes the rule's event happen now, whatever the dice say. */
export async function fireRule(id: string): Promise<void> {
  if (PREVIEW) {
    const s = view();
    const r = s.rules.find((x) => x.id === id);
    if (r) s.log = [{ id: id + "-m" + Date.now().toString(36), title: r.title, text: r.text, at: Date.now(), rule: id, manual: true }, ...s.log];
    return;
  }
  await call("POST", "/worldevents/fire", { id }).catch(fail);
}

export async function removeHappened(id: string): Promise<void> {
  if (PREVIEW) {
    const s = view();
    s.log = s.log.filter((e) => e.id !== id);
    return;
  }
  await call("POST", "/worldevents/log/remove", { id }).catch(fail);
}
