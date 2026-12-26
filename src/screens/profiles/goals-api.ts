// "What they are after" talks to the `goals` plugin (docs/GOALS.md): the aim of one profile and its steps. Everything is saved at once. In the
// design preview (`?screen=`) the same calls work on an in-memory fake.
import { PREVIEW, call } from "@/lib/api";

export interface GoalPlace {
  id: string;
  name: string;
  by: "stock" | "you";
}

export interface GoalStep {
  id: string;
  text: string;
  /** "" = at home. */
  place: string;
  where?: GoalPlace;
  risk: "easy" | "fair" | "hard";
  tries: number;
  state: "wait" | "done" | "failed";
  /** The start of the three hours the step happens in; 0 = no time yet. */
  slot: number;
}

export interface GoalLog {
  id: string;
  at: number;
  step: string;
  text: string;
  place: string;
  where?: GoalPlace;
  ok: boolean;
  /** The user spent a scene with them before it. */
  helped?: boolean;
}

export interface Goal {
  id: string;
  title: string;
  why: string;
  by: "model" | "you";
  at: number;
  ended?: number;
  skill: string;
  state: "active" | "reached" | "dropped" | "stopped";
  steps: GoalStep[];
  log: GoalLog[];
}

export interface GoalsView {
  on: boolean;
  /** The character has a life of its own (the switch above). */
  lifeOn: boolean;
  paused: boolean;
  failed: string;
  restUntil: number;
  goal: Goal | null;
  past: Goal[];
  places: GoalPlace[];
}
export type GoalsAnswer = GoalsView & { ok?: boolean; error?: string };

const HOUR = 3600000;
const DAY = 24 * HOUR;
const LIBRARY: GoalPlace = { id: "library", name: "The library", by: "stock" };
const MARKET: GoalPlace = { id: "market", name: "Базарна вулиця", by: "you" };
const fakes = new Map<string, GoalsView>();

/** The start of the three hours around `hour`, `days` from today. */
const slotAt = (days: number, hour: number) => {
  const d = new Date();
  d.setHours(hour, 0, 0, 0);
  return d.getTime() + days * DAY;
};

function fakeGoal(title: string, by: Goal["by"]): Goal {
  const key = Date.now().toString(36);
  const step = (n: number, text: string, where?: GoalPlace, slot = 0): GoalStep => ({ id: `s${key}${n}`, text, place: where?.id ?? "", ...(where ? { where } : {}), risk: "fair", tries: 0, state: "wait", slot });
  return { id: `go${key}`, title, why: "Давно про це думає.", by, at: Date.now(), skill: "", state: "active", steps: [step(1, "розпитати, з чого почати", MARKET, slotAt(2, 12)), step(2, "спробувати вдома"), step(3, "показати, що вийшло", LIBRARY)], log: [] };
}

function fakeOf(id: string): GoalsView {
  let v = fakes.get(id);
  if (!v) {
    const now = Date.now();
    v = {
      on: true,
      lifeOn: true,
      paused: false,
      failed: "",
      restUntil: 0,
      goal: {
        id: "go1", title: "навчитися пекти хліб і продати першу хлібину", why: "Хоче мати щось своє й не залежати від чужої милості.", by: "model", at: now - 9 * DAY, skill: "випікання хліба", state: "active",
        steps: [
          { id: "a", text: "знайти в бібліотеці книгу про закваску", place: "library", where: LIBRARY, risk: "easy", tries: 1, state: "done", slot: 0 },
          { id: "b", text: "спекти першу хлібину вдома", place: "", risk: "fair", tries: 1, state: "wait", slot: slotAt(1, 18) },
          { id: "c", text: "продати хлібину на базарі", place: "market", where: MARKET, risk: "hard", tries: 0, state: "wait", slot: 0 },
        ],
        log: [
          { id: "l1", at: now - 6 * DAY, step: "a", text: "знайти в бібліотеці книгу про закваску", place: "library", where: LIBRARY, ok: true },
          { id: "l2", at: now - 2 * DAY, step: "b", text: "спекти першу хлібину вдома", place: "", ok: false },
        ],
      },
      past: [{ id: "go0", title: "пройти через базар наодинці", why: "", by: "model", at: now - 30 * DAY, ended: now - 14 * DAY, skill: "", state: "reached", steps: [], log: [] }],
      places: [LIBRARY, MARKET],
    };
    if (new URLSearchParams(location.search).get("goal") === "none") Object.assign(v, { goal: null, past: [] });
    fakes.set(id, v);
  }
  return v;
}

/** The preview's plugin: enough of the rules to press every button. */
function fake(what: string, id: string, b: Record<string, unknown>): GoalsAnswer {
  const v = fakeOf(id);
  const end = (state: Goal["state"]) => {
    if (v.goal) v.past.unshift({ ...v.goal, state, ended: Date.now() });
    v.goal = null;
    v.restUntil = Date.now() + 3 * DAY;
  };
  if (what === "pause") v.paused = b.paused === true;
  if (what === "new") {
    if (v.goal) end("stopped");
    v.goal = fakeGoal(String(b.wish || "навести лад у саду"), b.wish ? "you" : "model");
    v.restUntil = 0;
  }
  if (what === "stop") end("stopped");
  const s = v.goal?.steps.find((x) => x.id === b.id);
  if (what === "edit" && s) {
    const where = v.places.find((p) => p.id === b.place);
    Object.assign(s, { text: String(b.text ?? s.text), place: where?.id ?? "", where });
  }
  if (what === "step" && v.goal && s) {
    v.goal.log.push({ id: `l${Date.now()}`, at: Date.now(), step: s.id, text: s.text, place: s.place, where: s.where, ok: b.ok === true });
    s.tries++;
    s.slot = 0;
    if (b.ok) s.state = "done";
    else if (s.tries >= 2) s.state = "failed";
    const next = v.goal.steps.find((x) => x.state === "wait");
    if (s.state === "failed") end("dropped");
    else if (next) next.slot = slotAt(2, 15);
    else end("reached");
  }
  return structuredClone({ ok: true, ...v });
}

export async function loadGoals(id: string): Promise<GoalsView> {
  if (PREVIEW) return fake("", id, {});
  return call<GoalsView>("GET", `/goals?profile=${encodeURIComponent(id)}`);
}

const post = (what: string, id: string, body: Record<string, unknown> = {}): Promise<GoalsAnswer> =>
  PREVIEW ? Promise.resolve(fake(what, id, body)) : call<GoalsAnswer>("POST", `/goals/${what}`, { profile: id, ...body });

/** A new aim (one model call); `wish` = what the user would like them to go for, "" = their own choice. */
export const newGoal = (id: string, wish: string) => post("new", id, { wish });
/** The user decides how the step that waits goes. */
export const decideStep = (id: string, step: string, ok: boolean) => post("step", id, { id: step, ok });
export const editStep = (id: string, step: string, text: string, place: string) => post("edit", id, { id: step, text, place });
export const stopGoal = (id: string) => post("stop", id);
export const pauseGoals = (id: string, paused: boolean) => post("pause", id, { paused });
