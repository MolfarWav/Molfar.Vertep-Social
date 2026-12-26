// The city's call (plugin `city`, issue #445). In the design preview (`?screen=city`) it answers from a fake.
import { VENUE_PREVIEW, previewCity, withPreviewVenue, type VenueView } from "./venue-api";
import { priceFor } from "./wallet-rules";
import { PREVIEW, call as engineCall } from "@/lib/api";
import { castPicture, scenePicture, stockQuarter, stockScene } from "@/mock/cast-art";

const watchers = new Set<() => void>();
/** Runs `cb` after anything in the town was changed from this page (Your profile shows the flat and the wallet too). */
export function onTownChange(cb: () => void): () => void {
  watchers.add(cb);
  return () => void watchers.delete(cb);
}
/** Tells the pages that show the town to read it again. */
export const townChanged = (): void => watchers.forEach((w) => w());
export async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const r = await engineCall<T>(method, path, body);
  if (method !== "GET") townChanged();
  return r;
}

export interface CityPerson {
  id: string;
  name: string;
  hue: number;
  picture: string;
  status: string;
  /** What the character has in its purse (the town's rules move it once a band). */
  coins?: number;
  /** The step toward their own aim that brought them here (docs/GOALS.md). */
  doing?: string;
  /** They invited you here and are waiting for you (docs/INVITES.md). */
  waits?: boolean;
  /** The mood of the day when it is not an ordinary one (docs/MOOD.md). */
  mood?: "low" | "down" | "good" | "high";
  /** The name of the character they agreed to meet here (docs/MEETINGS.md). */
  meets?: string;
  /** They are here for an evening of the town, or as a guest at your party: its kind (docs/FESTIVALS.md)... */
  fest?: string;
  /** ...and the name of the one they came with. */
  along?: string;
  /** Marked as an adult in the profile (open for the romantic and the explicit mood). */
  adult?: boolean;
}

/** Opening hours: bands of three hours (0 to 8) and the weekdays from Monday (0). */
export interface Hours {
  from: number;
  to: number;
  days: number[];
}

/** What a place lets the resident do: work for pay, or buy something. Minutes it takes; coins come and go as whole numbers. */
export interface CityAction {
  id: string;
  kind: "work" | "buy";
  label: string;
  minutes: number;
  pay?: number;
  cost?: number;
  xp?: Record<string, number>;
  /** The skill levels the action asks for; absent = open to anyone. */
  need?: Record<string, number>;
}

/** What the resident is doing now: the action, the place, and when it ends (ms). */
export interface BusyView {
  place: string;
  name: string;
  action: string;
  kind: "work" | "buy" | "travel" | "home";
  label: string;
  from: number;
  until: number;
  pay: number;
  xp: Record<string, number>;
}

/** One line of the resident's log: the text is English; the page words it again from the fields when it can. */
export interface YouLogLine {
  at: number;
  text: string;
  coins: number;
  kind: "work" | "buy" | "stop" | "level" | "travel" | "shop" | "order" | "delivered" | "use" | "venue" | "till";
  /** What was bought, ordered, delivered or used: {itemId: count}. */
  items?: Record<string, number>;
  place?: string;
  action?: string;
  skill?: string;
  level?: number;
  name?: string;
  label?: string;
}

/** The user's persona as a resident of the town: coins, skills, the busy action, shifts left today and the log. */
export interface YouView {
  wallet: number;
  /** The place the resident stands at; "" = at home. An action needs it at its place. */
  at: string;
  /** What getting to another place costs (the plugin's `TRAVEL`). */
  costs: { walkCost: number; walkMinutes: number; teleportCost: number };
  skills: Record<string, number>;
  /** Level of each skill the resident has experience in, and the experience the next level needs (null at the top). */
  levels: Record<string, { level: number; next: number | null }>;
  busy: BusyView | null;
  shiftsLeft: number;
  log: YouLogLine[];
  /** What the resident owns, {itemId: count}. */
  bag?: Record<string, number>;
  /** Orders on the way. */
  orders?: { id: string; items: Record<string, number>; at: number; until: number }[];
  /** The items already used today. */
  used?: Record<string, boolean>;
}

