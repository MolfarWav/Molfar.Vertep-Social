// Pure parts of the Messenger screen in real mode: the engine's answers as the screen shows them,
// the local times and the next-online text. No React and no network here, so
// test/messenger-real.test.ts can drive them directly.
import type { Contact, LogItem } from "@/mock/messenger";
import type { Status } from "@/mock/status";
import type { MsgImage } from "@/pictures/MsgPicture";
import type { ProfileArt } from "@/mock/profiles";

export type Translate = (key: string, vars?: Record<string, string | number>) => string;

/** A contact as GET /messenger/contacts answers it (plugins/messenger/plugin.js). */
export interface EngineContact {
  id: string;
  name: string;
  hue: number;
  picture?: string;
  /** The profile's art for the scene view; absent when it has none. */
  art?: ProfileArt;
  source: string;
  status: Status;
  nextOnline: number | null;
  line: string;
  unread: boolean;
  lastAt: number;
  pending: boolean;
  /** Absent in an answer of an older plugin. */
  ignored?: boolean;
  removed?: boolean;
}

export interface EngineMessage {
  id: string;
  who: "me" | "them";
  at: number;
  text: string;
  /** A picture the user attached or a character sent (drawn, or waiting to be). */
  image?: MsgImage;
  /** The face the character chose for it (one of `ART_EXPRS`). */
  mood?: string;
  /** (#446) The time the user pinned it, and what a reply remembered (ids: facts, recalled and pinned messages, the note). */
  pinned?: number;
  used?: { f?: string[]; r?: string[]; p?: string[]; n?: 1 };
}

/** An invitation of the character to a place of the town, under the message `msg` (docs/INVITES.md). `from` and `to` are the hours it waits there, ms. */
export interface Invite {
  id: string;
  msg: string;
  place: string;
  name: string;
  /** A place of the stock town: the page translates its name. */
  stock?: boolean;
  /** The evening of the town it is for (docs/FESTIVALS.md). */
  event?: "fair" | "concert" | "birthday";
  from: number;
  to: number;
  state: "asked" | "yes" | "no" | "kept" | "missed" | "unanswered";
}

/** Something the two promised, agreed on, or that is ahead in the user's life (docs/PROMISES.md), shown under the message `msg` when it came from the chat. */
export interface Agreement {
  id: string;
  msg?: string;
  who: "them" | "me" | "both";
  kind: "promise" | "plan";
  text: string;
  /** Its day, ms; `hour` = the time was named too. */
  due?: number;
  hour?: boolean;
  state: "open" | "kept" | "broken";
}
export type AgreementAct = "kept" | "off" | "delete";

/** The memory note of a chat as the engine shows it (plugins/messenger: `chat.summary`). */
export interface EngineNote {
  text: string;
  at: number;
  edited: boolean;
}

export interface EngineFailure {
  error: string;
  code?: "no-model";
}

/** A chat as GET /messenger/chat and the send and retry answers carry it. */
export interface EngineChat {
  id: string;
  status: Status;
  nextOnline: number | null;
  messages: EngineMessage[];
  pending: { at: number; dueAt: number | null } | null;
  failed: EngineFailure | null;
  /** The memory note and the "new conversation" dividers (absent in an answer of an older plugin). */
  summary?: EngineNote | null;
  breaks?: number[];
  /** (#446) The counts of the facts ledger (the list itself is GET /messenger/facts); absent in an answer of an older plugin. */
  factCount?: number;
  factPinned?: number;
  /** (#452) Where the character is now, with the place's picture (only with Settings > Messenger > "Tell the character where it is"). */
  place?: { id: string; name: string; picture: string } | null;
  /** The mood the user chose for the chat ("" = none) and the moods this character allows. */
  vibe?: string;
  vibes?: string[];
  /** The invitations made in this chat (absent in an answer of an older plugin). */
  invites?: Invite[];
  /** What the two agreed on and still matters. */
  promises?: Agreement[];
}

/** The answer of POST /messenger/send and POST /messenger/retry (and, with `warn`, of /messenger/new). */
export interface EngineAnswer {
  ok: boolean;
  queued?: boolean;
  error?: string;
  code?: string;
  /** "note": the note could not be updated for a new conversation (the divider was made anyway). */
  warn?: string;
  chat?: EngineChat;
}

/** The open chat as the screen keeps it. */
export interface ChatView {
  items: LogItem[];
  /** Time of the first message (ms), for the day line; null when the log is empty. */
  firstAt: number | null;
  /** A reply is owed (the engine keeps this until the reply arrives or fails). */
  pending: boolean;
  failed: EngineFailure | null;
  /** A send or a retry is in flight. */
  busy: boolean;
  loaded: boolean;
  /** The memory note of the chat ("" when there is none), and whether the user wrote it. */
  note: string;
  noteEdited: boolean;
  /** How many messages the chat holds (the Clear chat question names it). */
  count: number;
  /** (#452) The picture behind the log: the place the character is at ("" = none). */
  backdrop: string;
  /** (#446) How many facts the character remembers of this chat, and how many are pinned. */
  /** What the two agreed on and still matters. */
  promises: Agreement[];
  factCount: number;
  factPinned: number;
  /** The mood of the chat and the moods open for the character. */
  vibe: string;
  vibes: string[];
}

export const EMPTY_CHAT: ChatView = { items: [], firstAt: null, pending: false, failed: null, busy: false, loaded: false, note: "", noteEdited: false, count: 0, backdrop: "", factCount: 0, promises: [], factPinned: 0, vibe: "", vibes: [] };

