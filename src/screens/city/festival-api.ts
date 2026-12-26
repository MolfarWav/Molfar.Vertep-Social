// The calendar of the town (docs/FESTIVALS.md) talks to the `festivals` plugin. In the design preview (`?screen=city`) the same plugin runs in the
// page over files in memory: `fest=` ahead (the default: a fair, a birthday, an invitation, a meeting, and a concert behind) | on (the fair is on now)
// | party (a party at your flat tomorrow) | none (nothing ahead) | off (switched off in Settings). `calendar=1` opens the dialog, `calendar=new` its form.
import { PREVIEW, call } from "@/lib/api";
import { loadCity, previewParam } from "./api";

export type FestKind = "fair" | "concert" | "birthday" | "party";
export interface FestPerson {
  id: string;
  name: string;
  hue: number;
  picture: string;
}
export interface FestGuest extends FestPerson {
  answer: "yes" | "no" | "waiting";
  why: string;
  /** The name of the one they come with; "" = alone. */
  with: string;
}
export interface FestPlace {
  id: string;
  name: string;
  by: "stock" | "you";
}
interface Base {
  id: string;
  /** "YYYY-MM-DD". */
  day: string;
  /** The start of its three hours (ms). */
  slot: number;
}
export interface FestEvent extends Base {
  type: "event";
  kind: FestKind;
  by: "town" | "you" | "birthday";
  place: FestPlace;
  /** Whose birthday it is. */
  host: FestPerson | null;
  state: "ahead" | "on" | "held";
  /** Everybody was asked: `people` holds the answers. */
  drawn: boolean;
  people: FestGuest[];
  /** What was talked about there, a sentence each. */
  said: string[];
}
export type CalendarItem =
  | FestEvent
  | (Base & { type: "birthday"; host: FestPerson })
  | (Base & { type: "invite"; place: FestPlace; state: "asked" | "yes"; people: FestPerson[] })
  | (Base & { type: "meeting"; place: FestPlace; people: FestPerson[] });

export interface CalendarView {
  on: boolean;
  today: string;
  days: { day: string; slot: number; /** The user may set an evening of their own then. */ free: boolean }[];
  items: CalendarItem[];
  past: FestEvent[];
  spots: { fair: FestPlace[]; concert: FestPlace[]; party: FestPlace[] };
  /** Why no party can be given now. */
  noParty: "" | "persona" | "flat" | "ahead";
  guests: FestPerson[];
}

export interface NewEvening {
  kind: "fair" | "concert" | "party";
  day: string;
  place: string;
  people?: string[];
}

type Engine = (method: "GET" | "POST", path: string, body?: object) => CalendarView;
let fake: Promise<Engine> | null = null;

