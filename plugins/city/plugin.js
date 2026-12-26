/**
 * Social city (issue #445, phase C1): a town the characters live in. Districts, places, a home for every profile, and where each
 * character is right now. All by rules, no model call, read-only for the user in this phase.
 *
 * Data (this plugin is the only writer of city/*):
 *   city/places.json  {districts: [{id, name, kind, order, by, background?, lots?}], places: [{id, district, name, kind, icon, text, picture?, background?, open, tags, seats, by}]}
 *                     (#452) `background`: the wide picture of a place or district (an asset url); `picture` is the small one of before.
 *                     (Several maps) `maps: [{id, name, background}]` besides the first map (id "main", whose name and picture are `map: {name?, background?}`);
 *                     a district names its map with `mapId` (none = the first), at most 6 maps; `POST /city/maps {id?, name, background?}` makes, renames or
 *                     re-pictures one, `POST /city/maps/remove {id}` takes one away (its quarters go back to the first map), `POST /city/map {background, map?}`
 *                     sets the picture of one map, the district route takes `mapId`; GET /city lists `maps` with their quarter and scene counts.
 *                     District kind "fantasy" (elves, orcs and whatever the user wants there) is a kind like the others.
 *                     (City scenes) A place is a "scene" of its district (a quarter): `background` is its picture by day, `backgroundEvening` and
 *                     `backgroundNight` (asset urls) are the same place at those times; the page falls back from night to evening to day.
 *                     A district may carry `text` (a line about the quarter, 160 characters).
 *                     (#458) `lots`: {g, at: {<place id>: lot index}}, where the user put the buildings of the district's drawing (grid g a
 *                     side, lots numbered back to front); dropped from the drawing when the grid size is no longer g.
 *                     `offered` = the ids of the stock places the town was ever given: ones added to the stock later join an existing town once
 *                     (`offerPlaces`, every tick), and a removed one never comes back.
 *                     `open` is 8 bands of 3 hours by 7 days from Monday (the schedule's shape), 1 = open. The stock town is an ordinary
 *                     present-day town with no real city, country or brand: plain names. It is written once, so later phases (own places,
 *                     packs) edit records, not code.
 *                     (City map) `map`: {x, y} (percent of the map picture, 0 to 100) where a district's medallion stands on the city map;
 *                     none = the page spreads the medallions itself. The file may also hold a top-level `map: {background}` (an asset url): the
 *                     picture of the whole city that the map shows.
 *   city/homes.json   {buildings: [{id, n, flats}], flats: {<profileId>: {b: buildingId, n: flatNumber}}}: every profile has exactly one
 *                     flat; when the buildings are full the next one appears. (#453) Profiles joined by a family or romantic tie marked
 *                     "Lives together" (`home: true`, Life's list) point at one flat (`homeGroups`).
 *   city/now.json     {id: "<local day>#<band>", at, where: {<profileId>: <placeId> | "home"}}, written once per band by the tick.
 *   .cache/city/clock.json  {v: 1, at, tz, day, band, weekday, minute, bandId, lastTick, gap}: the city clock, rewritten on every tick (once a minute)
 *                     before anything else. `lastTick` is the previous file's `at` (null on the first tick); `gap` is {from, to} when more than 10
 *                     minutes passed between two ticks (the app was closed) and stays until a newer gap replaces it. In `.cache` because a file
 *                     rewritten every minute would fight between two machines and fill backups, and a gap is a fact about this device. Only this
 *                     plugin writes it; `readClock(fsx)` reads it. The first tick after a gap replays the bands it missed for the characters' purses
 *                     (`payBands`, up to 56 = a week; a resident's shift settles by itself) and sets `gap.caught` to the time it did; a newer gap has no mark.
 * Who is where (`placeAt`, rules only, the same answer for the same profile and band): status off = home; na or dnd in a work band = the
 * profile's `workplace` (a place id set in Profiles; with none, the workplace of a boss, subordinate or colleague, `workplaceOf`) else home; online or away = a seeded draw over the open
 * places with free seats and home, weighted by the place's tags against the profile's interests and by followed or close people who are
 * already there. A profile with life switched off stays at home.
 *
 * (The user's apartment, local work) Each persona of Your profile may have an apartment: a district of kind "apartment" with `owner: "u:<personaId>"`
 * in `city/places.json`, whose places are its rooms (a scene each, with the three pictures by part of the day, `open` all zeros so the town never puts
 * a character there; the view says `open: true`). It is shown, and may be changed, only while its persona is the active one; it is not on the map, not
 * counted in the town's caps (12 rooms an apartment), and survives "restore the stock town". It goes when its persona is gone (`sweepApartments`, every tick).
 *   POST /city/apartment {name?, text?, rooms?: [{name, text?, icon?}]}   makes the active persona's apartment (up to 4 rooms from `rooms`, else four stock English
 *                     names); one that exists is answered as it is. {ok, id}. Rooms are then added and changed with `POST /city/place` (district = the apartment).
 *   GET /city has `apartment: <district id> | ""` (the active persona's) and that district in `districts`, rooms with `people: []`, `hours: null`.
 *
 * C3 (own places): the user makes, edits and removes places and districts, and may restore the stock town. A stock place or district the user
 * edits becomes `by: "you"` (the page shows the stock names in the language of the page, and a stored name for anything else); a save that sets
 * only pictures (`POST /city/place` with `id` and background keys) keeps `by`. A place has an
 * optional `picture` (an asset url the page's picture dialog made or uploaded). Hours come as {from, to, days}: band numbers 0 to 8 and the days
 * from Monday (0), stored as the 8 by 7 grid.
 *
 * Routes (relative to /v1/apps/social):
 *   GET /city/shop                            {items: [{id, price, base, keep, later, need, locked}], fee, minutes, here, you} (docs/CITY-SHOP.md)
 *   POST /city/shop/buy {items: {id: n}, how} how "here" (at an open shop, no fee) or "delivery" (3 coins, 30 minutes, into the bag)
 *   POST /city/shop/use {item}                cook (groceries), work with the tools (toolbox), drink the thermos; once a local day each
 *   POST /city/place {id?, name, district, kind?, icon?, text?, tags?, seats?, hours?, picture?}   makes a place, or changes the one with `id`
 *   POST /city/place/remove {id}
 *   POST /city/district {id?, name, kind?}   makes a district (not another Homes), or renames the one with `id`
 *   POST /city/district/remove {id}          only an empty one, never Homes
 *   POST /city/reset                         the stock town again (own places and districts go; homes and who is where stay)
 *   GET /city/listen?place=   {place, present, lines: [{id, by, name, hue, picture, at, text, via: "chatter" | "club" | "meeting"}], met: [{id, at, names, text}]}: the last lines (at most 6, from
 *                             the last 3 days) that characters who are at this place now wrote to each other in chatter or in a club; read only
 *                             (the chatter and clubs files are those plugins'; the user's own lines are left out)
 *   POST /city/layout  {district, lots: {g, at} | null}  the hand-made order of a district's drawing (null: the tiles' order again)
 *   POST /city/pos {district, x, y}          where a district's medallion stands on the city map (x and y null: the page's own spread again)
 *   POST /city/map {background}              the picture of the whole city (an asset url; "" takes it away)
 *   GET /city   {band, from, to, districts: [{id, name, kind, by, lots?, places: [{id, name, kind, icon, text, by, open, seats, people: [person]}]}],
 *                homes: {buildings: [{id, n, doors: [{id, name, hue, picture, flat, state: "lit"|"dark"|"out", where?}]}]}, you: {...}, empty}
 *
 *   (Wallet and shifts, local work) The user's persona lives in the town as a resident: a wallet, skills and one thing it is busy with. Code only, no model call,
 *   and nothing of it ever goes into a prompt.
 *   city/residents/u-<personaId>.json  {v: 1, id: "u:<personaId>", wallet, skills: {<skill id>: xp}, busy: null | {place, name, action, kind, label, from, until, pay, xp},
 *                     day, shifts, talked, talkDay, talks, log: [{at, text, coins, kind: "work"|"buy"|"stop"|"level", place?, action?, skill?, level?, name?, label?}]} (only this plugin writes it; the active persona's; a new
 *                     resident has 100 coins; the log is newest first, at most 30, shown to the user only). Deleting the persona or "Start over: personas" removes it.
 *   A place may carry `actions`: [{id, kind: "work"|"buy", label, minutes (1..480), pay (work) | cost (buy), xp? {<skill id>: 1..100}, need? {<skill id>: level 1..10}}], at most 6. An action with `need` opens only to a resident whose skills have those levels. A stock place with no
 *   `actions` key in its file gets the stock ones when it is read (nothing is rewritten); a place the user edited keeps what it has. A work action pays when its time is up
 *   and a buy action is paid for at the start. Settling is lazy: a read (or the tick) after `busy.until` pays once, so a closed app loses nothing.
 *                     The skills are four: cooking, craft, business (10% a level off a purchase, at most half; `priceFor`) and talk (`talkFromScenes`, in the tick:
 *                     a scene of the persona that ended, with 3 turns of the user's own, gives 2 xp, 3 scenes a day; reads scenes/, read only). Old ids are read by SKILL_ALIAS.
 *                     Skill levels: level n needs 5n(n+1)/2 xp (5, 15, 30 ...), at most 10; each level of the skills an action trains adds 10% to its pay
 *                     (`payFor`, at most +100%), fixed when the action starts. The resident also has `at` (see /city/go); the view carries `at` and `costs`. A new level is a log line of kind "level".
 *   city/purses.json  {v: 1, last: "<day>#<band>", coins: {<profileId>: n}}: what each character has (50 to start, never below 0). Once per 3-hour band, by rules
 *                     (`payBands`): a character at its own workplace earns the pay of the place's first work action; any other character at a place with a buy
 *                     action buys one with a 35% seeded chance, when it can pay. Code only; never in a prompt; `GET /city` shows it as `coins` on a person.
 *                     `last` is the band paid up to, so a restart never pays a band twice. Removed with the character and by "Start over: profiles".
 *   (A place of the user's own, docs/BUSINESS.md) `city/venues.json` {v, active: <personaId> | "", items: {<personaId>: {place, kind "cafe"|"bar"|"workshop", name, opened, till,
 *                     staff [{id, bands, since}], asked {id: day}, guests {id: {visits [{day, band}], regular?}}, ran [days], grown {hands, special, evening}, heard, said?, behind [bands],
 *                     shifts [{id, at, staff, owner}], last, record?}}}: one place per persona. The active persona's stands in `city/places.json` with `owner: "u:<personaId>"`; another
 *                     persona's record waits in `record` (`syncVenues`), so nobody who reads the town sees it. Read by life, growth's shared block, the messenger and the scenes.
 *                     `settleVenue` (the tick, before the new band is written) settles each band that is over, once. Code only, no model call.
 *   POST /city/venue/open {kind, district, name, text?} | close | take | hire {id} | release {id} | shifts {id, bands} | grow {step, special?, weekday?} | hear
 *                     {venue, you, ...}: `venue` is what `GET /city` carries (null = none); hire answers {answer: "yes"|"no"}, hear puts the line into `venue.said`
 *   GET  /city/you        {you: {wallet, skills, levels: {<skill>: {level, next}}, busy, shiftsLeft, log} | null} (null: no persona); `GET /city` carries the same as `you`
 *   POST /city/act {place, action}   starts an action: needs a persona, a free resident, an open place with a free seat, at most 3 shifts a local day, coins for a buy
 *   POST /city/go {place, mode: "walk"|"teleport"}   moves the resident (`at`, "" = at home, the start) to a place: inside its quarter a walk is free and instant,
 *                                     to another quarter it costs 2 coins and 15 minutes (busy), a teleport costs 10 and is instant (`TRAVEL`); an action needs `at` = its place
 *   POST /city/act/stop              ends what the resident is busy with now: a work action pays nothing then, a buy is not refunded
 *
 * Permissions: routes, fs, schedule.
 */

const ID = /^[A-Za-z0-9_-]{1,60}$/;
const STATUSES = ["online", "away", "dnd", "na", "off"];
const LEVELS = ["stranger", "slight", "acquaintance", "penfriend", "friend", "close", "confidant"];
const KNOW_FROM = LEVELS.indexOf("acquaintance");
const CLOSE_FROM = LEVELS.indexOf("penfriend");
const FLATS_PER_BUILDING = 8;
const LISTEN_LINES = 6;
const LISTEN_MS = 3 * 24 * 3600 * 1000;
const TEXT_MAX = 600;
const rid = () => Math.floor(Math.random() * 1e9).toString(36);
const KIND_ICONS = { cafe: "\u2615", park: "\ud83c\udf33", library: "\ud83d\udcda", shop: "\ud83d\uded2", workplace: "\ud83c\udfe2", club: "\ud83c\udfac", custom: "\ud83d\udccd" };
const MAX_PLACES = 60;
const MAX_DISTRICTS = 12;
const HOME = "home";
const ASSET = /^\/v1\/assets\/[A-Za-z0-9_-]{1,80}$/;
const KINDS = ["cafe", "park", "library", "shop", "workplace", "club", "home", "custom"];
const DISTRICT_KINDS = ["centre", "homes", "work", "nature", "fantasy", "custom", "apartment"];
// an apartment is made only by its own route, never by the district form
const FORM_KINDS = DISTRICT_KINDS.filter((k) => k !== "homes" && k !== "apartment");
const APT = "apartment";
const OWNER = /^u:[A-Za-z0-9_-]{1,60}$/;
const MAX_ROOMS = 12;
const MAX_APT_PLACES = 240;
const STOCK_ROOMS = [
  { name: "Living room", icon: "\ud83d\udecb\ufe0f", text: "The big room." },
  { name: "Kitchen", icon: "\ud83c\udf73", text: "" },
  { name: "Bedroom", icon: "\ud83d\udecf\ufe0f", text: "" },
  { name: "Bathroom", icon: "\ud83d\udec1", text: "" },
];
const MAX_MAPS = 6;
const MAIN_MAP = "main";

const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v) => (typeof v === "string" ? v.trim() : "");
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const ok = (json, status) => ({ status: status || 200, json });
const cut = (s, n) => (s.length <= n ? s : s.slice(0, n));
const oneLine = (v, n) => cut(Array.from(String(typeof v === "string" ? v : ""), (ch) => (ch.charCodeAt(0) < 32 ? " " : ch)).join("").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(), n);
const readJson = (fsx, path, dflt) => {
  try {
    return JSON.parse(fsx.read(path));
  } catch {
    return dflt;
  }
};

// ---------- time (the shared clock block) ----------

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

// ---------- the stock town ----------

const grid = (fromBand, toBand, days) => Array.from({ length: 8 }, (_, b) => Array.from({ length: 7 }, (_, d) => (b >= fromBand && b < toBand && days.includes(d) ? 1 : 0)));
const ALL = [0, 1, 2, 3, 4, 5, 6];
const WEEK = [0, 1, 2, 3, 4];
const NOT_SUN = [0, 1, 2, 3, 4, 5];

const shiftOf = (pay, xp) => ({ id: "shift", kind: "work", label: "Work a shift", minutes: 60, pay, xp });
/** What a stock place offers (by its id): the actions the stock town is written with, and what an older file's stock place gets when it has none. */
const STOCK_ACTIONS = {
  office: () => [shiftOf(30, { business: 1 }), skilled("lead", "Lead a project", 60, "business")],
  workshop: () => [shiftOf(30, { craft: 1 }), skilled("order", "Take a custom order", 60, "craft")],
  shop: () => [shiftOf(30, { business: 1 }), skilled("manager", "Run the shop floor", 60, "business")],
  cafe: () => [shiftOf(25, { cooking: 1 }), { id: "coffee", kind: "buy", label: "Have a coffee", minutes: 20, cost: 5 }, skilled("chef", "Run the kitchen", 55, "cooking")],
  cinema: () => [{ id: "film", kind: "buy", label: "Watch a film", minutes: 120, cost: 12 }],
  arcade: () => [shiftOf(30, { business: 1 })],
  academy: () => [{ id: "lecture", kind: "buy", label: "Listen to a lecture", minutes: 90, cost: 8 }],
  rooftop: () => [shiftOf(25, { cooking: 1 }), { id: "cocktail", kind: "buy", label: "Have a cocktail", minutes: 40, cost: 10 }],
  glasshouse: () => [shiftOf(25, { craft: 1 })],
  tower: () => [shiftOf(30, { craft: 1 })],
  station: () => [shiftOf(25, { business: 1 })],
  undermarket: () => [shiftOf(30, { business: 1 })],
  springs: () => [{ id: "soak", kind: "buy", label: "Soak in the hot pool", minutes: 60, cost: 8 }],
};
/** A harder job of a stock place: it opens at level 2 of its skill, pays about twice a shift and trains the skill twice as fast. */
const skilled = (id, label, pay, skill) => ({ id, kind: "work", label, minutes: 90, pay, xp: { [skill]: 2 }, need: { [skill]: 2 } });
/** Ids of an earlier set of skills, read as the ones that took them over (their experience adds up). */
const SKILL_ALIAS = { trade: "business", office: "business", repair: "craft" };
const skillId = (k) => (Object.prototype.hasOwnProperty.call(SKILL_ALIAS, k) ? SKILL_ALIAS[k] : k);
const stockActions = (id) => (Object.prototype.hasOwnProperty.call(STOCK_ACTIONS, id) ? STOCK_ACTIONS[id]() : []);

/** The first eight stock places: what a town written before `offered` existed was made with. */
const FIRST_PLACES = ["cafe", "library", "shop", "cinema", "park", "riverside", "office", "workshop"];
/** The mark of the ready fantasy quarter: its grove (src/screens/city/town-rules.ts). Its stock places go only into such a quarter. */
const GROVE_ICON = "\ud83c\udf33";
/** The stock places of the fantasy quarter: the quarter is made by the page, so they join it when it is there (`offerPlaces`). */
const quarterPlaces = () => [
  { id: "undermarket", district: "", name: "The undermarket", kind: "shop", icon: "\ud83d\udd2e", text: "Stalls in a cavern under the old streets: charms, spare parts and secrets.", open: grid(5, 8, ALL), tags: ["magic", "trade", "antiques", "gossip", "crafts", "night"], seats: 12, by: "stock" },
  { id: "springs", district: "", name: "The moon springs", kind: "custom", icon: "\u2668\ufe0f", text: "Hot pools among the rocks, steam and quiet talk.", open: grid(4, 8, ALL), tags: ["bathing", "swimming", "health", "rest", "water", "talk"], seats: 8, by: "stock" },
].map((p) => ({ ...p, actions: stockActions(p.id) }));

