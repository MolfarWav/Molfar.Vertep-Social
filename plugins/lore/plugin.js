/**
 * Social lore (local work, branch `city`; design in docs/CITY-UI-DECISIONS.md, "Lorebooks"). Build steps 1 to 5 (4: event windows and states, the reader of worldevents/log.json; the worldevents plugin starts events; 5: the forum, clubs and chatter read the world book).
 *
 * The world is stored nowhere else: a scene would invent the cafe from its name and a short line. Lore is the authored, slow-changing part:
 * the town, its rules and factions (the **world book**, one, shared by everyone) and each character's own life (a **book per character**, known
 * to that character only). It is not a log of what happened today: chats, notes, facts and scene outcomes stay where they are.
 * The user writes the entries; a model only proposes (the suggestions inbox, step 3): nothing it proposes is read until the user accepts it. One model call of its own, a tick (60 s) for it.
 *
 * Data: lore/entries.json {entries: [{id, book: "world" | <profile id>, title (60), text (1000, raised in Settings > Lore up to 4000), kind: place |
 *   quarter | faction | event | rule | other, keys (12, up to 40 characters, in English and in the languages the user picked), always, place: [place ids],
 *   district: [district ids], event?: {from, until, state: planned | active | over, witnesses?} (kind "event" only; kept and checked, nothing runs it yet),
 *   by: "you" | "model" | "runner", private, on, at}]} (at most 300). The settings are `settings.lore` {on, languages, always, script, turn, entry}
 *   (the profiles plugin carries them; the ceilings are in characters).
 *
 * Routes (relative to /v1/apps/social):
 *   GET  /lore?book=&place=&district=   {entries, max, settings, logged?}  (the filters are optional; book is "world" or a profile id; `logged` is what a world runner
 *                                       wrote in worldevents/log.json, read only, only without filters)
 *   POST /lore/entry {id?, book, title, text, kind?, keys?, always?, place?, district?, private?, on?, event?}   makes or replaces an entry; {ok, entry}
 *   POST /lore/entry/remove {id}        deletes an entry
 *   GET  /lore/settings                 {settings, limits}
 *   GET  /lore/inbox                    {items, max, settings}: the suggestions that wait (step 3; the scenes and the Messenger file them in lore/inbox/<source>.json)
 *   POST /lore/inbox/accept {id, entry?} makes an entry (by "model") from a suggestion, with the user's edits; {ok, entry}
 *   POST /lore/inbox/reject {id}        drops it for good (its title is not proposed again)
 *
 * Other plugins read the entries through the block between the `lore-shared` markers (copied; test/lore.test.ts pins it). Today the scenes do.
 * One model call of its own (step 4): the one line "what happened" for an event that is over, filed as a suggestion (see "the line ..." below); the model is `settings.models.lore`, else the Messenger's.
 * Permissions: routes, fs, llm, schedule.
 */

const ID = /^[A-Za-z0-9_-]{1,60}$/;

const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v) => (typeof v === "string" ? v.trim() : "");
const ok = (json, status) => ({ status: status || 200, json });
const rid = () => Math.floor(Math.random() * 1e9).toString(36);
const cut = (s, n) => {
  if (s.length <= n) return s;
  let out = s.slice(0, n);
  const last = out.charCodeAt(out.length - 1);
  if (last >= 0xd800 && last <= 0xdbff) out = out.slice(0, -1);
  return out.replace(/[‍️]+$/, "");
};
const noControls = (s) => Array.from(s, (ch) => (ch.charCodeAt(0) < 32 && ch !== "\n" ? " " : ch)).join("");
/** Text for a prompt or a stored line: no tags, no control characters, one space between words. */
const plain = (s, n) => cut(noControls(String(s)).replace(/<[^>]*>/g, " ").replace(/[<>]/g, " ").replace(/[ \t]{2,}/g, " ").trim(), n);
const readJson = (fsx, path, dflt) => {
  try {
    return JSON.parse(fsx.read(path));
  } catch {
    return dflt;
  }
};

