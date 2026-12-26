// "Who they meet" talks to the `meetings` plugin (docs/MEETINGS.md): the meetings of one profile with other characters. Everything is saved at
// once. In the design preview (`?screen=`) the same calls work on an in-memory fake.
import { PREVIEW, call } from "@/lib/api";

export type MeetingWhy = "aim" | "shared" | "miss" | "rift" | "cheer" | "new" | "forum" | "likes" | "journal" | "club" | "talk" | "chance" | "fest" | "you";

export interface Meeting {
  id: string;
  other: { id: string; name: string; hue: number; picture: string };
  place: { id: string; name: string; by: "stock" | "you" };
  /** The start of the three hours it happens in. */
  slot: number;
  why: MeetingWhy;
  about: string;
  state: "ahead" | "held" | "off";
  sum: string;
  talk: { by: string; name: string; text: string }[];
}

export interface MeetingsView {
  on: boolean;
  /** The character's own life is on: with it off they meet nobody. */
  lives: boolean;
  next: Meeting[];
  past: Meeting[];
  people: { id: string; name: string }[];
  /** Who they may get to know next: something is already between them. The app does it by itself; the user may hurry it. */
  maybe: { other: Meeting["other"]; why: MeetingWhy; about: string }[];
}

const DAY = 24 * 3600000;
const fakes = new Map<string, MeetingsView>();

const slotAt = (days: number, hour: number) => {
  const d = new Date();
  d.setHours(hour, 0, 0, 0);
  return d.getTime() + days * DAY;
};

function fakeOf(id: string): MeetingsView {
  let v = fakes.get(id);
  if (!v) {
    const yaryna = { id: "yaryna", name: "Ярина", hue: 20, picture: "" };
    const lisovyk = { id: "lisovyk", name: "Лісовик", hue: 120, picture: "" };
    v = {
      on: true,
      lives: true,
      next: [{ id: "me-2", other: yaryna, place: { id: "library", name: "The library", by: "stock" }, slot: slotAt(1, 15), why: "aim", about: "знайти книгу про закваску", state: "ahead", sum: "", talk: [] }],
      past: [
        {
          id: "me-1", other: lisovyk, place: { id: "park", name: "The park", by: "stock" }, slot: slotAt(-2, 12), why: "rift", about: "", state: "held",
          sum: "Вони посварилися через зрубану вербу, а потім разом посадили нову.",
          talk: [
            { by: "lisovyk", name: "Лісовик", text: "Ти казала, що верба хвора. Вона не була хвора." },
            { by: id, name: "Мавка", text: "Я помилилася. Стою тут і бачу пень, не треба мені пояснювати." },
            { by: "lisovyk", name: "Лісовик", text: "У мене в кишені живець. Лопату тримати вмієш?" },
            { by: id, name: "Мавка", text: "Давай сюди. І не дивись так." },
          ],
        },
      ],
      maybe: [{ other: { id: "horpyna", name: "Горпина", hue: 300, picture: "" }, why: "likes", about: "Хто бачив світло над болотом?" }],
      people: [{ id: "lisovyk", name: "Лісовик" }, { id: "yaryna", name: "Ярина" }],
    };
    if (new URLSearchParams(location.search).get("meet") === "none") Object.assign(v, { next: [], past: [] });
    fakes.set(id, v);
  }
  return structuredClone(v);
}

export async function loadMeetings(id: string): Promise<MeetingsView> {
  if (PREVIEW) return fakeOf(id);
  return call<MeetingsView>("GET", `/meetings?profile=${encodeURIComponent(id)}`);
}

/** The two meet at the next hours that suit both; `about` = what for, "" = no special reason. */
export async function newMeeting(id: string, other: string, about: string, trace = false): Promise<MeetingsView> {
  if (!PREVIEW) return call<MeetingsView>("POST", "/meetings/new", { profile: id, other, about, ...(trace ? { trace } : {}) });
  const v = fakeOf(id);
  const known = v.maybe.find((m) => m.other.id === other);
  const who = v.people.find((p) => p.id === other) ?? known?.other;
  v.maybe = [];
  if (who) v.next.push({ id: `me-${Date.now()}`, other: { ...who, hue: 200, picture: "" }, place: { id: "cafe", name: "The cafe", by: "stock" }, slot: slotAt(1, 18), why: trace && known ? known.why : "you", about: trace && known ? known.about : about, state: "ahead", sum: "", talk: [] });
  fakes.set(id, v);
  return structuredClone(v);
}

export async function callOff(id: string, meeting: string): Promise<MeetingsView> {
  if (!PREVIEW) return call<MeetingsView>("POST", "/meetings/off", { profile: id, id: meeting });
  const v = fakeOf(id);
  v.next = v.next.filter((m) => m.id !== meeting);
  fakes.set(id, v);
  return structuredClone(v);
}