async function makeFake(): Promise<Engine> {
  // @ts-expect-error the plugin is plain JavaScript; only the preview loads it
  const plugin = await import("../../../plugins/festivals/plugin.js");
  const view = await loadCity();
  const files = new Map<string, string>();
  const put = (p: string, v: unknown) => void files.set(p, JSON.stringify(v));
  const mode = previewParam("fest") || "ahead";
  const people = view.homes.buildings.flatMap((b) => b.doors);
  const tz = new Date().getTimezoneOffset();
  const now = Date.now();
  const DAY = 86400000;
  const { minute, day } = plugin.bandNow(now, tz);
  const band = now - (minute % 180) * 60000 - (now % 60000);
  const evening = (n: number) => Date.parse(day + "T00:00:00Z") + 18 * 3600000 + tz * 60000 + n * DAY;
  const born = new Date(evening(5)).toISOString().slice(5, 10);
  people.forEach((p, i) => {
    put(`profiles/${p.id}.json`, { id: p.id, name: p.name, hue: p.hue, picture: p.picture, interests: i % 2 ? ["music"] : ["food"], schedule: Array.from({ length: 8 }, () => Array(7).fill("online")), ...(p.id === "mavka" ? { birthday: born } : {}) });
    put(`life/people/${p.id}.json`, { people: people.filter((x) => x !== p).map((x) => ({ key: "c:" + x.id, name: x.name, lvl: "friend", feel: 3 })) });
  });
  put("city/places.json", {
    districts: view.districts.map((d) => ({ id: d.id, kind: d.kind, ...(d.kind === "apartment" ? { owner: "u:you" } : {}) })),
    places: view.districts.flatMap((d) => d.places.map((p) => ({ id: p.id, name: p.name, by: p.by, kind: p.kind, tags: p.id === "square" ? ["festivals"] : p.id === "cafe" ? ["music"] : p.tags, district: d.id }))),
  });
  put("you.json", { active: "you", personas: [{ id: "you", name: "You" }] });
  put("settings.json", { tzOffset: tz, life: { festivals: mode !== "off" } });
  const ids = people.map((p) => p.id);
  const go = (list: string[], pair = false) => list.map((id, i) => ({ id, answer: "yes", why: i % 2 ? "friend" : "interest", ...(pair && i < 2 ? { with: list[1 - i] } : {}) }));
  const ev = (id: string, kind: string, by: string, place: string, slot: number, state: string, list: object[]) => ({ id, kind, by, place, name: place, slot, at: now - DAY, host: "", persona: "", state, drawn: list.length ? now : 0, people: list });
  const spot = (id: string, or: string) => (view.districts.some((d) => d.places.some((p) => p.id === id)) ? id : or);
  const past = ev("ev-old", "concert", "town", spot("club", "cafe"), evening(-6), "held", go(ids.slice(0, 3)));
  const fair = mode === "on" ? { ...ev("ev-fair", "fair", "town", spot("square", "park"), band, "ahead", [...go(ids.slice(0, 4), true), { id: ids[4], answer: "no", why: "busy" }]), checked: true } : ev("ev-fair", "fair", "town", spot("square", "park"), evening(2), "ahead", []);
  const room = view.districts.find((d) => d.kind === "apartment")?.places[0]?.id ?? "";
  const party = { ...ev("ev-party", "party", "you", room, evening(1), "ahead", [...go(ids.slice(0, 3), true), { id: ids[3], answer: "no", why: "busy" }]), persona: "you" };
  put("festivals.json", { items: mode === "none" ? [] : mode === "party" && room ? [past, party] : [past, fair] });
  if (mode !== "none") {
    put("meetings.json", { items: [{ id: "me-a", a: ids[1], b: ids[2], place: "cafe", name: "cafe", slot: evening(3) - 3 * 3600000, state: "ahead" }, { id: "me-b", a: ids[0], b: ids[1], place: past.place, slot: past.slot, state: "held", sum: "They stood by the stage and argued about which song was the oldest one." }] });
    put("invites.json", { items: [{ id: "in-a", profile: ids[0], persona: "you", place: "cafe", name: "cafe", slot: evening(1) - 6 * 3600000, state: "yes" }] });
  }
  const fs = {
    read: (p: string) => {
      const v = files.get(p);
      if (v === undefined) throw new Error("ENOENT");
      return v;
    },
    write: (p: string, v: string) => void files.set(p, v),
    list: (d: string) => [...files.keys()].filter((k) => k.startsWith(d + "/")).map((k) => k.slice(d.length + 1)),
  };
  // the plugin passes on only the engine's own pictures, the preview's are plain files
  const faces = (v: CalendarView): CalendarView => {
    const pic = (x: FestPerson | null) => void (x && (x.picture = people.find((p) => p.id === x.id)?.picture ?? ""));
    v.guests.forEach(pic);
    for (const x of [...v.items, ...v.past]) {
      if ("people" in x) x.people.forEach(pic);
      if ("host" in x) pic(x.host);
    }
    return v;
  };
  return (method, path, body) => {
    const r = plugin.handleRoute({ method, path, body }, { fs });
    if (r.status !== 200) throw new Error(r.json.error);
    return faces(r.json);
  };
}

async function ask(method: "GET" | "POST", path: string, body?: object): Promise<CalendarView> {
  if (!PREVIEW) return call<CalendarView>(method, path, body);
  fake ??= makeFake();
  return (await fake)(method, path, body);
}

export const loadCalendar = () => ask("GET", "/calendar");
export const addEvening = (x: NewEvening) => ask("POST", "/festivals/new", x);
export const cancelEvening = (id: string) => ask("POST", "/festivals/off", { id });