/** An ordinary present-day town, a place between worlds: no real city, country or brand, plain names. */
export const stockTown = () => ({
  offered: TOWN_PLACES.slice(),
  districts: [
    { id: "centre", name: "Centre", kind: "centre", order: 1, by: "stock" },
    { id: "nature", name: "Nature", kind: "nature", order: 2, by: "stock" },
    { id: "work", name: "Work", kind: "work", order: 3, by: "stock" },
    { id: "homes", name: "Homes", kind: "homes", order: 4, by: "stock" },
  ],
  places: [
    { id: "cafe", district: "centre", name: "The cafe by the park", kind: "cafe", icon: "☕", text: "Coffee, cake and a table by the window.", open: grid(2, 7, ALL), tags: ["food", "coffee", "cooking", "talk", "tea", "baking"], seats: 6, by: "stock" },
    { id: "library", district: "centre", name: "The library", kind: "library", icon: "📚", text: "Quiet shelves, old maps and a reading room.", open: grid(3, 7, NOT_SUN), tags: ["books", "reading", "history", "study", "writing", "art", "maps"], seats: 8, by: "stock" },
    { id: "shop", district: "centre", name: "The corner shop", kind: "shop", icon: "🛒", text: "Bread, small things and the news of the street.", open: grid(3, 7, ALL), tags: ["shopping", "fashion", "crafts", "gossip", "food"], seats: 5, by: "stock" },
    { id: "cinema", district: "centre", name: "The small cinema", kind: "club", icon: "🎬", text: "One screen and an evening show.", open: grid(5, 8, ALL), tags: ["film", "movies", "music", "games", "theatre"], seats: 10, by: "stock" },
    { id: "park", district: "nature", name: "The park", kind: "park", icon: "🌳", text: "Benches, old trees and a path around the pond.", open: grid(2, 8, ALL), tags: ["nature", "walks", "animals", "sports", "gardening", "running", "birds"], seats: 20, by: "stock" },
    { id: "riverside", district: "nature", name: "The riverside", kind: "park", icon: "🌊", text: "A quiet bank with reeds and a wooden pier.", open: grid(2, 7, ALL), tags: ["fishing", "water", "nature", "photography", "boats", "swimming"], seats: 10, by: "stock" },
    { id: "office", district: "work", name: "The office", kind: "workplace", icon: "🏢", text: "Desks, a kettle and a meeting room.", open: grid(3, 6, WEEK), tags: ["business", "tech", "computers", "money", "law", "management"], seats: 12, by: "stock" },
    { id: "workshop", district: "work", name: "The workshop", kind: "workplace", icon: "🔧", text: "Benches, tools and the smell of sawdust.", open: grid(3, 6, NOT_SUN), tags: ["crafts", "tech", "engineering", "building", "repair", "art", "music"], seats: 6, by: "stock" },
    { id: "square", district: "centre", name: "The clock tower square", kind: "custom", icon: "\ud83d\udd70\ufe0f", text: "A wide square with a fountain. Everyone meets under the clock.", open: grid(2, 8, ALL), tags: ["walks", "talk", "street music", "history", "photography", "festivals"], seats: 20, by: "stock" },
    { id: "arcade", district: "centre", name: "The glass arcade", kind: "shop", icon: "\ud83d\udecd\ufe0f", text: "Three floors of bright windows under a glass dome.", open: grid(3, 7, ALL), tags: ["shopping", "fashion", "beauty", "games", "design", "gadgets"], seats: 16, by: "stock" },
    { id: "academy", district: "centre", name: "The academy", kind: "library", icon: "\ud83c\udf93", text: "Lecture halls, a quiet court and a blue glass dome.", open: grid(2, 7, NOT_SUN), tags: ["study", "science", "languages", "philosophy", "history", "astronomy", "magic"], seats: 14, by: "stock" },
    { id: "rooftop", district: "centre", name: "The rooftop bar", kind: "club", icon: "\ud83c\udf78", text: "Small tables high above the lights, and slow music.", open: grid(5, 8, ALL), tags: ["cocktails", "dancing", "music", "nightlife", "talk", "stars"], seats: 10, by: "stock" },
    { id: "sports", district: "nature", name: "The sports ground", kind: "park", icon: "\ud83c\udfdf\ufe0f", text: "A running track, a green field and a row of old seats.", open: grid(2, 7, ALL), tags: ["sports", "running", "football", "fitness", "training", "martial arts"], seats: 16, by: "stock" },
    { id: "glasshouse", district: "nature", name: "The glasshouse", kind: "park", icon: "\ud83e\udeb4", text: "Warm air, wet leaves and flowers from far away.", open: grid(3, 7, ALL), tags: ["plants", "gardening", "flowers", "herbs", "painting", "butterflies"], seats: 8, by: "stock" },
    { id: "tower", district: "work", name: "The research tower", kind: "workplace", icon: "\ud83d\udd2c", text: "Glass labs, humming machines and a dish on the roof.", open: grid(2, 7, WEEK), tags: ["science", "tech", "computers", "robots", "medicine", "space"], seats: 10, by: "stock" },
    { id: "station", district: "work", name: "The old station", kind: "custom", icon: "\ud83d\ude89", text: "Iron arches, two platforms and trains to somewhere else.", open: grid(2, 8, ALL), tags: ["travel", "trains", "photography", "goodbyes", "coffee", "stories"], seats: 14, by: "stock" },
  ].map((p) => ({ ...p, actions: stockActions(p.id) })),
});

const TOWN_PLACES = [...FIRST_PLACES, "square", "arcade", "academy", "rooftop", "sports", "glasshouse", "tower", "station"];

/**
 * Stock places that came after a town was written join it once. `offered` in the places file keeps which stock places the town was ever given, so
 * one the user removed never comes back. A place waits while its district is not there; a town at its cap takes no more.
 */
export function offerPlaces(fsx) {
  const raw = readJson(fsx, "city/places.json", null);
  // an unreadable file is shown as the stock town, but it is never written over
  if (!isObj(raw) || !Array.isArray(raw.districts) || !Array.isArray(raw.places)) return false;
  const town = readTown(fsx);
  const offered = new Set(town.offered);
  const flats = new Set(town.districts.filter((d) => d.kind === APT).map((d) => d.id));
  const quarter = town.districts.find((d) => d.kind === "fantasy" && town.places.some((p) => p.district === d.id && p.icon.startsWith(GROVE_ICON)));
  let count = town.places.filter((p) => !p.owner && !flats.has(p.district)).length;
  let changed = false;
  for (const p of [...stockTown().places, ...quarterPlaces().map((q) => ({ ...q, district: quarter ? quarter.id : "" }))]) {
    if (offered.has(p.id) || !town.districts.some((d) => d.id === p.district)) continue;
    if (!town.places.some((x) => x.id === p.id)) {
      if (count >= MAX_PLACES) break;
      town.places.push(p);
      count++;
    }
    offered.add(p.id);
    changed = true;
  }
  if (changed) writeTown(fsx, { ...town, offered: [...offered] });
  return changed;
}

const ACTION_ID = /^[A-Za-z0-9_-]{1,40}$/;
const SKILL_ID = /^[A-Za-z0-9_-]{1,24}$/;
const MAX_ACTIONS = 6;
const MAX_MONEY = 10000;
const isMoney = (v) => Number.isInteger(v) && v >= 0 && v <= MAX_MONEY;

/** A place's actions as stored, each checked again; a bad one is dropped. */
export function cleanActions(v) {
  const out = [];
  for (const a of Array.isArray(v) ? v : []) {
    if (!isObj(a) || typeof a.id !== "string" || !ACTION_ID.test(a.id) || out.some((x) => x.id === a.id)) continue;
    const kind = a.kind === "work" || a.kind === "buy" ? a.kind : "";
    const label = oneLine(a.label, 40);
    if (!kind || !label || !Number.isInteger(a.minutes) || a.minutes < 1 || a.minutes > 480) continue;
    if (kind === "work") {
      if (!isMoney(a.pay)) continue;
      const xp = {};
      for (const [k, n] of Object.entries(isObj(a.xp) ? a.xp : {})) if (SKILL_ID.test(k) && Number.isInteger(n) && n >= 1 && n <= 100 && Object.keys(xp).length < 4) xp[skillId(k)] = n;
      out.push({ id: a.id, kind, label, minutes: a.minutes, pay: a.pay, xp });
    } else {
      if (!isMoney(a.cost)) continue;
      out.push({ id: a.id, kind, label, minutes: a.minutes, cost: a.cost });
    }
    const need = {};
    for (const [k, n] of Object.entries(isObj(a.need) ? a.need : {})) if (SKILL_ID.test(k) && Number.isInteger(n) && n >= 1 && n <= 10 && Object.keys(need).length < 4) need[skillId(k)] = n;
    if (Object.keys(need).length) out[out.length - 1].need = need;
    if (out.length >= MAX_ACTIONS) break;
  }
  return out;
}

function cleanGrid(v) {
  if (!Array.isArray(v) || v.length !== 8) return null;
  const out = [];
  for (const row of v) {
    if (!Array.isArray(row) || row.length !== 7) return null;
    out.push(row.map((x) => (x ? 1 : 0)));
  }
  return out;
}

const PICTURE_PARTS = { day: "background", evening: "backgroundEvening", night: "backgroundNight" };

function cleanPlace(x, districtIds) {
  if (!isObj(x) || typeof x.id !== "string" || !ID.test(x.id) || !districtIds.has(x.district) || !str(x.name)) return null;
  const open = cleanGrid(x.open);
  if (!open) return null;
  const by = x.by === "you" || x.by === "pack" ? x.by : "stock";
  const seats = Number.isInteger(x.seats) && x.seats >= 1 && x.seats <= 200 ? x.seats : 6;
  // a stock place whose file has no `actions` yet gets the stock ones (not written back). A place with the key keeps what it lists;
  // an untouched stock place with a non-empty list also gets the stock jobs behind a skill level, which came after its file was written
  const hasActions = Array.isArray(x.actions);
  let actions = hasActions ? cleanActions(x.actions) : by === "stock" ? stockActions(x.id) : [];
  if (hasActions && by === "stock" && actions.length) actions = [...actions, ...stockActions(x.id).filter((s) => s.need && !actions.some((a) => a.id === s.id))].slice(0, MAX_ACTIONS);
  return {
    id: x.id,
    district: x.district,
    name: oneLine(x.name, 60),
    kind: KINDS.includes(x.kind) ? x.kind : "custom",
    icon: oneLine(x.icon, 8) || "📍",
    text: oneLine(x.text, 160),
    ...(typeof x.picture === "string" && ASSET.test(x.picture) ? { picture: x.picture } : {}),
    ...(typeof x.background === "string" && ASSET.test(x.background) ? { background: x.background } : {}),
    ...(typeof x.backgroundEvening === "string" && ASSET.test(x.backgroundEvening) ? { backgroundEvening: x.backgroundEvening } : {}),
    ...(typeof x.backgroundNight === "string" && ASSET.test(x.backgroundNight) ? { backgroundNight: x.backgroundNight } : {}),
    // its day picture is one of the app's own, so the rest of that set may be added later
    ...(x.stockArt === true && typeof x.background === "string" && ASSET.test(x.background) ? { stockArt: true } : {}),
    // the parts of the day it was ever given a picture for: one the user took away is not put back by itself
    ...(Array.isArray(x.pictured) && x.pictured.some((k) => PICTURE_PARTS[k]) ? { pictured: Object.keys(PICTURE_PARTS).filter((k) => x.pictured.includes(k)) } : {}),
    open,
    tags: (Array.isArray(x.tags) ? x.tags : []).map((t) => oneLine(t, 24).toLowerCase()).filter(Boolean).slice(0, 12),
    seats,
    ...(hasActions || actions.length ? { actions } : {}),
    by,
    // a persona's own cafe, bar or workshop: its kind alone decides the hours, the seats and what is done there (docs/BUSINESS.md)
    ...(typeof x.owner === "string" && OWNER.test(x.owner) ? { ...venueFixed(venueKindOf(x.kind)), owner: x.owner } : {}),
  };
}

/**
 * The hand-made order of a district's drawing (#458): `{ g, at: { <place id>: lot index } }`, the lots of a grid `g` a side (the drawing's
 * own geometry, src/screens/city/iso.ts) numbered back to front. Kept only while the grid is still that size: a district that gained
 * places and grew a row is drawn in its tiles' order again. Not a place field, so moving a building never turns a stock place into "yours".
 */
export function cleanLots(v) {
  if (!isObj(v) || !Number.isInteger(v.g) || v.g < 1 || v.g > 8 || !isObj(v.at)) return null;
  const at = {};
  const used = new Set();
  for (const [id, i] of Object.entries(v.at)) {
    if (!ID.test(id) || !Number.isInteger(i) || i < 0 || i >= v.g * v.g || used.has(i)) continue;
    used.add(i);
    at[id] = i;
  }
  return Object.keys(at).length ? { g: v.g, at } : null;
}

/** Where a district's medallion stands on the city map: {x, y} in percent of the picture, or null. */
export function cleanMapPos(v) {
  if (!isObj(v) || typeof v.x !== "number" || typeof v.y !== "number" || !Number.isFinite(v.x) || !Number.isFinite(v.y)) return null;
  const r = (n) => Math.round(Math.min(100, Math.max(0, n)) * 10) / 10;
  return { x: r(v.x), y: r(v.y) };
}

/** The places file as stored, or the stock town when it is missing or unreadable. */
export function readTown(fsx) {
  const d = readJson(fsx, "city/places.json", null);
  if (!isObj(d) || !Array.isArray(d.districts) || !Array.isArray(d.places)) return stockTown();
  // more maps than the first one (City): {id, name, background}; a district names its map with `mapId`, none = the first
  const maps = [];
  if (Array.isArray(d.maps)) {
    for (const m of d.maps) {
      if (!isObj(m) || typeof m.id !== "string" || !ID.test(m.id) || m.id === MAIN_MAP || maps.some((y) => y.id === m.id) || !str(m.name)) continue;
      maps.push({ id: m.id, name: oneLine(m.name, 40), ...(typeof m.background === "string" && ASSET.test(m.background) ? { background: m.background } : {}) });
      if (maps.length >= MAX_MAPS - 1) break;
    }
  }
  const mapIds = new Set(maps.map((m) => m.id));
  const districts = [];
  const seen = new Set();
  let plainDistricts = 0;
  for (const x of d.districts) {
    if (!isObj(x) || typeof x.id !== "string" || !ID.test(x.id) || seen.has(x.id) || !str(x.name)) continue;
    // an apartment needs its owner; it is outside the town's cap and has no place on a map
    const apt = x.kind === APT;
    const owner = apt && typeof x.owner === "string" && OWNER.test(x.owner) ? x.owner : "";
    if (apt && !owner) continue;
    if (!apt && plainDistricts >= MAX_DISTRICTS) continue;
    seen.add(x.id);
    if (!apt) plainDistricts++;
    const lots = apt ? null : cleanLots(x.lots);
    const pos = apt ? null : cleanMapPos(x.map);
    districts.push({ id: x.id, name: oneLine(x.name, 40), kind: DISTRICT_KINDS.includes(x.kind) ? x.kind : "custom", order: Number.isFinite(x.order) ? x.order : 99, by: x.by === "you" ? "you" : "stock", ...(owner ? { owner } : {}), ...(lots ? { lots } : {}), ...(pos ? { map: pos } : {}), ...(oneLine(x.text, 160) ? { text: oneLine(x.text, 160) } : {}), ...(!apt && typeof x.mapId === "string" && mapIds.has(x.mapId) ? { mapId: x.mapId } : {}), ...(typeof x.background === "string" && ASSET.test(x.background) ? { background: x.background, ...(x.stockArt === true ? { stockArt: true } : {}) } : {}) });
  }
  const ids = new Set(districts.map((x) => x.id));
  const aptIds = new Set(districts.filter((x) => x.kind === APT).map((x) => x.id));
  const places = [];
  const placeIds = new Set();
  let plainPlaces = 0;
  let aptPlaces = 0;
  for (const x of d.places) {
    const p = cleanPlace(x, ids);
    if (!p || placeIds.has(p.id) || p.id === HOME) continue;
    const inApt = aptIds.has(p.district);
    if (p.owner && !inApt) {
      placeIds.add(p.id);
      places.push(p);
      continue;
    }
    if (inApt ? aptPlaces >= MAX_APT_PLACES : plainPlaces >= MAX_PLACES) continue;
    placeIds.add(p.id);
    places.push(p);
    if (inApt) aptPlaces++;
    else plainPlaces++;
  }
  if (!districts.length) return stockTown();
  const mapPicture = isObj(d.map) && typeof d.map.background === "string" && ASSET.test(d.map.background) ? d.map.background : "";
  const mapName = isObj(d.map) ? oneLine(d.map.name, 40) : "";
  const first = { ...(mapName ? { name: mapName } : {}), ...(mapPicture ? { background: mapPicture } : {}) };
  // which stock places this town was ever given (see `offerPlaces`); a file from before that had the first eight
  const offered = Array.isArray(d.offered) ? [...new Set(d.offered.filter((x) => typeof x === "string" && ID.test(x)))].slice(0, 200) : FIRST_PLACES.slice();
  return { offered, districts: districts.sort((a, b) => a.order - b.order), places, ...(mapName || mapPicture ? { map: first } : {}), ...(maps.length ? { maps } : {}) };
}

const isOpen = (place, band, weekday) => place.open[band][weekday] === 1;

// ---------- profiles and the people they hold ----------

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

function readProfile(fsx, id) {
  if (!ID.test(String(id))) return null;
  // as they are now: a taste that has grown draws to other places, a bolder character goes out more
  const p = growthApply(readJson(fsx, "profiles/" + id + ".json", null), growthOf(readJson(fsx, "growth/" + id + ".json", null)));
  if (!isObj(p) || !str(p.name) || p.source === "persona") return null;
  return {
    id: String(id),
    name: str(p.name),
    hue: Number.isFinite(p.hue) ? p.hue : 200,
    picture: typeof p.picture === "string" && ASSET.test(p.picture) ? p.picture : "",
    schedule: p.schedule,
    adult: p.adult === true,
    interests: (Array.isArray(p.interests) ? p.interests : []).filter((x) => typeof x === "string" && str(x)).map((x) => str(x).toLowerCase()),
    lifeOn: !isObj(p.life) || p.life.on !== false,
    reach: growthReach(p),
    workplace: typeof p.workplace === "string" && ID.test(p.workplace) ? p.workplace : "",
  };
}

function profileIds(fsx) {
  try {
    return fsx.list("profiles").map((n) => /^([A-Za-z0-9_-]{1,60})\.json$/.exec(n)).filter(Boolean).map((m) => m[1]).sort();
  } catch {
    return [];
  }
}

/** The characters `id` follows or is a pen friend of or closer to: a Set of profile ids. Read only; Life writes the list. */
function closeOf(fsx, id) {
  const d = readJson(fsx, "life/people/" + id + ".json", null);
  const out = new Set();
  for (const p of isObj(d) && Array.isArray(d.people) ? d.people : []) {
    if (!isObj(p) || typeof p.key !== "string" || !p.key.startsWith("c:")) continue;
    const other = p.key.slice(2);
    if (!ID.test(other)) continue;
    if (p.fol === true || LEVELS.indexOf(p.lvl) >= CLOSE_FROM) out.add(other);
  }
  return out;
}

/** Ties that put two profiles at one workplace when one of them has none of its own. */
const WORK_TIES = ["boss", "subordinate", "colleague"];
/** Ties that may share a flat (the user's switch "Live together" on the tie). */
export const HOME_TIES = ["spouse", "parent", "child", "sibling", "relative", "partner", "dating"];

/** The character ids `id` is tied to by a tie of `types` (with `home`, only ties the user marked "Live together"), in id order. Read only. */
function tiedTo(fsx, id, types, home) {
  const d = readJson(fsx, "life/people/" + id + ".json", null);
  const out = [];
  for (const p of isObj(d) && Array.isArray(d.people) ? d.people : []) {
    if (!isObj(p) || typeof p.key !== "string" || !p.key.startsWith("c:") || !Array.isArray(p.ties)) continue;
    const other = p.key.slice(2);
    if (!ID.test(other) || other === id) continue;
    if (p.ties.some((t) => isObj(t) && types.includes(t.type) && (!home || t.home === true))) out.push(other);
  }
  return out.sort();
}

/**
 * Where a profile works: its own `workplace` (Profiles > Life), else the workplace of the first character (in id order) it is tied to as boss,
 * subordinate or colleague that has one of its own. Only a place that exists counts. `byId`: Map of profile id -> profile (readProfile).
 */
export function workplaceOf(fsx, profile, byId, placeIds) {
  if (profile.workplace && placeIds.has(profile.workplace)) return profile.workplace;
  for (const other of tiedTo(fsx, profile.id, WORK_TIES, false)) {
    const o = byId.get(other);
    if (o && o.workplace && placeIds.has(o.workplace)) return o.workplace;
  }
  return "";
}

