/**
 * Festivals and the calendar (docs/FESTIVALS.md): now and then the town has an evening for everybody. A fair, a concert, a birthday, or a party at
 * the user's flat. It stands in the calendar days before; code decides who goes and with whom; that evening (18:00 to 21:00) they are really there,
 * the city plugin reads it (`festNow`). No model call here: what people say to each other at a fair is a meeting (the meetings plugin), and the user
 * walks in as into any place. Staying away costs nothing.
 *
 * Data (this plugin is the only writer): festivals.json
 *   {items: [Event] (40, oldest first)}
 *   Event {id, kind: "fair"|"concert"|"birthday"|"party", by: "town"|"you"|"birthday", place, name (of the place), slot (ms, 18:00 of its day), at,
 *          host: a profile id (a birthday) or "", persona: whose party it is or "", state: "ahead"|"held"|"off", drawn: ms (0 = nobody was asked yet),
 *          checked?: true (looked at once more, right before it), done?,
 *          people: [{id, answer: "yes"|"no"|"waiting", why: "host"|"interest"|"friend"|"mood"|"fancy"|"busy"|"cold"|"stranger"|"stay", with?: who they come with}]}
 * One evening has one event. A birthday is `profile.birthday` ("MM-DD", the profiles plugin); the days themselves are not stored here.
 *
 * Routes (relative to /v1/apps/social):
 *   GET  /calendar                                View (see `calendarView`)
 *   POST /festivals/new {kind: "fair"|"concert"|"party", day: "YYYY-MM-DD", place, people?: [profile ids]}   an evening of the user's own -> View
 *   POST /festivals/off {id}                      an evening that has not begun is cancelled -> View
 *
 * When: a town evening is made up to three days before its Friday or Saturday, at most one a week, fairs and concerts by turns; a birthday three
 * days before. Who goes is drawn a day before (the user's guests answer at once), once, and looked at again in the last hours: an hour promised to
 * the user in the meantime wins. The user's own evening takes the day; what stood there moves on by a day or two, or is dropped.
 */

const ID = /^[A-Za-z0-9_-]{1,60}$/;
const FILE = "festivals.json";
const HOUR_MS = 3600000;
const DAY_MS = 24 * HOUR_MS;
const BAND_MS = 3 * HOUR_MS;
const KEEP = 40;
/** The hours of an evening: the band from 18:00 to 21:00. */
const EVENING = 6;
const AHEAD_MS = 3 * DAY_MS + HOUR_MS;
const DRAW_MS = DAY_MS;
/** How far the calendar looks, and how far ahead the user may set an evening. */
const DAYS = 14;
export const GUESTS_MAX = 8;
const KINDS = ["fair", "concert", "birthday", "party"];
const WHYS = ["host", "interest", "friend", "mood", "fancy", "busy", "cold", "stranger", "stay"];
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const BORN_RE = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const STATUSES = ["online", "away", "dnd", "na", "off"];
const LEVELS = ["stranger", "slight", "acquaintance", "penfriend", "friend", "close", "confidant"];
const FAMILY = ["spouse", "parent", "child", "sibling", "relative"];
const ASSET = /^\/v1\/assets\/[A-Za-z0-9_-]{1,80}$/;

const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v) => (typeof v === "string" ? v.trim() : "");
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const ok = (json, status) => ({ status: status || 200, json });
const rid = () => Math.floor(Math.random() * 1e9).toString(36);
const cut = (s, n) => {
  if (s.length <= n) return s;
  let out = s.slice(0, n);
  const last = out.charCodeAt(out.length - 1);
  if (last >= 0xd800 && last <= 0xdbff) out = out.slice(0, -1);
  return out.replace(/[\u200d\ufe0f]+$/, "");
};
/** One line of plain text: no tags, no control characters. */
const line = (v, n) => cut(Array.from(str(v), (ch) => (ch.charCodeAt(0) < 32 ? " " : ch)).join("").replace(/<[^>]*>/g, " ").replace(/[<>]/g, " ").replace(/\s+/g, " ").trim(), n);
const readJson = (fsx, path, dflt) => {
  try {
    return JSON.parse(fsx.read(path));
  } catch {
    return dflt;
  }
};
const listOf = (fsx, dir) => {
  try {
    return fsx.list(dir).filter((n) => /^[A-Za-z0-9_.-]{1,140}\.json$/.test(n));
  } catch {
    return [];
  }
};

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

// <growth-shared>
// How a character changed (docs/GROWTH.md): a layer of changes over the profile the user wrote. The growth plugin is the only writer of
// `growth/<profile>.json`; whoever puts a character into a prompt reads the profile through `grownProfile`. Identical in every plugin
// that has it (test/growth.test.ts pins the copies).
const GROWTH_TRAITS = ["dominance", "confidence", "shyness", "patience", "curiosity"];
const GROWTH_SPECTRA = ["introvert_extrovert", "cautious_reckless", "reserved_emotional", "lawful_rebellious", "suspicious_trusting", "pessimist_optimist"];
const GROWTH_LISTS = ["habits", "interests", "wants", "fears", "soft"];
/** How they think (`inner`): what they have lived through, how they see themselves, what they do not see about themselves, how they judge. */
const GROWTH_MIND = ["lived", "self", "blind", "think"];
const GROWTH_PARTS = ["about", "coping", ...GROWTH_MIND, ...GROWTH_LISTS];

/** What a character has learned: practice points and the level they make, 0 = only tried it. */
const GROWTH_SKILL_XP = [0, 2, 8, 20, 45];
const GROWTH_SKILL_WORDS = ["has only tried it", "a beginner, still makes mistakes", "manages on their own", "good at it", "a master of it"];
const growthLevel = (xp) => GROWTH_SKILL_XP.filter((n) => xp >= n).length - 1;

/** The skills that count (a beginner or better), the best first, as one sentence for a prompt; "" with none. */
function growthSkillLine(skills) {
  const known = (Array.isArray(skills) ? skills : []).filter((s) => isObj(s) && typeof s.name === "string" && growthLevel(Number(s.xp) || 0) > 0).sort((a, b) => b.xp - a.xp).slice(0, 5);
  return known.length ? "Skills: " + known.map((s) => s.name + " (" + GROWTH_SKILL_WORDS[growthLevel(s.xp)] + ")").join("; ") + "." : "";
}

