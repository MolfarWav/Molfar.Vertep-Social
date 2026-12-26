/**
 * Social world events (local work, branch `city`; design in docs/CITY-UI-DECISIONS.md, "Lorebooks", "Events"). The runner that the Lore plugin's
 * event reader waits for: it starts events and writes what happened to `worldevents/log.json`. No model call: the user writes the rules and the
 * words, the runner only decides *when* (a seeded roll, so a restart or a second device draws the same day).
 *
 * Data (this plugin is the only writer of worldevents/*):
 *   worldevents/rules.json {rules: [{id, title (60), text (600), on, chance (1 to 100, percent a day), from (0 to 23, hour), to (1 to 24, hour, after from),
 *                           place ("" or a place id), district ("" or a district id), witnesses [profile ids] (8; empty = everyone), at}]} (at most 20)
 *   worldevents/log.json   {events: [{id, title, text, at, place?, district?, witnesses?, rule, manual?}]} (the newest 100) -- the format the Lore plugin
 *                           reads (`loreLogEntries`); `rule` and `manual` are only for this plugin.
 *
 * A day (`dayOf`, the local day by `settings.tzOffset`, else the engine's): for every rule that is on, `hash01(rule|day|roll)` below `chance` means the
 * event happens today, at the hour `from + hash01(rule|day|time) * (to - from)`. It is written when that time has come (a late tick writes it with the
 * time it was meant for). Nothing is written for a time before the rule was saved (a rule made at 15:00 does not log a 10:00 event), and one event per
 * rule and day (the event id is `<rule>-<yyyymmdd>`). While Settings > Lore is off the runner writes nothing. "Happen now" (`POST /worldevents/fire`) writes
 * an event at once, whatever the dice said, and does not use up the day's roll (id `<rule>-m<time>`).
 *
 * Routes (relative to /v1/apps/social):
 *   GET  /worldevents                     {rules, log (the newest 30), max: {rules, log}}
 *   POST /worldevents/rule {id?, title, text, chance?, from?, to?, place?, district?, witnesses?, on?}   makes or replaces a rule; {ok, rule}
 *   POST /worldevents/rule/remove {id}    deletes a rule (what it logged stays)
 *   POST /worldevents/fire {id}           the rule's event happens now; {ok, event}
 *   POST /worldevents/log/remove {id}     deletes one logged event
 * Permissions: routes, fs, schedule.
 */

const ID = /^[A-Za-z0-9_-]{1,60}$/;
const RULES_MAX = 20;
const LOG_MAX = 100;
const TEXT_MAX = 600;

const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v) => (typeof v === "string" ? v.trim() : "");
const ok = (json, status) => ({ status: status || 200, json });
const rid = () => Math.floor(Math.random() * 1e9).toString(36);
const cut = (s, n) => {
  if (s.length <= n) return s;
  let out = s.slice(0, n);
  const last = out.charCodeAt(out.length - 1);
  if (last >= 0xd800 && last <= 0xdbff) out = out.slice(0, -1);
  return out.replace(/[\u200d\ufe0f]+$/, "");
};
const plain = (v, n) => cut(Array.from(String(typeof v === "string" ? v : ""), (ch) => (ch.charCodeAt(0) < 32 && ch !== "\n" ? " " : ch)).join("").replace(/<[^>]*>/g, " ").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim(), n);
const readJson = (fsx, path, dflt) => {
  try {
    return JSON.parse(fsx.read(path));
  } catch {
    return dflt;
  }
};
const int = (v, lo, hi, dflt) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : dflt);