/** The groups of profiles that live together: joined by a family or romantic tie the user marked "Live together" on either side; at most 6 in one flat. */
export function homeGroups(fsx, ids) {
  const want = new Set(ids);
  const parent = new Map(ids.map((id) => [id, id]));
  const find = (x) => {
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r);
    return r;
  };
  for (const id of ids) {
    for (const other of tiedTo(fsx, id, HOME_TIES, true)) {
      if (!want.has(other)) continue;
      const a = find(id);
      const b = find(other);
      if (a !== b) parent.set(a < b ? b : a, a < b ? a : b);
    }
  }
  const groups = new Map();
  for (const id of ids) {
    const r = find(id);
    groups.set(r, [...(groups.get(r) || []), id]);
  }
  return [...groups.values()].filter((g) => g.length >= 2).map((g) => g.sort().slice(0, 6));
}

/** How well the character knows the user's active persona: an index into LEVELS (0 when the list says nothing). */
function levelOfUser(fsx, id, personaId) {
  if (!personaId) return 0;
  const d = readJson(fsx, "life/people/" + id + ".json", null);
  for (const p of isObj(d) && Array.isArray(d.people) ? d.people : []) if (isObj(p) && p.key === "u:" + personaId) return Math.max(0, LEVELS.indexOf(p.lvl));
  return 0;
}

// ---------- homes ----------

export function readHomes(fsx) {
  const d = readJson(fsx, "city/homes.json", null);
  const buildings = [];
  const seen = new Set();
  for (const b of isObj(d) && Array.isArray(d.buildings) ? d.buildings : []) {
    if (!isObj(b) || typeof b.id !== "string" || !ID.test(b.id) || seen.has(b.id) || !Number.isInteger(b.n) || b.n < 1) continue;
    seen.add(b.id);
    buildings.push({ id: b.id, n: b.n, flats: Number.isInteger(b.flats) && b.flats >= 1 && b.flats <= 40 ? b.flats : FLATS_PER_BUILDING });
  }
  const flats = {};
  if (isObj(d) && isObj(d.flats)) {
    for (const [k, v] of Object.entries(d.flats)) {
      if (ID.test(k) && isObj(v) && seen.has(v.b) && Number.isInteger(v.n) && v.n >= 1) flats[k] = { b: v.b, n: v.n };
    }
  }
  return { buildings: buildings.sort((a, b) => a.n - b.n), flats };
}

/**
 * Gives every profile in `ids` a flat (the first free one, a new building when all are full) and frees the flats of profiles that are
 * gone. `groups` (shared flats, `homeGroups`): lists of profile ids that live together; a group lives in the flat of its first member that
 * has one. A profile that shared a flat with others it no longer lives with moves out to a free flat (the first holder in id order stays).
 * Pure: returns the new homes and whether anything changed.
 */
export function assignHomes(homes, ids, groups) {
  const buildings = homes.buildings.map((b) => ({ ...b }));
  const flats = {};
  const want = new Set(ids);
  const keyOf = (v) => v.b + "#" + v.n;
  const groupOf = new Map();
  for (const g of Array.isArray(groups) ? groups : []) {
    const members = [...new Set(g.filter((x) => want.has(x)))].sort();
    if (members.length >= 2) for (const m of members) if (!groupOf.has(m)) groupOf.set(m, members);
  }
  for (const [k, v] of Object.entries(homes.flats)) if (want.has(k)) flats[k] = v;
  const holders = new Map();
  for (const id of Object.keys(flats).sort()) holders.set(keyOf(flats[id]), [...(holders.get(keyOf(flats[id])) || []), id]);
  for (const list of holders.values()) for (const other of list.slice(1)) if (!(groupOf.get(other) || []).includes(list[0])) delete flats[other];
  const spotFor = () => {
    const taken = new Set(Object.values(flats).map(keyOf));
    for (const b of buildings) for (let n = 1; n <= b.flats; n++) if (!taken.has(b.id + "#" + n)) return { b: b.id, n };
    const n = buildings.reduce((m, b) => Math.max(m, b.n), 0) + 1;
    buildings.push({ id: "b" + n, n, flats: FLATS_PER_BUILDING });
    return { b: "b" + n, n: 1 };
  };
  for (const g of new Set(groupOf.values())) {
    const anchor = g.find((m) => flats[m]) || g[0];
    if (!flats[anchor]) flats[anchor] = spotFor();
    for (const m of g) if (m !== anchor) flats[m] = { b: flats[anchor].b, n: flats[anchor].n };
  }
  for (const id of ids) if (!flats[id]) flats[id] = spotFor();
  const changed = JSON.stringify({ buildings, flats }) !== JSON.stringify({ buildings: homes.buildings, flats: homes.flats });
  return { homes: { buildings, flats }, changed };
}

// ---------- who is where ----------

