// The Crossings calls (plugin `crossings`). In the design preview (`?screen=crossings`) they answer from a small fake that remembers
// the answers for as long as the page is open.
import { PREVIEW, call } from "@/lib/api";
import { castPicture, scenePicture } from "@/mock/cast-art";

export type Mode = "friends" | "hobbies" | "dating";
export const MODES: Mode[] = ["friends", "hobbies", "dating"];

export interface CrossPlace {
  id: string;
  name: string;
  by: "stock" | "you";
  /** The place by day, and (when it has them) in the evening and at night. */
  picture?: string;
  pictureEvening?: string;
  pictureNight?: string;
}

export interface CrossCard {
  id: string;
  name: string;
  hue: number;
  picture: string;
  tags: string[];
  about: string;
  /** The interests the card shares with your card. */
  shared?: string[];
  place: CrossPlace | null;
}

export interface CrossItem {
  id: string;
  name: string;
  hue: number;
  picture: string;
  kind: "mutual" | "waiting";
  mode: Mode;
  at: number;
  today: boolean;
  tags: string[];
  place: CrossPlace | null;
}

export interface CrossView {
  mode: Mode;
  persona: string;
  tone: "none" | "warm" | "flirty";
  modes: { id: Mode; on: boolean; waiting: number }[];
  card: CrossCard | null;
  doneToday: boolean;
  /** The words of your card. */
  likes: string[];
  list: CrossItem[];
}

const fail = (e: unknown): never => {
  throw e instanceof Error ? e : new Error(String(e));
};

// ---- the preview's fake ----

const param = (k: string): string => {
  try {
    return new URLSearchParams(location.search).get(k) ?? "";
  } catch {
    return "";
  }
};

const FACES: Record<string, Omit<CrossCard, "place">> = {
  yaryna: { id: "yaryna", name: "Yaryna", hue: 28, picture: castPicture("yaryna"), tags: ["towels", "tea", "markets"], about: "Morning at the market, lunch in the cafe, and in the evening a book and quiet." },
  mavka: { id: "mavka", name: "Mavka", hue: 150, picture: castPicture("mavka"), tags: ["lime", "silence", "rivers"], about: "I like lime tea and a quiet shore." },
  pereles: { id: "pereles", name: "Pereliesnyk", hue: 24, picture: castPicture("pereles"), tags: ["roads", "stories"], about: "Waits for your step." },
  berehynia: { id: "berehynia", name: "Berehynia", hue: 190, picture: castPicture("berehynia"), tags: ["books", "tea"], about: "Keeps the old books." },
};
const WHERE: Record<string, CrossPlace> = {
  yaryna: { id: "cafe", name: "Lipa", by: "you", picture: scenePicture("cafe") || "/concepts/assets/city.jpg" },
  mavka: { id: "riverside", name: "Riverside", by: "you" },
};

interface Fake {
  likes: string[];
  done: Record<string, boolean>;
  mutual: CrossItem[];
  waiting: CrossItem[];
}
const fake: Fake = {
  likes: ["tea"],
  done: {},
  mutual: [{ id: "mavka", name: "Mavka", hue: 150, picture: castPicture("mavka"), kind: "mutual", mode: "friends", at: 2, today: true, tags: ["lime", "silence"], place: WHERE.mavka }],
  waiting: [
    { id: "pereles", name: "Pereliesnyk", hue: 24, picture: castPicture("pereles"), kind: "waiting", mode: "friends", at: 1, today: true, tags: ["roads", "stories"], place: null },
    { id: "berehynia", name: "Berehynia", hue: 190, picture: castPicture("berehynia"), kind: "waiting", mode: "friends", at: 0, today: true, tags: ["books", "tea"], place: null },
  ],
};

function previewView(mode: Mode): CrossView {
  const state = param("state");
  const tone = state === "notone" ? "none" : "warm";
  const empty = state === "empty";
  const card = empty || fake.done[mode] || (mode === "dating" && tone === "none") ? null : { ...FACES.yaryna, shared: FACES.yaryna.tags.filter((x) => fake.likes.includes(x)), place: WHERE.yaryna };
  return {
    mode,
    persona: "",
    tone,
    modes: MODES.map((id) => ({ id, on: id !== "dating" || tone !== "none", waiting: id === "friends" ? fake.waiting.length : 0 })),
    card,
    doneToday: !empty && !!fake.done[mode],
    likes: fake.likes,
    list: empty ? [] : [...fake.waiting, ...fake.mutual],
  };
}

export async function loadCrossings(mode: Mode): Promise<CrossView> {
  if (PREVIEW) return previewView(mode);
  return call<CrossView>("GET", `/crossings?mode=${mode}`).catch(fail);
}

/** The answer to today's card, or to a character that waits: "like" (interested) or "pass" (not mine). */
export async function answer(mode: Mode, id: string, act: "like" | "pass"): Promise<{ mutual: boolean }> {
  if (PREVIEW) {
    const w = fake.waiting.find((x) => x.id === id);
    if (w) {
      fake.waiting = fake.waiting.filter((x) => x.id !== id);
      if (act === "like") fake.mutual = [{ ...w, kind: "mutual" }, ...fake.mutual];
      return { mutual: act === "like" };
    }
    fake.done[mode] = true;
    if (act === "like") fake.mutual = [{ id, name: FACES[id]?.name ?? id, hue: FACES[id]?.hue ?? 200, picture: castPicture(id), kind: "mutual", mode, at: Date.now(), today: true, tags: FACES[id]?.tags.slice(0, 2) ?? [], place: WHERE[id] ?? null }, ...fake.mutual];
    return { mutual: act === "like" };
  }
  const r = await call<{ mutual: boolean }>("POST", "/crossings/act", { mode, id, act }).catch(fail);
  return { mutual: r.mutual === true };
}

/** Your card: the words about what you like (at most 5); resolves to the list as kept. */
export async function saveLikes(likes: string[]): Promise<string[]> {
  if (PREVIEW) {
    fake.likes = likes.slice(0, 5).map((x) => x.trim().toLowerCase()).filter(Boolean);
    return fake.likes;
  }
  const r = await call<{ likes: string[] }>("POST", "/crossings/likes", { likes }).catch(fail);
  return r.likes;
}
