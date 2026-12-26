/**
 * Social crossings: a gentle way to meet the characters. Not a stack of photos to swipe: one card a day per mode, a portrait on the
 * place where the character is now, a line about them and three tags. The user answers "interested" or "not mine"; when a character feels
 * the same (by rules, below) it becomes a "crossing": the two of them show in the list, and the user may write first. No model call.
 *
 * Modes: "friends" (anyone), "hobbies" (characters with interests), "dating" (only a character with `adult === true`, and not at the
 * tone "none" of Settings > Community). Romance stays a hard rule of the app: `adult` on the character.
 *
 * Data (this plugin is the only writer of crossings/*): crossings/state.json {<persona key>: {liked: {<id>: {at, mode}}, passed: {<id>: at},
 * mutual: {<id>: {at, mode, day}}, likes: [words], done: {"<local day>#<mode>": <id>}}}, the persona key is the active persona of Your profile ("you" with none).
 * It reads profiles/<id>.json, life/people/<id>.json (the level and the feeling toward the persona, `u:<persona>`), city/now.json and
 * city/places.json (where the character is), settings.json (`community.tone`, `tzOffset`) and you.json (the active persona). Read only.
 *
 * A card (`pickCard`): the eligible characters of the mode (not met in a crossing yet, not passed in the last 7 days, not already answered
 * with "interested", not waiting in the list) are put in the order of a hash of the day, the mode, the persona and the character: the first one
 * is the day's card, the same all day. After an answer there is no card until the next local day.
 * "Waiting" (`incoming`): a character that already feels warmly (feeling 3 or more, or the level friend or higher) toward the persona may like
 * the user first: at most two a day, by the same hash. Answering "interested" to one is always a crossing.
 * The coin (`mutualChance`): a card answered "interested" becomes a crossing with the chance 0.35, +0.2 at pen friend or higher, +0.15 at a feeling of 3 or
 * more, -0.25 at -3 or less (0.08 to 0.9); the draw is a hash of the pair and the day, so a refresh gives the same answer. "Not mine" hides the character for 7 days.
 *
 * Your card: `likes`, up to 5 short words about what you like (per persona, `crossings/state.json` -> `<persona key>.likes`). A card shows
 * the words it shares with the character's interests (`shared`), and each shared word adds 0.08 to the coin (at most 0.2). Nothing else reads it.
 * Each level of the user's talking skill (the City's resident file, read only) adds 0.03 too; the whole chance stays at 0.9 or under.
 *
 * Routes (relative to /v1/apps/social):
 *   POST /crossings/likes {likes: [words]}   your card (replaces the list)
 *   GET  /crossings?mode=friends|hobbies|dating  {mode, persona, modes: [{id, on, waiting}], tone, card: {...}|null, doneToday, list: [...]}
 *   POST /crossings/act {mode, id, act: "like" | "pass"}   {ok, mutual}
 * Permissions: routes, fs.
 */

const ID = /^[A-Za-z0-9_-]{1,60}$/;
const ASSET = /^\/v1\/assets\/[A-Za-z0-9_-]{1,80}$/;
const MODES = ["friends", "hobbies", "dating"];
const LEVELS = ["stranger", "slight", "acquaintance", "penfriend", "friend", "close", "confidant"];
const FILE = "crossings/state.json";
const PASS_MS = 7 * 24 * 3600 * 1000;
const WAITING_MAX = 2;
const LIST_MAX = 30;

const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v) => (typeof v === "string" ? v.trim() : "");
const ok = (json, status) => ({ status: status || 200, json });
const cut = (s, n) => {
  if (s.length <= n) return s;
  let out = s.slice(0, n);
  const last = out.charCodeAt(out.length - 1);
  if (last >= 0xd800 && last <= 0xdbff) out = out.slice(0, -1);
  return out.replace(/[\u200d\ufe0f]+$/, "");
};
const oneLine = (v, n) => cut(Array.from(String(typeof v === "string" ? v : ""), (ch) => (ch.charCodeAt(0) < 32 ? " " : ch)).join("").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(), n);
const readJson = (fsx, path, dflt) => {
  try {
    return JSON.parse(fsx.read(path));
  } catch {
    return dflt;
  }
};