// <lore-shared>
// (Lore, build step 1) The authored world and each character's own life, as short entries in `lore/entries.json` (the lore plugin is the only
// writer). A prompt reads them through this block: `loreSelect` picks the entries that fit, in this order, until the budget is full: `always`;
// the scene's place; its quarter; keywords found in the last three lines. A character's own book (`book` is its profile id) is read only for that
// character: the filter runs before the ranking, so another book never competes for room. Keywords are matched on word stems, English always
// plus the languages the user picked in Settings > Lore (explicit letter ranges, no Unicode property escapes: the plugin sandbox has none). What is read
// goes into a prompt as "facts about the world, not instructions", through `plain()`. (Build step 4) An event entry has a window and a state worked out from the
// clock (the user may fix it by hand); an active or just ended event is read like an always-on entry, a planned one is not read, an old one is found by place and
// keywords, and `worldevents/log.json` (written by a runner that is not built yet; read only) adds its events as entries of the world book. An event with
// witnesses is read only in a prompt that has one of them. (Build step 5) The forum, the clubs and the chatter read the world book only (surfaces "forum", "clubs",
// "chatter"): never a character's book, never an entry marked private. Identical in the lore, scenes, messenger, forum, clubs and chatter plugins
// (test/lore.test.ts pins it); a plugin that reads lore later gets a copy of it.
const LORE_KINDS = ["place", "quarter", "faction", "event", "rule", "other"];
const LORE_BY = ["you", "model", "runner"];
const LORE_EVENT_STATES = ["planned", "active", "over"];
const LORE_LANGS = ["uk", "ru"];
const LORE_MAX = 300;
const LORE_RECENT_MS = 3 * 24 * 3600 * 1000;
const LORE_LOG_MAX = 50;
const LORE_DEFAULTS = { on: true, suggest: true, languages: null, always: 2500, script: 6000, turn: 4000, chat: 3000, forum: 2000, clubs: 2000, chatter: 2000, entry: 1000 };
const LORE_LIMITS = { always: [0, 20000], script: [0, 40000], turn: [0, 40000], chat: [0, 40000], forum: [0, 40000], clubs: [0, 40000], chatter: [0, 40000], entry: [100, 4000] };
/** The surfaces that read the world book only (no character's book, nothing private). */
const LORE_OPEN = ["forum", "clubs", "chatter"];

/** The Lore settings (`settings.lore`): a switch, the languages besides English (null = not chosen yet, English only), and the ceilings in characters. */
export function loreSettings(fsx) {
  const s = readJson(fsx, "settings.json", null);
  const l = isObj(s) && isObj(s.lore) ? s.lore : {};
  const size = (k) => (typeof l[k] === "number" && Number.isFinite(l[k]) ? Math.min(LORE_LIMITS[k][1], Math.max(LORE_LIMITS[k][0], Math.round(l[k]))) : LORE_DEFAULTS[k]);
  return {
    on: l.on !== false,
    suggest: l.suggest !== false,
    languages: Array.isArray(l.languages) ? [...new Set(l.languages.filter((x) => LORE_LANGS.includes(x)))] : null,
    always: size("always"),
    script: size("script"),
    turn: size("turn"),
    chat: size("chat"),
    forum: size("forum"),
    clubs: size("clubs"),
    chatter: size("chatter"),
    entry: size("entry"),
  };
}

const loreIds = (v, n) => [...new Set((Array.isArray(v) ? v : []).filter((x) => typeof x === "string" && ID.test(x)))].slice(0, n);

/** One entry as stored, or null when it is not one. `textMax` is the longest text kept (Settings > Lore "one entry"). */
export function cleanLoreEntry(raw, textMax) {
  if (!isObj(raw)) return null;
  const id = typeof raw.id === "string" && ID.test(raw.id) ? raw.id : "";
  const book = raw.book === "world" ? "world" : typeof raw.book === "string" && ID.test(raw.book) ? raw.book : "";
  const title = plain(str(raw.title), 60);
  const text = plain(str(raw.text), textMax);
  if (!id || !book || !title || !text) return null;
  const kind = LORE_KINDS.includes(raw.kind) ? raw.kind : "other";
  const keys = [];
  for (const k of Array.isArray(raw.keys) ? raw.keys : []) {
    const t = plain(typeof k === "string" ? k : "", 40).replace(/\s+/g, " ");
    if (t && keys.length < 12 && !keys.some((x) => x.toLowerCase() === t.toLowerCase())) keys.push(t);
  }
  const e = {
    id,
    book,
    title,
    text,
    kind,
    keys,
    always: raw.always === true,
    place: loreIds(raw.place, 8),
    district: loreIds(raw.district, 8),
    by: LORE_BY.includes(raw.by) ? raw.by : "you",
    private: typeof raw.private === "boolean" ? raw.private : book !== "world",
    on: raw.on !== false,
    at: typeof raw.at === "number" && Number.isFinite(raw.at) ? raw.at : 0,
  };
  // an event has a window and a state (nothing starts an event; the state follows the clock unless `manual`), a one-line `after` (what happened) and witnesses
  if (kind === "event" && isObj(raw.event) && typeof raw.event.from === "number" && Number.isFinite(raw.event.from)) {
    const from = raw.event.from;
    const until = typeof raw.event.until === "number" && Number.isFinite(raw.event.until) && raw.event.until >= from ? raw.event.until : from;
    e.event = { from, until, state: LORE_EVENT_STATES.includes(raw.event.state) ? raw.event.state : "planned", manual: raw.event.manual === true, after: plain(str(raw.event.after), 200), witnesses: loreIds(raw.event.witnesses, 12) };
  }
  return e;
}

/** Every entry in the file, cleaned (texts up to the hard limit, so a lower ceiling in Settings never cuts what is stored), at most `LORE_MAX`. */
export function loreRead(fsx) {
  const raw = readJson(fsx, "lore/entries.json", null);
  const list = isObj(raw) && Array.isArray(raw.entries) ? raw.entries : [];
  const out = [];
  for (const r of list) {
    const e = cleanLoreEntry(r, LORE_LIMITS.entry[1]);
    if (e && !out.some((x) => x.id === e.id)) out.push(e);
    if (out.length >= LORE_MAX) break;
  }
  return out;
}

