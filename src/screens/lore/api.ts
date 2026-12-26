// The lore's calls (plugin `lore`, local work on branch `city`). In the design preview (`?screen=lore`) they answer from a fake kept in the page.
import { PREVIEW, call } from "@/lib/api";

export const KINDS = ["place", "quarter", "faction", "event", "rule", "other"] as const;
export type Kind = (typeof KINDS)[number];

export type EventState = "planned" | "active" | "over";

export interface LoreEvent {
  from: number;
  until: number;
  /** What was shown at the last save; it is the state only when `manual`, else the clock decides. */
  state: EventState;
  /** The user fixed `state` by hand. */
  manual: boolean;
  /** One line, "what happened": told instead of the long text once the event is over. */
  after: string;
  /** Who saw it; empty = everyone. */
  witnesses: string[];
}

/** The state of an event now (the plugin's `loreEventState`): the user's, else from the clock. "" for an entry with no window. */
export function eventState(e: { kind: string; event?: LoreEvent }, now: number): EventState | "" {
  if (e.kind !== "event" || !e.event) return "";
  if (e.event.manual) return e.event.state;
  return now < e.event.from ? "planned" : now <= e.event.until ? "active" : "over";
}

/** An event a world runner logged: read only here. */
export interface LoggedEvent {
  id: string;
  title: string;
  text: string;
  at: number;
  place: string[];
  district: string[];
  event?: LoreEvent;
}

export interface LoreEntry {
  id: string;
  /** "world" or a character's profile id. */
  book: string;
  title: string;
  text: string;
  kind: Kind;
  keys: string[];
  always: boolean;
  place: string[];
  district: string[];
  by: "you" | "model" | "runner";
  private: boolean;
  on: boolean;
  at: number;
  /** Kept as it is: events have no editor or logic yet. */
  event?: LoreEvent;
}

/** What Settings > Lore holds (the engine keeps it in settings.json; `languages` null = not chosen yet). */
export interface LoreSettings {
  on: boolean;
  suggest: boolean;
  languages: string[] | null;
  always: number;
  script: number;
  turn: number;
  entry: number;
}

export interface LoreView {
  entries: LoreEntry[];
  max: number;
  settings: LoreSettings;
  /** What a world runner wrote in worldevents/log.json (read only; none while no runner exists). */
  logged?: LoggedEvent[];
}

export interface Character {
  id: string;
  name: string;
  hue: number;
  picture: string;
}

/** What the entry dialog sends: the entry without what the plugin fills in. */
export type EntryInput = Omit<LoreEntry, "id" | "by" | "at"> & { id?: string };

export const LORE_DEFAULTS: LoreSettings = { on: true, suggest: true, languages: null, always: 2500, script: 6000, turn: 4000, entry: 1000 };

/** What a model proposed (the end of a scene, a chat's fold) and the user has not decided yet. */
export interface Suggestion {
  id: string;
  /** "world" or the character's profile id. */
  book: string;
  title: string;
  text: string;
  kind: Kind;
  keys: string[];
  /** The id of the entry it would rewrite, and that entry's title; "" for a new one. */
  replaces: string;
  replacesTitle: string;
  /** The line "what happened" for the event `replaces` (written when the event was over): accepting it fills that event's one-line, nothing else. */
  after: boolean;
  source: "scenes" | "messenger" | "lore";
  at: number;
}

// ---------- the preview's fake ----------