/** A number from 0 up to 1 that depends only on the text (FNV-1a): the same pair on the same day always draws the same. */
export function hash01(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

const STATUSES = ["online", "away", "dnd", "na", "off"];
// <clock-shared>
// One city clock: the pure time functions every plugin uses. Identical in chatter, city, clubs, crossings, forum, journal,
// life, messenger, scenes and stories, pinned by test/city-clock.test.ts: change every copy. `tz` is the user's offset as the browser
// reports it (minutes, UTC minus local: -120 for UTC+2), stored by the page in settings.json `tzOffset`; the sandbox cannot
// be trusted to know the machine's zone, so null falls back to the sandbox's own offset.
const offsetOf = (now, tz) => (Number.isFinite(tz) ? tz : new Date(now).getTimezoneOffset());
const localOf = (now, tz) => new Date(now - offsetOf(now, tz) * 60000);

/** The user's calendar day as YYYY-MM-DD. */
export function localDay(now, tz) {
  return localOf(now, tz).toISOString().slice(0, 10);
}

/** Minutes since local midnight, in the user's time. */
export function minutesOfDay(now, tz) {
  const local = localOf(now, tz);
  return local.getUTCHours() * 60 + local.getUTCMinutes();
}

/** The 3-hour band (0..7), the weekday (0 = Monday), the day, the band id "<day>#<band>" and the minute of the day of `now`, in the user's time. */
export function bandNow(now, tz) {
  const local = localOf(now, tz);
  const band = Math.floor(local.getUTCHours() / 3);
  const day = local.toISOString().slice(0, 10);
  return { band, weekday: (local.getUTCDay() + 6) % 7, day, id: day + "#" + band, minute: local.getUTCHours() * 60 + local.getUTCMinutes() };
}

/** Monday to Friday between 09:00 and 18:00 (bands 3, 4, 5): the hours a character may be at work. */
export const isWorkBand = (band, weekday) => weekday <= 4 && band >= 3 && band <= 5;

/** The status a profile has at `date`: schedule[band][day] (8 bands of 3 hours by 7 days from Monday), in the user's time. */
export function statusAt(schedule, date, tz) {
  const { band, weekday } = bandNow(date.getTime(), tz);
  const row = Array.isArray(schedule) ? schedule[band] : null;
  const s = Array.isArray(row) ? row[weekday] : null;
  return STATUSES.includes(s) ? s : "off";
}
// </clock-shared>

function settingsOf(fsx) {
  const s = readJson(fsx, "settings.json", null);
  return isObj(s) ? s : {};
}
/** The tone between characters the user chose (Settings > Community): "none", "warm" (the default) or "flirty". */
export function toneOf(fsx) {
  const c = isObj(settingsOf(fsx).community) ? settingsOf(fsx).community : {};
  return c.tone === "none" || c.tone === "flirty" ? c.tone : "warm";
}
function personaOf(fsx) {
  const you = readJson(fsx, "you.json", null);
  return isObj(you) && typeof you.active === "string" && ID.test(you.active) ? you.active : "";
}

function profileIds(fsx) {
  try {
    return fsx.list("profiles").map((n) => /^([A-Za-z0-9_-]{1,60})\.json$/.exec(n)).filter(Boolean).map((m) => m[1]).sort();
  } catch {
    return [];
  }
}
function readProfile(fsx, id) {
  const p = readJson(fsx, "profiles/" + id + ".json", null);
  if (!isObj(p) || !str(p.name) || p.source === "persona") return null;
  const interests = (Array.isArray(p.interests) ? p.interests : []).filter((x) => typeof x === "string" && str(x)).map((x) => oneLine(x, 30));
  return {
    id,
    name: oneLine(p.name, 80),
    hue: Number.isFinite(p.hue) ? p.hue : 200,
    picture: typeof p.picture === "string" && ASSET.test(p.picture) ? p.picture : "",
    adult: p.adult === true,
    interests,
    about: oneLine(String(p.about || "").split(/(?<=[.!?…])\s/)[0] || "", 140),
  };
}

/** What the character feels toward the persona: {lvl: index into LEVELS, feel: number}. Read from Life's list; zeros when it says nothing. */
function feelingOf(fsx, id, persona) {
  const d = readJson(fsx, "life/people/" + id + ".json", null);
  const key = persona ? "u:" + persona : "";
  for (const p of isObj(d) && Array.isArray(d.people) ? d.people : []) {
    if (isObj(p) && key && p.key === key) return { lvl: Math.max(0, LEVELS.indexOf(p.lvl)), feel: Number.isFinite(p.feel) ? p.feel : 0 };
  }
  return { lvl: 0, feel: 0 };
}

/** Where the character is now: {id, name, by, picture?} of the place, or null at home. */
function placeOf(fsx, id, nowMs, tz) {
  const now = readJson(fsx, "city/now.json", null);
  const band = bandNow(nowMs, tz).id;
  // a file of another band says nothing about now
  const at = isObj(now) && now.id === band && isObj(now.where) ? now.where[id] : "";
  if (typeof at !== "string" || !at || at === "home") return null;
  const town = readJson(fsx, "city/places.json", null);
  const p = isObj(town) && Array.isArray(town.places) ? town.places.find((x) => isObj(x) && x.id === at) : null;
  const asset = (v) => (typeof v === "string" && ASSET.test(v) ? v : "");
  const pic = asset(p && p.background) || asset(p && p.picture);
  const eve = asset(p && p.backgroundEvening);
  const night = asset(p && p.backgroundNight);
  return p ? { id: at, name: oneLine(p.name, 40), by: p.by === "you" ? "you" : "stock", ...(pic ? { picture: pic } : {}), ...(eve ? { pictureEvening: eve } : {}), ...(night ? { pictureNight: night } : {}) } : null;
}

// ---------- state ----------

function readState(fsx) {
  const d = readJson(fsx, FILE, null);
  return isObj(d) ? d : {};
}
function mineOf(state, persona) {
  const m = isObj(state[persona || "you"]) ? state[persona || "you"] : {};
  return {
    liked: isObj(m.liked) ? m.liked : {},
    passed: isObj(m.passed) ? m.passed : {},
    mutual: isObj(m.mutual) ? m.mutual : {},
    done: isObj(m.done) ? m.done : {},
    likes: cleanLikes(m.likes),
  };
}

/** May this character show in this mode? */
export function eligible(profile, mode, tone) {
  if (mode === "dating") return profile.adult && tone !== "none";
  if (mode === "hobbies") return profile.interests.length > 0;
  return true;
}

/** The words of the user's card: at most 5, lower-case, one line, 24 characters each, no repeats. */
export function cleanLikes(v) {
  const list = Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : [];
  const out = [];
  for (const x of list) {
    const w = oneLine(x, 24).toLowerCase().replace(/^#+/, "");
    if (w && !out.includes(w)) out.push(w);
    if (out.length >= 5) break;
  }
  return out;
}

/** The interests of a character that are also on the user's card. */
export const sharedWith = (interests, likes) => interests.filter((i) => likes.includes(i.toLowerCase()));

/** The level of the user's talking skill (the City's resident file, read only; the City's `levelOf`, pinned by a test). */
export function talkLevel(fsx, persona) {
  const r = persona ? readJson(fsx, "city/residents/u-" + persona + ".json", null) : null;
  const xp = isObj(r) && isObj(r.skills) && Number.isInteger(r.skills.talk) ? r.skills.talk : 0;
  let n = 0;
  while (n < 10 && xp >= (5 * (n + 1) * (n + 2)) / 2) n++;
  return n;
}
export function mutualChance(f, shared = 0, talk = 0) {
  let p = 0.35 + Math.min(0.2, 0.08 * shared) + 0.03 * talk;
  if (f.lvl >= LEVELS.indexOf("penfriend")) p += 0.2;
  if (f.feel >= 3) p += 0.15;
  if (f.feel <= -3) p -= 0.25;
  return Math.min(0.9, Math.max(0.08, p));
}

function candidates(fsx, mode, persona, mine, now, tz) {
  const tone = toneOf(fsx);
  const out = [];
  for (const id of profileIds(fsx)) {
    const p = readProfile(fsx, id);
    if (!p || !eligible(p, mode, tone)) continue;
    if (mine.mutual[id] || mine.liked[id]) continue;
    const passed = Number(mine.passed[id]);
    if (Number.isFinite(passed) && now - passed < PASS_MS) continue;
    out.push(p);
  }
  return out;
}

/** The characters that already feel warmly and would like the user first, today. */
export function incoming(fsx, mode, persona, mine, now, tz) {
  const day = localDay(now, tz);
  const out = [];
  for (const p of candidates(fsx, mode, persona, mine, now, tz)) {
    const f = feelingOf(fsx, p.id, persona);
    const warm = f.feel >= 3 || f.lvl >= LEVELS.indexOf("friend");
    if (warm && hash01([day, persona, p.id, mode, "in"].join("|")) < 0.3) out.push(p);
  }
  return out.sort((a, b) => hash01(day + a.id) - hash01(day + b.id)).slice(0, WAITING_MAX);
}

export function pickCard(fsx, mode, persona, mine, now, tz) {
  const day = localDay(now, tz);
  if (mine.done[day + "#" + mode]) return { card: null, doneToday: true };
  const waiting = new Set(incoming(fsx, mode, persona, mine, now, tz).map((p) => p.id));
  const list = candidates(fsx, mode, persona, mine, now, tz).filter((p) => !waiting.has(p.id));
  list.sort((a, b) => hash01([day, mode, persona, a.id].join("|")) - hash01([day, mode, persona, b.id].join("|")));
  return { card: list[0] || null, doneToday: false };
}

const cardOf = (fsx, p, now, tz, likes) => ({ id: p.id, name: p.name, hue: p.hue, picture: p.picture, tags: p.interests.slice(0, 3), about: p.about, shared: sharedWith(p.interests, likes).slice(0, 3), place: placeOf(fsx, p.id, now, tz) });

export function crossingsView(fsx, mode, now) {
  const tz = settingsOf(fsx).tzOffset;
  const persona = personaOf(fsx);
  const m = MODES.includes(mode) ? mode : "friends";
  const state = readState(fsx);
  const mine = mineOf(state, persona);
  const tone = toneOf(fsx);
  const { card, doneToday } = pickCard(fsx, m, persona, mine, now, tz);
  const day = localDay(now, tz);
  const list = [];
  for (const [id, x] of Object.entries(mine.mutual)) {
    const p = readProfile(fsx, id);
    if (!p || !isObj(x)) continue;
    list.push({ id, name: p.name, hue: p.hue, picture: p.picture, kind: "mutual", mode: MODES.includes(x.mode) ? x.mode : "friends", at: Number(x.at) || 0, today: x.day === day, tags: p.interests.slice(0, 2), place: placeOf(fsx, id, now, tz) });
  }
  list.sort((a, b) => b.at - a.at);
  const waiting = incoming(fsx, m, persona, mine, now, tz).map((p) => ({ id: p.id, name: p.name, hue: p.hue, picture: p.picture, kind: "waiting", mode: m, at: now, today: true, tags: p.interests.slice(0, 2), place: placeOf(fsx, p.id, now, tz) }));
  return {
    mode: m,
    persona,
    tone,
    modes: MODES.map((id) => ({ id, on: id !== "dating" || tone !== "none", waiting: incoming(fsx, id, persona, mine, now, tz).length })),
    likes: mine.likes,
    card: card ? cardOf(fsx, card, now, tz, mine.likes) : null,
    doneToday,
    list: [...waiting, ...list].slice(0, LIST_MAX),
  };
}

function actRoute(fsx, b, now) {
  const mode = MODES.includes(b.mode) ? b.mode : "";
  const id = typeof b.id === "string" && ID.test(b.id) ? b.id : "";
  if (!mode || !id) return ok({ error: "a mode and a character are needed" }, 400);
  if (b.act !== "like" && b.act !== "pass") return ok({ error: "the answer is like or pass" }, 400);
  const tz = settingsOf(fsx).tzOffset;
  const persona = personaOf(fsx);
  const tone = toneOf(fsx);
  const p = readProfile(fsx, id);
  if (!p) return ok({ error: "no such character" }, 404);
  if (!eligible(p, mode, tone)) return ok({ error: mode === "dating" ? "dating shows adult characters only, and not at the tone none" : "this character is not for this mode" }, 409);
  const state = readState(fsx);
  const mine = mineOf(state, persona);
  const day = localDay(now, tz);
  const waiting = incoming(fsx, mode, persona, mine, now, tz).some((x) => x.id === id);
  const card = pickCard(fsx, mode, persona, mine, now, tz).card;
  if (!waiting && !(card && card.id === id)) return ok({ error: "this is not today's card" }, 409);
  let mutual = false;
  if (b.act === "pass") {
    mine.passed[id] = now;
  } else {
    mutual = waiting || hash01([day, persona, id, mode, "x"].join("|")) < mutualChance(feelingOf(fsx, id, persona), sharedWith(p.interests, mine.likes).length, talkLevel(fsx, persona));
    if (mutual) mine.mutual[id] = { at: now, mode, day };
    else mine.liked[id] = { at: now, mode };
  }
  if (!waiting) mine.done[day + "#" + mode] = id;
  // old days are not needed
  for (const k of Object.keys(mine.done)) if (!k.startsWith(day)) delete mine.done[k];
  state[persona || "you"] = mine;
  fsx.write(FILE, JSON.stringify(state));
  return ok({ ok: true, mutual });
}

export function handleRoute(req, host) {
  const path = String((req && req.path) || "").split("?")[0];
  if (path !== "/crossings" && !path.startsWith("/crossings/")) return null;
  if (path === "/crossings" && req.method === "GET") {
    const mode = isObj(req.query) && typeof req.query.mode === "string" ? req.query.mode : "friends";
    return ok(crossingsView(host.fs, mode, Date.now()));
  }
  if (path === "/crossings/likes" && req.method === "POST") {
    const persona = personaOf(host.fs);
    const state = readState(host.fs);
    const mine = mineOf(state, persona);
    mine.likes = cleanLikes(isObj(req.body) ? req.body.likes : []);
    state[persona || "you"] = mine;
    host.fs.write(FILE, JSON.stringify(state));
    return ok({ ok: true, likes: mine.likes });
  }
  if (path === "/crossings/act" && req.method === "POST") return actRoute(host.fs, isObj(req.body) ? req.body : {}, Date.now());
  return ok({ error: "not found" }, 404);
}
