// A place of the user's own (docs/BUSINESS.md) talks to the city plugin. In the design preview (`?screen=city`) the same plugin runs in the page over
// files in memory: `venue=on` (a cafe with one of the staff, regulars, a till and something to tell) | bar (the same as a bar) | quiet (opened, nobody hired)
// | staff (on, with "Staff and growth" open) | new (none, with the opening dialog open); nothing = none yet.
import { PREVIEW, call } from "@/lib/api";
import { stockScene } from "@/mock/cast-art";
import { previewParam, youNow, type CityPerson, type CityPlace, type CityView, type YouView } from "./api";
import { VENUE_KINDS, bandsOf, type VenueKind } from "./venue-rules";

export interface VenueFace {
  id: string;
  name: string;
  hue: number;
  picture: string;
}
export interface VenueStaff extends VenueFace {
  /** The bands they work, and the ones they could work. */
  bands: number[];
  can: number[];
  /** At the counter now. */
  here: boolean;
  /** They have come to dislike the user: a talk is due. */
  word: boolean;
}
export type VenueStep = "hands" | "special" | "evening";
export interface VenueView {
  place: string;
  kind: VenueKind;
  name: string;
  hours: { from: number; to: number };
  open: boolean;
  till: number;
  tillMax: number;
  staff: VenueStaff[];
  /** How many hands the place can hold now. */
  places: number;
  /** Who can be asked to work here; `wait` = days until they can be asked again. */
  ask: (VenueFace & { wait: number })[];
  regulars: (VenueFace & { habit: "mornings" | "days" | "evenings"; here: boolean })[];
  guests: number;
  /** The user stood behind the counter in this band. */
  behind: boolean;
  special: string;
  /** 0 = Monday. */
  evening: number | null;
  tonight: boolean;
  steps: { regulars: number } & Record<VenueStep, { cost: number; need: number; ready: boolean } | null>;
  /** Who of the people there has something to tell ("" = nobody). */
  bubble: string;
  said: { by: string; name: string; kind: "rift" | "close" | "sweet" | "met"; about: string[]; text: string } | null;
}

export interface VenueAnswer {
  venue: VenueView | null;
  you: YouView | null;
  /** The new place. */
  id?: string;
  /** What the character said. */
  answer?: "yes" | "no";
  taken?: number;
}

interface Fake {
  route: (method: "GET" | "POST", path: string, body?: object) => { status: number; json: any };
  faces: <T>(x: T) => T;
}
let fake: Promise<Fake> | null = null;
export const VENUE_PREVIEW = "p-mine";

