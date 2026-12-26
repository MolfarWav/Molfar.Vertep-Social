// Town stories (docs/STORIES.md) talk to the `tales` plugin. In the design preview (`?screen=city`) the same plugin runs in the page over files in
// memory: `tale=` new (the default) | open (day 4, two traces found) | talk (two are talking in the cafe) | ended | quiet (none now) | few | off.
import { PREVIEW, call } from "@/lib/api";
import { currentLang } from "@/i18n/index";
import { loadCity, previewParam } from "./api";

export interface TalePerson {
  id: string;
  name: string;
  hue: number;
  picture: string;
}

export interface TaleClue {
  id: string;
  kind: "place" | "talk";
  /** "" = its day or hours have not come. */
  state: "seen" | "open" | "ahead" | "";
  place: string;
  /** The start of the three hours of a talk (ms). */
  slot?: number;
  text?: string;
  lines?: { by: string; name: string; hue: number; picture: string; text: string }[];
}

export interface Tale {
  id: string;
  title: string;
  /** What the town says now. */
  news: string;
  cast: TalePerson[];
  day: number;
  days: number;
  clues: TaleClue[];
  ask: string;
  options: { id: number; text: string }[];
  tell: { id: "a" | "b"; name: string }[];
  /** How many more traces before the question may be answered. */
  left: number;
  ending?: { id: string; text: string };
  truth?: string;
  ended?: number;
  /** What the user said, and whether it was so. */
  answer?: string;
  right?: boolean;
}

export interface TalesView {
  on: boolean;
  /** Why no story can begin: too few characters who know each other, or the places are not in the town. */
  why: "" | "people" | "places";
  /** When the next one comes by itself (ms), 0 = only by the button. */
  next: number;
  now: Tale | null;
  past: Tale[];
}

type Engine = (method: "GET" | "POST", path: string, body?: object) => TalesView;
let fake: Promise<Engine> | null = null;

async function makeFake(): Promise<Engine> {
  // @ts-expect-error the plugin is plain JavaScript; only the preview loads it
  const plugin = await import("../../../plugins/tales/plugin.js");
  const view = await loadCity();
  const files = new Map<string, string>();
  const put = (p: string, v: unknown) => void files.set(p, JSON.stringify(v));
  const all = Array.from({ length: 8 }, () => Array(7).fill(1));
  const mode = previewParam("tale");
  const people = view.homes.buildings.flatMap((b) => b.doors);
  for (const p of people) put(`profiles/${p.id}.json`, { id: p.id, name: p.name, hue: p.hue, picture: p.picture, schedule: Array.from({ length: 8 }, () => Array(7).fill("online")) });
  const cast = { a: "lis", b: "mavka", c: "fox" };
  if (mode !== "few") for (const p of people) put(`life/people/${p.id}.json`, { people: people.filter((x) => x !== p).map((x) => ({ key: "c:" + x.id, name: x.name, lvl: "friend", feel: 3 })) });
  put("city/places.json", { places: view.districts.flatMap((d) => d.places.map((p) => ({ id: p.id, kind: p.kind, district: d.id, open: all }))) });
  const tz = new Date().getTimezoneOffset();
  put("settings.json", { tzOffset: tz, life: { tales: mode !== "off" } });
  const now = Date.now();
  const { minute, id: band, day } = plugin.bandNow(now, tz);
  const slot = now - (minute % 180) * 60000 - (now % 60000);
  const who = [cast.b, cast.c];
  const running = { id: "ta-demo", stock: "kettle", cast, state: "running", day: 1, lastDay: day, started: now, spots: [] as unknown[], seen: {} as Record<string, string[]> };
  if (mode === "open") Object.assign(running, { day: 4, seen: { you: ["k1", "k2"] }, spots: [{ id: "k2", place: "park", slot: slot - 86400000, who }] });
  if (mode === "talk") Object.assign(running, { day: 2, seen: { you: ["k1"] }, spots: [{ id: "k2", place: "cafe", slot, who }] });
  put("city/now.json", { id: band, where: { [cast.b]: "cafe", [cast.c]: "cafe" } });
  const past = { ...running, id: "ta-old", stock: "light", state: "ended", day: 6, seen: { you: ["l1", "l3", "l5"] }, answer: { option: 0, tell: "a", by: "you" }, ending: "quiet", ended: now - 5 * 86400000 };
  const items = mode === "few" ? [] : mode === "quiet" || mode === "ended" ? [past] : [past, running];
  put("tales.json", { items, nextAt: now + 2 * 86400000 });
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
  const faces = (v: TalesView): TalesView => {
    const pic = (x: { id?: string; by?: string; picture: string }) => void (x.picture = people.find((p) => p.id === (x.by ?? x.id))?.picture ?? "");
    for (const x of [v.now, ...v.past]) if (x) x.cast.forEach(pic), x.clues.forEach((c) => c.lines?.forEach(pic));
    return v;
  };
  return (method, path, body) => {
    const r = plugin.handleRoute({ method, path, body }, { fs });
    if (r.status !== 200) throw new Error(r.json.error);
    plugin.onTick({}, { fs });
    return faces(plugin.talesView(fs, body && "lang" in body ? String(body.lang) : currentLang(), Date.now()));
  };
}

async function ask(method: "GET" | "POST", path: string, body?: object): Promise<TalesView> {
  if (!PREVIEW) return call<TalesView>(method, path, body);
  fake ??= makeFake();
  return (await fake)(method, path, body);
}

/** The ready stories are written in English and Ukrainian; every other language reads the English. */
const lang = () => (currentLang() === "uk" ? "uk" : "en");
export const loadTales = () => ask("GET", "/tales?lang=" + lang());
export const findClue = (id: string, clue: string) => ask("POST", "/tales/see", { id, clue, lang: lang() });
export const answerTale = (id: string, option: number, tell: "a" | "b" | "") => ask("POST", "/tales/answer", { id, option, tell, lang: lang() });
export const startTale = () => ask("POST", "/tales/start", { lang: lang() });
export const dropTale = (id: string) => ask("POST", "/tales/drop", { id, lang: lang() });