/** A number from 0 up to 1 that depends only on the text (FNV-1a). */
export function hash01(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

/** The local day of `now`: its key "yyyymmdd", the day's first moment in ms, and the offset used (minutes, as `getTimezoneOffset` gives it). */
export function dayOf(fsx, now) {
  const s = readJson(fsx, "settings.json", null);
  const off = isObj(s) && typeof s.tzOffset === "number" && Number.isFinite(s.tzOffset) && Math.abs(s.tzOffset) <= 840 ? s.tzOffset : new Date(now).getTimezoneOffset();
  const local = now - off * 60000;
  const start = Math.floor(local / 86400000) * 86400000 + off * 60000;
  return { key: new Date(local).toISOString().slice(0, 10).replace(/-/g, ""), start, off };
}

/** One rule as stored: every field checked again. null when it is not a rule. */
export function cleanRule(raw, profileIds) {
  const r = isObj(raw) ? raw : {};
  const id = typeof r.id === "string" && ID.test(r.id) && r.id.length <= 40 ? r.id : "";
  const title = plain(str(r.title), 60);
  const text = plain(str(r.text), TEXT_MAX);
  if (!id || !title || !text) return null;
  const from = int(r.from, 0, 23, 0);
  const to = int(r.to, from + 1, 24, 24);
  const ids = Array.isArray(profileIds) ? profileIds : null;
  const witnesses = Array.isArray(r.witnesses) ? [...new Set(r.witnesses.filter((x) => typeof x === "string" && ID.test(x) && (!ids || ids.includes(x))))].slice(0, 8) : [];
  return {
    id,
    title,
    text,
    on: r.on !== false,
    chance: int(r.chance, 1, 100, 10),
    from,
    to,
    place: typeof r.place === "string" && ID.test(r.place) ? r.place : "",
    district: typeof r.district === "string" && ID.test(r.district) ? r.district : "",
    witnesses,
    at: typeof r.at === "number" && Number.isFinite(r.at) ? r.at : 0,
  };
}

const profileIds = (fsx) => {
  try {
    return fsx.list("profiles").filter((n) => String(n).endsWith(".json")).map((n) => String(n).slice(0, -5)).filter((n) => ID.test(n));
  } catch {
    return [];
  }
};

export function readRules(fsx) {
  const raw = readJson(fsx, "worldevents/rules.json", null);
  const list = isObj(raw) && Array.isArray(raw.rules) ? raw.rules : [];
  const seen = new Set();
  const out = [];
  for (const x of list) {
    const r = cleanRule(x, null);
    if (r && !seen.has(r.id)) {
      seen.add(r.id);
      out.push(r);
    }
  }
  return out.slice(0, RULES_MAX);
}
const writeRules = (fsx, rules) => fsx.write("worldevents/rules.json", JSON.stringify({ rules }));

export function readLog(fsx) {
  const raw = readJson(fsx, "worldevents/log.json", null);
  const list = isObj(raw) && Array.isArray(raw.events) ? raw.events : [];
  return list.filter((e) => isObj(e) && typeof e.id === "string" && ID.test("ev-" + e.id) && typeof e.at === "number" && Number.isFinite(e.at)).slice(-LOG_MAX);
}
const writeLog = (fsx, events) => fsx.write("worldevents/log.json", JSON.stringify({ events: events.slice(-LOG_MAX) }));

const eventOf = (rule, id, at, manual) => ({
  id,
  title: rule.title,
  text: rule.text,
  at,
  ...(rule.place ? { place: rule.place } : {}),
  ...(rule.district ? { district: rule.district } : {}),
  ...(rule.witnesses.length ? { witnesses: rule.witnesses } : {}),
  rule: rule.id,
  ...(manual ? { manual: true } : {}),
});

/** When a rule's event happens on the day (ms), or 0 when the dice say not today. */
export function plannedAt(rule, day) {
  if (hash01(rule.id + "|" + day.key + "|roll") * 100 >= rule.chance) return 0;
  return day.start + Math.round((rule.from + hash01(rule.id + "|" + day.key + "|time") * (rule.to - rule.from)) * 3600000);
}

/** The events that are due now and not written yet: one per rule and day. */
export function dueEvents(fsx, now) {
  const day = dayOf(fsx, now);
  const have = new Set(readLog(fsx).map((e) => e.id));
  const out = [];
  for (const rule of readRules(fsx)) {
    if (!rule.on) continue;
    const at = plannedAt(rule, day);
    const id = rule.id + "-" + day.key;
    if (!at || at > now || at < rule.at || have.has(id)) continue;
    out.push(eventOf(rule, id, at, false));
  }
  return out;
}

const loreOn = (fsx) => {
  const s = readJson(fsx, "settings.json", null);
  return !(isObj(s) && isObj(s.lore) && s.lore.on === false);
};

export function onTick(_ctx, host) {
  const fsx = host && host.fs ? host.fs : null;
  if (!fsx || !loreOn(fsx)) return;
  const due = dueEvents(fsx, Date.now());
  if (due.length) writeLog(fsx, [...readLog(fsx), ...due]);
}

export function handleRoute(req, host) {
  const path = String((req && req.path) || "").split("?")[0];
  if (path !== "/worldevents" && !path.startsWith("/worldevents/")) return null;
  const fsx = host.fs;
  const now = Date.now();
  const b = isObj(req.body) ? req.body : {};
  const max = { rules: RULES_MAX, log: LOG_MAX };
  if (path === "/worldevents" && req.method === "GET") return ok({ rules: readRules(fsx), log: readLog(fsx).slice(-30).reverse(), max });
  if (path === "/worldevents/rule" && req.method === "POST") {
    const rules = readRules(fsx);
    const old = typeof b.id === "string" ? rules.find((r) => r.id === b.id) : null;
    if (typeof b.id === "string" && b.id && !old) return ok({ error: "no such rule" }, 404);
    if (!old && rules.length >= RULES_MAX) return ok({ error: "too many rules" }, 409);
    const rule = cleanRule({ ...b, id: old ? old.id : "we-" + rid(), at: now }, profileIds(fsx));
    if (!rule) return ok({ error: "a rule needs a title and a text" }, 400);
    writeRules(fsx, old ? rules.map((r) => (r.id === rule.id ? rule : r)) : [...rules, rule]);
    return ok({ ok: true, rule });
  }
  if (path === "/worldevents/rule/remove" && req.method === "POST") {
    const rules = readRules(fsx);
    if (!rules.some((r) => r.id === b.id)) return ok({ error: "no such rule" }, 404);
    writeRules(fsx, rules.filter((r) => r.id !== b.id));
    return ok({ ok: true });
  }
  if (path === "/worldevents/fire" && req.method === "POST") {
    const rule = readRules(fsx).find((r) => r.id === b.id);
    if (!rule) return ok({ error: "no such rule" }, 404);
    const event = eventOf(rule, rule.id + "-m" + now.toString(36), now, true);
    writeLog(fsx, [...readLog(fsx), event]);
    return ok({ ok: true, event });
  }
  if (path === "/worldevents/log/remove" && req.method === "POST") {
    const log = readLog(fsx);
    if (!log.some((e) => e.id === b.id)) return ok({ error: "no such event" }, 404);
    writeLog(fsx, log.filter((e) => e.id !== b.id));
    return ok({ ok: true });
  }
  return null;
}