const fnv = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};
/** A small seeded generator (mulberry32): the same seed gives the same draws. */
export function seeded(seed) {
  let a = fnv(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// <fest-shared>
/**
 * The evenings of the town the character `id` goes to (the festivals plugin's `festivals.json`, read only; docs/FESTIVALS.md), oldest first:
 * [{id, kind, what, place, name, slot, host, persona, with, others (names), state, done}]; [] when they are switched off. `what` is the evening in words, as the
 * character would hear it. Identical in every plugin that reads it: test/festivals.test.ts pins the copies.
 */
function festivalsOf(fsx, id) {
  const d = readJson(fsx, "festivals.json", null);
  const me = (x) => x.people.find((p) => isObj(p) && p.id === id && p.answer === "yes");
  const list = (isObj(d) && Array.isArray(d.items) ? d.items : []).filter((x) => isObj(x) && (x.state === "ahead" || x.state === "held") && Number.isFinite(x.slot) && ID.test(String(x.place)) && Array.isArray(x.people) && me(x));
  if (!list.length) return [];
  const s = readJson(fsx, "settings.json", null);
  if (isObj(s) && isObj(s.life) && (s.life.on === false || s.life.festivals === false)) return [];
  const words = (v) => String(v || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
  const nameOf = (x) => (ID.test(String(x)) ? words((readJson(fsx, "profiles/" + x + ".json", null) || {}).name) : "");
  return list.map((x) => ({
    id: String(x.id),
    kind: String(x.kind),
    what: x.kind === "fair" ? "the town's fair" : x.kind === "concert" ? "a concert for the whole town" : x.kind === "party" ? "a party at somebody's home" : x.host === id ? "your own birthday party" : nameOf(x.host) + "'s birthday party",
    place: x.place,
    name: words(x.name),
    slot: x.slot,
    host: String(x.host || ""),
    persona: String(x.persona || ""),
    with: nameOf(me(x).with),
    others: x.people.filter((p) => isObj(p) && p.answer === "yes" && p.id !== id && p.id !== me(x).with).map((p) => nameOf(p.id)).filter(Boolean).slice(0, 5),
    state: x.state,
    done: Number.isFinite(x.done) ? x.done : 0,
  }));
}
// </fest-shared>

/** The word for being at a party in the user's flat: no place of the town, so nobody who reads `city/now.json` learns the room. */
const PARTY = "party";
/** The evening of the town the character is at in the hours of `now`: {place: an id or "party", kind, with (a name)} or null. */
export function festNow(fsx, id, now) {
  const x = festivalsOf(fsx, id).find((f) => now >= f.slot && now < f.slot + INVITE_BAND_MS);
  return x ? { place: x.persona ? PARTY : x.place, kind: x.kind, with: x.with } : null;
}
/** The evening that is on now, whoever is there: {kind, place, persona} or null. */
function festOn(fsx, now) {
  const d = readJson(fsx, "festivals.json", null);
  const x = (isObj(d) && Array.isArray(d.items) ? d.items : []).find((f) => isObj(f) && (f.state === "ahead" || f.state === "held") && Number.isFinite(f.slot) && now >= f.slot && now < f.slot + INVITE_BAND_MS);
  const s = x ? readJson(fsx, "settings.json", null) : null;
  return !x || (isObj(s) && isObj(s.life) && (s.life.on === false || s.life.festivals === false)) ? null : { kind: String(x.kind), place: String(x.place), persona: String(x.persona || "") };
}

const interestHits = (profile, place) => {
  let n = 0;
  for (const i of profile.interests) for (const t of place.tags) if (i === t || (t.length >= 4 && i.includes(t)) || (i.length >= 4 && t.includes(i))) n++;
  return n;
};

/**
 * Where `profile` is in `band`: a place id or "home". `c` = {places, band, weekday, day, tz, now, seats: {placeId: count}, placed: {profileId: placeId},
 * close: Set of profile ids, venue: `venueFor`}. The same inputs give the same answer.
 */
export function placeAt(profile, c) {
  if (!profile.lifeOn) return HOME;
  // someone who invited the user keeps their word, and so do two characters who agreed to meet (docs/MEETINGS.md): they are there, whatever the draw, the seats or the schedule say (docs/INVITES.md)
  if (c.invite) {
    const v = c.places.find((p) => p.id === c.invite);
    if (v && isOpen(v, c.band, c.weekday)) return v.id;
  }
  // an evening of the whole town, or a party: it has its own hours, and there is room for everybody (docs/FESTIVALS.md)
  if (c.fest && (c.fest === PARTY || c.places.some((p) => p.id === c.fest))) return c.fest;
  const status = statusAt(profile.schedule, new Date(c.now), c.tz);
  if (status === "off") return HOME;
  if (status === "na" || status === "dnd") {
    const workplace = typeof c.workplace === "string" ? c.workplace : profile.workplace;
    if (isWorkBand(c.band, c.weekday) && workplace) {
      const w = c.places.find((p) => p.id === workplace);
      if (w && isOpen(w, c.band, c.weekday) && (c.seats[w.id] || 0) < w.seats) return w.id;
    }
    return HOME;
  }
  // a step toward the character's own aim comes before a shift and the draw (docs/GOALS.md)
  if (c.aim && c.aim !== HOME) {
    const a = c.places.find((p) => p.id === c.aim);
    if (a && isOpen(a, c.band, c.weekday) && (c.seats[a.id] || 0) < a.seats) return a.id;
  } else if (c.aim) return HOME;
  // their hours at the user's own place (docs/BUSINESS.md); a full room has a place behind the counter
  const venue = c.venue || null;
  if (venue && venue.shift && c.places.some((p) => p.id === venue.place && isOpen(p, c.band, c.weekday))) return venue.place;
  const options = [{ id: HOME, w: 1.5 / (profile.reach || 1) }];
  for (const p of c.places) {
    if (!isOpen(p, c.band, c.weekday) || (c.seats[p.id] || 0) >= p.seats) continue;
    // strangers do not turn up at the user's own place
    if (p.owner && !(venue && venue.place === p.id && venue.pull > 0)) continue;
    let nearby = 0;
    for (const [other, at] of Object.entries(c.placed)) if (at === p.id && c.close.has(other)) nearby++;
    options.push({ id: p.id, w: 1 + 2 * interestHits(profile, p), nearby: Math.min(nearby, 3) });
  }
  // company pulls as strongly in a town of twenty places as in one of eight: more doors must not mean fewer meetings
  const pull = 1.5 * Math.max(1, (options.length - 1) / 8) * (c.mood === "high" ? 2 : c.mood === "good" ? 1.4 : 1) * (profile.reach || 1);
  for (const o of options) o.w += pull * (o.nearby || 0);
  const own = venue && venue.pull > 0 ? options.find((o) => o.id === venue.place) : null;
  if (own) own.w += venue.pull * options.reduce((s, o) => s + o.w, 0);
  // a bad day is for staying in: about half of the time in low spirits, a quarter when only a little down
  if (c.mood === "low" || c.mood === "down") options[0].w += (c.mood === "low" ? 1 : 0.3) * options.slice(1).reduce((s, o) => s + o.w, 0);
  const total = options.reduce((s, o) => s + o.w, 0);
  let r = seeded(profile.id + "|" + c.day + "|" + c.band)() * total;
  for (const o of options) {
    r -= o.w;
    if (r < 0) return o.id;
  }
  return HOME;
}

// <invite-shared>
/** An invitation lasts one 3-hour band; what came of it is remembered for three days. */
const INVITE_BAND_MS = 3 * 3600 * 1000;
const INVITE_RECENT_MS = 3 * 24 * 3600 * 1000;
/**
 * The newest invitation of the character `id` to a persona ("" = any persona) that still matters: {item, phase} or null. The phase is "ahead" and
 * "now" for one that stands, then "no", "kept", "missed" (they said they would come) or "unanswered". The messenger's `invites.json`, read only
 * everywhere else. Identical in the messenger, scenes and city plugins: test/invites.test.ts pins the copies.
 */
export function inviteOf(fsx, id, persona, now) {
  const d = readJson(fsx, "invites.json", null);
  const list = isObj(d) && Array.isArray(d.items) ? d.items : [];
  for (let i = list.length - 1; i >= 0; i--) {
    const x = list[i];
    if (!isObj(x) || x.profile !== id || (persona && x.persona !== persona) || x.state === "draft" || !Number.isFinite(x.slot) || !ID.test(String(x.place))) continue;
    const end = x.slot + INVITE_BAND_MS;
    const open = x.state === "asked" || x.state === "yes";
    if (open && now < end) return { item: x, phase: now < x.slot ? "ahead" : "now" };
    if (now - end > INVITE_RECENT_MS) return null;
    return { item: x, phase: open ? (x.state === "yes" ? "missed" : "unanswered") : String(x.state) };
  }
  return null;
}
// </invite-shared>

/** The step a character takes toward its own aim in the band of `now`: {place: id | "home", text}, or null. The goals plugin's file, read only. */
export function aimNow(fsx, id, now, tz) {
  const d = readJson(fsx, "goals/" + id + ".json", null);
  const g = isObj(d) && d.paused !== true && isObj(d.goal) && Array.isArray(d.goal.steps) ? d.goal : null;
  const step = g ? g.steps.find((s) => isObj(s) && s.state === "wait") : null;
  if (!step || !Number.isFinite(step.slot) || !step.slot || bandNow(step.slot + 60000, tz).id !== bandNow(now, tz).id) return null;
  const s = readJson(fsx, "settings.json", null);
  if (isObj(s) && isObj(s.life) && (s.life.on === false || s.life.goals === false)) return null;
  return { place: ID.test(String(step.place)) ? step.place : HOME, text: str(step.text).slice(0, 140) };
}

/** The place where the character waits for a persona it invited ("" = any persona) now, or "". */
const waitingAt = (fsx, id, persona, now) => {
  const v = inviteOf(fsx, id, persona, now);
  return v && v.phase === "now" ? v.item.place : "";
};

/** How a character feels today (the life plugin's `life/spirits.json`, read only; docs/MOOD.md): "low", "down", "good", "high", or "" for an ordinary day. */
export function spiritsNow(fsx, id, now) {
  const d = readJson(fsx, "life/spirits.json", null);
  const x = isObj(d) && isObj(d.by) && Number.isFinite(d.at) && Math.abs(now - d.at) < 6 * 3600 * 1000 ? d.by[id] : null;
  if (!isObj(x) || !["low", "down", "good", "high"].includes(x.level)) return "";
  const s = readJson(fsx, "settings.json", null);
  return isObj(s) && isObj(s.life) && (s.life.on === false || s.life.spirits === false) ? "" : x.level;
}

/** The meeting two characters agreed on for the hours of `now` (the meetings plugin's file, docs/MEETINGS.md): {place, with} or null. */
export function meetingNow(fsx, id, now) {
  const d = readJson(fsx, "meetings.json", null);
  const x = (isObj(d) && Array.isArray(d.items) ? d.items : []).find((m) => isObj(m) && (m.a === id || m.b === id) && (m.state === "ahead" || m.state === "held") && Number.isFinite(m.slot) && now >= m.slot && now < m.slot + 3 * 3600 * 1000);
  if (!x || !ID.test(String(x.place)) || !ID.test(String(x.a)) || !ID.test(String(x.b))) return null;
  const s = readJson(fsx, "settings.json", null);
  if (isObj(s) && isObj(s.life) && (s.life.on === false || s.life.meetings === false)) return null;
  return { place: x.place, with: x.a === id ? x.b : x.a };
}

/** The talk of a town story that is set for the hours of `now` (the tales plugin's file, docs/STORIES.md): {place, with} or null. */
export function taleNow(fsx, id, now) {
  const d = readJson(fsx, "tales.json", null);
  const x = (isObj(d) && Array.isArray(d.items) ? d.items : []).find((t) => isObj(t) && t.state === "running" && Array.isArray(t.spots));
  const spot = x ? x.spots.find((s) => isObj(s) && Array.isArray(s.who) && s.who.length === 2 && s.who.includes(id) && Number.isFinite(s.slot) && now >= s.slot && now < s.slot + 3 * 3600 * 1000) : null;
  if (!spot || !ID.test(String(spot.place)) || !spot.who.every((w) => ID.test(String(w)))) return null;
  const s = readJson(fsx, "settings.json", null);
  if (isObj(s) && isObj(s.life) && (s.life.on === false || s.life.tales === false)) return null;
  return { place: spot.place, with: spot.who[0] === id ? spot.who[1] : spot.who[0] };
}

/** Everyone's place for the current band: {<profileId>: placeId | "home"}. Profiles are taken in id order so the result is the same for every reader. */
export function whereAll(fsx, now, tz) {
  const { band, weekday, day } = bandNow(now, tz);
  const places = readTown(fsx).places;
  const placeIds = new Set(places.map((p) => p.id));
  const seats = {};
  const placed = {};
  const profiles = profileIds(fsx).map((id) => readProfile(fsx, id)).filter(Boolean);
  const byId = new Map(profiles.map((p) => [p.id, p]));
  const own = openVenue(fsx);
  for (const p of profiles) {
    const id = p.id;
    const at = placeAt(p, { venue: venueFor(fsx, p, own, band, weekday), places, band, weekday, day, tz, now, seats, placed, close: closeOf(fsx, id), aim: (aimNow(fsx, id, now, tz) || {}).place, mood: spiritsNow(fsx, id, now), invite: waitingAt(fsx, id, "", now) || (meetingNow(fsx, id, now) || taleNow(fsx, id, now) || {}).place || "", fest: (festNow(fsx, id, now) || {}).place || "", workplace: workplaceOf(fsx, p, byId, placeIds) });
    placed[id] = at;
    if (at !== HOME && at !== PARTY) seats[at] = (seats[at] || 0) + 1;
  }
  return placed;
}

export const bandId = (now, tz) => bandNow(now, tz).id;

// ---------- the clock file ----------

const CLOCK_FILE = ".cache/city/clock.json";
const CLOCK_GAP_MS = 10 * 60000;

/** The clock file as stored, or null when it is missing or not ours. */
export function readClock(fsx) {
  const d = readJson(fsx, CLOCK_FILE, null);
  if (!isObj(d) || d.v !== 1 || typeof d.at !== "number" || !Number.isFinite(d.at)) return null;
  const g = isObj(d.gap) && Number.isFinite(d.gap.from) && Number.isFinite(d.gap.to) ? { from: d.gap.from, to: d.gap.to, ...(Number.isFinite(d.gap.caught) ? { caught: d.gap.caught } : {}) } : null;
  return {
    v: 1,
    at: d.at,
    tz: Number.isFinite(d.tz) ? d.tz : null,
    day: typeof d.day === "string" ? d.day : "",
    band: num(d.band),
    weekday: num(d.weekday),
    minute: num(d.minute),
    bandId: typeof d.bandId === "string" ? d.bandId : "",
    lastTick: Number.isFinite(d.lastTick) ? d.lastTick : null,
    gap: g,
  };
}

/** Marks the gap of the clock file as caught up at `now` (the characters' purses were replayed); a newer gap replaces the mark. */
export function markCaught(fsx, now) {
  const c = readClock(fsx);
  if (!c || !c.gap || c.gap.caught) return;
  try {
    fsx.write(CLOCK_FILE, JSON.stringify({ ...c, gap: { ...c.gap, caught: now } }));
  } catch {
    // the replay is not repeated either way: the purses remember the band they were paid up to
  }
}

/** Writes the clock for `now`: the time by the user's offset, the previous tick, and the gap when the app was closed for over 10 minutes. */
export function writeClock(fsx, now, tz) {
  const prev = readClock(fsx);
  const b = bandNow(now, tz);
  const lastTick = prev ? prev.at : null;
  const gap = prev && now - prev.at > CLOCK_GAP_MS ? { from: prev.at, to: now } : prev ? prev.gap : null;
  const rec = { v: 1, at: now, tz: Number.isFinite(tz) ? tz : null, day: b.day, band: b.band, weekday: b.weekday, minute: b.minute, bandId: b.id, lastTick, gap };
  try {
    fsx.write(CLOCK_FILE, JSON.stringify(rec));
  } catch {
    // a failed write only means the file is a minute old
  }
  return rec;
}

// ---------- settings ----------

function readTz(fsx) {
  const r = readJson(fsx, "settings.json", null);
  const tz = isObj(r) ? r.tzOffset : null;
  return typeof tz === "number" && Number.isFinite(tz) && Math.abs(tz) <= 840 ? tz : null;
}

function readNow(fsx) {
  const d = readJson(fsx, "city/now.json", null);
  if (!isObj(d) || typeof d.id !== "string" || !isObj(d.where)) return null;
  const where = {};
  for (const [k, v] of Object.entries(d.where)) if (ID.test(k) && typeof v === "string" && (v === HOME || ID.test(v))) where[k] = v;
  return { id: d.id, at: num(d.at), where };
}

// ---------- the view ----------

/** Everyone's place for the current band: the stored one, or worked out on the spot (nothing is written). */
function whereNow(fsx, now, tz) {
  const stored = readNow(fsx);
  return stored && stored.id === bandId(now, tz) ? stored.where : whereAll(fsx, now, tz);
}

export function cityView(fsx, now) {
  const tz = readTz(fsx);
  const town = readTown(fsx);
  const { band, weekday } = bandNow(now, tz);
  const where = whereNow(fsx, now, tz);
  const purses = readPurses(fsx);
  const profiles = profileIds(fsx).map((id) => readProfile(fsx, id)).filter(Boolean);
  const byId = Object.fromEntries(profiles.map((p) => [p.id, p]));
  const at = (p) => where[p.id] || HOME;
  const statusOf = (p) => statusAt(p.schedule, new Date(now), tz);
  const personaId = (() => {
    const you = readJson(fsx, "you.json", null);
    return isObj(you) && typeof you.active === "string" && ID.test(you.active) ? you.active : "";
  })();
  /** What brought them here: they wait for the user, or a step toward their own aim. */
  const doing = (id, place) => {
    if (personaId && waitingAt(fsx, id, personaId, now) === place) return { waits: true };
    const m = meetingNow(fsx, id, now) || taleNow(fsx, id, now);
    if (m && m.place === place && byId[m.with] && at(byId[m.with]) === place) return { meets: byId[m.with].name };
    const f = festNow(fsx, id, now);
    if (f && (f.place === place || (f.place === PARTY && fest && fest.place === place))) return { fest: f.kind, ...(f.with ? { along: f.with } : {}) };
    const a = aimNow(fsx, id, now, tz);
    return a && a.place === place && a.text ? { doing: a.text } : {};
  };
  // an apartment is the active persona's alone: another persona's is not in the view at all
  const mine = activePersonaId(fsx);
  // a party is the business of the persona whose flat it is in
  const evening = festOn(fsx, now);
  const fest = evening && (!evening.persona || evening.persona === mine) ? evening : null;
  const apartment = mine ? town.districts.find((d) => d.kind === APT && d.owner === "u:" + mine) : null;
  const districts = town.districts
    .filter((d) => d.kind !== "homes" && (d.kind !== APT || d === apartment))
    .map((d) => ({
      id: d.id,
      name: d.name,
      kind: d.kind,
      by: d.by,
      ...(d.owner ? { owner: d.owner } : {}),
      ...(d.background ? { background: d.background } : {}),
      ...(d.stockArt ? { stockArt: true } : {}),
      ...(d.lots ? { lots: d.lots } : {}),
      ...(d.map ? { map: d.map } : {}),
      ...(d.text ? { text: d.text } : {}),
      ...(d.mapId ? { mapId: d.mapId } : {}),
      places: town.places
        .filter((p) => p.district === d.id)
        .map((p) => ({
          id: p.id,
          name: p.name,
          kind: p.kind,
          icon: p.icon,
          text: p.text,
          ...(p.picture ? { picture: p.picture } : {}),
          ...(p.background ? { background: p.background } : {}),
          ...(p.backgroundEvening ? { backgroundEvening: p.backgroundEvening } : {}),
          ...(p.backgroundNight ? { backgroundNight: p.backgroundNight } : {}),
          ...(p.stockArt ? { stockArt: true } : {}),
          ...(p.pictured ? { pictured: p.pictured } : {}),
          by: p.by,
          district: p.district,
          tags: p.tags,
          // a room of the apartment is always open and nobody "is" there by the town's draw, but for the guests of a party (others are chosen when the scene starts)
          hours: d.kind === APT ? null : hoursOf(p.open),
          open: d.kind === APT || (fest && fest.place === p.id) ? true : isOpen(p, band, weekday),
          seats: p.seats,
          ...(p.owner ? { mine: true } : {}),
          actions: p.actions || [],
          people: (d.kind === APT && !(fest && fest.place === p.id) ? [] : profiles.filter((x) => at(x) === (d.kind === APT ? PARTY : p.id))).map((x) => ({ id: x.id, name: x.name, hue: x.hue, picture: x.picture, status: statusOf(x), coins: purseOf(purses, x.id), ...(spiritsNow(fsx, x.id, now) ? { mood: spiritsNow(fsx, x.id, now) } : {}), ...doing(x.id, p.id), ...(x.adult === true ? { adult: true } : {}) })),
        })),
    }));
  const homes = readHomes(fsx);
  const buildings = homes.buildings.map((b) => ({
    id: b.id,
    n: b.n,
    doors: Object.entries(homes.flats)
      .filter(([id, f]) => f.b === b.id && byId[id])
      .sort((x, y) => x[1].n - y[1].n)
      .map(([id, f]) => {
        const p = byId[id];
        const home = at(p) === HOME;
        const state = home ? (statusOf(p) === "off" ? "dark" : "lit") : "out";
        const knows = levelOfUser(fsx, id, personaId) >= KNOW_FROM;
        return { id, name: p.name, hue: p.hue, picture: p.picture, flat: f.n, ...(p.adult === true ? { adult: true } : {}), state, ...(state === "out" && knows ? { where: at(p) } : {}) };
      }),
  }));
  const hasHomesDistrict = town.districts.some((d) => d.kind === "homes");
  return {
    ...(fest ? { fest: { kind: fest.kind, place: fest.place } } : {}),
    band,
    from: band * 3,
    to: band * 3 + 3,
    districts,
    apartment: apartment ? apartment.id : "",
    homes: { buildings: hasHomesDistrict ? buildings : [] },
    homesDistrict: hasHomesDistrict ? town.districts.find((d) => d.kind === "homes").id : "",
    homesName: hasHomesDistrict ? town.districts.find((d) => d.kind === "homes").name : "",
    homesBy: hasHomesDistrict ? town.districts.find((d) => d.kind === "homes").by : "stock",
    homesBackground: hasHomesDistrict ? town.districts.find((d) => d.kind === "homes").background || "" : "",
    ...(hasHomesDistrict && town.districts.find((d) => d.kind === "homes").map ? { homesMap: town.districts.find((d) => d.kind === "homes").map } : {}),
    mapBackground: town.map && town.map.background ? town.map.background : "",
    ...(hasHomesDistrict && town.districts.find((d) => d.kind === "homes").mapId ? { homesMapId: town.districts.find((d) => d.kind === "homes").mapId } : {}),
    maps: [{ id: MAIN_MAP, name: town.map && town.map.name ? town.map.name : "", background: town.map && town.map.background ? town.map.background : "" }, ...(town.maps || []).map((m) => ({ id: m.id, name: m.name, background: m.background || "" }))].map((m) => ({
      ...m,
      quarters: town.districts.filter((d) => d.kind !== APT && (d.mapId || MAIN_MAP) === m.id).length,
      scenes: town.places.filter((p) => town.districts.find((d) => d.id === p.district)?.kind !== APT && (town.districts.find((d) => d.id === p.district)?.mapId || MAIN_MAP) === m.id).length,
    })),
    empty: profiles.length === 0,
    you: youView(fsx, now, tz),
    venue: venueView(fsx, now, tz),
  };
}

// ---------- the resident: wallet, skills and shifts (the user's persona) ----------

const START_COINS = 100;
// Where the resident is: "" is at home (the start), else a place id. An action needs the resident at its place. Walking inside one quarter is free and
// instant; to another quarter it costs WALK_COST coins and WALK_MINUTES minutes (busy, nothing else meanwhile); a teleport costs TELEPORT_COST and is instant.
export const TRAVEL = { walkCost: 2, walkMinutes: 15, teleportCost: 10 };
const START_PURSE = 50;
const PURSE_MAX = 100000;
const WORK_DAYS = 14;
const SPEND_CHANCE = 0.35;
const PURSE_FILE = "city/purses.json";
// Skill levels: level n needs 5 * n * (n + 1) / 2 experience (5, 15, 30, 50 ...), at most level 10. Each level of the skills an action trains
// adds 10% to its pay (the sum of those levels counts, up to +100%). The page has the same two rules (wallet-rules.ts, pinned by a test).
const SKILL_MAX = 10;
const PAY_PER_LEVEL = 0.1;
const SHIFTS_PER_DAY = 3;
// Talking grows from scenes: one that ended (at most two days ago) with TALK_TURNS turns of the user's own gives TALK_XP, TALKS_PER_DAY times a local day.
const TALK_XP = 2;
const TALK_TURNS = 3;
const TALKS_PER_DAY = 3;
const TALK_WINDOW = 2 * 86400000;
// Business takes 10% a level off a purchase, at most half. The page has the same rule (wallet-rules.ts, pinned by a test).
const OFF_PER_LEVEL = 0.1;
const OFF_LEVELS = 5;
const LOG_MAX = 30;
const COINS_MAX = 1000000000;
const residentPath = (pid) => "city/residents/u-" + pid + ".json";

// ---------- the shop (docs/CITY-SHOP.md) ----------
// One catalogue for the online shop (delivered, for a fee) and the shop of the town (in hand, you must be there). Every thing sold does
// something; one that does not yet (`later`: gifts, things for a room) is shown and not sold. `keep`: bought once and kept.
export const DELIVERY = { fee: 3, minutes: 30 };
export const SHOP = {
  groceries: { name: "Basket of groceries", cost: 12 },
  thermos: { name: "Thermos of coffee", cost: 15 },
  flowers: { name: "Bouquet", cost: 20, later: true },
  sweets: { name: "Box of sweets", cost: 15, later: true },
  book: { name: "Book", cost: 25, later: true },
  record: { name: "Vinyl record", cost: 30, later: true },
  sneakers: { name: "Comfortable sneakers", cost: 60, keep: true },
  suit: { name: "Business suit", cost: 150, keep: true, need: { business: 2 } },
  toolbox: { name: "Toolbox", cost: 120, keep: true },
  plant: { name: "Potted plant", cost: 30, later: true },
  lamp: { name: "Floor lamp", cost: 45, later: true },
  turntable: { name: "Record player", cost: 120, later: true, need: { craft: 2 } },
};
// What using a thing does, once a local day each: a home action takes time (it brings the resident home and is not a shift), the
// thermos gives one shift more today. The other kept things work by being owned.
const HOME_USES = {
  groceries: { action: "cook", label: "Cook at home", minutes: 30, xp: { cooking: 2 }, spent: true },
  toolbox: { action: "tinker", label: "Work with the tools", minutes: 30, xp: { craft: 1 }, spent: false },
};
const SNEAKERS_WALK = { walkCost: 0, walkMinutes: 5 };
const SUIT_BONUS = 0.1;
const STACK_MAX = 99;
const ORDERS_MAX = 5;
const isItem = (id) => Object.prototype.hasOwnProperty.call(SHOP, id);
const itemsText = (items) => Object.entries(items).map(([id, n]) => SHOP[id].name + (n > 1 ? " x" + n : "")).join(", ");
/** {itemId: count}, known items only. */
function cleanItems(v) {
  const out = {};
  for (const [k, n] of Object.entries(isObj(v) ? v : {})) if (isItem(k) && Number.isInteger(n) && n >= 1 && n <= STACK_MAX) out[k] = n;
  return out;
}
const travelFor = (res) => (res.bag.sneakers ? { ...TRAVEL, ...SNEAKERS_WALK } : TRAVEL);

/** The active persona's id, "" with none (a copy of the clubs plugin's and the forum's). */
function activePersonaId(fsx) {
  const y = readJson(fsx, "you.json", null);
  const list = (isObj(y) && Array.isArray(y.personas) ? y.personas : []).filter((x) => isObj(x) && typeof x.id === "string" && ID.test(x.id) && str(x.name));
  const p = list.find((x) => isObj(y) && x.id === y.active) || list[0];
  return p ? p.id : "";
}

/** The level of a skill with `xp` experience (0 to 10). */
export function levelOf(xp) {
  let n = 0;
  while (n < SKILL_MAX && xp >= (5 * (n + 1) * (n + 2)) / 2) n++;
  return n;
}
/** The experience the next level needs, null at the top. */
export const nextLevelAt = (xp) => {
  const n = levelOf(xp);
  return n >= SKILL_MAX ? null : (5 * (n + 1) * (n + 2)) / 2;
};
/** What a work action pays this resident now: its pay, plus 10% for each level of the skills it trains (the sum counts, at most +100%), plus 10% for the suit on work that trains business. */
export function payFor(res, action) {
  const sum = Object.keys(isObj(action.xp) ? action.xp : {}).reduce((t, k) => t + levelOf(res.skills[k] || 0), 0);
  const suit = res.bag && res.bag.suit && isObj(action.xp) && action.xp.business ? SUIT_BONUS : 0;
  return Math.round(action.pay * (1 + Math.min(sum, SKILL_MAX) * PAY_PER_LEVEL + suit));
}

/** What a buy costs this resident: its cost less the business discount, never under 1 coin for a thing that costs something. */
export function priceFor(res, action) {
  const cost = action.cost || 0;
  const off = Math.min(levelOf(res.skills.business || 0), OFF_LEVELS) * OFF_PER_LEVEL;
  return cost > 0 ? Math.max(1, Math.floor(cost * (1 - off) + 1e-9)) : 0;
}

/** Adds experience to a skill, with a log line when a level is reached. */
function gain(res, skill, n, at) {
  const was = levelOf(res.skills[skill] || 0);
  res.skills[skill] = Math.min(COINS_MAX, (res.skills[skill] || 0) + n);
  const level = levelOf(res.skills[skill]);
  if (level > was) addLog(res, { at, text: "Skill " + skill + " reached level " + level, coins: 0, kind: "level", skill, level });
}

/** Counts the scenes of persona `pid` that are over and not counted yet (the scenes plugin's files, read only). True when something changed. */
export function talkFromScenes(fsx, res, pid, now, tz) {
  let names = [];
  try {
    names = fsx.list("scenes");
  } catch {
    return false;
  }
  let changed = false;
  for (const name of names) {
    const m = /^([A-Za-z0-9_-]{1,60})\.json$/.exec(String(name));
    if (!m || res.talked.includes(m[1])) continue;
    const s = readJson(fsx, "scenes/" + name, null);
    if (!isObj(s) || s.state !== "ended" || s.persona !== pid || !Number.isFinite(s.ended) || now - s.ended > TALK_WINDOW) continue;
    if ((Array.isArray(s.log) ? s.log : []).filter((l) => isObj(l) && l.by === "me").length < TALK_TURNS) continue;
    res.talked = [m[1], ...res.talked].slice(0, 100);
    changed = true;
    const day = localDay(s.ended, tz);
    if (res.talkDay !== day) {
      res.talkDay = day;
      res.talks = 0;
    }
    if (res.talks >= TALKS_PER_DAY) continue;
    res.talks += 1;
    gain(res, "talk", TALK_XP, s.ended);
  }
  return changed;
}

const wholeNum = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

function cleanBusy(b) {
  // a home action has no place
  const home = isObj(b) && b.kind === "home";
  if (!isObj(b) || typeof b.place !== "string" || (home ? b.place !== "" : !ID.test(b.place)) || typeof b.action !== "string" || !ACTION_ID.test(b.action)) return null;
  if (b.kind !== "work" && b.kind !== "buy" && b.kind !== "travel" && !home) return null;
  if (!Number.isFinite(b.from) || !Number.isFinite(b.until) || b.until < b.from) return null;
  const xp = {};
  for (const [k, n] of Object.entries(isObj(b.xp) ? b.xp : {})) if (SKILL_ID.test(k) && wholeNum(n, 1, 100) && Object.keys(xp).length < 4) xp[skillId(k)] = n;
  return {
    place: b.place,
    name: oneLine(b.name, 60),
    action: b.action,
    kind: b.kind,
    label: oneLine(b.label, 60),
    from: b.from,
    until: b.until,
    pay: b.kind === "work" && wholeNum(b.pay, 0, MAX_MONEY) ? b.pay : 0,
    xp: b.kind === "work" || home ? xp : {},
  };
}

function cleanLogLine(l) {
  if (!isObj(l) || !Number.isFinite(l.at) || !str(l.text)) return null;
  const kind = ["work", "buy", "stop", "level", "travel", "shop", "order", "delivered", "use", "venue", "till"].includes(l.kind) ? l.kind : "stop";
  const items = cleanItems(l.items);
  return {
    at: l.at,
    text: oneLine(l.text, 120),
    coins: wholeNum(l.coins, -MAX_MONEY, MAX_MONEY) ? l.coins : 0,
    kind,
    ...(typeof l.place === "string" && ID.test(l.place) ? { place: l.place } : {}),
    ...(typeof l.action === "string" && ACTION_ID.test(l.action) ? { action: l.action } : {}),
    ...(typeof l.skill === "string" && SKILL_ID.test(l.skill) ? { skill: skillId(l.skill) } : {}),
    ...(wholeNum(l.level, 1, SKILL_MAX) ? { level: l.level } : {}),
    ...(str(l.name) ? { name: oneLine(l.name, 60) } : {}),
    ...(str(l.label) ? { label: oneLine(l.label, 40) } : {}),
    ...(Object.keys(items).length ? { items } : {}),
  };
}

function cleanOrder(o) {
  if (!isObj(o) || typeof o.id !== "string" || !ID.test(o.id) || !Number.isFinite(o.at) || !Number.isFinite(o.until)) return null;
  const items = cleanItems(o.items);
  return Object.keys(items).length ? { id: o.id, items, at: o.at, until: o.until } : null;
}

/** A resident as stored, every field checked again; a missing or broken file is a new resident. */
export function cleanResident(raw, pid) {
  const r = isObj(raw) ? raw : {};
  const skills = {};
  for (const [k, n] of Object.entries(isObj(r.skills) ? r.skills : {})) if (SKILL_ID.test(k) && wholeNum(n, 1, COINS_MAX) && Object.keys(skills).length < 40) skills[skillId(k)] = Math.min(COINS_MAX, (skills[skillId(k)] || 0) + n);
  return {
    v: 1,
    id: "u:" + pid,
    wallet: wholeNum(r.wallet, 0, COINS_MAX) ? r.wallet : START_COINS,
    at: typeof r.at === "string" && ID.test(r.at) ? r.at : "",
    skills,
    busy: cleanBusy(r.busy),
    bag: cleanItems(r.bag),
    orders: (Array.isArray(r.orders) ? r.orders : []).map(cleanOrder).filter(Boolean).slice(0, ORDERS_MAX),
    used: Object.fromEntries(Object.entries(isObj(r.used) ? r.used : {}).filter(([k, v]) => isItem(k) && typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v))),
    day: typeof r.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.day) ? r.day : "",
    shifts: wholeNum(r.shifts, 0, 99) ? r.shifts : 0,
    talked: (Array.isArray(r.talked) ? r.talked : []).filter((x) => typeof x === "string" && ID.test(x)).slice(0, 100),
    talkDay: typeof r.talkDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.talkDay) ? r.talkDay : "",
    talks: wholeNum(r.talks, 0, 99) ? r.talks : 0,
    log: (Array.isArray(r.log) ? r.log : []).map(cleanLogLine).filter(Boolean).slice(0, LOG_MAX),
  };
}