/** Local time as HH:MM. */
export function clock(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function sameDay(a: number, b: number): boolean {
  const x = new Date(a);
  const y = new Date(b);
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
}

/** The day line of the log: "Today" when the first message is from today, else the date. */
export function dayLabel(firstAt: number | null, now: number, lang: string, t: Translate): string {
  if (firstAt === null || sameDay(firstAt, now)) return t("messenger.today");
  return t("messenger.dateLine", { date: new Date(firstAt).toLocaleDateString(lang) });
}

/** How fast the character answers, by status. */
export function replyText(status: Status, t: Translate): string {
  if (status === "online") return t("messenger.reply.online");
  if (status === "away") return t("messenger.reply.away");
  return t("messenger.reply.later");
}

/** The schedule line of the info card: online now, the next online time, or never this week. */
export function scheduleText(status: Status, nextOnline: number | null, lang: string, t: Translate): string {
  if (status === "online") return t("messenger.schedule.online");
  if (nextOnline === null) return t("messenger.schedule.none");
  const day = new Date(nextOnline).toLocaleDateString(lang, { weekday: "long" });
  return t("messenger.schedule.back", { day, time: clock(nextOnline) });
}

/** The day of an invitation: "Today", "Tomorrow", else the weekday and the date. */
export function inviteDay(from: number, now: number, lang: string, t: Translate): string {
  if (sameDay(from, now)) return t("messenger.today");
  if (sameDay(from, now + 86400000)) return t("messenger.invite.tomorrow");
  return new Date(from).toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "short" });
}

/** When an agreement falls due: the day, and the hour when one was named; "" with no day. */
export function agreementWhen(x: Agreement, now: number, lang: string, t: Translate): string {
  return x.due ? inviteDay(x.due, now, lang, t) + (x.hour ? `, ${clock(x.due)}` : "") : "";
}

export const inviteHours = (x: { from: number; to: number }): string => `${clock(x.from)}–${clock(x.to)}`;

/** The invitation that waits for an answer or for the hour, in the log's items: shown over the message box of a chat drawn as a scene. */
export function standingInvite(items: LogItem[], now: number): Invite | null {
  for (let i = items.length - 1; i >= 0; i--) {
    const m = items[i];
    if (m.kind === "msg" && m.invite && (m.invite.state === "asked" || m.invite.state === "yes") && now < m.invite.to) return m.invite;
  }
  return null;
}

/** An engine contact as the screen's Contact. Real mode has no free-text schedule and no separator note. */
export function contactFromEngine(e: EngineContact, lang: string, t: Translate): Contact {
  return {
    id: e.id,
    name: e.name,
    hue: e.hue,
    ...(e.picture ? { picture: e.picture } : {}),
    ...(e.art ? { art: e.art } : {}),
    status: e.status,
    line: e.line,
    unread: e.unread,
    typing: false,
    note: "",
    to: e.name,
    of: e.name,
    schedule: scheduleText(e.status, e.nextOnline, lang, t),
    reply: replyText(e.status, t),
    first: "",
    ...(e.ignored ? { ignored: true } : {}),
    ...(e.removed ? { removed: true } : {}),
  };
}

/** The messages of a chat as log lines: the user's as "me", the character's as the contact id. A "new conversation" divider sits before the first message that came after it. */
export function logItems(messages: EngineMessage[], contactId: string, breaks: number[] = [], invites: Invite[] = [], promises: Agreement[] = []): LogItem[] {
  const invited = new Map(invites.map((x) => [x.msg, x]));
  const out: LogItem[] = [];
  const dividers = [...breaks].sort((a, b) => a - b);
  let next = 0;
  for (const m of messages) {
    while (next < dividers.length && dividers[next] <= m.at) out.push({ kind: "break", at: dividers[next++] });
    out.push({ kind: "msg", who: m.who === "me" ? "me" : contactId, time: clock(m.at), text: m.text, mid: m.id, ...(m.mood ? { mood: m.mood } : {}), ...(m.image ? { image: m.image } : {}), ...(m.pinned ? { pinned: true } : {}), ...(m.used ? { used: m.used } : {}), ...(invited.has(m.id) ? { invite: invited.get(m.id)! } : {}), ...(promises.some((x) => x.msg === m.id) ? { agreed: promises.filter((x) => x.msg === m.id) } : {}) });
  }
  while (next < dividers.length) out.push({ kind: "break", at: dividers[next++] });
  return out;
}

/** The date and time of a divider in the user's language: "12 Nov, 14:20". */
export function breakLabel(at: number, lang: string): string {
  return new Date(at).toLocaleString(lang, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** An engine chat as the screen's chat view. */
/** `backdrop`: the picture shown so far, kept when the answer does not say where the character is (a send answer). */
export function chatView(chat: EngineChat, contactId: string, backdrop = ""): ChatView {
  return {
    items: logItems(chat.messages, contactId, chat.breaks ?? [], chat.invites ?? [], chat.promises ?? []),
    firstAt: chat.messages.length ? chat.messages[0].at : null,
    pending: chat.pending !== null,
    failed: chat.failed ?? null,
    busy: false,
    loaded: true,
    note: chat.summary?.text ?? "",
    noteEdited: chat.summary?.edited === true,
    count: chat.messages.length,
    backdrop: chat.place === undefined ? backdrop : (chat.place?.picture ?? ""),
    factCount: chat.factCount ?? 0,
    promises: chat.promises ?? [],
    factPinned: chat.factPinned ?? 0,
    vibe: chat.vibe ?? "",
    vibes: chat.vibes ?? [],
  };
}