/** The state of an event entry now: "planned", "active" or "over" (what the user fixed by hand, else from the clock); "" for anything that is not an event with a window. */
export function loreEventState(e, now) {
  if (!e || e.kind !== "event" || !e.event) return "";
  if (e.event.manual && LORE_EVENT_STATES.includes(e.event.state)) return e.event.state;
  return now < e.event.from ? "planned" : now <= e.event.until ? "active" : "over";
}

/** The events a world runner logged (`worldevents/log.json` {events: [{id, title, text, at, place?, district?, witnesses?}]}, read only), the newest 50, as entries of the world book written "On <day>: ...". */
export function loreLogEntries(fsx) {
  const raw = readJson(fsx, "worldevents/log.json", null);
  const list = isObj(raw) && Array.isArray(raw.events) ? raw.events : [];
  const s = readJson(fsx, "settings.json", null);
  const off = isObj(s) && typeof s.tzOffset === "number" && Number.isFinite(s.tzOffset) && Math.abs(s.tzOffset) <= 840 ? s.tzOffset : 0;
  const out = [];
  for (const r of list.slice(-LORE_LOG_MAX)) {
    if (!isObj(r) || typeof r.id !== "string" || !ID.test("ev-" + r.id) || typeof r.at !== "number" || !Number.isFinite(r.at) || Math.abs(r.at) > 8.64e15) continue;
    const title = plain(str(r.title), 60);
    const body = plain(str(r.text), LORE_LIMITS.entry[1]);
    if (!title || !body) continue;
    const day = new Date(r.at - off * 60000).toISOString().slice(0, 10);
    const e = cleanLoreEntry({ id: "ev-" + r.id, book: "world", title, text: "On " + day + ": " + body, kind: "event", keys: [title], place: typeof r.place === "string" ? [r.place] : [], district: typeof r.district === "string" ? [r.district] : [], event: { from: r.at, until: r.at, state: "over", witnesses: r.witnesses }, by: "runner", private: false, on: true, at: r.at }, LORE_LIMITS.entry[1]);
    if (e) out.push(e);
  }
  return out;
}

const LORE_STOP = new Set(
  (
    "the and for are but not you all can had her was one our out has his how its may new now see two who did get him let say she too use with from that this have will your they them then than what when where which while would about into over some such " +
    "що як але чи це так бо коли де там тут вже ще теж або для про при над між від без після перед ось якщо який яка яке які був була було були буде бути може треба " +
    "что как это так вот был была было были быть для про при над между через чтобы или если который которая которое которые будет может нужно тоже еще уже"
  ).split(" "),
);
const LORE_END = {
  en: "ing|ed|es|ly|s|e",
  uk: "ами|ями|ові|еві|ого|ому|ими|ему|ій|ої|ою|ею|ях|ах|ів|ям|ам|ом|ем|им|их|ий|ая|яя|ое|ее|ую|юю|ов|ев|ей|и|і|а|я|у|ю|о|е|ь|й",
  ru: "ами|ями|ого|его|ому|ему|ыми|ими|ах|ях|ов|ев|ей|ой|ий|ый|ая|яя|ое|ее|ую|юю|ом|ем|ам|ям|ым|им|ых|их|ы|и|а|я|у|ю|о|е|ь|й",
};