const addLog = (res, line) => {
  res.log = [line, ...res.log].slice(0, LOG_MAX);
};

function putInBag(res, items) {
  for (const [id, n] of Object.entries(items)) res.bag[id] = SHOP[id].keep ? 1 : Math.min(STACK_MAX, (res.bag[id] || 0) + n);
}

/** Puts arrived orders in the bag and ends an action whose time is up (each once). True when something changed. */
export function settle(res, now) {
  const due = res.orders.filter((o) => now >= o.until);
  for (const o of due) {
    putInBag(res, o.items);
    addLog(res, { at: o.until, text: "Delivered: " + itemsText(o.items), coins: 0, kind: "delivered", items: o.items });
  }
  if (due.length) res.orders = res.orders.filter((o) => now < o.until);
  const b = res.busy;
  if (!b || now < b.until) return due.length > 0;
  if (b.kind === "work") {
    res.wallet = Math.min(COINS_MAX, res.wallet + b.pay);
    addLog(res, { at: b.until, text: "Worked a shift at " + b.name + ": +" + b.pay, coins: b.pay, kind: "work", place: b.place, action: b.action, name: b.name, label: b.label });
    for (const [k, n] of Object.entries(b.xp)) gain(res, k, n, b.until);
  }
  if (b.kind === "travel") res.at = b.place;
  if (b.kind === "home") for (const [k, n] of Object.entries(b.xp)) gain(res, k, n, b.until);
  res.busy = null;
  return true;
}

/** The resident of persona `pid`, settled at `now` and written back when settling changed it. A resident that was never written is not written either. */
function residentNow(fsx, pid, now) {
  const res = cleanResident(readJson(fsx, residentPath(pid), null), pid);
  if (settle(res, now)) writeResident(fsx, pid, res);
  return res;
}
const writeResident = (fsx, pid, res) => fsx.write(residentPath(pid), JSON.stringify(res));

/** The shifts of a local day: the thermos drunk that day gives one more. */
const shiftsMax = (res, day) => SHIFTS_PER_DAY + (res.used.thermos === day ? 1 : 0);

/** What the page gets: no id, the shifts left today, the busy action as it is. */
function residentView(res, now, tz) {
  const today = localDay(now, tz);
  return {
    wallet: res.wallet,
    at: res.at,
    costs: travelFor(res),
    bag: res.bag,
    orders: res.orders,
    used: Object.fromEntries(Object.entries(res.used).map(([k, d]) => [k, d === today])),
    skills: res.skills,
    levels: Object.fromEntries(Object.entries(res.skills).map(([k, xp]) => [k, { level: levelOf(xp), next: nextLevelAt(xp) }])),
    busy: res.busy,
    shiftsLeft: Math.max(0, shiftsMax(res, today) - (res.day === today ? res.shifts : 0)),
    log: res.log,
  };
}

/** `{wallet, skills, busy, shiftsLeft, log}` of the active persona, null with no persona. */
function youView(fsx, now, tz) {
  const pid = activePersonaId(fsx);
  return pid ? residentView(residentNow(fsx, pid, now), now, tz) : null;
}

// ---------- the characters' purses ----------

/**
 * The purses as stored: {last, coins, work}; a missing or broken file is empty. `work` = the newest days a character spent at its workplace,
 * {id: [{at, day, place, n}]} (n shifts of three hours); the growth plugin reads it, a skill comes from work too.
 */
export function readPurses(fsx) {
  const d = readJson(fsx, PURSE_FILE, null);
  const coins = {};
  for (const [k, v] of Object.entries(isObj(d) && isObj(d.coins) ? d.coins : {})) if (ID.test(k) && wholeNum(v, 0, PURSE_MAX) && Object.keys(coins).length < 500) coins[k] = v;
  const work = {};
  for (const [k, v] of Object.entries(isObj(d) && isObj(d.work) ? d.work : {})) {
    const days = (Array.isArray(v) ? v : []).filter((x) => isObj(x) && Number.isFinite(x.at) && typeof x.day === "string" && typeof x.place === "string" && wholeNum(x.n, 1, 8)).slice(-WORK_DAYS);
    if (ID.test(k) && days.length && Object.keys(work).length < 500) work[k] = days;
  }
  return { v: 1, last: isObj(d) && typeof d.last === "string" && /^\d{4}-\d{2}-\d{2}#[0-7]$/.test(d.last) ? d.last : "", coins, work };
}
export const purseOf = (purses, id) => (Object.prototype.hasOwnProperty.call(purses.coins, id) ? purses.coins[id] : START_PURSE);

/** One more band at a workplace in the purses' `work` (the growth plugin reads it). */
function workedDay(purses, id, at, day, place) {
  const days = purses.work[id] || [];
  const last = days[days.length - 1];
  if (last && last.day === day && last.place === place) Object.assign(last, { at, n: Math.min(8, last.n + 1) });
  else days.push({ at, day, place, n: 1 });
  purses.work[id] = days.slice(-WORK_DAYS);
}

/** One band's earning and spending for everyone, by the places `whereAll` gives for `now`. Changes `purses.coins`. */
function payBand(fsx, now, tz, purses) {
  const b = bandNow(now, tz);
  const placed = whereAll(fsx, now, tz);
  const town = readTown(fsx);
  const placeIds = new Set(town.places.map((p) => p.id));
  const profiles = profileIds(fsx).map((id) => readProfile(fsx, id)).filter(Boolean);
  const byId = new Map(profiles.map((p) => [p.id, p]));
  for (const p of profiles) {
    const at = placed[p.id];
    const place = at && at !== HOME ? town.places.find((x) => x.id === at) : null;
    // the user's own place settles by itself when the band is over (`settleVenue`)
    if (!place || place.owner || !(place.actions || []).length) continue;
    const coins = purseOf(purses, p.id);
    const work = place.actions.find((a) => a.kind === "work" && !a.need);
    if (work && workplaceOf(fsx, p, byId, placeIds) === place.id) {
      purses.coins[p.id] = Math.min(PURSE_MAX, coins + work.pay);
      workedDay(purses, p.id, now, b.day, place.id);
      continue;
    }
    const buys = place.actions.filter((a) => a.kind === "buy" && !a.need);
    if (!buys.length) continue;
    const rng = seeded(p.id + "|" + b.id + "|spend");
    if (rng() >= SPEND_CHANCE) continue;
    const a = buys[Math.floor(rng() * buys.length)];
    if (a.cost <= coins) purses.coins[p.id] = coins - a.cost;
  }
}

/** Pays the bands after `purses.last` up to the one `now` is in, at most `maxBands` of them (the newest). The first run only marks the band. True when the file changed. */
export function payBands(fsx, now, tz, maxBands) {
  const purses = readPurses(fsx);
  const cur = bandNow(now, tz).id;
  if (purses.last === cur) return false;
  if (!purses.last) {
    purses.last = cur;
  } else {
    // step back three hours at a time until the last paid band (at most 56 = a week), then pay forward
    const times = [];
    for (let k = 0; k < 56; k++) {
      const t = now - k * 3 * 3600000;
      if (bandNow(t, tz).id === purses.last) break;
      times.unshift(t);
    }
    const due = times.slice(-Math.max(1, maxBands));
    for (const t of due) payBand(fsx, t, tz, purses);
    purses.last = cur;
  }
  fsx.write(PURSE_FILE, JSON.stringify(purses));
  return true;
}

/** Every resident file settled (the tick), so a shift that ended while the app was closed pays at the first tick. */
function settleResidents(fsx, now) {
  let names = [];
  try {
    names = fsx.list("city/residents");
  } catch {
    return;
  }
  for (const name of names) {
    const m = /^u-([A-Za-z0-9_-]{1,60})\.json$/.exec(String(name));
    if (m) residentNow(fsx, m[1], now);
  }
}

function actRoute(fsx, b) {
  const pid = activePersonaId(fsx);
  if (!pid) return ok({ error: "make or pick a persona in Your profile first", you: null }, 409);
  const now = Date.now();
  const tz = readTz(fsx);
  const res = residentNow(fsx, pid, now);
  const refuse = (error, code) => ok({ error, you: residentView(res, now, tz) }, code);
  const place = readTown(fsx).places.find((p) => p.id === String(b.place || ""));
  if (!place) return ok({ error: "no such place", you: residentView(res, now, tz) }, 404);
  const action = (place.actions || []).find((a) => a.id === String(b.action || ""));
  if (!action) return ok({ error: "this place has no such action", you: residentView(res, now, tz) }, 404);
  if (Object.entries(action.need || {}).some(([k, n]) => levelOf(res.skills[k] || 0) < n)) return refuse("your skill level is too low for this", 409);
  if (res.busy) return refuse("you are busy right now", 409);
  if (res.at !== place.id) return refuse("you are not here: go to the place first", 409);
  const { band, weekday, day } = bandNow(now, tz);
  if (!isOpen(place, band, weekday)) return refuse("the place is closed now", 409);
  const here = Object.values(whereNow(fsx, now, tz)).filter((w) => w === place.id).length;
  if (!place.owner && here >= place.seats) return refuse("the place is full", 409);
  const used = res.day === day ? res.shifts : 0;
  if (action.kind === "work" && used >= shiftsMax(res, day)) return refuse("no more shifts today", 409);
  const price = action.kind === "buy" ? priceFor(res, action) : 0;
  if (action.kind === "buy" && price > res.wallet) return refuse("not enough coins", 409);
  if (action.kind === "buy") {
    res.wallet -= price;
    addLog(res, { at: now, text: action.label + " at " + place.name + ": -" + price, coins: -price, kind: "buy", place: place.id, action: action.id, name: place.name, label: action.label });
  } else {
    res.day = day;
    res.shifts = used + 1;
  }
  res.busy = {
    place: place.id,
    name: place.name,
    action: action.id,
    kind: action.kind,
    label: action.label,
    from: now,
    until: now + action.minutes * 60000,
    pay: action.kind === "work" ? payFor(res, action) : 0,
    xp: action.kind === "work" ? action.xp || {} : {},
  };
  writeResident(fsx, pid, res);
  if (place.owner && action.id === COUNTER) behindCounter(fsx, pid, bandId(now, tz), true);
  return ok({ you: residentView(res, now, tz) });
}

/** The user stands (or stopped standing) behind their own counter in a band: that band counts as worked when it is settled. */
function behindCounter(fsx, pid, band, on) {
  const all = readVenues(fsx);
  const v = all.items[pid];
  if (!v) return;
  v.behind = [...v.behind.filter((b) => b !== band), ...(on ? [band] : [])];
  writeVenues(fsx, all);
}

/** POST /city/go {place, mode: "walk" | "teleport"}: moves the resident to a place of the town. */
function goRoute(fsx, b) {
  const pid = activePersonaId(fsx);
  if (!pid) return ok({ error: "make or pick a persona in Your profile first", you: null }, 409);
  const now = Date.now();
  const tz = readTz(fsx);
  const res = residentNow(fsx, pid, now);
  const refuse = (error, code) => ok({ error, you: residentView(res, now, tz) }, code);
  const town = readTown(fsx);
  const place = town.places.find((p) => p.id === String(b.place || ""));
  if (!place) return refuse("no such place", 404);
  // the rooms of the user's own flat are not on the town's roads: nobody walks or teleports to them
  if (aptDistrict(town, place.district)) return refuse("a room of your flat is not somewhere you travel to", 400);
  if (res.busy) return refuse("you are busy right now", 409);
  if (res.at === place.id) return ok({ you: residentView(res, now, tz) });
  const teleport = b.mode === "teleport";
  const homes = town.districts.find((d) => d.kind === "homes");
  const from = res.at ? (town.places.find((p) => p.id === res.at) || {}).district : homes ? homes.id : "";
  const near = !teleport && from === place.district;
  const costs = travelFor(res);
  const cost = teleport ? costs.teleportCost : near ? 0 : costs.walkCost;
  if (cost > res.wallet) return refuse("not enough coins", 409);
  res.wallet -= cost;
  if (teleport || near) res.at = place.id;
  else res.busy = { place: place.id, name: place.name, action: "walk", kind: "travel", label: "Walk to " + place.name, from: now, until: now + costs.walkMinutes * 60000, pay: 0, xp: {} };
  if (cost > 0) {
    const label = teleport ? "Teleport" : "Walk";
    addLog(res, { at: now, text: label + " to " + place.name + ": -" + cost, coins: -cost, kind: "travel", place: place.id, action: teleport ? "teleport" : "walk", name: place.name, label });
  }
  writeResident(fsx, pid, res);
  return ok({ you: residentView(res, now, tz) });
}

function actStopRoute(fsx) {
  const pid = activePersonaId(fsx);
  if (!pid) return ok({ error: "make or pick a persona in Your profile first", you: null }, 409);
  const now = Date.now();
  const tz = readTz(fsx);
  const res = residentNow(fsx, pid, now);
  if (res.busy) {
    const b = res.busy;
    addLog(res, { at: now, text: "Stopped " + b.label + " at " + b.name, coins: 0, kind: "stop", place: b.place, action: b.action, name: b.name, label: b.label });
    res.busy = null;
    writeResident(fsx, pid, res);
    if (b.action === COUNTER) behindCounter(fsx, pid, bandId(b.from, tz), false);
  }
  return ok({ you: residentView(res, now, tz) });
}

// ---------- a place of the user's own (docs/BUSINESS.md) ----------

export const VENUES_FILE = "city/venues.json";
/** The three kinds: the kind of the place in the town, the hours (bands), what draws people there, the skill the counter trains; `adult` = grown-ups only. */
export const VENUE_KINDS = {
  cafe: { place: "cafe", from: 3, to: 7, icon: "\u2615", tags: ["coffee", "tea", "baking", "cooking", "sweets", "talk"], skill: "cooking" },
  bar: { place: "club", from: 4, to: 8, icon: "\ud83c\udf78", tags: ["cocktails", "music", "dancing", "nightlife", "talk"], skill: "cooking", adult: true },
  workshop: { place: "custom", from: 3, to: 7, icon: "\ud83e\ude91", tags: ["crafts", "art", "repair", "design", "building", "sewing"], skill: "craft" },
};
/** The money of a place: whole coins, the page has the same numbers (venue-rules.ts, pinned by test/city-venue.test.ts). */
export const VENUE = { open: 300, seats: 8, till: 200, takings: 8, guest: 4, guestsPaid: 4, wage: 5, counterPay: 25, counterMinutes: 60, hands: [150, 300], handsNeed: [2, 4], special: 100, specialNeed: 1, evening: 250, eveningNeed: 3 };
const COUNTER = "counter";
/** The band an evening of the place is held in (18:00 to 21:00). */
const EVENING_BAND = 6;
/** A regular came on 4 different days of the last 14 the app ran; one that was not seen for all of those 14 is a regular no more. */
const REGULAR_DAYS = 4;
const RAN_DAYS = 14;
const ASK_AGAIN_DAYS = 3;
const FEEL_LOW = -3;
const HEARD_KEEP = 50;
const HEARD_A_DAY = 3;
const HEARD_MS = 7 * 86400000;
const BAND_MS = 3 * 3600000;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const BAND_ID = /^\d{4}-\d{2}-\d{2}#[0-7]$/;
const venueKindOf = (placeKind) => Object.keys(VENUE_KINDS).find((k) => VENUE_KINDS[k].place === placeKind) || "workshop";
const counterAction = (kind) => ({ id: COUNTER, kind: "work", label: "Stand behind the counter", minutes: VENUE.counterMinutes, pay: VENUE.counterPay, xp: { [VENUE_KINDS[kind].skill]: 1 } });
/** What the kind alone decides about the place's record, whatever the file says: the hours, the seats, the interests and the one action. */
const venueFixed = (kind) => ({ kind: VENUE_KINDS[kind].place, open: grid(VENUE_KINDS[kind].from, VENUE_KINDS[kind].to, ALL), tags: VENUE_KINDS[kind].tags.slice(), seats: VENUE.seats, actions: [counterAction(kind)], by: "you" });

function cleanVenue(x) {
  if (!isObj(x) || typeof x.place !== "string" || !ID.test(x.place) || !Object.prototype.hasOwnProperty.call(VENUE_KINDS, x.kind)) return null;
  const k = VENUE_KINDS[x.kind];
  const bands = (v) => [...new Set((Array.isArray(v) ? v : []).filter((b) => Number.isInteger(b) && b >= k.from && b < k.to))].sort();
  const days = (v) => (Array.isArray(v) ? v : []).filter((d) => typeof d === "string" && DAY.test(d));
  const grown = isObj(x.grown) ? x.grown : {};
  const staff = [];
  for (const s of Array.isArray(x.staff) ? x.staff : []) if (isObj(s) && typeof s.id === "string" && ID.test(s.id) && !staff.some((y) => y.id === s.id) && staff.length < 1 + VENUE.hands.length) staff.push({ id: s.id, bands: bands(s.bands), since: num(s.since) });
  const guests = {};
  for (const [id, g] of Object.entries(isObj(x.guests) ? x.guests : {})) {
    if (!ID.test(id) || !isObj(g) || Object.keys(guests).length >= 200) continue;
    const visits = (Array.isArray(g.visits) ? g.visits : []).filter((v) => isObj(v) && typeof v.day === "string" && DAY.test(v.day) && wholeNum(v.band, 0, 7)).map((v) => ({ day: v.day, band: v.band })).slice(-RAN_DAYS);
    guests[id] = { visits, ...(g.regular === true ? { regular: true } : {}) };
  }
  const asked = {};
  for (const [id, d] of Object.entries(isObj(x.asked) ? x.asked : {})) if (ID.test(id) && typeof d === "string" && DAY.test(d)) asked[id] = d;
  const shifts = (Array.isArray(x.shifts) ? x.shifts : [])
    .filter((s) => isObj(s) && typeof s.id === "string" && BAND_ID.test(s.id) && Number.isFinite(s.at) && Array.isArray(s.staff))
    .map((s) => ({ id: s.id, at: s.at, staff: s.staff.filter((i) => typeof i === "string" && ID.test(i)).slice(0, 3), owner: s.owner === true }))
    .slice(-30);
  const said = isObj(x.said) && BAND_ID.test(String(x.said.band)) && isObj(x.said.line) && ID.test(String(x.said.line.by)) ? { band: x.said.band, line: x.said.line } : null;
  return {
    place: x.place,
    kind: x.kind,
    name: oneLine(x.name, 60),
    opened: num(x.opened),
    ...(isObj(x.record) ? { record: x.record } : {}),
    till: wholeNum(x.till, 0, VENUE.till) ? x.till : 0,
    staff,
    asked,
    guests,
    ran: [...new Set(days(x.ran))].sort().slice(-RAN_DAYS),
    grown: { hands: wholeNum(grown.hands, 0, VENUE.hands.length) ? grown.hands : 0, special: oneLine(grown.special, 60), evening: wholeNum(grown.evening, 0, 6) ? grown.evening : null, ...(grown.hasSpecial === true ? { hasSpecial: true } : {}) },
    heard: (Array.isArray(x.heard) ? x.heard : []).filter((h) => typeof h === "string" && h.length <= 70).slice(-HEARD_KEEP),
    heardDay: DAY.test(String(x.heardDay)) ? x.heardDay : "",
    heardToday: wholeNum(x.heardToday, 0, 99) ? x.heardToday : 0,
    ...(said ? { said } : {}),
    behind: (Array.isArray(x.behind) ? x.behind : []).filter((b) => typeof b === "string" && BAND_ID.test(b)).slice(-8),
    shifts,
    last: BAND_ID.test(String(x.last)) ? x.last : "",
  };
}

/** `city/venues.json`: {v, active: the persona whose place is open in the town now ("" = none), items: {<personaId>: a place}}. */
export function readVenues(fsx) {
  const d = readJson(fsx, VENUES_FILE, null);
  const items = {};
  for (const [pid, x] of Object.entries(isObj(d) && isObj(d.items) ? d.items : {})) {
    const v = ID.test(pid) && Object.keys(items).length < 50 ? cleanVenue(x) : null;
    if (v) items[pid] = v;
  }
  return { v: 1, active: isObj(d) && typeof d.active === "string" && items[d.active] ? d.active : "", items };
}
const writeVenues = (fsx, all) => fsx.write(VENUES_FILE, JSON.stringify(all));
/** The place that is open in the town now, with its persona: {pid, venue} or null. */
function openVenue(fsx) {
  const all = readVenues(fsx);
  return all.active ? { pid: all.active, venue: all.items[all.active] } : null;
}
const isRegular = (venue, id) => !!(venue.guests[id] && venue.guests[id].regular);

/** How a character holds the persona `pid`: {level: an index into LEVELS, feel}; a stranger with none. */
function tieToUser(fsx, id, pid) {
  const d = readJson(fsx, "life/people/" + id + ".json", null);
  const p = (isObj(d) && Array.isArray(d.people) ? d.people : []).find((x) => isObj(x) && x.key === "u:" + pid);
  return p ? { level: Math.max(0, LEVELS.indexOf(p.lvl)), feel: num(p.feel) } : { level: 0, feel: 0 };
}

/** The characters `id` knows at all (above a stranger): a Set of profile ids. */
function knownTo(fsx, id) {
  const d = readJson(fsx, "life/people/" + id + ".json", null);
  return new Set((isObj(d) && Array.isArray(d.people) ? d.people : []).filter((p) => isObj(p) && typeof p.key === "string" && p.key.startsWith("c:") && LEVELS.indexOf(p.lvl) > 0).map((p) => p.key.slice(2)));
}

/**
 * How the place stands to one character in the band of `c`: {place, shift: it works there in these hours, pull: how strongly it is drawn there as a guest}.
 * Pull 0 = the door is not offered: strangers do not turn up at the user's own place, only who knows the persona, or somebody of the staff or the regulars.
 */
export function venueFor(fsx, profile, open, band, weekday) {
  if (!open) return null;
  const { pid, venue } = open;
  if (VENUE_KINDS[venue.kind].adult && !profile.adult) return { place: venue.place, shift: false, pull: 0 };
  const job = venue.staff.find((s) => s.id === profile.id);
  const shift = !!job && job.bands.includes(band);
  const tie = tieToUser(fsx, profile.id, pid);
  const known = knownTo(fsx, profile.id);
  const circle = [...venue.staff.map((s) => s.id), ...Object.keys(venue.guests).filter((id) => venue.guests[id].regular)].filter((id) => id !== profile.id);
  const friends = circle.filter((id) => known.has(id));
  if (!tie.level && !friends.length) return { place: venue.place, shift, pull: 0 };
  const regular = isRegular(venue, profile.id);
  // an evening of the place fills the room: the regulars, and those who know one
  if (venue.grown.evening === weekday && band === EVENING_BAND) return { place: venue.place, shift, pull: regular ? 3 : friends.some((id) => isRegular(venue, id)) ? 1 : 0.4 };
  return { place: venue.place, shift, pull: regular ? 0.3 : tie.level >= LEVELS.indexOf("friend") || tie.feel >= 3 ? 0.2 : 0.1 };
}

/** The bands of the place a character can work: not asleep and not at a job of its own on most days of the week. */
export function bandsFor(profile, kind) {
  const k = VENUE_KINDS[kind];
  const out = [];
  for (let b = k.from; b < k.to; b++) {
    let lost = 0;
    for (let d = 0; d < 7; d++) {
      const row = Array.isArray(profile.schedule) ? profile.schedule[b] : null;
      const s = Array.isArray(row) && STATUSES.includes(row[d]) ? row[d] : "off";
      if (s === "off" || ((s === "na" || s === "dnd") && isWorkBand(b, d) && profile.workplace)) lost++;
    }
    if (lost <= 3) out.push(b);
  }
  return out;
}

/** Whether a character says yes to working there, and whether it can be asked at all: "yes", "no", or "" (a stranger, somebody who dislikes the persona, too young for a bar). */
export function hireAnswer(fsx, profile, pid, kind) {
  const tie = tieToUser(fsx, profile.id, pid);
  if (!profile.lifeOn || tie.level < KNOW_FROM || tie.feel <= FEEL_LOW || (VENUE_KINDS[kind].adult && !profile.adult)) return "";
  return tie.level >= LEVELS.indexOf("friend") || tie.feel >= 1 || interestHits(profile, { tags: VENUE_KINDS[kind].tags }) > 0 ? "yes" : "no";
}

const dayGap = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
const waitDays = (venue, id, day) => (venue.asked[id] ? Math.max(0, ASK_AGAIN_DAYS - dayGap(venue.asked[id], day)) : 0);

/** Everybody who stands at a place that is no longer there goes home (`city/now.json`). */
function sendHome(fsx, placeId) {
  const d = readNow(fsx);
  if (!d || !Object.values(d.where).includes(placeId)) return;
  fsx.write("city/now.json", JSON.stringify({ ...d, where: Object.fromEntries(Object.entries(d.where).map(([k, v]) => [k, v === placeId ? HOME : v])) }));
}

/**
 * Keeps the town and the places of the personas together: the active persona's place stands in `city/places.json`, another persona's record waits
 * inside its own item (so nobody who reads the town sees it, and it earns nothing). A persona or a character that is gone goes from the file too.
 * Run by the tick and by the view; writes only what changed.
 */
export function syncVenues(fsx, now, tz) {
  const all = readVenues(fsx);
  const raw = readJson(fsx, "city/places.json", null);
  // an unreadable town is never written over
  if (!isObj(raw) || !Array.isArray(raw.places)) return;
  const town = readTown(fsx);
  const owned = town.places.filter((p) => p.owner);
  if (!owned.length && !Object.keys(all.items).length) return;
  const was = JSON.stringify(all);
  const you = readJson(fsx, "you.json", null);
  const personas = isObj(you) && Array.isArray(you.personas) ? new Set(you.personas.filter((x) => isObj(x) && typeof x.id === "string").map((x) => x.id)) : null;
  if (personas) for (const pid of Object.keys(all.items)) if (!personas.has(pid)) delete all.items[pid];
  const ids = profileIds(fsx);
  if (ids.length) {
    for (const v of Object.values(all.items)) {
      v.staff = v.staff.filter((s) => ids.includes(s.id));
      for (const id of Object.keys(v.guests)) if (!ids.includes(id)) delete v.guests[id];
    }
  }
  const mine = activePersonaId(fsx);
  const keep = [];
  for (const p of owned) {
    const pid = p.owner.slice(2);
    const v = all.items[pid];
    if (v && v.place === p.id && pid === mine) {
      keep.push(p.id);
      v.name = p.name;
      delete v.record;
    } else {
      if (v && v.place === p.id) v.record = p;
      sendHome(fsx, p.id);
    }
  }
  let places = town.places.filter((p) => !p.owner || keep.includes(p.id));
  const v = mine ? all.items[mine] : null;
  if (v && !keep.length) {
    const r = isObj(v.record) ? v.record : {};
    const plain = town.districts.filter((d) => d.kind !== "homes" && d.kind !== APT);
    const district = plain.find((d) => d.id === r.district) || plain.find((d) => d.id === "centre") || plain[0];
    if (district) {
      places = [...places, { icon: VENUE_KINDS[v.kind].icon, text: "", ...r, ...venueFixed(v.kind), id: v.place, name: v.name || oneLine(r.name, 60) || "My place", district: district.id, owner: "u:" + mine }];
      // it was shut meanwhile: the hours between are not worked
      v.last = bandId(now - BAND_MS, tz);
      delete v.record;
    }
  }
  all.active = v && places.some((p) => p.id === v.place) ? mine : "";
  if (JSON.stringify(places) !== JSON.stringify(town.places)) writeTown(fsx, { ...town, places });
  if (JSON.stringify(all) !== was) writeVenues(fsx, all);
}

/** What one band of the place brings: {people, takings, wages}. `guests` = how many named guests paid. */
export function venueBand(staff, owner, guests) {
  const people = staff + (owner ? 1 : 0);
  return people ? { people, takings: VENUE.takings * people + VENUE.guest * Math.min(VENUE.guestsPaid, guests), wages: VENUE.wage * staff } : { people: 0, takings: 0, wages: 0 };
}

/**
 * Settles the bands of the open place that are over, each once (`last`), at most a week of them. A band the app ran in (`city/now.json` still holds it, so
 * this runs before the new one is written) counts whole: money, who came, who worked together. A band it was closed for brings money only.
 */
export function settleVenue(fsx, now, tz) {
  const all = readVenues(fsx);
  const venue = all.active ? all.items[all.active] : null;
  if (!venue) return false;
  const place = readTown(fsx).places.find((p) => p.id === venue.place);
  const cur = bandId(now, tz);
  if (!place) return false;
  if (!venue.last) {
    venue.last = bandId(now - BAND_MS, tz);
    writeVenues(fsx, all);
    return true;
  }
  const times = [];
  for (let k = 1; k <= 56; k++) {
    const t = now - k * BAND_MS;
    if (bandId(t, tz) === venue.last) break;
    times.unshift(t);
  }
  if (!times.length || venue.last === cur) return false;
  const stored = readNow(fsx);
  const purses = readPurses(fsx);
  const ids = new Set(profileIds(fsx));
  const adultOnly = !!VENUE_KINDS[venue.kind].adult;
  for (const t of times) {
    const b = bandNow(t, tz);
    venue.last = b.id;
    const ran = !!stored && stored.id === b.id;
    if (ran && !venue.ran.includes(b.day)) venue.ran = [...venue.ran, b.day].slice(-RAN_DAYS);
    if (!isOpen(place, b.band, b.weekday)) continue;
    const where = ran ? stored.where : whereAll(fsx, t, tz);
    const here = Object.keys(where).filter((id) => where[id] === place.id && ids.has(id)).sort();
    const staff = here.filter((id) => venue.staff.some((s) => s.id === id && s.bands.includes(b.band)));
    const guests = here.filter((id) => !staff.includes(id) && (!adultOnly || (readProfile(fsx, id) || {}).adult));
    const owner = venue.behind.includes(b.id);
    if (!staff.length && !owner) continue;
    let paid = 0;
    for (const id of guests) {
      if (paid >= VENUE.guestsPaid || purseOf(purses, id) < VENUE.guest) continue;
      purses.coins[id] = purseOf(purses, id) - VENUE.guest;
      paid++;
    }
    const m = venueBand(staff.length, owner, paid);
    venue.till = Math.min(VENUE.till, venue.till + m.takings - m.wages);
    for (const id of staff) {
      purses.coins[id] = Math.min(PURSE_MAX, purseOf(purses, id) + VENUE.wage);
      workedDay(purses, id, t, b.day, place.id);
    }
    if (!ran) continue;
    for (const id of guests) {
      const g = venue.guests[id] || { visits: [] };
      if (!g.visits.some((v) => v.day === b.day)) g.visits = [...g.visits, { day: b.day, band: b.band }].slice(-RAN_DAYS);
      venue.guests[id] = g;
    }
    venue.shifts = [...venue.shifts, { id: b.id, at: now, staff, owner }].slice(-30);
  }
  // who is a regular now; one of the staff stays what they were
  for (const [id, g] of Object.entries(venue.guests)) {
    const lately = g.visits.filter((v) => venue.ran.includes(v.day)).length;
    if (lately >= REGULAR_DAYS) g.regular = true;
    else if (!lately && !venue.staff.some((s) => s.id === id)) delete venue.guests[id];
  }
  venue.behind = venue.behind.filter((b) => b >= cur);
  writeVenues(fsx, all);
  fsx.write(PURSE_FILE, JSON.stringify(purses));
  return true;
}

/** When a regular usually comes: "mornings", "days" or "evenings". */
const habitOf = (g) => {
  const n = { mornings: 0, days: 0, evenings: 0 };
  for (const v of g.visits) n[v.band <= 3 ? "mornings" : v.band <= 5 ? "days" : "evenings"]++;
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0][0];
};

