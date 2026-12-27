// The Book of life tab talks to the `life` plugin (Molfar.Vertep#747): a chapter a week per character, from its diary. Changes are
// saved at once, as in the diary. In the design preview (`?screen=`) the same calls work on an in-memory fake.
import { PREVIEW, call } from "@/lib/api";

export interface BookDay {
  /** "2026-12-22" */
  day: string;
  text: string;
}

export interface Chapter {
  id: string;
  /** The Monday and the Sunday of the week (or the last day written so far). */
  from: string;
  to: string;
  title: string;
  text: string;
  days: BookDay[];
  /** The character's own thoughts on how the week went, in the first person (its point of view on what it lived). */
  thought: string;
  /** About how many tokens the whole chapter costs in a prompt (the engine's estimate). */
  tokens?: number;
  /** "model" or "you": a chapter the user wrote or edited is never replaced by the model. */
  by: "model" | "you";
  pinned: boolean;
  at: number;
}

export interface Book {
  /** Newest first. */
  chapters: Chapter[];
  /** The last day a finished week's chapter covers ("" = none yet). */
  through: string;
  /** Diary lines not in a chapter yet. */
  waiting: number;
  /** This local week. */
  week: { from: string; to: string };
  /** Settings > Life: the app's book switch (and Life itself). */
  on: boolean;
  /** What a Messenger reply, a forum post and the diary read of the book now, within their budgets. */
  reads?: Record<"chat" | "forum" | "diary", { weeks: number; tokens: number }>;
}

export type BookWrite = { book: Book; ok: boolean; error?: string; code?: string };

const DAY = 24 * 3600 * 1000;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const monday = (ms: number) => {
  const d = new Date(ms);
  return ms - ((d.getUTCDay() + 6) % 7) * DAY;
};

const fakes = new Map<string, Book>();
const fakeOf = (id: string): Book => {
  let b = fakes.get(id);
  if (!b) {
    const m = monday(Date.now());
    const week = (n: number) => ({ from: iso(m - n * 7 * DAY), to: iso(m - n * 7 * DAY + 6 * DAY) });
    const w1 = week(1);
    const w2 = week(2);
    b = {
      chapters: [
        {
          id: "w1",
          ...w1,
          title: "Тиждень туманів",
          text: "Цей тиждень пройшов біля води. Я довго лагодила сітки й нарешті дочекалася ранку без туману. Ярина двічі заходила на чай, і ми помирилися після тієї дурної суперечки.",
          days: [
            { day: iso(Date.parse(w1.from) + DAY), text: "Знайшла на березі камінь із білою смужкою і забрала собі." },
            { day: iso(Date.parse(w1.from) + 4 * DAY), text: "Помирилася з Яриною за чаєм." },
          ],
          thought: "Мені досі ніяково, що я тоді так різко відповіла Ярині. Добре, що вона прийшла перша. Наступного разу скажу їй сама.",
          tokens: 180,
          by: "model",
          pinned: false,
          at: Date.now() - 3 * DAY,
        },
        {
          id: "w2",
          ...w2,
          title: "Перший сніг",
          text: "Випав перший сніг, і озеро вкрилося тонким льодом. Я вчилася пекти хліб, двічі невдало, а на третій раз вийшло.",
          days: [{ day: iso(Date.parse(w2.from) + 2 * DAY), text: "Нарешті спекла хліб, який не соромно показати." }],
          thought: "",
          tokens: 90,
          by: "you",
          pinned: true,
          at: Date.now() - 10 * DAY,
        },
      ],
      through: w1.to,
      waiting: 3,
      week: { from: iso(m), to: iso(m + 6 * DAY) },
      on: true,
      reads: { chat: { weeks: 2, tokens: 270 }, forum: { weeks: 2, tokens: 230 }, diary: { weeks: 2, tokens: 270 } },
    };
    fakes.set(id, b);
  }
  return b;
};
const fakeView = (id: string) => ({ book: { ...fakeOf(id), chapters: fakeOf(id).chapters.map((c) => ({ ...c, days: [...c.days] })) } });

const base = (id: string) => `/life/book/${encodeURIComponent(id)}`;

export async function loadBook(id: string): Promise<{ book: Book }> {
  if (PREVIEW) return fakeView(id);
  return call<{ book: Book }>("GET", base(id));
}

/** Edits a chapter (the whole text, or only `pinned`); "new" with `from` and `to` writes the user's own chapter of a week. */
export async function saveChapter(id: string, chapterId: string, patch: Partial<Pick<Chapter, "title" | "text" | "days" | "thought" | "pinned" | "from" | "to">>): Promise<{ book: Book }> {
  if (PREVIEW) {
    const b = fakeOf(id);
    const onlyPin = Object.keys(patch).every((k) => k === "pinned");
    if (chapterId === "new") b.chapters.unshift({ id: `y${Date.now()}`, from: patch.from ?? b.week.from, to: patch.to ?? b.week.to, title: patch.title ?? "", text: patch.text ?? "", days: patch.days ?? [], thought: patch.thought ?? "", by: "you", pinned: false, at: Date.now() });
    else b.chapters = b.chapters.map((c) => (c.id === chapterId ? { ...c, ...patch, by: onlyPin ? c.by : "you" } : c));
    b.chapters.sort((x, y) => (x.from < y.from ? 1 : -1));
    return fakeView(id);
  }
  return call<{ book: Book }>("PUT", `${base(id)}/chapter/${encodeURIComponent(chapterId)}`, patch);
}

export async function deleteChapter(id: string, chapterId: string): Promise<{ book: Book }> {
  if (PREVIEW) {
    const b = fakeOf(id);
    b.chapters = b.chapters.filter((c) => c.id !== chapterId);
    return fakeView(id);
  }
  return call<{ book: Book }>("DELETE", `${base(id)}/chapter/${encodeURIComponent(chapterId)}`);
}

/** Writes the week that is due, else this week so far (the model is asked once). */
export async function writeChapter(id: string): Promise<BookWrite> {
  if (PREVIEW) {
    const b = fakeOf(id);
    const today = iso(Date.now());
    b.chapters = b.chapters.filter((c) => c.from !== b.week.from);
    b.chapters.unshift({ id: `m${Date.now()}`, from: b.week.from, to: today, title: "Тиждень, що триває", text: "Тиждень ще не скінчився, але вже видно, що він про воду і про терпіння.", days: [], thought: "Я наче чекаю чогось і сама не знаю чого.", by: "model", pinned: false, at: Date.now() });
    return { ok: true, ...fakeView(id) };
  }
  return call<BookWrite>("POST", `${base(id)}/write`);
}