const param = (k: string): string => {
  if (!PREVIEW) return "";
  try {
    return new URLSearchParams(location.search).get(k) ?? "";
  } catch {
    return "";
  }
};
const E = (id: string, book: string, kind: Kind, title: string, text: string, extra: Partial<LoreEntry> = {}): LoreEntry => ({ id, book, title, text, kind, keys: [], always: false, place: [], district: [], by: "you", private: book !== "world", on: true, at: 1, ...extra });
let fake: LoreEntry[] | null = null;
const seed = (): LoreEntry[] =>
  param("state") === "empty"
    ? []
    : [
        E("lo-1", "world", "rule", "The town at night", "After ten the gate to the old quarter is shut and the lamps are lit by hand. Nobody asks why.", { always: true }),
        E("lo-2", "world", "place", "The cafe by the park", "Run by a retired sailor. The window table is kept for regulars, and the coffee is served with a small biscuit.", { place: ["cafe"], keys: ["sailor", "biscuit"] }),
        E("lo-3", "world", "faction", "The Lamplighters", "A guild of old men and women who tend the street lamps and know every rumour of the quarter.", { keys: ["lamplighter", "guild"] }),
        E("lo-4", "world", "quarter", "The Centre", "The oldest part of the town: a square, a clock tower that is always seven minutes slow.", { district: ["centre"] }),
        E("lo-5", "mavka", "other", "Her sister", "Her younger sister lives by the sea and writes once a month. She never writes back quickly.", { keys: ["sister"] }),
        E("lo-7", "world", "event", "The autumn fair", "A three-day fair on the square: stalls, a brass band and a lot of mud. Everybody in the quarter is talking about it.", { event: { from: Date.now() - 86400000, until: Date.now() + 2 * 86400000, state: "active", manual: false, after: "", witnesses: [] } }),
        E("lo-8", "world", "event", "The bridge opening", "The new footbridge opens with a ribbon and a speech by the mayor.", { event: { from: Date.now() + 5 * 86400000, until: Date.now() + 5 * 86400000 + 7200000, state: "planned", manual: false, after: "", witnesses: ["mavka"] } }),
        E("lo-6", "world", "event", "The flood of spring", "Three springs ago the river rose to the first step of the bridge. People still mark the date.", { keys: ["flood", "bridge"], on: false }),
      ];
const store = () => (fake ??= seed());
let fakeInbox: Suggestion[] | null = null;
const seedInbox = (): Suggestion[] =>
  param("state") === "empty"
    ? []
    : [
        { id: "s-1", book: "world", title: "The cafe cat", text: "A grey cat sleeps on the counter and is fed by everyone. The sailor says it came with the lease.", kind: "place", keys: ["cat"], replaces: "", replacesTitle: "", after: false, source: "scenes", at: 3 },
        { id: "m-1", book: "mavka", title: "The house on the shore", text: "Mavka lives in a small wooden house on the shore, a short walk from the lake. The door is never locked.", kind: "other", keys: ["house", "shore"], replaces: "", replacesTitle: "", after: false, source: "messenger", at: 2 },
        { id: "s-2", book: "world", title: "The Lamplighters", text: "A guild of old men and women who tend the lamps. They now also keep the keys to the old gate.", kind: "faction", keys: ["lamplighter", "gate"], replaces: "lo-3", replacesTitle: "The Lamplighters", after: false, source: "scenes", at: 1 },
        { id: "l-1", book: "world", title: "The flood of spring", text: "The river rose to the first step of the bridge and went down within a week; people still mark the date.", kind: "other", keys: [], replaces: "lo-6", replacesTitle: "The flood of spring", after: true, source: "lore", at: 4 },
      ];
const inboxStore = () => (fakeInbox ??= seedInbox());

// ---------- the calls ----------

const fail = (e: unknown): never => {
  throw e instanceof Error ? e : new Error(String(e));
};

export async function loadLore(): Promise<LoreView> {
  if (PREVIEW) return { entries: store().map((e) => ({ ...e })), max: 300, settings: LORE_DEFAULTS, logged: param("state") === "empty" ? [] : [{ id: "ev-lamps", title: "The lamps went out", text: "On 2026-12-10: All the lamps of the old quarter went dark at midnight.", at: Date.UTC(2026, 11, 10), place: [], district: ["centre"] }] };
  return call<LoreView>("GET", "/lore").catch(fail);
}

export async function saveEntry(v: EntryInput): Promise<LoreEntry> {
  if (PREVIEW) {
    const list = store();
    const old = v.id ? list.find((x) => x.id === v.id) : undefined;
    const e: LoreEntry = { ...v, id: old ? old.id : "lo-" + Math.random().toString(36).slice(2, 8), by: old ? old.by : "you", at: Date.now() };
    fake = old ? list.map((x) => (x.id === e.id ? e : x)) : [...list, e];
    return e;
  }
  const r = await call<{ entry: LoreEntry }>("POST", "/lore/entry", v).catch(fail);
  return r.entry;
}

/** The suggestions that wait, newest first. */
export async function loadInbox(): Promise<Suggestion[]> {
  if (PREVIEW) return inboxStore().map((x) => ({ ...x }));
  const r = await call<{ items: Suggestion[] }>("GET", "/lore/inbox").catch(fail);
  return r.items;
}