/** What the character is going for on its own (the goals plugin's file, docs/GOALS.md), as one or two sentences; "" with none, or switched off. */
function growthGoalLine(fsx, id) {
  const d = readJson(fsx, "goals/" + id + ".json", null);
  const g = isObj(d) && d.paused !== true && isObj(d.goal) && typeof d.goal.title === "string" && Array.isArray(d.goal.steps) ? d.goal : null;
  if (!g) return "";
  const s = readJson(fsx, "settings.json", null);
  if (isObj(s) && isObj(s.life) && (s.life.on === false || s.life.goals === false)) return "";
  const step = g.steps.find((x) => isObj(x) && x.state === "wait");
  const now = Date.now();
  const last = Array.isArray(g.log) ? g.log[g.log.length - 1] : null;
  const news = step && step.slot && now >= step.slot && now < step.slot + 3 * 3600000 ? " Right now, at it: " + step.text : isObj(last) ? " Last time: " + last.text + (last.ok ? " (it went well)" : " (it did not work out)") : "";
  return "Their own aim these weeks: " + g.title + "." + (news ? news.replace(/\.(?=$| \()/, "") + "." : "");
}

/** Who the character meets in the City or has lately met there (the meetings plugin's file, docs/MEETINGS.md), as one or two sentences; "" with none, or switched off. */
function growthMeetLine(fsx, id) {
  const d = readJson(fsx, "meetings.json", null);
  const mine = (isObj(d) && Array.isArray(d.items) ? d.items : []).filter((x) => isObj(x) && (x.a === id || x.b === id) && Number.isFinite(x.slot));
  if (!mine.length) return "";
  const s = readJson(fsx, "settings.json", null);
  if (isObj(s) && isObj(s.life) && (s.life.on === false || s.life.meetings === false)) return "";
  const now = Date.now();
  const BAND = 3 * 3600000;
  const other = (x) => {
    const p = readJson(fsx, "profiles/" + (x.a === id ? x.b : x.a) + ".json", null);
    return isObj(p) && typeof p.name === "string" ? p.name.replace(/[<>]/g, "").trim().slice(0, 60) : "";
  };
  const place = (x) => String(x.name || "").replace(/[<>]/g, "").slice(0, 60);
  const parts = [];
  const held = mine.filter((x) => x.state === "held" && typeof x.sum === "string" && x.sum && now - x.slot < 5 * 86400000 && x.slot <= now).sort((x, y) => y.slot - x.slot)[0];
  const next = mine.filter((x) => x.state === "ahead" && x.slot + BAND > now && x.slot - now < 86400000).sort((x, y) => x.slot - y.slot)[0];
  if (held && other(held)) {
    const h = (now - held.slot) / 3600000;
    parts.push((h < 3 ? "Right now they are with " : h < 24 ? "In the last day they met " : h < 48 ? "A day or two ago they met " : "A few days ago they met ") + other(held) + " (at: " + place(held) + "): " + held.sum.replace(/[<>]/g, "").slice(0, 200).replace(/[.\s]+$/, "") + ".");
  }
  if (next && other(next)) parts.push((next.slot <= now ? "Right now they are meeting " : "In the next hours they are to meet ") + other(next) + " (at: " + place(next) + ").");
  return parts.join(" ");
}

/**
 * The town's evenings the character goes to or stays away from (the festivals plugin's file, docs/FESTIVALS.md) and their birthday today, as one to three
 * sentences; "" with none, or switched off. The forum reads this text too, so a party at the user's home is told by the messenger alone.
 */
function growthFestLine(fsx, id) {
  const s = readJson(fsx, "settings.json", null);
  if (isObj(s) && isObj(s.life) && (s.life.on === false || s.life.festivals === false)) return "";
  const now = Date.now();
  const tz = isObj(s) && Number.isFinite(s.tzOffset) ? s.tzOffset : null;
  const dayOf = (at) => new Date(at - (tz === null ? new Date(at).getTimezoneOffset() : tz) * 60000).toISOString().slice(0, 10);
  const words = (v) => String(v || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
  const nameOf = (x) => words((readJson(fsx, "profiles/" + x + ".json", null) || {}).name);
  const parts = [];
  const born = (readJson(fsx, "profiles/" + id + ".json", null) || {}).birthday;
  const today = dayOf(now);
  if (typeof born === "string" && (born === today.slice(5) || (born === "02-29" && today.endsWith("-02-28") && !dayOf(now + 86400000).endsWith("-02-29")))) parts.push("Today is their birthday.");
  const d = readJson(fsx, "festivals.json", null);
  const mine = (isObj(d) && Array.isArray(d.items) ? d.items : []).filter((x) => isObj(x) && !x.persona && (x.state === "ahead" || x.state === "held") && Number.isFinite(x.slot) && Array.isArray(x.people) && x.people.some((p) => isObj(p) && p.id === id));
  const next = mine.filter((x) => x.slot + 3 * 3600000 > now && x.slot - now < 86400000)[0];
  const last = mine.filter((x) => x.slot + 3 * 3600000 <= now && now - x.slot < 3 * 86400000 && x.people.some((p) => p.id === id && p.answer === "yes")).pop();
  const tell = (x, where) => {
    const me = x.people.find((p) => p.id === id);
    const what = x.kind === "fair" ? "the town's fair" : x.kind === "concert" ? "a concert for the whole town" : x.host === id ? "their own birthday party" : nameOf(x.host) + "'s birthday party";
    return what + (where ? " (at: " + words(x.name) + ")" : "") + (me.with && nameOf(me.with) ? ", with " + nameOf(me.with) : "");
  };
  if (last) parts.push((now - last.slot < 86400000 ? "The last evening" : "A day or two ago in the evening") + " they were at " + tell(last, true) + ".");
  if (next) {
    const on = next.slot <= now;
    const when = dayOf(next.slot + 60000) === today ? "this evening" : "tomorrow evening";
    if (next.people.some((p) => p.id === id && p.answer === "yes")) parts.push(on ? "Right now they are at " + tell(next, true) + "." : "They are going to " + tell(next, true) + " " + when + ", from 18:00.");
    else parts.push("They know of " + tell({ ...next, people: [{ id }] }, true) + " " + (on ? "that is on now" : when) + ", and are not going.");
  }
  return parts.join(" ");
}

/**
 * The place of a persona's own where the character works or often goes (the city plugin's `city/venues.json`, docs/BUSINESS.md), as one sentence; "" with
 * none, or while it is shut. The forum reads this text too, so whose place it is is told by the messenger and the scenes alone.
 */
function growthVenueLine(fsx, id) {
  const d = readJson(fsx, "city/venues.json", null);
  const v = isObj(d) && isObj(d.items) && typeof d.active === "string" ? d.items[d.active] : null;
  if (!isObj(v) || !["cafe", "bar", "workshop"].includes(v.kind)) return "";
  const what = "a small " + v.kind + " in the town, " + String(v.name || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
  if (Array.isArray(v.staff) && v.staff.some((s) => isObj(s) && s.id === id && Array.isArray(s.bands) && s.bands.length)) return "They have a job at " + what + ".";
  return isObj(v.guests) && isObj(v.guests[id]) && v.guests[id].regular === true ? "They are a regular at " + what + "." : "";
}

/** How the character feels today (the life plugin's file, docs/MOOD.md): {level "low"|"down"|"even"|"good"|"high", why} ("" = no reason to tell), or null: unknown, old, or switched off. */
function growthMood(fsx, id) {
  const d = readJson(fsx, "life/spirits.json", null);
  const x = isObj(d) && isObj(d.by) && Number.isFinite(d.at) && Math.abs(Date.now() - d.at) < 6 * 3600000 ? d.by[id] : null;
  if (!isObj(x) || !["low", "down", "even", "good", "high"].includes(x.level)) return null;
  const s = readJson(fsx, "settings.json", null);
  if (isObj(s) && isObj(s.life) && (s.life.on === false || s.life.spirits === false)) return null;
  return { level: x.level, why: typeof x.why === "string" ? x.why.replace(/[<>]/g, "").slice(0, 160) : "" };
}
const GROWTH_MOOD_LINE = {
  low: ["Today they are in low spirits", "their words come shorter and drier, jokes come hard and patience is thin. They do not announce it, but it shows."],
  down: ["Today they are a little down", "a touch quieter than usual and slower to joke."],
  good: ["Today they are in a good mood", "easier to talk to and quicker to joke than usual."],
  high: ["Today they are in high spirits", "talkative, generous and up for something."],
};
function growthMoodLine(mood) {
  const l = mood ? GROWTH_MOOD_LINE[mood.level] : null;
  return l ? l[0] + (mood.why ? " (" + mood.why + ")" : "") + ": " + l[1] : "";
}

/** Such sentences go into the description after a whole sentence near its start: a prompt may cut a long one from about 500 characters on. */
function growthWithNews(profile, said) {
  if (!said) return profile;
  const about = String(profile.about || "").trim();
  let at = about.length;
  if (at > 480) at = Math.max(...[".", "!", "?", "\n"].map((c) => about.lastIndexOf(c, 480))) + 1;
  const parts = [about.slice(0, at).trim(), said, about.slice(at).trim()];
  return { ...profile, about: parts.filter(Boolean).join(" ") };
}

/** Where `quote` stands in `text`, whatever its case and line breaks: [from, to], or null. */
function growthFind(text, quote) {
  const words = String(quote).trim().split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!words.length) return null;
  const m = new RegExp(words.join("\\s+"), "i").exec(String(text));
  return m ? [m.index, m.index + m[0].length] : null;
}

/** The changes of a growth file that are switched on, oldest first. */
function growthOf(g) {
  const list = isObj(g) && Array.isArray(g.changes) ? g.changes : [];
  return list.filter((c) => isObj(c) && c.on !== false).sort((a, b) => (a.at || 0) - (b.at || 0));
}

/**
 * The profile as the character is now: every change in turn takes the old wording out and puts the new one in its place, so the two never stand
 * side by side. A change whose old wording is gone (the user rewrote the profile) still brings its new one. `missed` collects the ids of those.
 */
export function growthApply(profile, changes, missed) {
  if (!isObj(profile) || !changes.length) return profile;
  const p = { ...profile, inner: isObj(profile.inner) ? { ...profile.inner } : {} };
  const textOf = (x) => (isObj(x) ? String(x.text || "") : String(x));
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  for (const c of changes) {
    if (isObj(c.numbers)) {
      for (const [group, keys] of [["traits", GROWTH_TRAITS], ["spectra", GROWTH_SPECTRA]]) {
        for (const k of keys) {
          if (!Number.isFinite(c.numbers[k])) continue;
          const all = isObj(p.inner[group]) ? p.inner[group] : {};
          p.inner[group] = { ...all, [k]: Math.max(0, Math.min(100, (Number.isFinite(all[k]) ? all[k] : 50) + c.numbers[k])) };
        }
      }
    }
    if (!GROWTH_PARTS.includes(c.part)) continue;
    const was = String(c.old || "").trim();
    const now = String(c.new || "").trim();
    const holder = c.part === "about" || c.part === "habits" || c.part === "interests" ? p : p.inner;
    if (GROWTH_LISTS.includes(c.part)) {
      const list = (Array.isArray(holder[c.part]) ? holder[c.part] : []).slice();
      const at = was ? list.findIndex((x) => same(textOf(x), was)) : -1;
      if (was && at < 0 && missed) missed.push(c.id);
      const item = c.part === "habits" ? { id: String(c.id), text: now, by: "self" } : now;
      if (at >= 0) list.splice(at, 1, ...(now ? [item] : []));
      else if (now && !list.some((x) => same(textOf(x), now))) list.unshift(item);
      holder[c.part] = list;
      continue;
    }
    const text = String(holder[c.part] || "");
    const spot = was ? growthFind(text, was) : null;
    if (was && !spot && missed) missed.push(c.id);
    // something new goes first: a prompt may cut a long description at its end
    holder[c.part] = (spot ? text.slice(0, spot[0]) + now + text.slice(spot[1]) : now && text ? now + "\n" + text : now || text).replace(/[ \t]{2,}/g, " ").trim();
  }
  if (!Object.keys(p.inner).length) delete p.inner;
  return p;
}

/** A raw profile as the character is now. */
function grownProfile(fsx, id, profile) {
  if (!isObj(profile)) return profile;
  const g = readJson(fsx, "growth/" + id + ".json", null);
  const mood = growthMood(fsx, id);
  const p = growthWithNews(growthApply(profile, growthOf(g)), [growthMoodLine(mood), growthSkillLine(isObj(g) ? g.skills : null), growthGoalLine(fsx, id), growthMeetLine(fsx, id), growthFestLine(fsx, id), growthVenueLine(fsx, id)].filter(Boolean).join(" "));
  // a bad day makes the messages a step shorter
  if (!mood || mood.level !== "low") return p;
  const voice = isObj(p.voice) ? p.voice : {};
  return { ...p, voice: { ...voice, length: Math.max(0, ([0, 1, 2].includes(voice.length) ? voice.length : 1) - 1) } };
}
/**
 * How readily the character goes to others, from who they are NOW (growth counts): 0.5 shy and closed, 1 nothing set, 1.8 bold and open. Whoever
 * decides by rules who acts (who writes, goes out, talks to a stranger) multiplies by it, so a change of character shows in what they do.
 */
export function growthReach(p) {
  const inner = isObj(p) && isObj(p.inner) ? p.inner : {};
  const v = (group, k) => (isObj(inner[group]) && Number.isFinite(inner[group][k]) ? inner[group][k] - 50 : 0);
  const s = (v("traits", "confidence") - v("traits", "shyness") + v("traits", "curiosity") + 2 * v("spectra", "introvert_extrovert") + v("spectra", "reserved_emotional") + v("spectra", "suspicious_trusting")) / 7;
  return Math.max(0.5, Math.min(1.8, Math.pow(2, s / 30)));
}
// </growth-shared>

// ---------- settings, profiles, places ----------

export function readSettings(fsx) {
  const r = readJson(fsx, "settings.json", null);
  const raw = isObj(r) ? r : {};
  const l = isObj(raw.life) ? raw.life : {};
  const on = l.on !== false && l.festivals !== false;
  return {
    on,
    // the town itself holds fairs and concerts; the user's own evenings and the birthdays do not ask this switch
    town: on && l.festivalsTown !== false,
    tz: typeof raw.tzOffset === "number" && Math.abs(raw.tzOffset) <= 840 ? raw.tzOffset : null,
    romance: !(isObj(raw.community) && raw.community.tone === "none"),
    knows: str(raw.messengerKnows),
  };
}

function rawProfile(fsx, id) {
  if (!ID.test(String(id))) return null;
  const p = readJson(fsx, "profiles/" + id + ".json", null);
  return isObj(p) && str(p.name) && p.source !== "persona" ? p : null;
}
const livesOn = (p) => !isObj(p.life) || p.life.on !== false;
const profileIds = (fsx) => listOf(fsx, "profiles").map((n) => n.slice(0, -5)).filter((id) => rawProfile(fsx, id)).sort();
/** The profile as the character is now: what they love and how open they are may have changed. */
const nowProfile = (fsx, id) => growthApply(rawProfile(fsx, id), growthOf(readJson(fsx, "growth/" + id + ".json", null)));

/** The active persona {id, name}, or null. */
function personaOf(fsx) {
  const you = readJson(fsx, "you.json", null);
  const p = isObj(you) && Array.isArray(you.personas) ? you.personas.find((x) => isObj(x) && x.id === you.active && ID.test(String(x.id))) : null;
  return p ? { id: p.id, name: line(p.name, 60) } : null;
}

function readTown(fsx) {
  const town = readJson(fsx, "city/places.json", null);
  const districts = (isObj(town) && Array.isArray(town.districts) ? town.districts : []).filter(isObj);
  const flats = new Map(districts.filter((d) => d.kind === "apartment").map((d) => [d.id, String(d.owner || "")]));
  const places = (isObj(town) && Array.isArray(town.places) ? town.places : []).filter((p) => isObj(p) && ID.test(String(p.id)) && str(p.name));
  return { places: places.filter((p) => !flats.has(p.district)), rooms: (persona) => places.filter((p) => persona && flats.get(p.district) === "u:" + persona) };
}

const tagsOf = (p) => (Array.isArray(p.tags) ? p.tags : []).map((x) => str(x).toLowerCase()).filter(Boolean);
const interestsOf = (p) => (Array.isArray(p.interests) ? p.interests : []).map((x) => line(x, 40).toLowerCase()).filter(Boolean);
const hits = (interests, tags) => {
  let n = 0;
  for (const i of interests) for (const t of tags) if (i === t || (t.length >= 4 && i.includes(t)) || (i.length >= 4 && t.includes(i))) n++;
  return n;
};
/** What a kind of evening is about, for those who care: beside the tags of its place. */
const KIND_TAGS = { fair: ["fair", "festivals", "crafts", "shopping", "food", "sweets", "ярмарок", "свята"], concert: ["music", "concerts", "singing", "dancing", "guitar", "музика", "концерти", "співи", "танці"], birthday: [], party: [] };
const has = (p, words) => tagsOf(p).some((t) => words.includes(t));
/** A fair stands in the open air, a concert needs a stage. A place of work is neither. */
const FITS = {
  fair: (p) => p.kind !== "workplace" && (p.kind === "park" || has(p, ["festivals", "walks", "nature", "fair"])),
  concert: (p) => p.kind !== "workplace" && (p.kind === "club" || has(p, ["music", "street music", "concerts", "dancing"])),
  birthday: (p) => p.kind !== "workplace",
};

function hash01(seed) {
  let h = 0x811c9dc5;
  const s = String(seed);
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
/** One of `list` by the weight `w`, always the same for a seed; null of an empty list. */
function pick(list, w, seed) {
  let r = hash01(seed) * list.reduce((n, x) => n + w(x), 0);
  return list.find((x) => (r -= w(x)) < 0) || list[list.length - 1] || null;
}

/** What `a` holds of `key` ("c:<profile>" or "u:<persona>"; the Life plugin's list, read only): {level, feel, ties} or null when they never met. */
function holds(fsx, a, key) {
  const d = readJson(fsx, "life/people/" + a + ".json", null);
  const x = isObj(d) && Array.isArray(d.people) ? d.people.find((q) => isObj(q) && q.key === key) : null;
  return x ? { level: Math.max(0, LEVELS.indexOf(x.lvl)), feel: num(x.feel), ties: (Array.isArray(x.ties) ? x.ties : []).filter(isObj).map((t) => t.type) } : null;
}

// ---------- the days ----------

const dayNo = (day) => Math.round(Date.parse(day + "T00:00:00Z") / DAY_MS);
const dayText = (n) => new Date(n * DAY_MS).toISOString().slice(0, 10);
/** 18:00 of a local day (its number), in ms. */
const eveningOf = (n, now, tz) => n * DAY_MS + EVENING * BAND_MS + offsetOf(now, tz) * 60000;
const dayOfSlot = (slot, tz) => dayNo(localDay(slot + 60000, tz));
/** An evening may still be made while its hours are not the hours of now: the city says who is where once for every three hours. */
const canStill = (slot, now) => slot - now > 60000;

/** Is it the birthday `born` ("MM-DD") on that day; one of 29 February is on the 28th of the other years. */
export function bornOn(born, n) {
  const day = dayText(n);
  return BORN_RE.test(String(born)) && (day.slice(5) === born || (born === "02-29" && day.slice(5) === "02-28" && dayText(n + 1).slice(5) !== "02-29"));
}

// ---------- the file ----------

function cleanEvent(x) {
  if (!isObj(x) || !ID.test(String(x.id)) || !KINDS.includes(x.kind) || !ID.test(String(x.place)) || !Number.isFinite(x.slot)) return null;
  const seen = new Set();
  const people = (Array.isArray(x.people) ? x.people : []).filter((p) => isObj(p) && ID.test(String(p.id)) && !seen.has(p.id) && seen.add(p.id));
  return {
    id: x.id,
    kind: x.kind,
    by: ["town", "you", "birthday"].includes(x.by) ? x.by : "town",
    place: x.place,
    name: line(x.name, 60),
    slot: x.slot,
    at: num(x.at),
    host: x.kind === "birthday" && ID.test(String(x.host)) ? x.host : "",
    persona: x.kind === "party" && ID.test(String(x.persona)) ? x.persona : "",
    state: ["ahead", "held", "off"].includes(x.state) ? x.state : "off",
    drawn: num(x.drawn),
    ...(x.checked === true ? { checked: true } : {}),
    ...(num(x.done) ? { done: num(x.done) } : {}),
    people: people.map((p) => ({ id: p.id, answer: ["yes", "no"].includes(p.answer) ? p.answer : "waiting", why: WHYS.includes(p.why) ? p.why : "", ...(p.answer === "yes" && ID.test(String(p.with)) ? { with: p.with } : {}) })),
  };
}

export function readFestivals(fsx) {
  const d = readJson(fsx, FILE, null);
  return { items: (isObj(d) && Array.isArray(d.items) ? d.items : []).map(cleanEvent).filter(Boolean) };
}
const writeFestivals = (fsx, d) => fsx.write(FILE, JSON.stringify({ items: d.items.slice().sort((a, b) => a.slot - b.slot).slice(-KEEP) }, null, 2));
const on = (d, n, tz) => d.items.find((x) => x.state !== "off" && dayOfSlot(x.slot, tz) === n) || null;

const makeEvent = (kind, by, place, slot, now, more) => ({ id: "ev-" + now.toString(36) + "-" + rid(), kind, by, place: place.id, name: line(place.name, 60), slot, at: now, host: "", persona: "", state: "ahead", drawn: 0, people: [], ...more });

/** Clears the evening `n` for one that goes first: what stands there goes to one of the next two evenings, with nobody asked yet, or is dropped. */
function makeRoom(d, n, now, tz) {
  const x = on(d, n, tz);
  if (!x) return;
  const to = [n + 1, n + 2].find((k) => !on(d, k, tz));
  if (to) Object.assign(x, { slot: eveningOf(to, now, tz), drawn: 0, people: [] });
  else Object.assign(x, { state: "off", done: now });
  delete x.checked;
}

// ---------- what the town holds by itself ----------

/** The fair or concert of this week or the next, once it is at most three days off; null with none due. At most one a week, whatever became of it. */
export function planTown(fsx, d, now, tz) {
  const { weekday } = bandNow(now, tz);
  const monday = dayNo(localDay(now, tz)) - weekday;
  const { places } = readTown(fsx);
  for (const m of [monday, monday + 7]) {
    if (d.items.some((x) => x.by === "town" && dayOfSlot(x.slot, tz) >= m && dayOfSlot(x.slot, tz) < m + 7)) continue;
    const first = hash01("town|" + m) < 0.5 ? 4 : 5;
    const day = [first, 9 - first].map((w) => m + w).find((n) => canStill(eveningOf(n, now, tz), now) && !on(d, n, tz));
    if (!day) continue;
    const slot = eveningOf(day, now, tz);
    if (slot - now > AHEAD_MS) return null;
    const past = d.items.filter((x) => (x.kind === "fair" || x.kind === "concert") && x.state !== "off").sort((a, b) => a.slot - b.slot);
    const last = past[past.length - 1];
    for (const kind of last && last.kind === "fair" ? ["concert", "fair"] : ["fair", "concert"]) {
      const was = past.filter((x) => x.kind === kind).pop();
      const place = pick(places.filter(FITS[kind]), (p) => (was && was.place === p.id ? 0.2 : has(p, ["festivals", "music"]) ? 2 : 1), "town|" + m + "|place");
      if (place) return makeEvent(kind, "town", place, slot, now);
    }
    return null;
  }
  return null;
}

/** The birthday evenings that are at most three days off and not made yet. They take the day from a fair, and give way to an evening of the user's. */
function planBirthdays(fsx, d, now, tz) {
  const today = dayNo(localDay(now, tz));
  let made = false;
  for (const id of profileIds(fsx)) {
    const p = rawProfile(fsx, id);
    if (!BORN_RE.test(String(p.birthday)) || !livesOn(p)) continue;
    for (let n = today; n <= today + 3; n++) {
      const key = "bd-" + dayText(n).slice(0, 4) + "-" + id;
      if (!bornOn(p.birthday, n) || key.length > 60 || d.items.some((x) => x.id === key)) continue;
      const day = [n, n + 1, n + 2].find((k) => canStill(eveningOf(k, now, tz), now) && (!on(d, k, tz) || on(d, k, tz).by === "town"));
      const likes = interestsOf(nowProfile(fsx, id));
      const place = pick(readTown(fsx).places.filter(FITS.birthday), (q) => 1 + 3 * hits(likes, tagsOf(q)), key);
      if (!day || !place) continue;
      makeRoom(d, day, now, tz);
      d.items.push(makeEvent("birthday", "birthday", place, eveningOf(day, now, tz), now, { id: key, host: id }));
      made = true;
    }
  }
  return made;
}

// ---------- who goes, and with whom ----------

/** Has the character something else in those hours: a word given to the user, a meeting, a talk of a town story, a step of an aim. */
function takenAt(fsx, id, x) {
  const list = (file) => {
    const f = readJson(fsx, file, null);
    return (isObj(f) && Array.isArray(f.items) ? f.items : []).filter(isObj);
  };
  const same = (slot) => num(slot) > x.slot - BAND_MS && num(slot) < x.slot + BAND_MS;
  // an invitation to this very evening is no obstacle
  if (list("invites.json").some((i) => i.profile === id && ["draft", "asked", "yes"].includes(i.state) && same(i.slot) && i.place !== x.place)) return true;
  if (list("meetings.json").some((m) => (m.a === id || m.b === id) && m.state === "ahead" && same(m.slot))) return true;
  if (list("tales.json").some((t) => t.state === "running" && (Array.isArray(t.spots) ? t.spots : []).some((s) => isObj(s) && Array.isArray(s.who) && s.who.includes(id) && same(s.slot)))) return true;
  const g = readJson(fsx, "goals/" + id + ".json", null);
  const step = isObj(g) && g.paused !== true && isObj(g.goal) && Array.isArray(g.goal.steps) ? g.goal.steps.find((s) => isObj(s) && s.state === "wait") : null;
  return !!step && same(step.slot);
}
const awakeAt = (p, slot, tz) => ["online", "away"].includes(statusAt(p.schedule, new Date(slot + 60000), tz));

const BASE = { fair: 0.45, concert: 0.38, birthday: 0.7, party: 0.6 };
const MOOD = { low: -0.35, down: -0.15, good: 0.1, high: 0.2 };

/** Asks everybody once: fills `x.people` with the answers and who comes with whom. Seeded, so the same evening gives the same answers. */
export function drawPeople(fsx, x, settings, now) {
  const { tz } = settings;
  const place = [...readTown(fsx).places, ...readTown(fsx).rooms(x.persona)].find((p) => p.id === x.place);
  const about = [...KIND_TAGS[x.kind], ...(place ? tagsOf(place) : [])];
  const asked = x.kind === "party" ? x.people.map((p) => p.id) : profileIds(fsx);
  const out = [];
  const maybe = [];
  const ready = new Set();
  for (const id of asked) {
    const p = rawProfile(fsx, id);
    if (!p || !livesOn(p)) continue;
    const say = (answer, why) => out.push({ id, answer, why });
    if (id === x.host) {
      say("yes", "host");
      continue;
    }
    const key = x.persona ? "u:" + x.persona : x.host ? "c:" + x.host : "";
    const mine = key ? holds(fsx, id, key) : null;
    const theirs = x.host ? holds(fsx, x.host, "c:" + id) : null;
    const level = Math.max(mine ? mine.level : 0, theirs ? theirs.level : 0);
    const feel = Math.min(mine ? mine.feel : 0, theirs ? theirs.feel : 0);
    // a birthday is for those who know the host; the others are not even asked
    if (x.host && level < 2) continue;
    if (x.persona && level < 1 && (p.knows || settings.knows) === "stranger") say("no", "stranger");
    else if (feel <= -3) say("no", "cold");
    else if (!awakeAt(p, x.slot, tz) || takenAt(fsx, id, x)) say("no", "busy");
    else {
      ready.add(id);
      const who = nowProfile(fsx, id);
      const mood = (growthMood(fsx, id) || {}).level || "";
      const likes = !x.host && !x.persona && hits(interestsOf(who), about) > 0;
      // how open they are counts for the wish to go out; for a friend's evening it counts less
      const reach = key ? Math.sqrt(growthReach(who)) : growthReach(who);
      const chance = Math.max(0.05, Math.min(0.95, (BASE[x.kind] + (likes ? 0.3 : 0) + (key ? 0.06 * level + (feel >= 3 ? 0.1 : 0) : 0) + (MOOD[mood] || 0)) * reach));
      const r = hash01(x.id + "|" + id + "|goes");
      if (r < chance) say("yes", likes ? "interest" : key && level >= 3 ? "friend" : mood === "high" || mood === "good" ? "mood" : "fancy");
      else maybe.push({ id, r, chance, mood });
    }
  }
  // a close friend who goes may talk them into it
  const going = out.filter((p) => p.answer === "yes").map((p) => p.id);
  for (const m of maybe) {
    const pulled = m.r < m.chance + 0.25 && going.some((o) => ((h) => h && h.level >= 4 && h.feel > -3)(holds(fsx, m.id, "c:" + o)));
    out.push({ id: m.id, answer: pulled ? "yes" : "no", why: pulled ? "friend" : m.mood === "low" || m.mood === "down" ? "mood" : "stay" });
  }
  x.people = out;
  x.drawn = now;
  pairUp(fsx, x, settings);
}

/** Who arrives with whom: a couple (both adults, and only if the community tone allows it), then family, then those who know each other best. Nothing is written about it anywhere else. */
function pairUp(fsx, x, settings) {
  const going = x.people.filter((p) => p.answer === "yes" && p.id !== x.host);
  for (const p of x.people) delete p.with;
  const pairs = [];
  for (let i = 0; i < going.length; i++)
    for (let j = i + 1; j < going.length; j++) {
      const [a, b] = [going[i], going[j]];
      const [h, k] = [holds(fsx, a.id, "c:" + b.id), holds(fsx, b.id, "c:" + a.id)];
      if (!h || !k || Math.min(h.feel, k.feel) <= -3) continue;
      const adults = [a, b].every((p) => (rawProfile(fsx, p.id) || {}).adult === true);
      const couple = settings.romance && adults && ["dating", "partner"].some((t) => h.ties.includes(t) && k.ties.includes(t));
      const family = FAMILY.some((t) => h.ties.includes(t) || k.ties.includes(t));
      const level = Math.min(h.level, k.level);
      if (couple || family || level >= 2) pairs.push({ a, b, w: (couple ? 100 : family ? 50 : 0) + level + Math.min(h.feel, k.feel) / 6 + hash01(x.id + a.id + b.id) / 10 });
    }
  pairs.sort((p, q) => q.w - p.w);
  for (const { a, b } of pairs) if (!a.with && !b.with) Object.assign(a, { with: b.id }) && Object.assign(b, { with: a.id });
}

/** Right before the evening: who has promised the hours elsewhere since, sleeps after all or is gone stays away. */
function lookAgain(fsx, x, settings) {
  let changed = false;
  x.people = x.people.filter((p) => rawProfile(fsx, p.id));
  for (const p of x.people) {
    if (p.answer !== "yes" || p.id === x.host) continue;
    const raw = rawProfile(fsx, p.id);
    if (livesOn(raw) && awakeAt(raw, x.slot, settings.tz) && !takenAt(fsx, p.id, x)) continue;
    Object.assign(p, { answer: "no", why: "busy" });
    changed = true;
  }
  if (changed) pairUp(fsx, x, settings);
  x.checked = true;
}

// ---------- the calendar ----------

const who = (fsx, id) => {
  const p = rawProfile(fsx, id);
  return p ? { id, name: line(p.name, 60), hue: Number.isFinite(p.hue) ? p.hue : 200, picture: typeof p.picture === "string" && ASSET.test(p.picture) ? p.picture : "" } : null;
};

/**
 * What the page shows: {on, today, days: [{day, slot, free: may the user set an evening then}] (14), items: [Item] (by time), past: [Item] (8, newest first),
 *   spots: {fair: [place], concert: [place], party: [room]}, noParty: ""|"persona"|"flat"|"ahead", guests: [person], me}.
 * Item {type: "event", id, kind, by, day, slot, place {id, name, by}, host, state: "ahead"|"on"|"held", drawn, people: [{...person, answer, why, with (a name)}], said: [sentences]}
 *    | {type: "birthday", id, day, slot, host} (the day itself) | {type: "invite", id, day, slot, place, state, people} (the user's own) | {type: "meeting", id, day, slot, place, people}.
 */
export function calendarView(fsx, now) {
  const settings = readSettings(fsx);
  const { tz } = settings;
  const me = personaOf(fsx);
  const d = readFestivals(fsx);
  const town = readTown(fsx);
  const rooms = town.rooms(me ? me.id : "");
  const today = dayNo(localDay(now, tz));
  const placeOf = (id, name) => {
    const p = [...town.places, ...rooms].find((q) => q.id === id);
    return { id, name: p ? line(p.name, 60) : line(name, 60), by: p && p.by === "stock" ? "stock" : "you" };
  };
  const when = (slot) => ({ day: localDay(slot + 60000, tz), slot });
  const file = (name) => {
    const f = readJson(fsx, name, null);
    return (isObj(f) && Array.isArray(f.items) ? f.items : []).filter(isObj);
  };
  const meetings = file("meetings.json");
  const show = (x) => ({
    type: "event",
    id: x.id,
    kind: x.kind,
    by: x.by,
    ...when(x.slot),
    place: placeOf(x.place, x.name),
    host: x.host ? who(fsx, x.host) : null,
    state: x.state === "held" || now >= x.slot + BAND_MS ? "held" : now >= x.slot ? "on" : "ahead",
    drawn: x.drawn > 0,
    people: x.people.map((p) => ({ ...(who(fsx, p.id) || {}), answer: p.answer, why: p.why, with: p.with ? (who(fsx, p.with) || {}).name || "" : "" })).filter((p) => p.id),
    said: x.persona ? [] : meetings.filter((m) => m.state === "held" && m.slot === x.slot && m.place === x.place && line(m.sum, 240)).map((m) => line(m.sum, 240)),
  });
  const mine = settings.on ? d.items.filter((x) => x.state !== "off" && (!x.persona || (me && x.persona === me.id)) && (!x.host || rawProfile(fsx, x.host))) : [];
  const ahead = mine.filter((x) => now < x.slot + BAND_MS);
  const last = eveningOf(today + DAYS - 1, now, tz) + BAND_MS;
  const items = ahead.map(show);
  for (const id of profileIds(fsx)) for (let n = today; n < today + DAYS; n++) if (bornOn(rawProfile(fsx, id).birthday, n) && !ahead.some((x) => x.host === id && dayOfSlot(x.slot, tz) === n)) items.push({ type: "birthday", id: "b-" + id, ...when(eveningOf(n, now, tz)), host: who(fsx, id) });
  for (const x of file("invites.json")) if (me && x.persona === me.id && ["asked", "yes"].includes(x.state) && num(x.slot) + BAND_MS > now && x.slot < last && who(fsx, x.profile)) items.push({ type: "invite", id: String(x.id), ...when(x.slot), place: placeOf(x.place, x.name), state: x.state, people: [who(fsx, x.profile)] });
  for (const x of meetings) if (x.state === "ahead" && num(x.slot) + BAND_MS > now && x.slot < last && who(fsx, x.a) && who(fsx, x.b)) items.push({ type: "meeting", id: String(x.id), ...when(x.slot), place: placeOf(x.place, x.name), people: [who(fsx, x.a), who(fsx, x.b)] });
  items.sort((a, b) => a.slot - b.slot);
  const spot = (p) => ({ id: p.id, name: line(p.name, 60), by: p.by === "stock" ? "stock" : "you" });
  return {
    on: settings.on,
    today: dayText(today),
    days: Array.from({ length: DAYS }, (_, i) => {
      const slot = eveningOf(today + i, now, tz);
      const x = on(d, today + i, tz);
      return { day: dayText(today + i), slot, free: canStill(slot, now) && !(x && x.by === "you") };
    }),
    items,
    past: mine.filter((x) => now >= x.slot + BAND_MS && x.drawn).reverse().slice(0, 8).map(show),
    spots: { fair: town.places.filter(FITS.fair).map(spot), concert: town.places.filter(FITS.concert).map(spot), party: rooms.map(spot) },
    noParty: !me ? "persona" : !rooms.length ? "flat" : ahead.some((x) => x.persona) ? "ahead" : "",
    guests: profileIds(fsx).filter((id) => livesOn(rawProfile(fsx, id))).map((id) => who(fsx, id)).sort((a, b) => a.name.localeCompare(b.name)),
  };
}

// ---------- routes ----------

function newRoute(fsx, b, now) {
  const settings = readSettings(fsx);
  const { tz } = settings;
  if (!settings.on) return ok({ error: "festivals are switched off in Settings" }, 409);
  if (!["fair", "concert", "party"].includes(b.kind) || !DAY_RE.test(String(b.day)) || !Number.isFinite(Date.parse(b.day))) return ok({ error: "no such evening" }, 400);
  const d = readFestivals(fsx);
  const n = dayNo(b.day);
  const today = dayNo(localDay(now, tz));
  const slot = eveningOf(n, now, tz);
  if (n < today || n >= today + DAYS || !canStill(slot, now)) return ok({ error: "that evening cannot be taken any more", code: "late" }, 409);
  const old = on(d, n, tz);
  if (old && old.by === "you") return ok({ error: "that evening is taken", code: "taken" }, 409);
  const town = readTown(fsx);
  const me = personaOf(fsx);
  let x;
  if (b.kind === "party") {
    if (!me) return ok({ error: "make or pick a persona in Your profile first", code: "persona" }, 409);
    const room = town.rooms(me.id).find((p) => p.id === b.place);
    if (!room) return ok({ error: "no such room" }, 404);
    if (d.items.some((y) => y.persona === me.id && y.state === "ahead" && now < y.slot + BAND_MS)) return ok({ error: "one party at a time", code: "ahead" }, 409);
    const guests = [...new Set(Array.isArray(b.people) ? b.people : [])].filter((id) => rawProfile(fsx, id));
    if (!guests.length || guests.length > GUESTS_MAX) return ok({ error: "pick one to eight guests" }, 400);
    x = makeEvent("party", "you", room, slot, now, { persona: me.id, people: guests.map((id) => ({ id, answer: "waiting", why: "" })) });
  } else {
    const place = town.places.filter(FITS[b.kind]).find((p) => p.id === b.place);
    if (!place) return ok({ error: "no such place" }, 404);
    x = makeEvent(b.kind, "you", place, slot, now);
  }
  makeRoom(d, n, now, tz);
  if (x.persona || slot - now <= DRAW_MS) drawPeople(fsx, x, settings, now);
  d.items.push(x);
  writeFestivals(fsx, d);
  return ok(calendarView(fsx, now));
}

export function handleRoute(req, host) {
  if (!host || !host.fs) return ok({ error: "no file access" }, 500);
  const fsx = host.fs;
  const path = String((req && req.path) || "").split("?")[0];
  // the engine asks every plugin in turn and takes the first answer: another plugin's path gets null
  if (path !== "/calendar" && !path.startsWith("/festivals/")) return null;
  const now = Date.now();
  if (path === "/calendar" && req.method === "GET") return ok(calendarView(fsx, now));
  if (req.method !== "POST") return ok({ error: "not found" }, 404);
  const b = isObj(req.body) ? req.body : {};
  if (path === "/festivals/new") return newRoute(fsx, b, now);
  if (path === "/festivals/off") {
    const d = readFestivals(fsx);
    const x = d.items.find((y) => y.id === b.id && y.state === "ahead" && now < y.slot);
    if (!x) return ok({ error: "no such evening ahead" }, 404);
    Object.assign(x, { state: "off", done: now });
    writeFestivals(fsx, d);
    return ok(calendarView(fsx, now));
  }
  return ok({ error: "not found" }, 404);
}

// ---------- onTick ----------

/** One tick: evenings that are over are closed, the birthdays and the town's own evening are set, and a day before somebody asks who comes. */
export function onTick(_ctx, host) {
  const fsx = host && host.fs ? host.fs : null;
  if (!fsx) return;
  const settings = readSettings(fsx);
  if (!settings.on) return;
  const now = Date.now();
  const d = readFestivals(fsx);
  const was = JSON.stringify(d);
  const ids = profileIds(fsx);
  // nobody lives here (or the list could not be read): nothing to hold, and nothing to drop
  if (!ids.length) return;
  const town = readTown(fsx);
  const you = readJson(fsx, "you.json", null);
  const personas = isObj(you) && Array.isArray(you.personas) ? you.personas.filter(isObj).map((p) => p.id) : null;
  for (const x of d.items) {
    if (x.state !== "ahead") continue;
    const there = x.persona ? town.rooms(x.persona).some((p) => p.id === x.place) : town.places.some((p) => p.id === x.place);
    if ((town.places.length && !there) || (x.host && !ids.includes(x.host)) || (x.persona && personas && !personas.includes(x.persona))) {
      Object.assign(x, { state: "off", done: now });
      continue;
    }
    if (!x.drawn && x.slot - now <= DRAW_MS) drawPeople(fsx, x, settings, now);
    if (x.slot - now <= BAND_MS && !x.checked && now < x.slot) lookAgain(fsx, x, settings);
    // an app that was shut closes it later: it did happen, but it is old news then
    if (now >= x.slot + BAND_MS) Object.assign(x, { state: "held", done: Math.min(now, x.slot + BAND_MS + DAY_MS) });
  }
  planBirthdays(fsx, d, now, settings.tz);
  const next = settings.town ? planTown(fsx, d, now, settings.tz) : null;
  if (next) d.items.push(next);
  for (const x of d.items) if (x.state === "ahead" && !x.drawn && x.slot - now <= DRAW_MS) drawPeople(fsx, x, settings, now);
  if (JSON.stringify(d) !== was) writeFestivals(fsx, d);
}