async function makeFake(view: CityView): Promise<Fake> {
  // @ts-expect-error the plugin is plain JavaScript; only the preview loads it
  const plugin = await import("../../../plugins/city/plugin.js");
  const files = new Map<string, string>();
  const put = (p: string, v: unknown) => void files.set(p, JSON.stringify(v));
  const people = new Map<string, { id: string; name: string; hue: number; picture: string; adult?: boolean }>();
  for (const d of view.homes.buildings.flatMap((b) => b.doors)) people.set(d.id, d);
  for (const x of view.districts.flatMap((d) => d.places.flatMap((p) => p.people))) people.set(x.id, x);
  const all = [...people.values()];
  const mode = previewParam("venue");
  const kind: VenueKind = mode === "bar" ? "bar" : "cafe";
  const now = Date.now();
  // the preview is always at a quarter past six in the evening, when every kind is open
  const minute = Math.floor(now / 60000) % 1440;
  let tz = minute - (18 * 60 + 15);
  if (tz < -720) tz += 1440;
  if (tz > 720) tz -= 1440;
  const { day, id: cur } = plugin.bandNow(now, tz);
  put("settings.json", { tzOffset: tz });
  put("you.json", { active: "you", personas: [{ id: "you", name: "You" }] });
  all.forEach((p, i) => {
    put(`profiles/${p.id}.json`, { id: p.id, name: p.name, hue: p.hue, picture: "", interests: i % 2 ? ["baking", "coffee"] : ["music"], schedule: Array.from({ length: 8 }, (_, b) => Array(7).fill(b < 3 ? "off" : i === 0 && b === 4 ? "na" : "online")), ...(p.adult ? { adult: true } : {}) });
    put(`life/people/${p.id}.json`, { people: [...(i === 3 ? [] : [{ key: "u:you", name: "You", lvl: i % 3 === 0 ? "close" : "acquaintance", feel: i % 4 === 2 ? 0 : 2 }]), ...all.filter((x) => x !== p).map((x) => ({ key: "c:" + x.id, name: x.name, lvl: "friend", feel: 2 }))] });
  });
  const old = Date.now();
  const cast = all.filter((p) => kind !== "bar" || p.adult).map((p) => p.id);
  const guest = (days: number, band: number, regular = true) => ({ visits: Array.from({ length: days }, (_, i) => ({ day: new Date(Date.parse(day + "T12:00:00Z") - (i + 1) * 86400000).toISOString().slice(0, 10), band })), ...(regular ? { regular: true } : {}) });
  const going = ["on", "bar", "staff", "quiet"].includes(mode);
  put("city/places.json", {
    districts: view.districts.map((d) => ({ id: d.id, name: d.name, kind: d.kind, by: d.by, order: 1, ...(d.kind === "apartment" ? { owner: "u:you" } : {}) })),
    places: [
      ...view.districts.flatMap((d) => d.places.map((p) => ({ id: p.id, name: p.name, by: p.by, kind: p.kind, icon: p.icon, text: p.text, tags: p.tags, district: d.id, seats: p.seats, open: Array.from({ length: 8 }, (_, b) => Array(7).fill(d.kind !== "apartment" && b >= (p.hours?.from ?? 0) && b < (p.hours?.to ?? 8) ? 1 : 0)) }))),
      ...(going ? [{ id: VENUE_PREVIEW, name: kind === "bar" ? "The Last Tram" : "The Linden Cup", kind: kind === "bar" ? "club" : "cafe", icon: VENUE_KINDS[kind].icon, text: kind === "bar" ? "Eight seats, low lamps and an old tram bell over the bar." : "Four tables, a stove and a linden tree by the door.", by: "you", owner: "u:you", district: "centre", seats: 8, open: Array.from({ length: 8 }, () => Array(7).fill(1)), tags: [] }] : []),
    ],
  });
  if (going) {
    const full = mode !== "quiet";
    const [a, ...others] = cast as [string, ...string[]];
    const item = {
      place: VENUE_PREVIEW,
      kind,
      name: kind === "bar" ? "The Last Tram" : "The Linden Cup",
      opened: old - (full ? 40 : 0) * 86400000,
      last: cur,
      till: full ? 124 : 0,
      staff: full ? [{ id: a, bands: bandsOf(kind).slice(-2), since: old }] : [],
      asked: {},
      guests: full ? Object.fromEntries(others.slice(0, 4).map((id, i) => [id, guest(5 - i, [6, 3, 5, 6][i]!, i < 3)])) : {},
      ran: [],
      grown: { hands: full ? 1 : 0, special: full ? "Linden tea with honey" : "", hasSpecial: full, evening: null },
      heard: [],
      behind: [],
      shifts: [],
    };
    put("city/venues.json", { v: 1, active: "you", items: { you: item } });
    if (full) {
      put("city/now.json", { id: cur, at: now, where: { ...Object.fromEntries(all.map((p) => [p.id, "home"])), [a]: VENUE_PREVIEW, ...(others[0] ? { [others[0]]: VENUE_PREVIEW } : {}) } });
      const who = others.filter((x) => x !== others[0]).slice(0, 2);
      if (who.length === 2) put("forum/gossip.json", { items: [{ id: "g1", kind: "rift", about: who, by: a, told: [a], at: now - 3600000 }] });
    }
  }
  const fs = {
    read: (p: string) => {
      const v = files.get(p);
      if (v === undefined) throw new Error("ENOENT");
      return v;
    },
    write: (p: string, v: string) => void files.set(p, v),
    remove: (p: string) => void files.delete(p),
    list: (d: string) => [...new Set([...files.keys()].filter((k) => k.startsWith(d + "/")).map((k) => k.slice(d.length + 1).split("/")[0]!))],
  };
  // the plugin passes on only the engine's own pictures, the preview's are plain files
  const faces = <T,>(x: T): T => {
    if (Array.isArray(x)) x.forEach(faces);
    else if (x && typeof x === "object") {
      const o = x as Record<string, unknown>;
      if (typeof o.id === "string" && "hue" in o && "picture" in o) o.picture = people.get(o.id)?.picture ?? "";
      Object.values(o).forEach(faces);
    }
    return x;
  };
  return {
    faces,
    // the wallet is the preview's one resident: it goes in before a call and comes back after it
    route: (method, path, body) => {
      const me = youNow();
      put("city/residents/u-you.json", { v: 1, id: "you", wallet: me.wallet, at: me.at, skills: me.skills, busy: me.busy, log: me.log, day, shifts: 3 - me.shiftsLeft });
      const r = plugin.handleRoute({ method, path, body }, { fs });
      const you = r.json.you as YouView | null;
      if (you) Object.assign(me, { wallet: you.wallet, at: you.at, busy: you.busy, log: you.log, shiftsLeft: you.shiftsLeft });
      return { status: r.status, json: faces(r.json) };
    },
  };
}

/** The preview's town with the place in it: the plugin's own answer, put into the drawn town. */
export async function withPreviewVenue(view: CityView): Promise<CityView> {
  fake ??= makeFake(view);
  const f = await fake;
  const got = f.route("GET", "/city").json as CityView;
  const venue = got.venue ?? null;
  const mine = got.districts.flatMap((d) => d.places).find((p) => p.mine);
  if (!venue || !mine) return { ...view, venue: null };
  const people: CityPerson[] = mine.people;
  const place: CityPlace = { ...mine, ...stockScene(VENUE_KINDS[venue.kind].art), stockArt: true };
  return {
    ...view,
    you: view.you ? { ...youNow() } : view.you,
    venue,
    districts: view.districts.map((d) => ({ ...d, places: [...d.places.map((p) => ({ ...p, people: p.people.filter((x) => !people.some((y) => y.id === x.id)) })), ...(d.id === mine.district ? [place] : [])] })),
  };
}

/** The preview's answer to a call of the City that is about the place (an action there). */
export async function previewCity(path: string, body: object): Promise<YouView> {
  const r = (await fake!).route("POST", path, body);
  if (r.status !== 200) throw new Error(r.json.error);
  return { ...r.json.you };
}

async function ask(act: string, body: object = {}): Promise<VenueAnswer> {
  if (!PREVIEW) return call<VenueAnswer>("POST", `/city/venue/${act}`, body);
  const r = (await fake!).route("POST", `/city/venue/${act}`, body);
  if (r.status !== 200) throw new Error(r.json.error);
  return r.json;
}

export const openVenue = (v: { kind: VenueKind; district: string; name: string; text: string }) => ask("open", v);
export const closeVenue = () => ask("close");
export const takeTill = () => ask("take");
export const hire = (id: string) => ask("hire", { id });
export const release = (id: string) => ask("release", { id });
export const setShifts = (id: string, bands: number[]) => ask("shifts", { id, bands });
export const grow = (step: VenueStep, more: { special?: string; weekday?: number } = {}) => ask("grow", { step, ...more });
export const hear = () => ask("hear");