/** What a growth step asks for: the regulars it needs, fewer when the town has fewer people who could ever become one. */
function venueSteps(fsx, open) {
  const { pid, venue } = open;
  const regulars = Object.keys(venue.guests).filter((id) => venue.guests[id].regular).length;
  let possible = 0;
  for (const id of profileIds(fsx)) {
    const p = readProfile(fsx, id);
    if (!p || !p.lifeOn) continue;
    if (isRegular(venue, id) || (!venue.staff.some((s) => s.id === id) && venueFor(fsx, p, { pid, venue }, 0, -1).pull > 0)) possible++;
  }
  const step = (cost, need) => ({ cost, need: Math.min(need, possible), ready: regulars >= Math.min(need, possible) });
  const h = venue.grown.hands;
  return {
    regulars,
    hands: h < VENUE.hands.length ? step(VENUE.hands[h], VENUE.handsNeed[h]) : null,
    special: venue.grown.hasSpecial ? null : step(VENUE.special, VENUE.specialNeed),
    evening: venue.grown.evening === null ? step(VENUE.evening, VENUE.eveningNeed) : null,
  };
}

/**
 * What somebody at the counter could tell the user now: {key, line: {by, kind, about?, text?}} or null. Only what the town already knows: a rumour told on the
 * forum, by one who told or heard it there, and the public sentence of a meeting, by one who was at it. Never a chat, a scene or the user's own affairs.
 */
export function gossipAt(fsx, venue, here, now, tz) {
  const s = readJson(fsx, "settings.json", null);
  const c = isObj(s) && isObj(s.community) ? s.community : {};
  if (c.gossip === false || !here.length) return null;
  if (venue.heardDay === localDay(now, tz) && venue.heardToday >= HEARD_A_DAY) return null;
  const fresh = (at) => Number.isFinite(at) && at <= now && now - at < HEARD_MS;
  const found = [];
  const g = readJson(fsx, "forum/gossip.json", null);
  for (const i of isObj(g) && Array.isArray(g.items) ? g.items : []) {
    if (!isObj(i) || !ID.test(String(i.id)) || !["rift", "close", "sweet"].includes(i.kind) || !fresh(i.at) || !Array.isArray(i.about) || i.about.length !== 2 || (i.kind === "sweet" && c.tone === "none")) continue;
    const by = here.find((id) => (i.by === id || (Array.isArray(i.told) && i.told.includes(id))) && !i.about.includes(id));
    if (by && i.about.every((x) => readProfile(fsx, x))) found.push({ at: i.at, key: "g:" + i.id, line: { by, kind: i.kind, about: i.about.map(String) } });
  }
  const life = isObj(s) && isObj(s.life) ? s.life : {};
  const m = life.on === false || life.meetings === false ? null : readJson(fsx, "meetings.json", null);
  for (const i of isObj(m) && Array.isArray(m.items) ? m.items : []) {
    if (!isObj(i) || !ID.test(String(i.id)) || i.state !== "held" || !fresh(i.done) || !str(i.sum)) continue;
    const by = here.find((id) => id === i.a || id === i.b);
    if (by) found.push({ at: i.done, key: "m:" + i.id, line: { by, kind: "met", text: oneLine(i.sum, 240) } });
  }
  const left = found.filter((x) => !venue.heard.includes(x.key)).sort((a, b) => b.at - a.at);
  return left[0] || null;
}

const faceOf = (p) => ({ id: p.id, name: p.name, hue: p.hue, picture: p.picture });

/** What the page shows of the active persona's place, null with none. */
export function venueView(fsx, now, tz) {
  const open = openVenue(fsx);
  if (!open || open.pid !== activePersonaId(fsx)) return null;
  const { pid, venue } = open;
  const { band, weekday, day, id: cur } = bandNow(now, tz);
  const where = whereNow(fsx, now, tz);
  const k = VENUE_KINDS[venue.kind];
  const person = new Map(profileIds(fsx).map((id) => [id, readProfile(fsx, id)]).filter(([, p]) => p));
  const at = (id) => where[id] === venue.place;
  const here = [...person.keys()].filter(at);
  const res = residentNow(fsx, pid, now);
  const said = venue.said && venue.said.band === cur ? venue.said.line : null;
  const talk = said || res.at !== venue.place || (res.busy && res.busy.kind === "travel") ? null : gossipAt(fsx, venue, here, now, tz);
  const ask = [];
  for (const p of person.values()) if (!venue.staff.some((s) => s.id === p.id) && hireAnswer(fsx, p, pid, venue.kind)) ask.push({ ...faceOf(p), wait: waitDays(venue, p.id, day), level: tieToUser(fsx, p.id, pid).level });
  ask.sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
  return {
    place: venue.place,
    kind: venue.kind,
    name: venue.name,
    hours: { from: k.from, to: k.to },
    open: band >= k.from && band < k.to,
    till: venue.till,
    tillMax: VENUE.till,
    staff: venue.staff.filter((s) => person.has(s.id)).map((s) => ({ ...faceOf(person.get(s.id)), bands: s.bands, can: bandsFor(person.get(s.id), venue.kind), here: at(s.id) && s.bands.includes(band), word: tieToUser(fsx, s.id, pid).feel <= FEEL_LOW })),
    places: 1 + venue.grown.hands,
    ask: ask.map(({ level: _l, ...x }) => x),
    regulars: Object.entries(venue.guests).filter(([id, g]) => g.regular && person.has(id) && !venue.staff.some((s) => s.id === id)).map(([id, g]) => ({ ...faceOf(person.get(id)), habit: habitOf(g), here: at(id) })),
    guests: here.length,
    behind: venue.behind.includes(cur),
    special: venue.grown.special,
    evening: venue.grown.evening,
    tonight: venue.grown.evening === weekday && band === EVENING_BAND,
    steps: venueSteps(fsx, open),
    bubble: talk ? talk.line.by : "",
    said: said ? { by: said.by, kind: said.kind, name: (person.get(said.by) || {}).name || "", about: (Array.isArray(said.about) ? said.about : []).map((id) => (person.get(id) || {}).name || ""), text: oneLine(said.text, 240) } : null,
  };
}

/** After a change of the shifts: whoever has just been given these very hours comes at once, unless they promised to be somewhere else. */
function comeNow(fsx, id, now, tz) {
  const stored = readNow(fsx);
  if (!stored || stored.id !== bandId(now, tz)) return;
  const at = whereAll(fsx, now, tz)[id];
  const open = openVenue(fsx);
  if (open && at === open.venue.place && stored.where[id] !== at) fsx.write("city/now.json", JSON.stringify({ ...stored, where: { ...stored.where, [id]: at } }));
}