/** Accepts a suggestion (with the user's edits, if any): it becomes an entry, or rewrites the one it names. */
export async function acceptSuggestion(id: string, edits?: Partial<EntryInput>): Promise<LoreEntry> {
  if (PREVIEW) {
    const s = inboxStore().find((x) => x.id === id);
    if (!s) throw new Error("no such suggestion");
    const old = s.replaces ? store().find((x) => x.id === s.replaces) : undefined;
    if (s.after && old) {
      const e: LoreEntry = { ...old, event: { from: old.event?.from ?? 0, until: old.event?.until ?? 0, state: old.event?.state ?? "over", manual: old.event?.manual ?? false, witnesses: old.event?.witnesses ?? [], after: String(edits?.text ?? s.text) }, at: Date.now() };
      fake = store().map((x) => (x.id === e.id ? e : x));
      fakeInbox = inboxStore().filter((x) => x.id !== id);
      return e;
    }
    const e: LoreEntry = { ...(old ?? { always: false, place: [], district: [], private: s.book !== "world", on: true }), id: old ? old.id : "lo-" + Math.random().toString(36).slice(2, 8), book: s.book, title: s.title, text: s.text, kind: s.kind, keys: s.keys, ...edits, by: "model", at: Date.now() } as LoreEntry;
    fake = old ? store().map((x) => (x.id === e.id ? e : x)) : [...store(), e];
    fakeInbox = inboxStore().filter((x) => x.id !== id);
    return e;
  }
  const r = await call<{ entry: LoreEntry }>("POST", "/lore/inbox/accept", { id, ...(edits ? { entry: edits } : {}) }).catch(fail);
  return r.entry;
}

/** Drops a suggestion for good; its title is not proposed again. */
export async function rejectSuggestion(id: string): Promise<void> {
  if (PREVIEW) {
    fakeInbox = inboxStore().filter((x) => x.id !== id);
    return;
  }
  await call("POST", "/lore/inbox/reject", { id }).catch(fail);
}

export async function removeEntry(id: string): Promise<void> {
  if (PREVIEW) {
    fake = store().filter((x) => x.id !== id);
    return;
  }
  await call("POST", "/lore/entry/remove", { id }).catch(fail);
}

/** The characters that can have a book (the profiles, not the personas). */
export async function loadCharacters(): Promise<Character[]> {
  if (PREVIEW) return [{ id: "mavka", name: "Mavka", hue: 150, picture: "" }, { id: "yaryna", name: "Yaryna", hue: 20, picture: "" }, { id: "lisovyk", name: "Lisovyk", hue: 100, picture: "" }];
  const r = await call<{ profiles: { id: string; name: string; hue?: number; picture?: string }[] }>("GET", "/profiles").catch(fail);
  return r.profiles.map((p) => ({ id: p.id, name: p.name, hue: typeof p.hue === "number" ? p.hue : 200, picture: p.picture ?? "" }));
}

/** Settings > Lore: the languages are saved with the page's other settings (PUT /settings). */
export async function saveLanguages(languages: string[]): Promise<void> {
  if (PREVIEW) return;
  await call("PUT", "/settings", { lore: { languages } }).catch(fail);
}

// ---------- "More about this place" ----------

export type LinkKind = "place" | "quarter";

/** The entry made from a place's or a quarter's form: in the world book, of this kind, tied to that place or quarter. Null when there is none. */
export async function loadLinked(kind: LinkKind, target: string): Promise<LoreEntry | null> {
  if (PREVIEW) return store().find((e) => e.book === "world" && e.kind === kind && (kind === "place" ? e.place : e.district).includes(target)) ?? null;
  const r = await call<{ entries: LoreEntry[] }>("GET", "/lore?" + new URLSearchParams({ book: "world", [kind === "place" ? "place" : "district"]: target })).catch(fail);
  return r.entries.find((e) => e.kind === kind) ?? null;
}

/** Makes, changes or (with no text) removes the entry linked to a place or a quarter; `id` is the entry it already has. */
export async function saveLinked(v: { kind: LinkKind; target: string; id?: string; title: string; text: string }): Promise<void> {
  const text = v.text.trim();
  if (!text) {
    if (v.id) await removeEntry(v.id);
    return;
  }
  const old = v.id ? ((await loadLore()).entries.find((e) => e.id === v.id) ?? null) : null;
  await saveEntry({
    ...(old ?? { book: "world", keys: [], always: false, place: [], district: [], private: false, on: true }),
    ...(v.id ? { id: v.id } : {}),
    book: "world",
    kind: v.kind,
    title: v.title.trim().slice(0, 60) || "Place",
    text,
    ...(v.kind === "place" ? { place: [v.target] } : { district: [v.target] }),
  });
}
