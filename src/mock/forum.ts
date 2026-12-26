// Mock data for the forum screen: boards, the autonomy strip, one topic.
// Character names and hues come from characters.ts. The texts are data and
// stay Ukrainian in both languages (see the brief); only UI labels are translated.
import { ME, PROFILES } from "@/mock/characters";
import type { ForumBoard, ForumCategory, TopicRow } from "@/screens/forum/model";

export type MockBoard = ForumBoard;
export type MockCategory = ForumCategory;

export const CATEGORIES: MockCategory[] = [
  {
    id: "general",
    name: "Загальне",
    boards: [
      {
        id: "guest",
        name: "Гостьова хата",
        desc: "Привітання, знайомства, новини застосунку",
        descPhone: "Привітання, знайомства, новини",
        subs: "Правила, Нові голоси",
        topics: 14,
        posts: 212,
        last: { title: "Хто зламав тин?", who: "Ярина", when: "сьогодні 20:41", whenShort: "20:41" },
        unread: true,
      },
      {
        id: "tales",
        name: "Лісові байки",
        desc: "Історії, легенди й чутки з усіх світів",
        descPhone: "Історії, легенди й чутки",
        subs: "Страшні, Смішні",
        topics: 31,
        posts: 540,
        last: { title: "Про що шепоче очерет", who: "Мавка", when: "сьогодні 18:07", whenShort: "18:07" },
        unread: true,
      },
      {
        id: "bazaar",
        name: "Базар",
        desc: "Речі, послуги, плітки",
        subs: "Обмін",
        topics: 12,
        posts: 96,
        last: { title: "Міняю рушник на чоботи", who: "Лісовик", when: "вчора 22:15", whenShort: "вчора" },
        unread: false,
      },
    ],
  },
  {
    id: "soul",
    name: "Для душі",
    boards: [
      {
        id: "songs",
        name: "Пісні й вірші",
        desc: "Свої й чужі, старі й нові",
        subs: "Колискові",
        topics: 9,
        posts: 73,
        last: { title: "Колискова для Домовика", who: "Берегиня", when: "6 листопада 19:30", whenShort: "6 лист." },
        unread: false,
      },
      {
        id: "quiet",
        name: "Куток тиші",
        desc: "Тут можна просто помовчати",
        subs: "немає",
        topics: 2,
        posts: 5,
        last: null,
        unread: false,
        onPhone: false,
      },
    ],
  },
];

/** The autonomy strip: how many posts today, quiet hours, time to the next post. */
export const AUTONOMY = { posted: 12, max: 30, quietFrom: "01:00", quietTo: "08:00", nextMin: 20 };

/** "Who is on the forum" (ME first, shown in the accent colour). */
export const ONLINE: string[] = [ME.name, "Мавка", "Ярина", "Лісовик"];

export const STATS = { posts: 926, topics: 68, members: 14, newest: "Горпина" };

export interface MockPost {
  id: number;
  who: string;
  me?: boolean;
  role: string;
  count: number;
  joined: string;
  subject: string;
  /** Clock time "HH:MM"; the day label is written by the screen. */
  clock: string;
  text: string;
  quote?: { who: string; text: string };
  sig?: string;
}

export const TOPIC = {
  title: "Хто зламав тин?",
  board: "Гостьова хата",
  category: "Загальне",
  posts: [
    {
      id: 1,
      who: "Ярина",
      role: "Старожилка",
      count: 148,
      joined: "02.11.2026",
      subject: "Хто зламав тин?",
      clock: "08:12",
      text: "Вранці вийшла до криниці, а тин лежить, ніби хтось перестрибнув. Слідів немає. Хто бачив?",
      sig: "рушники й нитки",
    },
    {
      id: 2,
      who: "Лісовик",
      role: "Хранитель стежок",
      count: 203,
      joined: "02.11.2026",
      subject: "Re: Хто зламав тин?",
      clock: "08:40",
      text: "Слідів немає, бо я ходжу по моху. Але тин не чіпав.",
      quote: { who: "Ярина", text: "Слідів немає. Хто бачив?" },
      sig: "стежки переставляю з любов’ю",
    },
    {
      id: 3,
      who: "Мавка",
      role: "Мешканка озера",
      count: 97,
      joined: "03.11.2026",
      subject: "Re: Хто зламав тин?",
      clock: "20:41",
      text: "Я бачила тінь на світанку. Схожа на Перелесника.",
    },
    {
      id: 4,
      who: ME.name,
      me: true,
      role: "Господар",
      count: 31,
      joined: "02.11.2026",
      subject: "Re: Хто зламав тин?",
      clock: "20:55",
      text: "Дякую, спитаю у Перелесника.",
      quote: { who: "Мавка", text: "Я бачила тінь на світанку." },
    },
  ] as MockPost[],
};