export interface CityPlace {
  id: string;
  name: string;
  kind: string;
  icon: string;
  text: string;
  /** A small picture from before #452: shown on the tile only while the place has no background. */
  picture?: string;
  /** (#452) The wide picture of the place: behind the opened place, the room and a character's chat; the tile shows it cut square. */
  background?: string;
  /** The same place in the evening and at night; the page falls back from night to evening to the day picture. */
  backgroundEvening?: string;
  /** The day picture is one of the app's own, so its evening and night may be added later. */
  stockArt?: boolean;
  /** The parts of the day it was ever given a picture for. */
  pictured?: ("day" | "evening" | "night")[];
  backgroundNight?: string;
  district: string;
  tags: string[];
  /** Null for a grid the form cannot show. */
  hours: Hours | null;
  /** "stock" places have translated names; the others show the stored name. */
  by: "stock" | "you" | "pack";
  /** The active persona's own place (docs/BUSINESS.md): its kind, hours, seats and work are the plugin's. */
  mine?: boolean;
  open: boolean;
  seats: number;
  /** What the resident can do here (work a shift, have a coffee); none for most places. */
  actions?: CityAction[];
  people: CityPerson[];
}

/** (#458) Where the user put the buildings of a district's drawing: the lots of a grid `g` a side, numbered back to front. */
export interface DistrictLots {
  g: number;
  at: Record<string, number>;
}

/** Where a district's medallion stands on the city map: percent of the map picture. */
export interface MapPos {
  x: number;
  y: number;
}

export interface CityDistrict {
  id: string;
  name: string;
  kind: string;
  by: "stock" | "you";
  /** (#458) The hand-made order of the drawing; ignored while the grid has another size. */
  lots?: DistrictLots;
  /** Where the medallion stands on the city map; none = the page spreads the districts itself. */
  map?: MapPos;
  /** (#452) The district's picture: behind its tiles. */
  background?: string;
  /** The picture is the app's own: the quarter keeps its drawing. */
  stockArt?: boolean;
  /** A line about the quarter (160 characters). */
  text?: string;
  /** The map it stands on; none = the first map. */
  mapId?: string;
  /** An apartment (kind "apartment") belongs to a persona ("u:<id>"); its places are the rooms, always open, with nobody "there". */
  owner?: string;
  places: CityPlace[];
}

/** The kind of a district that is a persona's own apartment. */
export const APARTMENT = "apartment";

export interface CityDoor {
  id: string;
  name: string;
  hue: number;
  picture: string;
  flat: number;
  adult?: boolean;
  state: "lit" | "dark" | "out";
  /** The place id, only when the user knows the character well enough. */
  where?: string;
}

/** One map of the town: the first one has the id "main" (its name may be empty: the page says "City"). */
export interface CityMap {
  id: string;
  name: string;
  background: string;
  quarters: number;
  scenes: number;
}

export interface CityView {
  band: number;
  from: number;
  to: number;
  districts: CityDistrict[];
  /** The id of the active persona's apartment (one of `districts`), "" when it has none yet. */
  apartment?: string;
  homes: { buildings: { id: string; n: number; doors: CityDoor[] }[] };
  homesDistrict: string;
  homesName: string;
  homesBy: "stock" | "you";
  homesBackground?: string;
  homesMap?: MapPos;
  /** The picture of the whole city that the map shows ("" = none). */
  mapBackground?: string;
  homesMapId?: string;
  /** The maps of the town, the first one first. */
  maps?: CityMap[];
  empty: boolean;
  /** The evening of the town that is on now, or your own party. */
  fest?: { kind: string; place: string };
  /** The active persona as a resident; null with no persona. */
  you?: YouView | null;
  /** The persona's own cafe, bar or workshop; null = none. */
  venue?: VenueView | null;
}

