// The rules of a scene on the screen (pure, `test/city-scene.test.ts`): who stands on the stage, which line is shown, how a line reads.
import { stripEmotion } from "./emotion";
import type { SceneEntry, ScenePerson } from "./scene-api";

export interface SceneStage {
  /** Who is on the stage: the one the user pressed, else whoever spoke last; null while nobody has. */
  speaker: ScenePerson | null;
  /** The speaker's newest entry and whether the user answered after it. */
  line: (SceneEntry & { answered: boolean }) | null;
  /** The other people of the scene, in the order they joined. */
  others: ScenePerson[];
}

/** The stage of a scene. `focus` is a person the user pressed; the next entry of the log puts the last speaker back (the page resets `focus`). */
export function sceneStage(log: SceneEntry[], people: ScenePerson[], focus: string): SceneStage {
  const byId = new Map(people.map((p) => [p.id, p]));
  let last = "";
  for (let i = log.length - 1; i >= 0; i--) {
    const by = log[i]!.by;
    if (byId.has(by)) {
      last = by;
      break;
    }
  }
  const id = focus && byId.has(focus) ? focus : last || (people[0]?.id ?? "");
  const speaker = byId.get(id) ?? null;
  if (!speaker) return { speaker: null, line: null, others: [] };
  let at = -1;
  for (let i = log.length - 1; i >= 0; i--) {
    if (log[i]!.by === id) {
      at = i;
      break;
    }
  }
  const line = at < 0 ? null : { ...log[at]!, answered: log.slice(at + 1).some((e) => e.by === "me") };
  return { speaker, line, others: people.filter((p) => p.id !== id) };
}

/** The text a line shows to be read for its mood (the face the speaker wears): what they said and did. */
export const moodText = (e: { say?: string; do?: string } | null): string => (e ? stripEmotion([e.say, e.do].filter(Boolean).join(" ")) : "");

/** The scene's opening card: the narrator's premise, which is the first entry of the log. "" when there is none. */
export const premiseOf = (log: SceneEntry[], premise: string): string => stripEmotion(premise || log.find((e) => e.by === "narrator")?.do || "");

/** The stamp of a turn the user wrote nothing in: they were away (or only watching), or there and silent. */
const stampOf = (e: SceneEntry): number => e.off ?? e.hush ?? 0;

/** Is the entry before `from` of the same turn as the one before `end`: no words of the user between, and the same stamp when the user wrote nothing in it. */
const sameTurn = (log: SceneEntry[], from: number, end: number): boolean => log[from - 1]!.by !== "me" && stampOf(log[from - 1]!) === stampOf(log[end - 1]!);

/**
 * The narration of the turn on the stage: the narrator's entry among what followed the user's last words, or null. While those words have no
 * answer yet the turn before stays. The first entry is the premise, which has its own card.
 */
export function narrOf(log: SceneEntry[]): SceneEntry | null {
  let end = log.length;
  for (;;) {
    let from = end;
    while (from > 0 && sameTurn(log, from, end)) from--;
    if (from < end || from === 0) return log.slice(from, end).find((e) => e.by === "narrator" && e !== log[0]) ?? null;
    end = from - 1;
  }
}

/** The entries a person sees in History: all of them, the narrator's included, oldest first. */
export const historyOf = (log: SceneEntry[]): SceneEntry[] => log;

/**
 * What the user reads one at a time after their last words: every line of the characters, in order, and the narration first when it has a step of
 * its own (`withNarr`). While the user's words have no answer yet the turn before stays. The premise (the first entry) has its own card.
 */
export function turnSteps(log: SceneEntry[], withNarr: boolean): SceneEntry[] {
  let end = log.length;
  while (end > 0 && log[end - 1]!.by === "me") end--;
  let from = end;
  while (from > 0 && sameTurn(log, from, end)) from--;
  return log.slice(from, end).filter((e) => e !== log[0] && (e.by !== "narrator" || withNarr));
}

/**
 * The stage while step `i` of a turn is read: the speaker of that line with that line, not the newest one. Narration keeps the figure of whoever
 * speaks after it. A person the user pressed (`focus`) shows their newest line as before.
 */
export function stepStage(log: SceneEntry[], people: ScenePerson[], focus: string, steps: SceneEntry[], i: number): SceneStage {
  if (focus || !steps.length) return sceneStage(log, people, focus);
  const at = steps.slice(i).find((e) => e.by !== "narrator") ?? steps[i]!;
  const stage = sceneStage(log.slice(0, log.indexOf(at) + 1), people, "");
  return stage.line ? { ...stage, line: { ...stage.line, answered: log[log.length - 1]?.by === "me" } } : stage;
}

/** The scene is waiting for the user: it is going on, nothing is being written and the last entry is not the user's own. */
export const canSay = (s: { state: string; pending: boolean; log: SceneEntry[] }): boolean => s.state === "active" && !s.pending;

/** The last entry is the user's (or the user wrote nothing: away, watching or silent) and the characters failed to answer: "Try again" asks the model again without new words. */
export const canRetry = (s: { state: string; pending: boolean; failed: boolean; away?: boolean; hush?: boolean; log: SceneEntry[] }): boolean => s.state === "active" && !s.pending && s.failed && (s.away === true || s.hush === true || s.log[s.log.length - 1]?.by === "me");

/** The user may leave the others to talk: it takes two of them. */
export const canStepAway = (s: { participants: unknown[] }): boolean => s.participants.length > 1;

/** The user may stay silent and let the others go on: they are in the scene and there. */
export const canHush = (s: { away?: boolean; watch?: boolean }): boolean => !s.away && !s.watch;

/** Something has been played: the user spoke, or the others went on without a word of theirs (a watched scene opens with such a line of its own). */
export const played = (s: { turns: number; watch?: boolean; log: SceneEntry[] }): boolean => s.turns > 0 || s.log.filter((e) => stampOf(e) > 0).length > (s.watch ? 1 : 0);

/** Who goes into a scene from a place: the people present, at most four, the first four when there are more. */
export const MAX_IN_SCENE = 4;
export const defaultCast = (present: { id: string }[]): string[] => present.slice(0, MAX_IN_SCENE).map((p) => p.id);
/** Toggles one person in the chosen list; never more than four, never nobody left by accident is allowed (the button disables at none). */
export function toggleCast(chosen: string[], id: string): string[] {
  if (chosen.includes(id)) return chosen.filter((x) => x !== id);
  return chosen.length >= MAX_IN_SCENE ? chosen : [...chosen, id];
}

/** The kinds of scene the user can choose (the scenes plugin's `VIBES`): a hint for the model and for the script. */
export const VIBES = ["calm", "playful", "romantic", "explicit", "work", "tense"] as const;
export type Vibe = (typeof VIBES)[number];

/** The moods open for these people: the romantic and the explicit one only for a scene of one character marked as an adult. */
export function vibesOpen(people: { adult?: boolean }[]): Vibe[] {
  const intimate = people.length === 1 && people[0]!.adult === true;
  return VIBES.filter((v) => intimate || (v !== "romantic" && v !== "explicit"));
}