/** POST /city/venue/<act>: every answer carries the place and the resident as they are now. */
function venueRoute(fsx, act, b) {
  const now = Date.now();
  const tz = readTz(fsx);
  const pid = activePersonaId(fsx);
  if (!pid) return ok({ error: "make or pick a persona in Your profile first", venue: null, you: null }, 409);
  syncVenues(fsx, now, tz);
  const done = (more, code) => ok({ ...more, venue: venueView(fsx, now, tz), you: youView(fsx, now, tz) }, code);
  const refuse = (error, code) => done({ error }, code || 409);
  const all = readVenues(fsx);
  const res = residentNow(fsx, pid, now);
  const pay = (coins, text, place) => {
    res.wallet = Math.min(COINS_MAX, res.wallet + coins);
    addLog(res, { at: now, text: text + ": " + (coins > 0 ? "+" : "") + coins, coins, kind: coins < 0 ? "venue" : "till", place: place.id, name: place.name });
    writeResident(fsx, pid, res);
  };
  const venue = all.active === pid ? all.items[pid] : null;
  if (act === "open") {
    if (all.items[pid]) return refuse("you have a place already");
    const kind = String(b.kind || "");
    if (!Object.prototype.hasOwnProperty.call(VENUE_KINDS, kind)) return refuse("pick what it will be", 400);
    const name = oneLine(b.name, 60);
    if (!name) return refuse("the place needs a name", 400);
    const town = readTown(fsx);
    const d = town.districts.find((x) => x.id === String(b.district || ""));
    if (!d || d.kind === "homes" || d.kind === APT) return refuse("pick a quarter of the town for it", 400);
    if (res.wallet < VENUE.open) return refuse("not enough coins");
    const place = { icon: VENUE_KINDS[kind].icon, text: oneLine(b.text, 160), ...venueFixed(kind), id: "p-" + now.toString(36) + rid(), name, district: d.id, owner: "u:" + pid };
    // the money goes last: a town that could not be written costs nothing
    all.items[pid] = cleanVenue({ place: place.id, kind, name, opened: now, last: bandId(now - BAND_MS, tz) });
    all.active = pid;
    writeTown(fsx, { ...town, places: [...town.places, place] });
    writeVenues(fsx, all);
    pay(-VENUE.open, "Opened " + name, place);
    return done({ id: place.id });
  }
  if (!venue) return refuse("you have no place of your own", 404);
  const place = readTown(fsx).places.find((p) => p.id === venue.place);
  const save = () => writeVenues(fsx, all);
  const { day, band, id: cur } = bandNow(now, tz);
  if (act === "close") {
    if (res.busy && res.busy.place === venue.place) return refuse("finish or stop what you are doing there first");
    const town = readTown(fsx);
    delete all.items[pid];
    all.active = "";
    save();
    writeTown(fsx, { ...town, places: town.places.filter((p) => p.id !== venue.place) });
    sendHome(fsx, venue.place);
    if (res.at === venue.place) res.at = "";
    if (venue.till) pay(venue.till, "The last of the till of " + venue.name, place);
    else writeResident(fsx, pid, res);
    return done({});
  }
  if (act === "take") {
    if (!venue.till) return refuse("the till is empty");
    const n = venue.till;
    venue.till = 0;
    save();
    pay(n, "From the till of " + venue.name, place);
    return done({ taken: n });
  }
  if (act === "hire") {
    const p = readProfile(fsx, String(b.id || ""));
    const answer = p ? hireAnswer(fsx, p, pid, venue.kind) : "";
    if (!answer || venue.staff.some((s) => s.id === p.id)) return refuse("this character cannot be asked", 404);
    if (venue.staff.length >= 1 + venue.grown.hands) return refuse("there is no free place at the counter");
    if (waitDays(venue, p.id, day)) return refuse("they said not now: ask again in a few days");
    if (answer === "yes") {
      // the next hours they can come at, so a place opened in the evening is not empty until the morning
      const can = bandsFor(p, venue.kind);
      const next = can.filter((x) => x >= band);
      venue.staff.push({ id: p.id, bands: next.length > 1 ? next.slice(0, 2) : can.slice(-2), since: now });
      delete venue.asked[p.id];
    } else venue.asked[p.id] = day;
    save();
    if (answer === "yes") comeNow(fsx, p.id, now, tz);
    return done({ answer });
  }
  if (act === "release" || act === "shifts") {
    const s = venue.staff.find((x) => x.id === String(b.id || ""));
    if (!s) return refuse("this character does not work here", 404);
    if (act === "release") venue.staff = venue.staff.filter((x) => x !== s);
    else {
      const can = bandsFor(readProfile(fsx, s.id) || {}, venue.kind);
      s.bands = can.filter((x) => Array.isArray(b.bands) && b.bands.includes(x));
    }
    save();
    if (act === "shifts") comeNow(fsx, s.id, now, tz);
    return done({});
  }
  if (act === "grow") {
    const steps = venueSteps(fsx, { pid, venue });
    const step = String(b.step || "");
    if (!["hands", "special", "evening"].includes(step)) return refuse("no such step", 400);
    const special = oneLine(b.special, 60);
    if (step === "special" && !special) return refuse("name what the place is known for", 400);
    if (step === "evening" && !wholeNum(b.weekday, 0, 6)) return refuse("pick an evening of the week", 400);
    const s = steps[step];
    if (step === "hands" && !s) return refuse("there are as many hands as the place can hold");
    // a step that is there already is only changed: another dish, another evening
    if (s && !s.ready) return refuse("the place needs more regulars first");
    if (s && res.wallet < s.cost) return refuse("not enough coins");
    if (step === "hands") venue.grown.hands += 1;
    if (step === "special") Object.assign(venue.grown, { special, hasSpecial: true });
    if (step === "evening") venue.grown.evening = b.weekday;
    save();
    if (s) pay(-s.cost, "Made " + venue.name + " better", place);
    return done({});
  }
  if (act === "hear") {
    const here = res.at === venue.place ? Object.entries(whereNow(fsx, now, tz)).filter(([id, w]) => w === venue.place && readProfile(fsx, id)).map(([id]) => id).sort() : [];
    const got = venue.said && venue.said.band === cur ? null : gossipAt(fsx, venue, here, now, tz);
    if (!got) return refuse("nobody has anything to tell now");
    venue.heardToday = venue.heardDay === day ? venue.heardToday + 1 : 1;
    venue.heardDay = day;
    venue.heard = [...venue.heard, got.key].slice(-HEARD_KEEP);
    venue.said = { band: cur, line: got.line };
    save();
    return done({});
  }
  return refuse("not found", 404);
}

// ---------- the shop's routes ----------

/** The place the resident can buy at in person now: an open shop they stand in ("" = none). */
function shopHere(fsx, res, now, tz) {
  if (!res.at || (res.busy && res.busy.kind === "travel")) return "";
  const place = readTown(fsx).places.find((p) => p.id === res.at);
  const { band, weekday } = bandNow(now, tz);
  return place && place.kind === "shop" && isOpen(place, band, weekday) ? place.id : "";
}

/** The catalogue as this resident sees it (prices with the business discount); `you` null with no persona. */
function shopView(fsx, res, now, tz) {
  const items = Object.entries(SHOP).map(([id, x]) => ({
    id,
    price: res ? priceFor(res, x) : x.cost,
    base: x.cost,
    keep: !!x.keep,
    later: !!x.later,
    need: x.need || null,
    locked: !!x.need && Object.entries(x.need).some(([k, n]) => !res || levelOf(res.skills[k] || 0) < n),
  }));
  return { items, fee: DELIVERY.fee, minutes: DELIVERY.minutes, here: res ? shopHere(fsx, res, now, tz) : "", you: res ? residentView(res, now, tz) : null };
}

/** POST /city/shop/buy {items: {id: n}, how: "here" | "delivery"}: in hand at an open shop, or ordered for a fee. */
function buyRoute(fsx, b) {
  const pid = activePersonaId(fsx);
  const now = Date.now();
  const tz = readTz(fsx);
  if (!pid) return ok({ error: "make or pick a persona in Your profile first", ...shopView(fsx, null, now, tz) }, 409);
  const res = residentNow(fsx, pid, now);
  const refuse = (error, code) => ok({ error, ...shopView(fsx, res, now, tz) }, code);
  const asked = Object.entries(isObj(b.items) ? b.items : {});
  if (!asked.length) return refuse("nothing to buy", 400);
  const items = {};
  let goods = 0;
  for (const [id, n] of asked) {
    if (!isItem(id)) return refuse("no such item", 404);
    const x = SHOP[id];
    if (x.later) return refuse("this is not sold yet", 409);
    if (!Number.isInteger(n) || n < 1 || n > STACK_MAX) return refuse("bad count", 400);
    const onWay = res.orders.reduce((t, o) => t + (o.items[id] || 0), 0);
    if (x.keep && (n > 1 || res.bag[id] || onWay)) return refuse("you have this already", 409);
    if ((res.bag[id] || 0) + onWay + n > STACK_MAX) return refuse("you cannot keep that many", 409);
    if (x.need && Object.entries(x.need).some(([k, lv]) => levelOf(res.skills[k] || 0) < lv)) return refuse("your skill level is too low for this", 409);
    items[id] = n;
    goods += priceFor(res, x) * n;
  }
  const here = b.how === "here";
  const shop = here ? shopHere(fsx, res, now, tz) : "";
  if (here && !shop) return refuse("you are not at an open shop", 409);
  if (!here && res.orders.length >= ORDERS_MAX) return refuse("too many orders are on the way", 409);
  const total = goods + (here ? 0 : DELIVERY.fee);
  if (total > res.wallet) return refuse("not enough coins", 409);
  res.wallet -= total;
  if (here) {
    const place = readTown(fsx).places.find((p) => p.id === shop);
    putInBag(res, items);
    addLog(res, { at: now, text: "Bought " + itemsText(items) + " at " + place.name + ": -" + total, coins: -total, kind: "shop", place: place.id, name: place.name, items });
  } else {
    res.orders = [...res.orders, { id: "o" + now + "-" + res.orders.length, items, at: now, until: now + DELIVERY.minutes * 60000 }];
    addLog(res, { at: now, text: "Ordered " + itemsText(items) + ": -" + total, coins: -total, kind: "order", items });
  }
  writeResident(fsx, pid, res);
  return ok(shopView(fsx, res, now, tz));
}

/** POST /city/shop/use {item}: cook, work with the tools, or drink the thermos. */
function useRoute(fsx, b) {
  const pid = activePersonaId(fsx);
  const now = Date.now();
  const tz = readTz(fsx);
  if (!pid) return ok({ error: "make or pick a persona in Your profile first", ...shopView(fsx, null, now, tz) }, 409);
  const res = residentNow(fsx, pid, now);
  const refuse = (error, code) => ok({ error, ...shopView(fsx, res, now, tz) }, code);
  const id = String(b.item || "");
  if (!isItem(id) || !res.bag[id]) return refuse("you do not have this", 404);
  const home = Object.prototype.hasOwnProperty.call(HOME_USES, id) ? HOME_USES[id] : null;
  if (!home && id !== "thermos") return refuse("there is nothing to do with it: it works by itself", 409);
  const today = localDay(now, tz);
  if (res.used[id] === today) return refuse("once a day is enough", 409);
  if (home && res.busy) return refuse("you are busy right now", 409);
  res.used[id] = today;
  if (!home || home.spent) {
    res.bag[id] -= 1;
    if (res.bag[id] < 1) delete res.bag[id];
  }
  if (home) {
    res.at = "";
    res.busy = { place: "", name: "home", action: home.action, kind: "home", label: home.label, from: now, until: now + home.minutes * 60000, pay: 0, xp: home.xp };
  }
  addLog(res, { at: now, text: (home ? home.label : "Drank the thermos: one more shift today"), coins: 0, kind: "use", items: { [id]: 1 } });
  writeResident(fsx, pid, res);
  return ok(shopView(fsx, res, now, tz));
}

// ---------- own places (C3) ----------

/** The 8 by 7 grid for {from, to, days}: band numbers 0 to 8 (from < to) and the weekdays from Monday (0). Null for a bad input. */
export function gridFromHours(h) {
  if (!isObj(h) || !Number.isInteger(h.from) || !Number.isInteger(h.to) || h.from < 0 || h.to > 8 || h.from >= h.to || !Array.isArray(h.days)) return null;
  const days = [...new Set(h.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))];
  return days.length ? grid(h.from, h.to, days) : null;
}

/** {from, to, days} for a grid that is one block of bands on some days (what the form can show), else null (kept as it is). */
export function hoursOf(open) {
  const days = [];
  for (let d = 0; d < 7; d++) if (open.some((row) => row[d] === 1)) days.push(d);
  if (!days.length) return null;
  const rows = open.map((row) => row[days[0]]);
  const from = rows.indexOf(1);
  const to = rows.lastIndexOf(1) + 1;
  for (const d of days) for (let b = 0; b < 8; b++) if (open[b][d] !== (b >= from && b < to ? 1 : 0)) return null;
  for (let b = 0; b < 8; b++) for (let d = 0; d < 7; d++) if (open[b][d] === 1 && !days.includes(d)) return null;
  return { from, to, days };
}