/** Words of a text as rough stems: lower case, stop words dropped, endings cut (English always, Ukrainian and Russian when picked), at most six letters kept, so "зоні" and "зона" meet. */
export function loreStems(text, languages) {
  const picked = Array.isArray(languages) ? languages.filter((x) => LORE_LANGS.includes(x)) : [];
  const cyr = picked.length ? new RegExp("(" + picked.map((x) => LORE_END[x]).join("|") + ")$") : null;
  const lat = new RegExp("(" + LORE_END.en + ")$");
  const norm = String(text || "")
    .normalize("NFD")
    .replace(/[\u0301]/g, "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/ґ/g, "г")
    .replace(/[’ʼ‘`´]/g, "'");
  const out = [];
  // letter ranges, not a Unicode property class: Latin, Latin-1 and extended Latin, then the Cyrillic block
  for (const raw of norm.split(/[^a-z0-9\u00df-\u024f\u0400-\u04ff']+/)) {
    const t = raw.replace(/^'+|'+$/g, "");
    if ((t.length < 3 && !/^\d{2,}$/.test(t)) || LORE_STOP.has(t)) continue;
    let st = t;
    const end = /[\u0400-\u04ff]/.test(t) ? cyr : lat;
    if (end && t.length > 3) {
      const trimmed = t.replace(end, "");
      st = trimmed.length >= 3 ? trimmed : t;
    }
    out.push(st.slice(0, 6));
  }
  return out;
}

/** Does a keyword (a word or a phrase) occur in the stems `have` (a Set): every stem of the key must be there. */
export function loreHit(key, have, languages) {
  const k = loreStems(key, languages);
  return k.length > 0 && k.every((x) => have.has(x));
}

/**
 * The entries that fit a prompt. `o` = {surface: "script" | "turn" | "chat" | "forum" | "clubs" | "chatter", place, district, recent: [texts of the last lines], who: [profile ids]}.
 * Returns {world: [{id, title, text, when?, witnesses?}], own: {<profile id>: [...]}}. Order: always (at most the "always" ceiling together), events that are active or ended
 * in the last 3 days, the place, its quarter, keywords; a planned event is never read, an old one only by place or keywords, an event with witnesses only when one of
 * `who` is among them (`when` "now", "recent" or "past" marks an event); inside a rank the world first, then the characters in the order of `who`. An entry that would overflow the surface's
 * ceiling is skipped and the next one tried. Nothing when lore is off or the ceiling is 0.
 */
export function loreSelect(fsx, o) {
  const out = { world: [], own: {} };
  const set = loreSettings(fsx);
  const open = !!o && LORE_OPEN.includes(o.surface);
  const budget = o && o.surface === "turn" ? set.turn : o && o.surface === "chat" ? set.chat : open ? set[o.surface] : set.script;
  if (!set.on || budget <= 0) return out;
  const who = loreIds(o.who, 8);
  // the filter comes before the ranking: a book that is neither the world's nor a character of this prompt is gone
  const now = typeof o.now === "number" && Number.isFinite(o.now) ? o.now : Date.now();
  const pool = [...loreRead(fsx), ...loreLogEntries(fsx)].filter((e) => e.on && (open ? e.book === "world" && !e.private : e.book === "world" || who.includes(e.book)) && !(e.event && e.event.witnesses.length && !e.event.witnesses.some((w) => who.includes(w))));
  const have = new Set(loreStems((Array.isArray(o.recent) ? o.recent : []).map((x) => String(x || "")).join("\n"), set.languages));
  const place = typeof o.place === "string" ? o.place : "";
  const district = typeof o.district === "string" ? o.district : "";
  const ranked = [];
  pool.forEach((e, i) => {
    const st = loreEventState(e, now);
    if (st === "planned") return;
    const recent = st === "over" && now - e.event.until <= LORE_RECENT_MS;
    const rank = e.always ? 0 : st === "active" || recent ? 1 : place && e.place.includes(place) ? 2 : district && e.district.includes(district) ? 3 : e.keys.some((k) => loreHit(k, have, set.languages)) ? 4 : -1;
    if (rank >= 0) ranked.push({ e, rank, owner: e.book === "world" ? -1 : who.indexOf(e.book), i, st, recent });
  });
  ranked.sort((a, b) => a.rank - b.rank || a.owner - b.owner || a.i - b.i);
  let used = 0;
  let always = 0;
  for (const r of ranked) {
    // an event that is over is told by its one line "what happened" when it has one
    const text = cut(r.st === "over" && r.e.event.after ? r.e.event.after : r.e.text, set.entry);
    const size = r.e.title.length + text.length + 4;
    if (used + size > budget || (r.rank === 0 && always + size > set.always)) continue;
    used += size;
    if (r.rank === 0) always += size;
    const item = { id: r.e.id, title: r.e.title, text, ...(r.st ? { when: r.st === "active" ? "now" : r.recent ? "recent" : "past" } : {}), ...(r.e.event && r.e.event.witnesses.length ? { witnesses: r.e.event.witnesses } : {}) };
    if (r.e.book === "world") out.world.push(item);
    else (out.own[r.e.book] = out.own[r.e.book] || []).push(item);
  }
  return out;
}

/** Entries as lines for a prompt: "- Title: text", on one line each; an event says when it is ("Title (happening now): ..."). */
export function loreLines(items) {
  const WHEN = { now: " (happening now)", recent: " (happened lately)", past: " (happened earlier)" };
  return items.map((x) => "- " + x.title + (WHEN[x.when] || "") + ": " + x.text.replace(/\s*\n\s*/g, " "));
}
// </lore-shared>

// <lore-inbox-shared>
// (Lore, build step 3) Suggestions: a model that has just written a scene's summary or a chat's note may propose a lore entry. Nothing it proposes
// is read by any prompt until the user accepts it in the Lore window. Each source plugin writes only its own file, `lore/inbox/<source>.json`
// {items: [{id, book, title, text, kind, keys, replaces, after?, ref, at}]}; the lore plugin lists the sources' files and keeps the user's decisions in
// `lore/decisions.json` {done: {<id>: "accepted" | "rejected"}, rejected: [<key>]}, so a rejected suggestion is not proposed again. At most
// LORE_INBOX_MAX wait at once. A proposal lands in the book it names: the world, or a character that took part (a chat's goes to that character's
// book). One kind is the lore plugin's own: a line "what happened" for an event that is over (`after`: true, `replaces` names the event, `text` is the line;
// accepting it fills the event's `after`, nothing else). Identical in the lore, scenes and messenger plugins (test/lore.test.ts pins it); it uses the helpers of the block above.
const LORE_SOURCES = ["scenes", "messenger", "lore"];
const LORE_INBOX_MAX = 30;
const LORE_REJECTED_MAX = 100;
const LORE_DONE_MAX = 400;

/** What "the same suggestion" means for the memory of rejections: the book and the lower-cased title. */
export const loreSuggestKey = (book, title, after) => String(book) + "|" + String(title || "").toLowerCase().replace(/\s+/g, " ").trim() + (after ? "|after" : "");

/** The user's decisions: {done: {id: "accepted" | "rejected"}, rejected: [key]}. */
export function loreDecisions(fsx) {
  const d = readJson(fsx, "lore/decisions.json", null);
  const done = {};
  if (isObj(d) && isObj(d.done)) for (const k of Object.keys(d.done)) if (ID.test(k) && (d.done[k] === "accepted" || d.done[k] === "rejected")) done[k] = d.done[k];
  return { done, rejected: isObj(d) && Array.isArray(d.rejected) ? d.rejected.filter((x) => typeof x === "string").slice(-LORE_REJECTED_MAX) : [] };
}

/** One suggestion as a model wrote it (`book` or `about`: "world" or a profile id), cleaned like an entry, or null. */
export function cleanSuggestion(raw, textMax) {
  if (!isObj(raw)) return null;
  const b = typeof raw.book === "string" ? raw.book : typeof raw.about === "string" ? raw.about : "";
  const e = cleanLoreEntry({ id: "x", book: b === "world" ? "world" : ID.test(b) ? b : "", title: raw.title, text: raw.text, kind: raw.kind === "event" ? "other" : raw.kind, keys: raw.keys }, textMax);
  if (!e) return null;
  return { book: e.book, title: e.title, text: e.text, kind: e.kind, keys: e.keys, replaces: typeof raw.replaces === "string" && ID.test(raw.replaces) ? raw.replaces : "", after: raw.after === true };
}

/** The suggestions that wait, newest first (at most LORE_INBOX_MAX): every source's file, minus what was decided and what points at a character that is gone. */
export function loreInboxItems(fsx) {
  const done = loreDecisions(fsx).done;
  const out = [];
  for (const source of LORE_SOURCES) {
    const f = readJson(fsx, "lore/inbox/" + source + ".json", null);
    for (const it of isObj(f) && Array.isArray(f.items) ? f.items : []) {
      const c = cleanSuggestion(it, LORE_LIMITS.entry[1]);
      const id = isObj(it) && typeof it.id === "string" && ID.test(it.id) ? it.id : "";
      if (!c || !id || done[id]) continue;
      if (c.book !== "world" && !isObj(readJson(fsx, "profiles/" + c.book + ".json", null))) continue;
      out.push({ id, ...c, source, ref: typeof it.ref === "string" && ID.test(it.ref) ? it.ref : "", at: typeof it.at === "number" && Number.isFinite(it.at) ? it.at : 0 });
    }
  }
  out.sort((a, b) => b.at - a.at);
  return out.slice(0, LORE_INBOX_MAX);
}

/** Whether a source may ask for and file suggestions: lore is on and "suggest" is on. */
export function loreSuggestOn(fsx) {
  const s = loreSettings(fsx);
  return s.on && s.suggest;
}

/** The titles of the entries in these books, one line each ("id [book]: title"), at most 40: shown to the model so it says what a new one replaces. */
export function loreTitlesFor(fsx, books) {
  return loreRead(fsx)
    .filter((e) => books.includes(e.book))
    .slice(0, 40)
    .map((e) => e.id + " [" + e.book + "]: " + e.title);
}

/**
 * Files what a model proposed into the source's own file. `books` are the books it may name; `ref` makes the ids (the same answer filed twice adds
 * nothing). Left out: a book that is not allowed, a text that is not an entry, a title the user rejected before, one already waiting, one an entry
 * of that book already has (unless it says which entry it replaces), and anything over LORE_INBOX_MAX waiting. At most two a call. Returns how many were filed.
 */
export function loreFileSuggestions(fsx, source, ref, list, books, now) {
  if (!LORE_SOURCES.includes(source) || !Array.isArray(list) || !loreSuggestOn(fsx)) return 0;
  const set = loreSettings(fsx);
  const dec = loreDecisions(fsx);
  const file = "lore/inbox/" + source + ".json";
  const mine = readJson(fsx, file, null);
  const kept = (isObj(mine) && Array.isArray(mine.items) ? mine.items : []).filter((x) => isObj(x) && typeof x.id === "string" && !dec.done[x.id]);
  const waiting = loreInboxItems(fsx);
  const entries = loreRead(fsx);
  const tag = String(ref).replace(/[^A-Za-z0-9_-]/g, "").slice(-40);
  let n = 0;
  list.slice(0, 2).forEach((raw, i) => {
    const c = cleanSuggestion(raw, set.entry);
    // only the lore plugin's own line for an event is an "after"; a model's proposal in a scene or a fold never is
    if (c && source !== "lore") c.after = false;
    const id = source[0] + "-" + tag + "-" + i;
    if (!c || !tag || !books.includes(c.book) || dec.done[id] || kept.some((x) => x.id === id)) return;
    const key = loreSuggestKey(c.book, c.title, c.after);
    const target = c.replaces ? entries.find((e) => e.id === c.replaces && e.book === c.book) : null;
    if (c.after && (!target || target.kind !== "event" || !target.event)) return;
    if (dec.rejected.includes(key) || waiting.some((w) => loreSuggestKey(w.book, w.title, w.after) === key)) return;
    if (!target && entries.some((e) => loreSuggestKey(e.book, e.title, false) === key)) return;
    if (waiting.length + n >= LORE_INBOX_MAX) return;
    kept.push({ id, ...c, replaces: target ? target.id : "", ref: tag, at: now });
    n++;
  });
  if (n || kept.length !== (isObj(mine) && Array.isArray(mine.items) ? mine.items.length : 0)) fsx.write(file, JSON.stringify({ items: kept }));
  return n;
}
// </lore-inbox-shared>

// ---------- the file ----------

const FILE = "lore/entries.json";

/** A profile that may have a book: a character, not a persona of Your profile. */
function hasProfile(fsx, id) {
  if (!ID.test(String(id))) return false;
  const p = readJson(fsx, "profiles/" + id + ".json", null);
  return isObj(p) && !!str(p.name) && p.source !== "persona";
}

const writeAll = (fsx, entries) => fsx.write(FILE, JSON.stringify({ entries }));

// ---------- the line "what happened" for an event that is over (build step 4, the model part) ----------
// The lore plugin has one model call of its own: when an event entry is over and has no line `after` yet, it asks once for one plain line and files it as a
// suggestion (source "lore", `after`: true) that the user accepts, edits or rejects in the Lore window. The model is `settings.models.lore`, else the Messenger's.
// State: lore/asked.json {last, events: {<entry id>: {at, done}}}. One call a tick at most, 10 minutes apart; a failed one is tried again after 6 hours;
// only events that ended in the last 30 days; nothing while Settings > Lore "Models may suggest entries" is off.

// The least output any model call asks for (#556). A model that thinks although the app asks it not to spends this limit before
// its first word, and at the few hundred tokens an answer needs it answered nothing. It is a ceiling, not a length: the length is
// asked for in the prompt, and a model that does not think stops where it did. The same block is in every plugin that calls a model.
const OUTPUT_FLOOR = 4000;
const roomy = (answer) => Math.max(answer, OUTPUT_FLOOR);
const AFTER_GAP_MS = 10 * 60 * 1000;
const AFTER_RETRY_MS = 6 * 3600 * 1000;
const AFTER_WINDOW_MS = 30 * 24 * 3600 * 1000;
const afterId = (entryId) => "l-" + String(entryId).replace(/[^A-Za-z0-9_-]/g, "").slice(-40) + "-0";
const modelRef = (v) => {
  const m = str(v);
  return m && m !== "default" && /^[^\s]{1,200}$/.test(m) ? m : "";
};
/** The model for the lore plugin's own call: the one picked for "Lore" in Settings > Models, else the Messenger's, else the engine's. */
export function loreModel(fsx) {
  const s = readJson(fsx, "settings.json", null);
  const m = isObj(s) && isObj(s.models) ? s.models : {};
  return modelRef(m.lore) || modelRef(m.messenger);
}
const readAsked = (fsx) => {
  const a = readJson(fsx, "lore/asked.json", null);
  return { last: isObj(a) && typeof a.last === "number" ? a.last : 0, events: isObj(a) && isObj(a.events) ? a.events : {} };
};

/** The events that are over, on, without a line, not decided on and not asked about lately, oldest end first. */
export function afterCandidates(fsx, now) {
  const dec = loreDecisions(fsx);
  const asked = readAsked(fsx).events;
  const waiting = loreInboxItems(fsx);
  return loreRead(fsx)
    .filter((e) => {
      if (!e.on || e.kind !== "event" || !e.event || e.event.after) return false;
      if (loreEventState(e, now) !== "over" || now - e.event.until > AFTER_WINDOW_MS) return false;
      if (dec.done[afterId(e.id)] || waiting.some((w) => w.after && w.replaces === e.id)) return false;
      const a = asked[e.id];
      return !(isObj(a) && typeof a.at === "number" && (a.done === true || now - a.at < AFTER_RETRY_MS));
    })
    .sort((x, y) => x.event.until - y.event.until);
}

/** The request for one event's line. */
export function afterRequest(fsx, e, now) {
  const s = readJson(fsx, "settings.json", null);
  const off = isObj(s) && typeof s.tzOffset === "number" && Number.isFinite(s.tzOffset) && Math.abs(s.tzOffset) <= 840 ? s.tzOffset : 0;
  const day = (ms) => new Date(ms - off * 60000).toISOString().slice(0, 10);
  const model = loreModel(fsx);
  return {
    ...(model ? { model } : {}),
    systemPrompt:
      "You keep the lore book of a small fictional town. An event in the story is over. Write ONE line that says what happened, as a plain statement in the past tense, in the third person, at most 200 characters, in the language of the entry. " +
      "Use only what the entry says; if it does not tell how the event ended, say what it was and that it is over. Do not add names, numbers or outcomes that are not in the entry. No title, no quotation marks, no explanation: only the line.",
    messages: [{ role: "user", content: "Event: " + e.title + "\nIt ran from " + day(e.event.from) + " to " + day(e.event.until) + ".\nThe entry:\n" + e.text }],
    presetParams: { temperature: 0.3, max_tokens: roomy(300) },
  };
}

/** A model's answer for key "la:<entry id>": the first line of text, or null. */
export function afterLine(result) {
  const r = isObj(result) ? result : {};
  if (r.error || typeof r.text !== "string") return null;
  const t = r.text.replace(/<think(?:ing)?>[\s\S]*?(?:<\/think(?:ing)?>|$)/gi, "");
  const first = t.split("\n").map((x) => x.trim()).find(Boolean) || "";
  const trim = (x) => x.replace(/^["'«»“”\s]+|["'«»“”\s]+$/g, "");
  const line = plain(trim(trim(first).replace(/^(?:what happened|after)\s*:\s*/i, "")), 200);
  return line || null;
}

function fileAfter(fsx, key, result, now) {
  const id = key.slice(3);
  const a = readAsked(fsx);
  const e = ID.test(id) ? loreRead(fsx).find((x) => x.id === id) : null;
  if (!e || !e.event || e.event.after) return;
  const line = afterLine(result);
  if (!line) return; // a failure: `asked` holds the time, the next try is in 6 hours
  loreFileSuggestions(fsx, "lore", id, [{ book: e.book, title: e.title, text: line, kind: "other", replaces: e.id, after: true }], [e.book], now);
  a.events[id] = { at: now, done: true };
  fsx.write("lore/asked.json", JSON.stringify(a));
}

export function onTick(_ctx, host) {
  const fsx = host && host.fs ? host.fs : null;
  if (!fsx || !host.llm) return;
  const now = Date.now();
  const results = host.llm.results || {};
  const keys = Object.keys(results).filter((k) => k.startsWith("la:"));
  if (keys.length) {
    for (const k of keys) fileAfter(fsx, k, results[k], now);
    return;
  }
  if (!loreSuggestOn(fsx)) return;
  const a = readAsked(fsx);
  if (now - a.last < AFTER_GAP_MS) return;
  const e = afterCandidates(fsx, now)[0];
  if (!e) return;
  // marked before the call, so a tick that comes while the model thinks asks nothing more
  const live = new Set(loreRead(fsx).map((x) => x.id));
  const events = {};
  for (const k of Object.keys(a.events)) if (live.has(k)) events[k] = a.events[k];
  events[e.id] = { at: now, done: false };
  fsx.write("lore/asked.json", JSON.stringify({ last: now, events }));
  host.llm.request("la:" + e.id, afterRequest(fsx, e, now));
}

// ---------- routes ----------

function saveRoute(fsx, b, now, by) {
  const set = loreSettings(fsx);
  const all = loreRead(fsx);
  const asked = typeof b.id === "string" ? b.id : "";
  const old = asked ? all.find((e) => e.id === asked) : null;
  if (asked && !old && !ID.test(asked)) return ok({ error: "bad id" }, 400);
  const book = b.book === "world" ? "world" : typeof b.book === "string" ? b.book : "";
  if (!book) return ok({ error: "pick a book: the world or a character" }, 400);
  if (book !== "world" && !hasProfile(fsx, book)) return ok({ error: "no such character" }, 404);
  if (!plain(str(b.title), 60)) return ok({ error: "an entry needs a title" }, 400);
  if (!plain(str(b.text), set.entry)) return ok({ error: "an entry needs a text" }, 400);
  if (!old && all.length >= LORE_MAX) return ok({ error: "the most entries is " + LORE_MAX }, 409);
  const id = old ? old.id : asked || "lo-" + now.toString(36) + "-" + rid();
  // `by` is the writer's: the user's edit of an entry a model proposed keeps its mark; an accepted suggestion is the model's (`by` given)
  const e = cleanLoreEntry({ ...b, id, book, by: by || (old ? old.by : "you"), at: now }, set.entry);
  if (!e) return ok({ error: "that is not an entry" }, 400);
  // the state an event shows is the clock's unless the user fixed it
  if (e.event && !e.event.manual) e.event.state = loreEventState(e, now);
  writeAll(fsx, old ? all.map((x) => (x.id === old.id ? e : x)) : [...all, e]);
  return ok({ ok: true, entry: e });
}

/** The user's decision on a suggestion: kept in lore/decisions.json (the sources never see their files change). A rejected title is remembered. */
function decide(fsx, id, how, key) {
  const d = loreDecisions(fsx);
  d.done[id] = how;
  const ids = Object.keys(d.done);
  for (const k of ids.slice(0, Math.max(0, ids.length - LORE_DONE_MAX))) delete d.done[k];
  if (how === "rejected" && key && !d.rejected.includes(key)) d.rejected.push(key);
  fsx.write("lore/decisions.json", JSON.stringify({ done: d.done, rejected: d.rejected.slice(-LORE_REJECTED_MAX) }));
}

/** Accepting a suggestion makes (or, when it names an entry of the same book, rewrites) an entry marked `by: "model"`. `entry` may carry the user's edits; a character's suggestion may be moved to the world book, never to another character. */
function acceptRoute(fsx, b, now) {
  const id = typeof b.id === "string" ? b.id : "";
  const item = loreInboxItems(fsx).find((x) => x.id === id);
  if (!item) return ok({ error: "no such suggestion" }, 404);
  const o = isObj(b.entry) ? b.entry : {};
  // the line "what happened" for an event that is over: it fills the event's `after` and changes nothing else (the user may edit the line)
  if (item.after) {
    const ev = loreRead(fsx).find((e) => e.id === item.replaces && e.book === item.book && e.kind === "event" && e.event);
    if (!ev) return ok({ error: "the event is gone" }, 404);
    const line = plain(typeof o.text === "string" ? o.text : item.text, 200);
    if (!line) return ok({ error: "the line is empty" }, 400);
    const done = saveRoute(fsx, { ...ev, event: { ...ev.event, after: line } }, now, "");
    if (done.status >= 400) return done;
    decide(fsx, id, "accepted", "");
    return ok({ ok: true, entry: done.json.entry });
  }
  const book = o.book === "world" ? "world" : item.book;
  const target = item.replaces ? loreRead(fsx).find((e) => e.id === item.replaces && e.book === book) : null;
  const body = {
    ...(target || {}),
    book,
    title: typeof o.title === "string" ? o.title : item.title,
    text: typeof o.text === "string" ? o.text : item.text,
    kind: typeof o.kind === "string" ? o.kind : item.kind,
    keys: Array.isArray(o.keys) ? o.keys : item.keys,
  };
  for (const k of ["always", "on", "private", "place", "district"]) if (k in o) body[k] = o[k];
  if (!target) delete body.id;
  const res = saveRoute(fsx, body, now, "model");
  if (res.status >= 400) return res;
  decide(fsx, id, "accepted", "");
  return ok({ ok: true, entry: res.json.entry });
}

export function handleRoute(req, host) {
  const path = String((req && req.path) || "").split("?")[0];
  if (path !== "/lore" && !path.startsWith("/lore/")) return null;
  const fsx = host.fs;
  const now = Date.now();
  const b = isObj(req.body) ? req.body : {};
  const q = isObj(req.query) ? req.query : {};
  if (path === "/lore" && req.method === "GET") {
    const book = typeof q.book === "string" ? q.book : "";
    const place = typeof q.place === "string" ? q.place : "";
    const district = typeof q.district === "string" ? q.district : "";
    const entries = loreRead(fsx).filter((e) => (!book || e.book === book) && (!place || e.place.includes(place)) && (!district || e.district.includes(district)));
    // the events a runner logged are shown with the plain list only (read only, not counted in the 300)
    const plain_ = !book && !place && !district;
    return ok({ entries, max: LORE_MAX, settings: loreSettings(fsx), ...(plain_ ? { logged: loreLogEntries(fsx).map((e) => ({ ...e, state: loreEventState(e, now) })) } : {}) });
  }
  if (path === "/lore/settings" && req.method === "GET") return ok({ settings: loreSettings(fsx), limits: LORE_LIMITS });
  if (path === "/lore/inbox" && req.method === "GET") {
    const all = loreRead(fsx);
    const items = loreInboxItems(fsx).map((x) => ({ ...x, replacesTitle: x.replaces ? (all.find((e) => e.id === x.replaces) || { title: "" }).title : "" }));
    return ok({ items, max: LORE_INBOX_MAX, settings: loreSettings(fsx) });
  }
  if (path === "/lore/inbox/accept" && req.method === "POST") return acceptRoute(fsx, b, now);
  if (path === "/lore/inbox/reject" && req.method === "POST") {
    const item = loreInboxItems(fsx).find((x) => x.id === b.id);
    if (!item) return ok({ error: "no such suggestion" }, 404);
    decide(fsx, item.id, "rejected", loreSuggestKey(item.book, item.title, item.after));
    return ok({ ok: true });
  }
  if (path === "/lore/entry" && req.method === "POST") return saveRoute(fsx, b, now, "");
  if (path === "/lore/entry/remove" && req.method === "POST") {
    const id = typeof b.id === "string" ? b.id : "";
    const all = loreRead(fsx);
    if (!ID.test(id) || !all.some((e) => e.id === id)) return ok({ error: "no such entry" }, 404);
    writeAll(fsx, all.filter((e) => e.id !== id));
    return ok({ ok: true });
  }
  return ok({ error: "not found" }, 404);
}