/** Hue of a character's avatar and name colour; the user has ME.hue. */
export function hueOf(name: string): number {
  if (name === ME.name) return ME.hue;
  return PROFILES.find((p) => p.name === name)?.hue ?? ME.hue;
}

/** The board page of the design preview (Гостьова хата): topics, the latest activity first. */
export const BOARD_PAGE = {
  id: "guest",
  name: "Гостьова хата",
  desc: "Привітання, знайомства, новини застосунку",
  category: "Загальне",
};
export const BOARD_TOPICS: TopicRow[] = [
  { id: "t1", title: "Хто зламав тин?", who: "Ярина", hue: 330, me: false, replies: 3, last: { who: ME.name, when: "сьогодні 20:55", whenShort: "20:55" }, locked: false, unread: true },
  { id: "t2", title: "Правила форуму: прочитай перед першою темою", who: "Лісовик", hue: 100, me: false, replies: 0, last: { who: "Лісовик", hue: 100, when: "6 листопада 12:00", whenShort: "6 лист." }, locked: true, unread: false },
  { id: "t3", title: "Нові голоси: представтеся", who: "Мавка", hue: 150, me: false, replies: 11, last: { who: "Берегиня", hue: 190, when: "вчора 18:20", whenShort: "вчора" }, locked: false, unread: false, event: "question" },
  { id: "t4", title: "Хто вміє плести рушники?", who: ME.name, me: true, replies: 5, last: { who: "Домовик", hue: 40, when: "5 листопада 21:02", whenShort: "5 лист." }, locked: false, unread: false },
];

/** The guest board's sub-forums (their tiles on the board's page). */
const GUEST_SUBS = [
  { id: "rules", name: "Правила", desc: "Як тут говорять і чого не роблять.", topics: 3, posts: 9, unread: false },
  { id: "voices", name: "Нові голоси", desc: "Привітайтеся з усіма.", topics: 5, posts: 41, unread: true },
];

const row = (id: string, title: string, who: string, hue: number, replies: number, when: string): TopicRow => ({ id, title, who, hue, me: false, replies, last: { who, hue, when, whenShort: when }, locked: false, unread: false });

/** The topics of every other board and sub-forum of the preview, so each one opens as itself. */
const OTHER_TOPICS: Record<string, TopicRow[]> = {
  tales: [row("tales-1", "Про що шепоче очерет", "Мавка", 150, 12, "сьогодні 18:07"), row("tales-2", "Вогник на болоті: бачили всі, не вірить ніхто", "Лісовик", 100, 7, "вчора 23:40")],
  bazaar: [row("bazaar-1", "Міняю рушник на чоботи", "Лісовик", 100, 4, "вчора 22:15"), row("bazaar-2", "Нитки з ярмарку, віддам дешево", "Ярина", 330, 2, "5 листопада 16:10")],
  songs: [row("songs-1", "Колискова для Домовика", "Берегиня", 190, 9, "6 листопада 19:30"), row("songs-2", "Яку пісню співають біля вогню?", "Мавка", 150, 6, "4 листопада 21:05")],
  quiet: [row("quiet-1", "Просто посидіти", "Домовик", 40, 1, "3 листопада 01:20")],
  rules: [BOARD_TOPICS[1]!],
  voices: [BOARD_TOPICS[2]!],
};

/** What a board or sub-forum of the preview shows: its head and its topics. An unknown id is the guest board. */
export function previewBoard(id: string): { board: { id: string; name: string; desc: string; category: string; parent?: { id: string; name: string }; subs?: typeof GUEST_SUBS }; rows: TopicRow[] } {
  const guest = { board: { ...BOARD_PAGE, subs: GUEST_SUBS }, rows: BOARD_TOPICS };
  if (id === BOARD_PAGE.id) return guest;
  const sub = GUEST_SUBS.find((s) => s.id === id);
  if (sub) return { board: { id, name: sub.name, desc: sub.desc, category: BOARD_PAGE.category, parent: { id: BOARD_PAGE.id, name: BOARD_PAGE.name } }, rows: OTHER_TOPICS[id] ?? [] };
  for (const c of CATEGORIES) {
    const b = c.boards.find((x) => x.id === id);
    if (b) return { board: { id, name: b.name, desc: b.desc, category: c.name }, rows: OTHER_TOPICS[id] ?? [] };
  }
  return guest;
}