const writeTown = (fsx, town) => fsx.write("city/places.json", JSON.stringify(town));
const tagList = (v) => [...new Set((Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : []).map((t) => oneLine(t, 24).toLowerCase().replace(/^#+/, "")).filter(Boolean))].slice(0, 12);

// ---------- the apartment of a persona ----------

/** Is `district` an apartment, by id (a district of the town read by `readTown`)? */
const aptDistrict = (town, id) => town.districts.some((d) => d.id === id && d.kind === APT);
/** Does the active persona own this apartment (the only one who may see or change it)? */
function ownsApartment(fsx, district) {
  const mine = activePersonaId(fsx);
  return !!mine && !!district && district.kind === APT && district.owner === "u:" + mine;
}

/**
 * `POST /city/apartment`: the active persona's apartment, made once. `rooms` (the page sends names in its language) gives up to four rooms; none gives
 * the four stock ones. A persona that has one gets it back unchanged.
 */
function apartmentRoute(fsx, b) {
  const mine = activePersonaId(fsx);
  if (!mine) return ok({ error: "make a persona in Your profile first" }, 409);
  const town = readTown(fsx);
  const had = town.districts.find((d) => d.kind === APT && d.owner === "u:" + mine);
  if (had) return ok({ ok: true, id: had.id, made: false });
  const id = ("apt-" + mine).slice(0, 60);
  if (town.districts.some((d) => d.id === id)) return ok({ error: "that id is taken" }, 409);
  const asked = Array.isArray(b.rooms) ? b.rooms.filter((r) => isObj(r) && oneLine(r.name, 60)).slice(0, 4) : [];
  const rooms = asked.length ? asked : STOCK_ROOMS;
  const name = oneLine(b.name, 40) || "Your home";
  const text = oneLine(b.text, 160);
  town.districts.push({ id, name, kind: APT, owner: "u:" + mine, order: 100, by: "you", ...(text ? { text } : {}) });
  const stamp = Date.now().toString(36);
  rooms.forEach((r, i) => {
    town.places.push({ id: "p-" + stamp + rid() + i, district: id, name: oneLine(r.name, 60), kind: "custom", icon: oneLine(r.icon, 8) || KIND_ICONS.custom, text: oneLine(r.text, 160), open: grid(0, 0, ALL), tags: [], seats: 6, by: "you" });
  });
  writeTown(fsx, town);
  return ok({ ok: true, id, made: true });
}

/** An apartment whose persona is gone goes with its rooms. Only a readable list of personas counts: a failed read removes nothing. */
function sweepApartments(fsx) {
  const you = readJson(fsx, "you.json", null);
  if (!isObj(you) || !Array.isArray(you.personas)) return;
  const alive = new Set(you.personas.filter((x) => isObj(x) && typeof x.id === "string").map((x) => "u:" + x.id));
  const town = readTown(fsx);
  const gone = town.districts.filter((d) => d.kind === APT && !alive.has(d.owner)).map((d) => d.id);
  if (!gone.length) return;
  town.districts = town.districts.filter((d) => !gone.includes(d.id));
  town.places = town.places.filter((p) => !gone.includes(p.district));
  writeTown(fsx, town);
}

function placeRoute(fsx, b) {
  const town = readTown(fsx);
  const old = typeof b.id === "string" && b.id ? town.places.find((p) => p.id === b.id) : null;
  if (typeof b.id === "string" && b.id && !old) return ok({ error: "no such place" }, 404);
  const name = oneLine("name" in b ? b.name : old ? old.name : "", 60);
  if (!name) return ok({ error: "a place needs a name" }, 400);
  // a room of the apartment stays in it; the apartment takes rooms only from its own persona
  const oldApt = old ? town.districts.find((d) => d.id === old.district && d.kind === APT) : null;
  const dId = oldApt ? oldApt.id : "district" in b ? String(b.district || "") : old ? old.district : "";
  const district = town.districts.find((d) => d.id === dId);
  if (!district || district.kind === "homes") return ok({ error: "pick a district for the place (not Homes)" }, 400);
  const apt = district.kind === APT;
  if (apt && old && old.owner) return ok({ error: "pick a quarter of the town for it" }, 400);
  if (apt && !ownsApartment(fsx, district)) return ok({ error: "no such district" }, 404);
  if (apt && !old && town.places.filter((p) => p.district === district.id).length >= MAX_ROOMS) return ok({ error: "an apartment has the most rooms there can be: " + MAX_ROOMS }, 409);
  if (!apt && !old && town.places.filter((p) => !p.owner && !aptDistrict(town, p.district)).length >= MAX_PLACES) return ok({ error: "the town has the most places there can be: " + MAX_PLACES }, 409);
  let open = old ? old.open : grid(2, 7, ALL);
  // a room has no hours: the town never draws a character into it
  if (apt) open = grid(0, 0, ALL);
  else if ("hours" in b) {
    const g = gridFromHours(b.hours);
    if (!g) return ok({ error: "the hours need a start before the end and at least one day" }, 400);
    open = g;
  }
  const kind = KINDS.includes(b.kind) && b.kind !== "home" ? b.kind : old ? old.kind : "custom";
  const seats = Number.isInteger(b.seats) && b.seats >= 1 && b.seats <= 200 ? b.seats : old ? old.seats : 6;
  const picture = "picture" in b ? (typeof b.picture === "string" && ASSET.test(b.picture) ? b.picture : "") : old && old.picture ? old.picture : "";
  const background = "background" in b ? (typeof b.background === "string" && ASSET.test(b.background) ? b.background : "") : old && old.background ? old.background : "";
  const picOf = (key) => (key in b ? (typeof b[key] === "string" && ASSET.test(b[key]) ? b[key] : "") : old && old[key] ? old[key] : "");
  // a save that sets pictures and nothing else (the stock pictures, the flat's rooms) keeps the place as it is: a stock place keeps its
  // translated name and stays "stock"; every other change makes it the user's
  const PICTURE_KEYS = ["background", "backgroundEvening", "backgroundNight", "stockArt", "was"];
  const picturesOnly = !!old && Object.keys(b).every((k) => k === "id" || PICTURE_KEYS.includes(k));
  // `was` (the pictures the town puts on by itself): the day picture the page saw. A place the user changed meanwhile is left as it is
  if (old && typeof b.was === "string") {
    const taken = Object.entries(PICTURE_PARTS).some(([part, key]) => key in b && (old[key] || (old.pictured || []).includes(part)));
    if (taken || old.picture || (old.background || "") !== b.was) return ok({ ok: true, id: old.id, skipped: true });
  }
  const backgroundEvening = picOf("backgroundEvening");
  const backgroundNight = picOf("backgroundNight");
  const actions = apt ? null : "actions" in b ? cleanActions(b.actions) : old && Array.isArray(old.actions) ? old.actions : null;
  const has = { background, backgroundEvening, backgroundNight };
  const pictured = Object.keys(PICTURE_PARTS).filter((k) => has[PICTURE_PARTS[k]] || (old && (old[PICTURE_PARTS[k]] || (old.pictured || []).includes(k))));
  const place = {
    id: old ? old.id : "p-" + Date.now().toString(36) + rid(),
    district: district.id,
    name,
    kind,
    icon: oneLine("icon" in b ? b.icon : old ? old.icon : "", 8) || KIND_ICONS[kind] || KIND_ICONS.custom,
    text: oneLine("text" in b ? b.text : old ? old.text : "", 160),
    ...(picture ? { picture } : {}),
    ...(background ? { background } : {}),
    ...(backgroundEvening ? { backgroundEvening } : {}),
    ...(backgroundNight ? { backgroundNight } : {}),
    ...(background && (b.stockArt === true || (old && old.stockArt && old.background === background)) ? { stockArt: true } : {}),
    ...(!apt && pictured.length ? { pictured } : {}),
    open,
    tags: "tags" in b ? tagList(b.tags) : old ? old.tags : [],
    seats,
    ...(actions ? { actions } : {}),
    by: picturesOnly && old.by ? old.by : "you",
    // the user's own place changes its name, line, mark, pictures and quarter here; the rest is its kind's
    ...(old && old.owner ? { ...venueFixed(venueKindOf(old.kind)), owner: old.owner } : {}),
  };
  town.places = old ? town.places.map((p) => (p.id === old.id ? place : p)) : [...town.places, place];
  writeTown(fsx, town);
  // the other plugins read the name of the user's own place from its own file
  if (place.owner) syncVenues(fsx, Date.now(), readTz(fsx));
  return ok({ ok: true, id: place.id });
}

/** Save the hand-made order of a district's drawing (#458); `lots: null` puts the drawing back in the tiles' order. */
function layoutRoute(fsx, b) {
  const town = readTown(fsx);
  const d = town.districts.find((x) => x.id === String(b.district || ""));
  if (!d) return ok({ error: "no such district" }, 404);
  if (d.kind === "homes") return ok({ error: "the Homes drawing is not rearranged" }, 400);
  let lots = null;
  if (b.lots !== null && b.lots !== undefined) {
    const mine = new Set(town.places.filter((p) => p.district === d.id).map((p) => p.id));
    const asked = isObj(b.lots) && isObj(b.lots.at) ? { g: b.lots.g, at: Object.fromEntries(Object.entries(b.lots.at).filter(([id]) => mine.has(id))) } : null;
    lots = cleanLots(asked);
    if (!lots) return ok({ error: "the layout needs a grid size and a lot for at least one place of this district" }, 400);
  }
  town.districts = town.districts.map((x) => {
    if (x.id !== d.id) return x;
    const { lots: _was, ...rest } = x;
    return lots ? { ...rest, lots } : rest;
  });
  writeTown(fsx, town);
  return ok({ ok: true });
}

/** Where a district's medallion stands on the city map; x and y null put it back to the page's own spread. */
function posRoute(fsx, b) {
  const town = readTown(fsx);
  const d = town.districts.find((x) => x.id === String(b.district || ""));
  if (!d) return ok({ error: "no such district" }, 404);
  const clear = b.x === null && b.y === null;
  const pos = clear ? null : cleanMapPos({ x: b.x, y: b.y });
  if (!clear && !pos) return ok({ error: "the place on the map needs x and y, 0 to 100" }, 400);
  town.districts = town.districts.map((x) => {
    if (x.id !== d.id) return x;
    const { map: _was, ...rest } = x;
    return pos ? { ...rest, map: pos } : rest;
  });
  writeTown(fsx, town);
  return ok({ ok: true });
}

/** The picture of the whole city: an asset url, "" takes it away. */
function mapRoute(fsx, b) {
  const town = readTown(fsx);
  const background = typeof b.background === "string" ? b.background : "";
  if (background && !ASSET.test(background)) return ok({ error: "the map picture must be a picture of the app" }, 400);
  const id = typeof b.map === "string" && b.map ? b.map : MAIN_MAP;
  if (id !== MAIN_MAP) {
    if (!(town.maps || []).some((m) => m.id === id)) return ok({ error: "no such map" }, 404);
    town.maps = town.maps.map((m) => {
      if (m.id !== id) return m;
      const { background: _was, ...rest } = m;
      return background ? { ...rest, background } : rest;
    });
    writeTown(fsx, town);
    return ok({ ok: true });
  }
  const { background: _was, ...firstRest } = town.map || {};
  const { map: _map, ...rest } = town;
  const first = { ...firstRest, ...(background ? { background } : {}) };
  writeTown(fsx, Object.keys(first).length ? { ...rest, map: first } : rest);
  return ok({ ok: true });
}

/** Make a map (no id), or rename / re-picture one; the first map (id "main") has a name too, "" = the page's own word for it. */
function mapsRoute(fsx, b) {
  const town = readTown(fsx);
  const id = typeof b.id === "string" ? b.id : "";
  const name = oneLine(b.name, 40);
  const background = typeof b.background === "string" ? b.background : null;
  if (background && !ASSET.test(background)) return ok({ error: "the map picture must be a picture of the app" }, 400);
  if (id === MAIN_MAP) {
    const { name: _n, ...firstRest } = town.map || {};
    const { map: _m, ...rest } = town;
    const first = { ...firstRest, ...(name ? { name } : {}), ...(background !== null ? { background: background || undefined } : {}) };
    if (first.background === undefined) delete first.background;
    writeTown(fsx, Object.keys(first).length ? { ...rest, map: first } : rest);
    return ok({ ok: true, id });
  }
  if (id) {
    const old = (town.maps || []).find((m) => m.id === id);
    if (!old) return ok({ error: "no such map" }, 404);
    if (!name) return ok({ error: "a map needs a name" }, 400);
    town.maps = town.maps.map((m) => {
      if (m.id !== id) return m;
      const { background: _was, ...rest } = m;
      const bg = background !== null ? background : m.background || "";
      return { ...rest, name, ...(bg ? { background: bg } : {}) };
    });
    writeTown(fsx, town);
    return ok({ ok: true, id });
  }
  if (!name) return ok({ error: "a map needs a name" }, 400);
  if ((town.maps || []).length + 1 >= MAX_MAPS) return ok({ error: "the town has the most maps there can be: " + MAX_MAPS }, 409);
  const made = { id: "m-" + Date.now().toString(36) + rid(), name, ...(background ? { background } : {}) };
  town.maps = [...(town.maps || []), made];
  writeTown(fsx, town);
  return ok({ ok: true, id: made.id });
}

/** Take a map away: its quarters go back to the first map (they keep their places on the picture). */
function mapRemoveRoute(fsx, b) {
  const town = readTown(fsx);
  const id = String(b.id || "");
  if (id === MAIN_MAP) return ok({ error: "the first map cannot be removed" }, 409);
  if (!(town.maps || []).some((m) => m.id === id)) return ok({ error: "no such map" }, 404);
  town.maps = town.maps.filter((m) => m.id !== id);
  town.districts = town.districts.map((d) => {
    if (d.mapId !== id) return d;
    const { mapId: _was, map: _pos, ...rest } = d;
    return rest;
  });
  if (!town.maps.length) delete town.maps;
  writeTown(fsx, town);
  return ok({ ok: true });
}

function districtRoute(fsx, b) {
  const town = readTown(fsx);
  const old = typeof b.id === "string" && b.id ? town.districts.find((d) => d.id === b.id) : null;
  if (typeof b.id === "string" && b.id && !old) return ok({ error: "no such district" }, 404);
  const name = oneLine("name" in b ? b.name : old ? old.name : "", 40);
  if (!name) return ok({ error: "a district needs a name" }, 400);
  // an apartment changes only its name, its line and its picture, and only for its persona
  if (old && old.kind === APT) {
    if (!ownsApartment(fsx, old)) return ok({ error: "no such district" }, 404);
    const text = "text" in b ? oneLine(b.text, 160) : old.text || "";
    const bg = "background" in b ? (typeof b.background === "string" && ASSET.test(b.background) ? b.background : "") : old.background || "";
    town.districts = town.districts.map((d) => {
      if (d.id !== old.id) return d;
      const { text: _t, background: _b, ...rest } = d;
      return { ...rest, name, ...(text ? { text } : {}), ...(bg ? { background: bg } : {}) };
    });
    writeTown(fsx, town);
    return ok({ ok: true, id: old.id });
  }
  // the district's backdrop (#452): an asset url, "" removes it, absent keeps it
  const mapOf = (d) => {
    const want = "mapId" in b ? (typeof b.mapId === "string" ? b.mapId : "") : d && d.mapId ? d.mapId : "";
    return want && (town.maps || []).some((m) => m.id === want) ? want : "";
  };
  const bgOf = (d) => ("background" in b ? (typeof b.background === "string" && ASSET.test(b.background) ? b.background : "") : d && d.background ? d.background : "");
  if (old) {
    town.districts = town.districts.map((d) => {
      if (d.id !== old.id) return d;
      const { background: _was, stockArt: _mark, ...rest } = d;
      const background = bgOf(d);
      // the app's own picture and nothing else: the quarter stays as it was, a stock one keeps its translated name
      const pictureOnly = Object.keys(b).every((k) => k === "id" || k === "background" || k === "stockArt");
      const stockArt = !!background && (b.stockArt === true || (d.stockArt === true && d.background === background));
      const { text: _wasText, mapId: _wasMap, ...rest2 } = rest;
      const text = "text" in b ? oneLine(b.text, 160) : d.text || "";
      const mapId = mapOf(d);
      // moved to another map: the place on the old picture does not hold
      const moved = mapId !== (d.mapId || "");
      const { map: _pos, ...rest3 } = rest2;
      return { ...(moved ? rest3 : rest2), ...(mapId ? { mapId } : {}), name, by: pictureOnly ? d.by : "you", ...(stockArt ? { stockArt } : {}), ...(d.kind !== "homes" && FORM_KINDS.includes(b.kind) ? { kind: b.kind } : {}), ...(background ? { background } : {}), ...(text ? { text } : {}) };
    });
  } else {
    if (town.districts.filter((d) => d.kind !== APT).length >= MAX_DISTRICTS) return ok({ error: "the town has the most districts there can be: " + MAX_DISTRICTS }, 409);
    const kind = FORM_KINDS.includes(b.kind) ? b.kind : "custom";
    const background = bgOf(null);
    const text = oneLine(b.text, 160);
    const mapId = mapOf(null);
    town.districts.push({ id: "d-" + Date.now().toString(36) + rid(), name, kind, order: town.districts.reduce((m, d) => Math.max(m, d.order), 0) + 1, by: "you", ...(mapId ? { mapId } : {}), ...(background ? { background, ...(b.stockArt === true ? { stockArt: true } : {}) } : {}), ...(text ? { text } : {}) });
  }
  writeTown(fsx, town);
  return ok({ ok: true, id: old ? old.id : town.districts[town.districts.length - 1].id });
}

/** The last lines the characters at `place` wrote to each other (chatter pairs and clubs), read only. */
export function listenView(fsx, place, now) {
  const tz = readTz(fsx);
  const where = whereNow(fsx, now, tz);
  const here = new Set(Object.entries(where).filter(([, at]) => at === place).map(([id]) => id));
  const cache = new Map();
  const person = (id) => {
    if (!cache.has(id)) cache.set(id, readProfile(fsx, id));
    return cache.get(id);
  };
  const lines = [];
  const take = (list, via, key) => {
    for (const m of list.slice(-LISTEN_LINES)) {
      if (!isObj(m) || typeof m.by !== "string" || !here.has(m.by) || !Number.isFinite(m.at) || now - m.at > LISTEN_MS || typeof m.text !== "string" || !str(m.text)) continue;
      const p = person(m.by);
      if (p) lines.push({ id: key + ":" + String(m.id || m.at), by: p.id, name: p.name, hue: p.hue, picture: p.picture, at: m.at, text: oneLine(m.text, TEXT_MAX), via });
    }
  };
  // what two who agreed to meet here are saying, and the earlier meetings of this place (one line each)
  const met = readJson(fsx, "meetings.json", null);
  const held = (isObj(met) && Array.isArray(met.items) ? met.items : []).filter((m) => isObj(m) && m.state === "held" && m.place === place && Number.isFinite(m.slot) && person(m.a) && person(m.b));
  // at a fair more than two may talk in one evening: the newest talk is heard, the others are told
  const current = held.filter((m) => now >= m.slot && now < m.slot + 3 * 3600 * 1000).pop();
  const past = held.filter((m) => m !== current && str(m.sum)).slice(-3).reverse().map((m) => ({ id: String(m.id), at: m.slot, names: [person(m.a).name, person(m.b).name], text: oneLine(m.sum, 240) }));
  // a talk of its own is heard whole
  if (current && Array.isArray(current.talk) && here.has(current.a) && here.has(current.b)) {
    for (const l of current.talk.slice(0, 10)) {
      const p = isObj(l) ? person(l.by) : null;
      if (p && str(l.text)) lines.push({ id: String(current.id) + ":" + lines.length, by: p.id, name: p.name, hue: p.hue, picture: p.picture, at: num(l.at), text: oneLine(l.text, TEXT_MAX), via: "meeting" });
    }
    return { place, present: here.size, lines, met: past };
  }
  if (here.size >= 2) {
    let names = [];
    try {
      names = fsx.list("chatter");
    } catch {
      names = [];
    }
    for (const n of names) {
      const m = /^([A-Za-z0-9_-]{1,60})__([A-Za-z0-9_-]{1,60})\.json$/.exec(n);
      if (!m || !here.has(m[1]) || !here.has(m[2])) continue;
      const d = readJson(fsx, "chatter/" + n, null);
      if (isObj(d) && Array.isArray(d.messages)) take(d.messages, "chatter", "ch-" + m[1] + "-" + m[2]);
    }
    try {
      names = fsx.list("clubs");
    } catch {
      names = [];
    }
    for (const n of names) {
      const m = /^(cl-[A-Za-z0-9_-]{1,56})\.json$/.exec(n);
      if (!m) continue;
      const d = readJson(fsx, "clubs/" + n, null);
      if (!isObj(d) || !Array.isArray(d.members) || !Array.isArray(d.messages)) continue;
      if (d.members.filter((x) => typeof x === "string" && here.has(x)).length >= 2) take(d.messages, "club", m[1]);
    }
  }
  lines.sort((a, b) => a.at - b.at);
  return { place, present: here.size, lines: lines.slice(-LISTEN_LINES), met: past };
}

export function handleRoute(req, host) {
  const path = String((req && req.path) || "").split("?")[0];
  if (path !== "/city" && !path.startsWith("/city/")) return null;
  if (path === "/city" && req.method === "GET") {
    try {
      // another persona may have been picked since the last tick
      syncVenues(host.fs, Date.now(), readTz(host.fs));
    } catch {
      // the town is shown as it is
    }
    return ok(cityView(host.fs, Date.now()));
  }
  if (req.method === "POST") {
    const b = isObj(req.body) ? req.body : {};
    if (path === "/city/place") return placeRoute(host.fs, b);
    if (path === "/city/place/remove") {
      const town = readTown(host.fs);
      const gone = town.places.find((p) => p.id === String(b.id || ""));
      if (!gone) return ok({ error: "no such place" }, 404);
      const home = town.districts.find((d) => d.id === gone.district && d.kind === APT);
      if (home && !ownsApartment(host.fs, home)) return ok({ error: "no such place" }, 404);
      if (gone.owner) return ok({ error: "your own place is closed from its own page" }, 409);
      town.places = town.places.filter((p) => p.id !== String(b.id));
      writeTown(host.fs, town);
      return ok({ ok: true });
    }
    if (path === "/city/district") return districtRoute(host.fs, b);
    if (path === "/city/apartment") return apartmentRoute(host.fs, b);
    if (path === "/city/layout") return layoutRoute(host.fs, b);
    if (path === "/city/pos") return posRoute(host.fs, b);
    if (path === "/city/map") return mapRoute(host.fs, b);
    if (path === "/city/maps") return mapsRoute(host.fs, b);
    if (path === "/city/maps/remove") return mapRemoveRoute(host.fs, b);
    if (path.startsWith("/city/venue/")) return venueRoute(host.fs, path.slice("/city/venue/".length), b);
    if (path === "/city/act") return actRoute(host.fs, b);
    if (path === "/city/act/stop") return actStopRoute(host.fs);
    if (path === "/city/go") return goRoute(host.fs, b);
    if (path === "/city/shop/buy") return buyRoute(host.fs, b);
    if (path === "/city/shop/use") return useRoute(host.fs, b);
    if (path === "/city/district/remove") {
      const town = readTown(host.fs);
      const d = town.districts.find((x) => x.id === String(b.id || ""));
      if (!d) return ok({ error: "no such district" }, 404);
      if (d.kind === "homes") return ok({ error: "Homes cannot be removed" }, 409);
      if (d.kind === APT) return ok({ error: "an apartment goes when its persona does" }, 409);
      if (town.places.some((p) => p.district === d.id)) return ok({ error: "move or remove the places of this district first" }, 409);
      town.districts = town.districts.filter((x) => x.id !== d.id);
      writeTown(host.fs, town);
      return ok({ ok: true });
    }
    if (path === "/city/reset") {
      const was = readTown(host.fs);
      // the maps (names and pictures) stay; the districts are the stock ones again, all on the first map
      // the apartments (every persona's, with their rooms) are not part of the town and stay
      const stock = stockTown();
      const flats = was.districts.filter((d) => d.kind === APT);
      const flatIds = new Set(flats.map((d) => d.id));
      // and so does the user's own place: its quarter may be gone, then it moves to the centre
      const mine = was.places.filter((p) => p.owner && !flatIds.has(p.district)).map((p) => (stock.districts.some((d) => d.id === p.district) ? p : { ...p, district: stock.districts[0].id }));
      writeTown(host.fs, { ...stock, districts: [...stock.districts, ...flats], places: [...stock.places, ...mine, ...was.places.filter((p) => flatIds.has(p.district))], ...(was.map ? { map: was.map } : {}), ...(was.maps ? { maps: was.maps } : {}) });
      return ok({ ok: true });
    }
  }
  if (path === "/city/shop" && req.method === "GET") {
    const now = Date.now();
    const tz = readTz(host.fs);
    const pid = activePersonaId(host.fs);
    return ok(shopView(host.fs, pid ? residentNow(host.fs, pid, now) : null, now, tz));
  }
  if (path === "/city/you" && req.method === "GET") return ok({ you: youView(host.fs, Date.now(), readTz(host.fs)) });
  if (path === "/city/listen" && req.method === "GET") {
    const place = isObj(req.query) && typeof req.query.place === "string" ? req.query.place : "";
    if (!ID.test(place)) return ok({ error: "no such place" }, 400);
    return ok(listenView(host.fs, place, Date.now()));
  }
  return ok({ error: "not found" }, 404);
}

// ---------- onTick ----------

/** One tick: the stock town is written once, every profile gets a flat, and once per band everyone's place is worked out and filed. */
export function onTick(_ctx, host) {
  const fsx = host && host.fs ? host.fs : null;
  if (!fsx) return;
  const now = Date.now();
  const tz = readTz(fsx);
  const clock = writeClock(fsx, now, tz);
  try {
    settleResidents(fsx, now);
  } catch {
    // a broken resident file must not stop the town
  }
  try {
    fsx.read("city/places.json");
  } catch {
    fsx.write("city/places.json", JSON.stringify(stockTown()));
  }
  try {
    offerPlaces(fsx);
  } catch {
    // the town stays as it was
  }
  try {
    sweepApartments(fsx);
  } catch {
    // a failed sweep leaves the apartments as they are
  }
  try {
    syncVenues(fsx, now, tz);
  } catch {
    // a failed look leaves the user's own place as it is
  }
  try {
    const pid = activePersonaId(fsx);
    if (pid) {
      const res = residentNow(fsx, pid, now);
      if (talkFromScenes(fsx, res, pid, now, tz)) writeResident(fsx, pid, res);
    }
  } catch {
    // a broken scene file must not stop the town
  }
  const ids = profileIds(fsx);
  // an empty list may be a failed read: then nothing is assigned and nothing is freed
  if (!ids.length) return;
  const profiles = ids.filter((id) => readProfile(fsx, id));
  const { homes, changed } = assignHomes(readHomes(fsx), profiles, homeGroups(fsx, profiles));
  if (changed) fsx.write("city/homes.json", JSON.stringify(homes));
  try {
    // a gap that nothing has caught up yet (the app was shut): replay the bands it missed, up to a week; else only the band we are in
    const catching = !!(clock.gap && !clock.gap.caught);
    payBands(fsx, now, tz, catching ? 56 : 1);
    if (catching) markCaught(fsx, now);
  } catch {
    // the purses are a nicety: a failure must not stop the town
  }
  try {
    // the hours that are over at the user's own place, before the new band replaces who was where
    settleVenue(fsx, now, tz);
  } catch {
    // the till is a nicety too
  }
  const id = bandId(now, tz);
  const stored = readNow(fsx);
  if (stored && stored.id === id) return;
  fsx.write("city/now.json", JSON.stringify({ id, at: now, where: whereAll(fsx, now, tz) }));
}
