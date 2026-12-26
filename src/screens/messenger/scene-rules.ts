// Scene conversations: the pure rules (no React). A scene shows one character's picture, their last line and the user's big message
// box; this file decides which expression the picture wears and which line is "the line".
import { moodExpr, type ArtExpr } from "@/screens/profiles/art";
import type { LogItem } from "@/mock/messenger";

/** Emoji that show a mood, in the order they are tried: the first expression with a hit wins. */
const MOODS: [ArtExpr, RegExp][] = [
  ["angry", /[😠😡🤬💢😤]/u],
  ["scared", /[😨😰😧😱]/u],
  ["disgust", /[🤢🤮😖🙄😒]/u],
  ["sad", /[😢😭😔😞🥺😿💔☹🙁]/u],
  ["laugh", /[😂🤣😆😹]/u],
  ["surprised", /[😮😲😯🤯]/u],
  ["love", /[😍🥰😘😻💘💕💖💗❤♥]/u],
  ["smirk", /[😏😈]/u],
  ["shy", /[😳🙈]/u],
  ["sleepy", /[😴💤🥱]/u],
  ["smile", /[😊☺🙂😄😁😀😃😉😌🌸✨]/u],
];

/** The expression a line of the character wears: the face the model chose (`mood`), else by the emoji in it, else calm. The picture falls back to the calm one when a set has no such face. */
export function exprFor(text: string, mood?: string): ArtExpr {
  // the face the model chose for this line wins; the emoji is the way for a line that has none (older messages, a model that left it out)
  const chosen = moodExpr(mood);
  if (chosen) return chosen;
  for (const [expr, re] of MOODS) if (re.test(text)) return expr;
  return "neutral";
}

/** The character's line a scene shows: their newest message, and whether the user wrote after it (then the character is "answering"). */
export function lineFor(items: LogItem[], contactId: string): { text: string; time: string; mood?: string; image?: Extract<LogItem, { kind: "msg" }>["image"]; answered: boolean } | null {
  let at = -1;
  for (let i = items.length - 1; i >= 0; i--) {
    const m = items[i]!;
    if (m.kind === "msg" && m.who === contactId) {
      at = i;
      break;
    }
  }
  if (at < 0) return null;
  const m = items[at] as Extract<LogItem, { kind: "msg" }>;
  const answered = items.slice(at + 1).some((x) => x.kind === "msg" && x.who === "me");
  return { text: m.text, time: m.time, ...(m.mood ? { mood: m.mood } : {}), ...(m.image ? { image: m.image } : {}), answered };
}

/** A message of a room as the stage needs it (the shape of ClubMessage, without the display bits). */
export interface RoomMsg {
  id: string;
  by: string;
  text: string;
  mood?: string;
  mine: boolean;
}

/**
 * Who stands on a room's stage: the member who spoke last, or the one the user picked (`focus`, a member id), and the line to show:
 * that member's newest message and whether the user wrote after it. Everyone else is the cast beside the stage. No one has spoken yet:
 * the first member stands there with no line.
 */
export function roomStage<M extends { id: string }>(messages: RoomMsg[], members: M[], focus = ""): { speaker: M | null; others: M[]; line: { text: string; mood?: string; answered: boolean } | null } {
  const ids = new Set(members.map((m) => m.id));
  const lastBy = (id: string) => {
    for (let i = messages.length - 1; i >= 0; i--) if (!messages[i]!.mine && messages[i]!.by === id) return i;
    return -1;
  };
  let who = focus && ids.has(focus) ? focus : "";
  if (!who) for (let i = messages.length - 1; i >= 0; i--) if (!messages[i]!.mine && ids.has(messages[i]!.by)) { who = messages[i]!.by; break; }
  const speaker = members.find((m) => m.id === who) ?? members[0] ?? null;
  if (!speaker) return { speaker: null, others: [], line: null };
  const at = lastBy(speaker.id);
  const line = at < 0 ? null : { text: messages[at]!.text, ...(messages[at]!.mood ? { mood: messages[at]!.mood } : {}), answered: messages.slice(at + 1).some((m) => m.mine) };
  return { speaker, others: members.filter((m) => m.id !== speaker.id), line };
}

export const ROOM_SCENE_KEY = "social:room-scene";

/** A room opens as a scene unless the user switched that off in this browser. */
export function loadRoomScene(): boolean {
  try {
    return localStorage.getItem(ROOM_SCENE_KEY) !== "0";
  } catch {
    return true;
  }
}

export function saveRoomScene(on: boolean): void {
  try {
    if (on) localStorage.removeItem(ROOM_SCENE_KEY);
    else localStorage.setItem(ROOM_SCENE_KEY, "0");
  } catch {
    /* local storage is optional */
  }
}

export const SCENE_KEY = "social:msgr-scene";

/** Whether the Messenger shows chats as scenes; the browser keeps the choice, off by default. */
export function loadScene(): boolean {
  try {
    return localStorage.getItem(SCENE_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveScene(on: boolean): void {
  try {
    if (on) localStorage.setItem(SCENE_KEY, "1");
    else localStorage.removeItem(SCENE_KEY);
  } catch {
    /* local storage is optional: the choice lasts until the page closes */
  }
}