/** A place's picture from the preview's art folder, when it has one. */
const bg = (id: string): { background?: string } => (scenePicture(id) ? { background: scenePicture(id) } : {});
const ADULTS = new Set(["yaryna", "lisovyk", "horpyna"]);
const p = (id: string, name: string, hue: number, status = "online"): CityPerson => ({ id, name, hue, picture: castPicture(id), status, ...(ADULTS.has(id) ? { adult: true } : {}) });
/** A canned wide picture for the design preview (#452): sky, hills and a street line, tinted by the hue. */
export const fakeWide = (hue: number): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${hue} 60% 72%)"/><stop offset="1" stop-color="hsl(${(hue + 30) % 360} 45% 45%)"/></linearGradient></defs><rect width="320" height="180" fill="url(#s)"/><circle cx="250" cy="48" r="20" fill="hsl(45 90% 80%)"/><path d="M0 120q60-40 120-10t110-20 90 10v80H0z" fill="hsl(${(hue + 60) % 360} 35% 32%)"/><path d="M0 150h320v30H0z" fill="hsl(${hue} 20% 22%)"/><g fill="hsl(${hue} 25% 28%)"><rect x="30" y="96" width="40" height="54"/><rect x="80" y="80" width="30" height="70"/><rect x="200" y="90" width="50" height="60"/></g></svg>`)}`;
const MOCK: CityView = {
  band: 4,
  from: 12,
  to: 15,
  homesDistrict: "homes",
  homesName: "Homes",
  homesBy: "stock",
  // the preview's district picture (#452): the drawing gives way to it, the pins stay
  homesBackground: stockQuarter("homes").background ?? fakeWide(210),
  empty: false,
  districts: [
    {
      id: "centre",
      name: "Centre",
      kind: "centre",
      by: "stock",
      text: "The old centre: cafes, a library and a small cinema around the square.",
      places: [
        { id: "cafe", name: "The cafe by the park", kind: "cafe", icon: "☕", text: "Coffee, cake and a table by the window.", ...(scenePicture("cafe") ? { background: scenePicture("cafe") } : { background: fakeWide(30), backgroundEvening: fakeWide(18), backgroundNight: fakeWide(250) }), by: "stock", open: true, seats: 6, district: "centre", tags: [], hours: { from: 2, to: 7, days: [0, 1, 2, 3, 4, 5, 6] }, people: [{ ...p("mavka", "Mavka", 150), waits: true, mood: "good" }, { ...p("lis", "Lis", 30), mood: "low" }] },
        { id: "library", name: "The library", kind: "library", icon: "📚", text: "Quiet shelves, old maps and a reading room.", ...bg("library"), by: "stock", open: true, seats: 8, district: "centre", tags: [], hours: { from: 2, to: 7, days: [0, 1, 2, 3, 4, 5, 6] }, people: [] },
        { id: "shop", name: "The corner shop", kind: "shop", icon: "\u{1F6D2}", text: "Bread, small things and the news of the street.", by: "stock", open: true, seats: 5, district: "centre", tags: [], hours: { from: 3, to: 7, days: [0, 1, 2, 3, 4, 5, 6] }, people: [] },
        { id: "market", name: "The market street", kind: "shop", icon: "\u{1F9FA}", text: "Stalls, shouting and the smell of fresh bread.", ...bg("market"), by: "you", open: true, seats: 20, district: "centre", tags: [], hours: { from: 2, to: 7, days: [0, 1, 2, 3, 4, 5, 6] }, people: [{ ...p("yaryna", "Yaryna", 330), meets: "Horpyna" }, { ...p("horpyna", "Horpyna", 290), meets: "Yaryna" }] },
        { id: "cinema", name: "The small cinema", kind: "club", icon: "🎬", text: "One screen and an evening show.", by: "stock", open: false, seats: 10, district: "centre", tags: [], hours: { from: 5, to: 8, days: [0, 1, 2, 3, 4, 5, 6] }, people: [] },
        { id: "square", name: "The clock tower square", kind: "custom", icon: "🕰️", text: "A wide square with a fountain. Everyone meets under the clock.", by: "stock", open: true, seats: 20, district: "centre", tags: [], hours: { from: 2, to: 8, days: [0, 1, 2, 3, 4, 5, 6] }, people: [] },
        { id: "arcade", name: "The glass arcade", kind: "shop", icon: "🛍️", text: "Three floors of bright windows under a glass dome.", by: "stock", open: true, seats: 16, district: "centre", tags: [], hours: { from: 3, to: 7, days: [0, 1, 2, 3, 4, 5, 6] }, people: [] },
        { id: "academy", name: "The academy", kind: "library", icon: "🎓", text: "Lecture halls, a quiet court and a blue glass dome.", by: "stock", open: true, seats: 14, district: "centre", tags: [], hours: { from: 2, to: 7, days: [0, 1, 2, 3, 4, 5, 6] }, people: [] },
        { id: "rooftop", name: "The rooftop bar", kind: "club", icon: "🍸", text: "Small tables high above the lights, and slow music.", by: "stock", open: false, seats: 10, district: "centre", tags: [], hours: { from: 5, to: 8, days: [0, 1, 2, 3, 4, 5, 6] }, people: [] },
      ],
    },
    {
      id: "grove",
      name: "Fantasy quarter",
      kind: "fantasy",
      by: "you",
      mapId: "m2",
      text: "Elves in the old grove, orcs by their fires. Everyone who does not fit anywhere else.",
      places: [
        { id: "grove-elves", name: "The elven grove", kind: "park", icon: "\u{1F333}", text: "Tall trees, lamps in the branches and quiet songs.", ...bg("grove-elves"), by: "you", open: true, seats: 10, district: "grove", tags: ["elves"], hours: null, people: [p("fox", "Fox", 20)] },
        { id: "grove-tavern", name: "The Broken Horn tavern", kind: "cafe", icon: "\u{1F37B}", text: "Heavy tables, a fire and a barkeeper who knows every story.", ...bg("grove-tavern"), by: "you", open: true, seats: 14, district: "grove", tags: ["tavern"], hours: { from: 5, to: 8, days: [0, 1, 2, 3, 4, 5, 6] }, people: [p("domovyk", "Domovyk", 40), p("pereles", "Pereles", 20)] },
        { id: "grove-haunted", name: "The haunted house", kind: "club", icon: "\u{1F47B}", text: "Cold rooms, creaking stairs and someone humming upstairs.", ...bg("grove-haunted"), by: "you", open: false, seats: 6, district: "grove", tags: ["ghosts"], hours: { from: 6, to: 8, days: [0, 1, 2, 3, 4, 5, 6] }, people: [] },
        { id: "grove-shadow", name: "The shadow club", kind: "club", icon: "\u{1F319}", text: "Low light, quiet music and people who do not give their names.", ...bg("grove-shadow"), by: "you", open: false, seats: 10, district: "grove", tags: ["night"], hours: { from: 6, to: 8, days: [0, 1, 2, 3, 4, 5, 6] }, people: [p("lisovyk", "Lisovyk", 100)] },
        { id: "grove-orcs", name: "The orc camp", kind: "club", icon: "\u{1F525}", text: "Fires, drums and loud stories.", by: "you", open: false, seats: 10, district: "grove", tags: ["orcs"], hours: { from: 6, to: 8, days: [0, 1, 2, 3, 4, 5, 6] }, people: [] },
      ],
    },
    { id: "work", name: "Work", kind: "work", by: "stock", places: [{ id: "office", name: "The office", kind: "workplace", icon: "🏢", text: "Desks, a kettle and a meeting room.", by: "stock", open: true, seats: 12, district: "work", tags: [], hours: { from: 3, to: 6, days: [0, 1, 2, 3, 4] }, people: [p("kit", "Kit", 260, "away")] }, { id: "workshop", name: "The workshop", kind: "workplace", icon: "🔧", text: "Benches, tools and the smell of sawdust.", by: "stock", open: true, seats: 6, district: "work", tags: [], hours: { from: 3, to: 6, days: [0, 1, 2, 3, 4, 5] }, people: [] }] },
    { id: "nature", name: "Nature", kind: "nature", by: "stock", places: [{ id: "park", name: "The park", kind: "park", icon: "🌳", text: "Benches, old trees and a path around the pond.", ...bg("park"), by: "stock", open: true, seats: 20, district: "nature", tags: [], hours: { from: 2, to: 7, days: [0, 1, 2, 3, 4, 5, 6] }, people: [p("fox", "Fox", 20)] }] },
  ],
  homes: {
    buildings: [
      {
        id: "b1",
        n: 1,
        doors: [
          { id: "mavka", name: "Mavka", hue: 150, picture: castPicture("mavka"), flat: 1, state: "out", where: "cafe" },
          { id: "lis", name: "Lis", hue: 30, picture: "", flat: 2, state: "out" },
          { id: "fox", name: "Fox", hue: 20, picture: "", flat: 3, state: "lit" },
          { id: "kot", name: "Kit", hue: 260, picture: "", flat: 4, state: "dark" },
        ],
      },
    ],
  },
};
// the stock places with no concept picture show the ones the app bundles
for (const d of MOCK.districts) Object.assign(d, stockQuarter(d.kind)), d.places = d.places.map((x) => ({ ...stockScene(x.id), ...x }));

export interface ListenLine {
  id: string;
  by: string;
  name: string;
  hue: number;
  picture: string;
  at: number;
  text: string;
  via: "chatter" | "club" | "meeting";
}

/** An earlier meeting of two characters at a place, in one sentence. */
export interface MetLine {
  id: string;
  at: number;
  names: string[];
  text: string;
}

export async function loadListen(place: string): Promise<{ present: number; lines: ListenLine[]; met?: MetLine[] }> {
  if (PREVIEW) {
    if (place !== "cafe") return { present: 0, lines: [] };
    const now = Date.now();
    return {
      present: 2,
      lines: [
        { id: "l1", by: "mavka", name: "Mavka", hue: 150, picture: castPicture("mavka"), at: now - 50 * 60000, text: "Did you hear the reeds last night? They sounded like a choir.", via: "chatter" },
        { id: "l2", by: "lis", name: "Lis", hue: 30, picture: "", at: now - 46 * 60000, text: "I heard the fox in the garden. The choir can wait.", via: "chatter" },
      ],
      met: [{ id: "me-1", at: now - 2 * 86400000, names: ["Yaryna", "Lisovyk"], text: "Yaryna and Lisovyk argued over the last lime cake and split it in the end." }],
    };
  }
  return call<{ present: number; lines: ListenLine[]; met?: MetLine[] }>("GET", "/city/listen?place=" + encodeURIComponent(place));
}

/** The design preview's map picture: the concept boards' placeholder when the preview server has it (`?map=none` shows the plain map). */
const previewMap = (): string => {
  try {
    const m = new URLSearchParams(location.search).get("map");
    return m === "none" ? "" : m || "/concepts/assets/city.jpg";
  } catch {
    return "";
  }
};

// The preview's resident: starts with some coins and a log; `?busy=1` starts at work, `?coins=3` is a thin wallet. Pressing a button changes it in the page only.
export const previewParam = (k: string): string => {
  try {
    return new URLSearchParams(location.search).get(k) ?? "";
  } catch {
    return "";
  }
};
let fakeYou: YouView | null = null;
const FAKE_ACTIONS: Record<string, CityAction[]> = {
  cafe: [
    { id: "shift", kind: "work", label: "Work a shift", minutes: 60, pay: 25, xp: { cooking: 1 } },
    { id: "coffee", kind: "buy", label: "Have a coffee", minutes: 20, cost: 5 },
    { id: "chef", kind: "work", label: "Run the kitchen", minutes: 90, pay: 55, xp: { cooking: 2 }, need: { cooking: 2 } },
  ],
  cinema: [{ id: "film", kind: "buy", label: "Watch a film", minutes: 120, cost: 12 }],
  office: [
    { id: "shift", kind: "work", label: "Work a shift", minutes: 60, pay: 30, xp: { business: 1 } },
    { id: "lead", kind: "work", label: "Lead a project", minutes: 90, pay: 60, xp: { business: 2 }, need: { business: 2 } },
  ],
  market: [
    { id: "shift", kind: "work", label: "Work a shift", minutes: 60, pay: 30, xp: { business: 1 } },
    { id: "manager", kind: "work", label: "Run the shop floor", minutes: 90, pay: 60, xp: { business: 2 }, need: { business: 2 } },
  ],
  workshop: [
    { id: "shift", kind: "work", label: "Work a shift", minutes: 60, pay: 30, xp: { craft: 1 } },
    { id: "order", kind: "work", label: "Take a custom order", minutes: 90, pay: 60, xp: { craft: 2 }, need: { craft: 2 } },
  ],
  park: [],
};
/** The preview's resident (the shop's fake shares it). */
export const youNow = (): YouView => {
  if (!fakeYou) {
    const now = Date.now();
    const coins = Number(previewParam("coins"));
    fakeYou = {
      at: previewParam("at"),
      costs: { walkCost: 2, walkMinutes: 15, teleportCost: 10 },
      wallet: Number.isFinite(coins) && previewParam("coins") !== "" ? coins : 120,
      skills: { cooking: 7, business: 6, talk: 4 },
      levels: { cooking: { level: 1, next: 15 }, business: { level: 1, next: 15 }, talk: { level: 0, next: 5 } },
      busy: previewParam("busy") ? { place: "office", name: "The office", action: "shift", kind: "work", label: "Work a shift", from: now - 20 * 60000, until: now + 40 * 60000, pay: 30, xp: { business: 1 } } : null,
      shiftsLeft: 2,
      log: [
        { at: now - 3 * 3600000, text: "Worked a shift at The corner shop: +30", coins: 30, kind: "work", place: "shop", action: "shift", name: "The corner shop", label: "Work a shift" },
        { at: now - 5 * 3600000, text: "Have a coffee at The cafe by the park: -5", coins: -5, kind: "buy", place: "cafe", action: "coffee", name: "The cafe by the park", label: "Have a coffee" },
      ],
    };
  }
  return fakeYou;
};

/** The preview's apartment: four rooms with the pictures of `docs/concepts/assets/apartment/default/`; `?apartment=none` starts without one, `?aptart=0` uses drawn stand-ins. */
let previewApartment = (() => {
  try {
    return previewParam("apartment") !== "none";
  } catch {
    return true;
  }
})();
const APT_ROOMS: [string, string, string, string][] = [
  ["living", "Living room", "\u{1F6CB}\uFE0F", "The big room: sofa, shelves, the window onto the roofs."],
  ["kitchen", "Kitchen", "\u{1F373}", ""],
  ["bedroom", "Bedroom", "\u{1F6CF}\uFE0F", ""],
  ["bathroom", "Bathroom", "\u{1F6C1}", ""],
];
function previewFlat(): CityDistrict {
  const art = previewParam("aptart") !== "0";
  const file = (room: string, part: string) => `/concepts/assets/apartment/default/${room}-${part}.png`;
  return {
    id: "apt-demo",
    name: "Ярослав's home",
    kind: APARTMENT,
    by: "you",
    owner: "u:u-yaroslav",
    text: "Your flat in the old town: four rooms and a window onto the roofs.",
    places: APT_ROOMS.map(([id, name, icon, text], i) => ({
      id: "apt-" + id,
      name,
      kind: "custom",
      icon,
      text,
      ...(art ? { background: file(id, "day"), backgroundEvening: file(id, "evening"), backgroundNight: file(id, "night") } : { background: fakeWide(28 + i * 40) }),
      district: "apt-demo",
      tags: [],
      hours: null,
      by: "you" as const,
      open: true,
      seats: 6,
      people: [],
    })),
  };
}
/** Makes the active persona's apartment (rooms named in the page's language); an existing one is left alone. */
export async function createApartment(rooms: { name: string; text?: string; icon?: string }[], name: string, text: string): Promise<string> {
  if (PREVIEW) {
    previewApartment = true;
    return "apt-demo";
  }
  const r = await call<{ id: string }>("POST", "/city/apartment", { name, text, rooms }).catch(fail);
  return r.id;
}

/** The town with the persona's own place in it (`?venue=`). */
export async function loadCity(): Promise<CityView> {
  const v = await loadTown();
  return PREVIEW ? withPreviewVenue(v) : v;
}

async function loadTown(): Promise<CityView> {
  if (PREVIEW) {
    const pic = previewMap();
    const you = previewParam("state") === "nowallet" ? null : { ...youNow() };
    // `fest=on`: the fair on the square, with some of the town at it
    const fair = previewParam("fest") === "on";
    const guests = fair ? MOCK.homes.buildings.flatMap((b) => b.doors).slice(0, 4).map((x, i, all): CityPerson => ({ id: x.id, name: x.name, hue: x.hue, picture: x.picture, status: "online", fest: "fair", ...(i < 2 ? { along: all[1 - i].name } : {}) })) : [];
    const atFair = (pl: CityPlace): CityPlace => (!fair ? pl : pl.id === "square" ? { ...pl, open: true, people: guests } : { ...pl, people: pl.people.filter((x) => !guests.some((g) => g.id === x.id)) });
    return {
      ...MOCK,
      ...(fair ? { fest: { kind: "fair", place: "square" } } : {}),
      you,
      apartment: previewApartment ? "apt-demo" : "",
      districts: [...MOCK.districts, ...(previewApartment ? [previewFlat()] : [])].map((d) => ({ ...d, places: d.places.map((p) => ({ ...atFair(p), actions: FAKE_ACTIONS[p.id] ?? [] })) })),
      mapBackground: pic,
      maps: [
        { id: "main", name: "", background: pic, quarters: 4, scenes: 7 },
        { id: "m2", name: "Outskirts", background: pic, quarters: 1, scenes: 5 },
      ],
    };
  }
  return call<CityView>("GET", "/city");
}

export interface PlaceInput {
  id?: string;
  name: string;
  district: string;
  kind: string;
  icon: string;
  text: string;
  tags: string;
  seats: number;
  picture: string;
  background: string;
  backgroundEvening: string;
  backgroundNight: string;
  /** The day picture is one of the app's own (`town-pictures.ts`). */
  stockArt?: boolean;
  hours?: Hours;
}

const fail = (e: unknown): never => {
  throw e instanceof Error ? e : new Error(String(e));
};

/** Saves a place; resolves to its id (a new place gets one here). */
export async function savePlace(v: PlaceInput): Promise<string> {
  if (PREVIEW) return v.id ?? "";
  const r = await call<{ id: string }>("POST", "/city/place", v).catch(fail);
  return r.id;
}

/** Files pictures on a place, leaving everything else of it as it is: the server keeps a stock place's name when only pictures change. */
export async function setPlacePictures(id: string, pictures: { background?: string; backgroundEvening?: string; backgroundNight?: string; stockArt?: boolean; was?: string }): Promise<void> {
  if (PREVIEW) return;
  await call("POST", "/city/place", { id, ...pictures }).catch(fail);
}

/** Files pictures on a room of the flat (the stock pictures, `stock-pictures.ts`). */
export const setRoomPictures = setPlacePictures;

export async function removePlace(id: string): Promise<void> {
  if (PREVIEW) return;
  await call("POST", "/city/place/remove", { id }).catch(fail);
}

/** Files one of the app's own pictures on a quarter; nothing else of it changes. */
export async function setDistrictPicture(id: string, background: string): Promise<void> {
  if (PREVIEW) return;
  await call("POST", "/city/district", { id, background, stockArt: true }).catch(fail);
}

/** Saves a district; resolves to its id (a new one gets one here). */
export async function saveDistrict(v: { id?: string; name: string; kind: string; background?: string; text?: string; mapId?: string; stockArt?: boolean }): Promise<string> {
  if (PREVIEW) return v.id ?? "";
  const r = await call<{ id: string }>("POST", "/city/district", v).catch(fail);
  return r.id;
}

/** (#458) Save where the buildings of a district stand; `null` puts them back in the tiles' order. */
export async function saveLayout(district: string, lots: DistrictLots | null): Promise<void> {
  if (PREVIEW) return;
  await call("POST", "/city/layout", { district, lots }).catch(fail);
}

export async function removeDistrict(id: string): Promise<void> {
  if (PREVIEW) return;
  await call("POST", "/city/district/remove", { id }).catch(fail);
}

/** Where a district's medallion stands on the city map; `null` puts it back to the page's own spread. */
export async function saveDistrictPos(district: string, pos: MapPos | null): Promise<void> {
  if (PREVIEW) return;
  await call("POST", "/city/pos", { district, x: pos ? pos.x : null, y: pos ? pos.y : null }).catch(fail);
}

/** The picture of a map (an asset url; the first map when `map` is left out); "" takes it away. */
export async function saveMapPicture(background: string, map?: string): Promise<void> {
  if (PREVIEW) return;
  await call("POST", "/city/map", { background, ...(map && map !== "main" ? { map } : {}) }).catch(fail);
}

/** Makes a map (no id) or changes one; resolves to its id. */
export async function saveMap(v: { id?: string; name: string; background?: string }): Promise<string> {
  if (PREVIEW) return v.id ?? "m3";
  const r = await call<{ id: string }>("POST", "/city/maps", v).catch(fail);
  return r.id;
}

/** Takes a map away: its quarters go back to the first map. */
export async function removeMap(id: string): Promise<void> {
  if (PREVIEW) return;
  await call("POST", "/city/maps/remove", { id }).catch(fail);
}

/** Starts an action of a place; resolves to the resident as it is now. A refusal throws with the plugin's words. */
export async function startAction(place: string, action: string): Promise<YouView> {
  if (PREVIEW && place === VENUE_PREVIEW) return previewCity("/city/act", { place, action });
  if (PREVIEW) {
    const you = youNow();
    const a = (FAKE_ACTIONS[place] ?? []).find((x) => x.id === action);
    if (!a || you.busy) throw new Error("you are busy right now");
    const now = Date.now();
    if (a.kind === "buy") {
      const price = priceFor(a, you.skills);
      if (price > you.wallet) throw new Error("not enough coins");
      you.wallet -= price;
      you.log = [{ at: now, text: a.label, coins: -price, kind: "buy" as const, place, action, name: place, label: a.label }, ...you.log].slice(0, 30);
    } else you.shiftsLeft = Math.max(0, you.shiftsLeft - 1);
    you.busy = { place, name: place, action, kind: a.kind, label: a.label, from: now, until: now + a.minutes * 60000, pay: a.kind === "work" ? (a.pay ?? 0) : 0, xp: a.kind === "work" ? (a.xp ?? {}) : {} };
    return { ...you };
  }
  const r = await call<{ you: YouView }>("POST", "/city/act", { place, action }).catch(fail);
  return r.you;
}

/** Moves the resident to a place: a walk (free in the quarter, else coins and minutes) or a teleport. A refusal throws with the plugin's words. */
export async function goTo(place: string, mode: "walk" | "teleport"): Promise<YouView> {
  if (PREVIEW) {
    const you = youNow();
    if (you.busy) throw new Error("you are busy right now");
    const district = (id: string) => MOCK.districts.find((d) => d.places.some((x) => x.id === id))?.id ?? (id === "" ? "homes" : id === VENUE_PREVIEW ? "centre" : "");
    const near = mode === "walk" && district(you.at) === district(place);
    const cost = mode === "teleport" ? you.costs.teleportCost : near ? 0 : you.costs.walkCost;
    if (cost > you.wallet) throw new Error("not enough coins");
    you.wallet -= cost;
    const now = Date.now();
    if (mode === "teleport" || near) you.at = place;
    else you.busy = { place, name: place, action: "walk", kind: "travel", label: "Walk to " + place, from: now, until: now + you.costs.walkMinutes * 60000, pay: 0, xp: {} };
    return { ...you };
  }
  const r = await call<{ you: YouView }>("POST", "/city/go", { place, mode }).catch(fail);
  return r.you;
}

/** Ends what the resident is doing now (work pays nothing then, a buy is not refunded). */
export async function stopAction(): Promise<YouView> {
  if (PREVIEW) {
    if (youNow().busy?.place === VENUE_PREVIEW) return previewCity("/city/act/stop", {});
    const you = youNow();
    if (you.busy) {
      you.log = [{ at: Date.now(), text: "Stopped " + you.busy.label, coins: 0, kind: "stop" as const, place: you.busy.place, action: you.busy.action, name: you.busy.name, label: you.busy.label }, ...you.log].slice(0, 30);
      you.busy = null;
    }
    return { ...you };
  }
  const r = await call<{ you: YouView }>("POST", "/city/act/stop", {}).catch(fail);
  return r.you;
}

export async function resetTown(): Promise<void> {
  if (PREVIEW) return;
  await call("POST", "/city/reset", {}).catch(fail);
}
