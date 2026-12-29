// The forum in the design preview (`?screen=forum`): every page runs on mock data and never calls the engine.
// The installed app uses live.tsx instead. Parameters are listed in index.tsx.
import { useState, type ReactNode } from "react";
import "./forum.css";
import { useT } from "@/i18n/index";
import { useIsPhone } from "@/lib/use-phone";
import { useChrome } from "@/shell/nav";
import { AUTONOMY, BOARD_PAGE, CATEGORIES, ONLINE, STATS, TOPIC, hueOf, previewBoard, type MockCategory, type MockPost } from "@/mock/forum";
import { BoardPage } from "./BoardPage";
import { Home } from "./Home";
import { ForumFrame, ForumTree } from "./ForumTree";
import { scenePicture } from "@/mock/cast-art";
import { PROFILES } from "@/mock/characters";
import { Faces } from "./Ava";
import type { FeaturedTopic, NoticeRow, PollData, ShownPost, StripData, StripState, WriteNotice } from "./model";
import { NoticesPage } from "./NoticesPage";
import { NewTopic } from "./NewTopic";
import { TopicView } from "./TopicView";
import { lookOf } from "./looks";

type View = "home" | "board" | "topic" | "new" | "notices";

/** Replies to the user, drawn in the design preview (`state=nonotices` for the empty page). */
const MOCK_NOTICES: NoticeRow[] = [
  { id: "n1", kind: "reply", topic: "t1", who: "Мавка", hue: 150, picture: "", emoji: "", excerpt: "Я теж так думаю, але з лимоном смачніше.", title: "Чай чи кава?", when: "сьогодні 14:20", isNew: true },
  { id: "n2", kind: "react", topic: "t1", who: "Лісовик", hue: 30, picture: "", emoji: "❤️", excerpt: "", title: "Чай чи кава?", when: "сьогодні 12:05", isNew: true },
  { id: "n4", kind: "follow", topic: "", who: "Мавка", hue: 150, picture: "", emoji: "", excerpt: "", persona: "Ярослав", title: "", when: "сьогодні 11:40", isNew: true },
  { id: "n3", kind: "reply", topic: "t2", who: "Ярина", hue: 280, picture: "", emoji: "", excerpt: "Дякую, що підказали. Спробую в неділю.", title: "Нові голоси: представтеся", when: "вчора 22:15", isNew: false },
];

/** The front page's big cards in the design preview (`state=nofeatured` leaves them out). The pictures are the preview's places. */
const mockFeatured = (): FeaturedTopic[] => [
  { id: "f1", title: "Увага: розлом на Заводській, обережно ввечері", board: { id: "b0", name: "Новини адміністрації" }, who: "Ратуша", me: false, replies: 12, when: "20:41", kind: "event", event: "announcement", picture: scenePicture("grove-shadow") },
  { id: "f2", title: "Хто світить у вікнах старого будинку?", board: { id: "b1", name: "Загальне" }, who: "Лісовик", hue: 100, me: false, replies: 8, when: "18:07", kind: "hot", picture: scenePicture("grove-haunted") },
  { id: "f3", title: "Що почитати: нові книги в «Сторінці»", board: { id: "b2", name: "Книги" }, who: "Ярина", hue: 330, me: false, replies: 5, when: "вчора", kind: "hot", picture: scenePicture("library") },
  { id: "f4", title: "Кава з липою знову на акції", board: { id: "b1", name: "Загальне" }, who: "Мавка", hue: 150, me: false, replies: 3, when: "вчора", kind: "new", picture: scenePicture("cafe") },
  { id: "f5", title: "Куди сходимо на вихідних?", board: { id: "b3", name: "Для душі" }, who: "Мавка", hue: 150, me: false, replies: 14, when: "вчора", kind: "new", picture: scenePicture("park") },
  { id: "f6", title: "Рушники ручної роботи, знижка до вечора", board: { id: "b4", name: "Базар" }, who: "Ярина", hue: 330, me: false, replies: 5, when: "2 дні", kind: "new", picture: scenePicture("market") },
];

function urlParam(name: string): string {
  try {
    return new URLSearchParams(location.search).get(name) ?? "";
  } catch {
    return "";
  }
}

/** The boards for a preview state: none, or the first one without topics. */
function boardsFor(state: string): MockCategory[] {
  if (state === "noboards") return [];
  if (state === "notopics") {
    return CATEGORIES.map((c, i) => (i === 0 ? { ...c, boards: c.boards.map((b, j) => (j === 0 ? { ...b, topics: 0, posts: 0, last: null } : b)) } : c));
  }
  return CATEGORIES;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** The mock poll (`state=poll` open, `state=pollclosed` ended). */
const MOCK_POLL: PollData = {
  closed: false,
  total: 5,
  options: [
    { id: "o1", text: "Мавка", n: 2, mine: false, who: ["Лісовик", "Ярина"] },
    { id: "o2", text: "Лісовик", n: 1, mine: false, who: ["Мавка"] },
    { id: "o3", text: "Хай господарює Домовик", n: 2, mine: false, who: ["Берегиня"] },
  ],
};

/** Reactions drawn in the design preview, by post number. */
const DEMO_REACT: Record<number, NonNullable<ShownPost["react"]>> = {
  1: [
    { emoji: "\u{1F44D}", n: 2, mine: true, who: "Ви, Мавка" },
    { emoji: "\u{1F602}", n: 1, mine: false, who: "Лісовик" },
  ],
  2: [{ emoji: "\u{1F525}", n: 1, mine: false, who: "Ярина" }],
};

/** The preview cast's pictures by name, as the real routes send them in `faces`. */
const FACES: Record<string, string> = Object.fromEntries(PROFILES.flatMap((p) => (p.picture ? [[p.name, p.picture]] : [])));

function shown(p: MockPost, selfName: string): ShownPost {
  return { id: String(p.id), n: p.id, who: p.me ? selfName : p.who, me: p.me, hue: hueOf(p.who), picture: p.me ? undefined : FACES[p.who], role: p.role, count: p.count, joined: p.joined, subject: p.subject, clock: p.clock, text: p.text, quote: p.quote, sig: p.sig, ...(DEMO_REACT[p.id] ? { react: DEMO_REACT[p.id] } : {}) };
}

const STRIP_STATES: Record<string, StripState> = { autonomyoff: "off", limit: "limit", quiet: "quiet", nobody: "nobody" };

function viewOf(): View {
  const v = urlParam("view");
  return v === "topic" || v === "board" || v === "new" || v === "notices" ? v : "home";
}

export function ForumPreview() {
  const t = useT();
  const phone = useIsPhone();
  const [preview] = useState(() => urlParam("state"));
  const [view, setView] = useState<View>(viewOf);
  const [boardId, setBoardId] = useState(() => urlParam("board") || BOARD_PAGE.id);
  const [topicId, setTopicId] = useState("t1");
  const [autonomyOn, setAutonomyOn] = useState(preview !== "autonomyoff");
  const [replies, setReplies] = useState<ShownPost[]>([]);
  const [notice, setNotice] = useState<WriteNotice | null>(
    preview === "written" ? { kind: "ok", text: t("forum.notice.written", { posts: "2" }) } : preview === "nomodel" ? { kind: "error", text: t("forum.notice.noModel"), noModel: true } : null,
  );

  useChrome(phone ? { bar: view === "home", tabs: view === "home" || view === "board" } : {});

  const [pollChoice, setPollChoice] = useState<string | null>(null);
  // `look=<id>` dresses every category in that look; the select beside a category's name changes one, on the page only (#356)
  const [looks, setLooks] = useState<Record<string, string>>({});
  const [closed, setClosed] = useState<boolean | null>(null); // the mock "Close topic" button; null = what the state says
  const locked = closed ?? preview === "locked";
  const selfName = t("shell.me");
  const base = TOPIC.posts.map((p) => shown(p, selfName)).map((p) => (preview === "moderated" && p.n === 2 ? { ...p, removed: true } : p));
  const withRepost = preview === "repost" ? [...base, { ...base[base.length - 1]!, id: "rp", n: base.length + 1, who: "Ярина", me: false, hue: 280, text: "\u21BB Поширено допис: Мавка", repost: true, quote: { who: "Мавка", text: base[0]?.text.slice(0, 120) ?? "" } }] : base;
  const poll: PollData | undefined =
    preview === "poll" || preview === "pollclosed"
      ? {
          ...MOCK_POLL,
          closed: preview === "pollclosed",
          total: MOCK_POLL.total + (pollChoice ? 1 : 0),
          options: MOCK_POLL.options.map((o) => ({ ...o, mine: o.id === pollChoice, n: o.n + (o.id === pollChoice ? 1 : 0), who: o.id === pollChoice ? [...o.who, selfName] : o.who })),
        }
      : undefined;
  const state: StripState = !autonomyOn ? "off" : (STRIP_STATES[preview] ?? "on");
  const strip: StripData = { state, posted: AUTONOMY.posted, max: AUTONOMY.max, quietFrom: AUTONOMY.quietFrom, quietTo: AUTONOMY.quietTo, nextMin: AUTONOMY.nextMin, error: null };
  const lookFor = (name: string) => lookOf(looks[name] ?? urlParam("look")) || undefined;
  const categories = boardsFor(preview).map((c) => ({ ...c, look: lookFor(c.name) }));
  const pics = [scenePicture("market"), "", scenePicture("cafe"), scenePicture("library")];
  const here = previewBoard(boardId);
  const rows = preview === "notopics" ? [] : here.rows.map((r, i) => (boardId === BOARD_PAGE.id && pics[i] ? { ...r, picture: pics[i] } : r));
  const home = () => setView("home");
  const openBoard = (id: string) => {
    setBoardId(id);
    setView("board");
  };
  // the guest board's first topic is the mock conversation; any other row opens as its own title with an opening post
  const other = topicId === "t1" ? undefined : here.rows.find((r) => r.id === topicId);
  const posts: ShownPost[] = other
    ? [{ id: other.id, n: 1, who: other.who, me: other.me, hue: other.hue ?? hueOf(other.who), role: "", count: 1, joined: "02.11.2026", subject: other.title, clock: "12:00", text: other.title }, ...replies]
    : [...withRepost, ...replies];
  const openTopic = (id?: string) => {
    setTopicId(id ?? "t1");
    setReplies([]);
    setView("topic");
  };

  const onSend = async (text: string, quoteOf: string | null): Promise<string | null> => {
    const now = new Date();
    const target = posts.find((p) => p.id === quoteOf);
    const last = [...posts].reverse().find((p) => p.me);
    setReplies((r) => [
      ...r,
      {
        id: `r${posts.length + 1}`,
        n: posts.length + 1,
        who: selfName,
        me: true,
        role: last?.role ?? "",
        count: (last?.count ?? 31) + 1,
        joined: last?.joined ?? "02.11.2026",
        subject: `Re: ${other?.title ?? TOPIC.title}`,
        clock: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
        text,
        ...(target ? { quote: { who: target.who, text: target.text } } : {}),
      },
    ]);
    return null;
  };
  const noop = () => undefined;
  const boardChoices = CATEGORIES.flatMap((c) => c.boards.map((b) => ({ id: b.id, name: b.name, category: c.name })));

  // on a desktop every page sits beside the tree of boards (concept board M1)
  // a sub-forum has no node of its own in the tree here, so its parent is the one lit
  const current = view === "board" || view === "topic" || view === "new" ? (here.board.parent?.id ?? here.board.id) : "";
  const frame = (page: ReactNode): ReactNode => (
    <Faces.Provider value={FACES}>
      {phone ? (
        page
      ) : (
        <ForumFrame tree={<ForumTree categories={categories} current={current} home={view === "home"} onHome={home} onBoard={openBoard} onAdd={async () => null} />}>{page}</ForumFrame>
      )}
    </Faces.Provider>
  );

  if (view === "notices") {
    return frame(<NoticesPage phone={phone} rows={preview === "nonotices" ? [] : MOCK_NOTICES} error="" onOpen={() => openTopic()} onHome={home} onRetry={noop} />);
  }
  if (view === "board") {
    return frame(
      <BoardPage
        phone={phone}
        board={{ ...here.board, look: lookFor(here.board.category) }}
        onBoard={openBoard}
        rows={rows}
        error=""
        writing={false}
        notice={notice}
        onCloseNotice={() => setNotice(null)}
        onWriteNow={noop}
        onHome={home}
        onTopic={openTopic}
        onNew={() => setView("new")}
        onRetry={noop}
        onDelete={async () => {
          setView("home");
          return null;
        }}
      />
    );
  }
  if (view === "new") {
    return frame(<NewTopic phone={phone} boards={boardChoices} boardId={here.board.id} polls onCancel={() => setView("board")} onSubmit={async () => {
      openTopic();
      return null;
    }} />);
  }
  if (view === "topic") {
    return frame(
      <TopicView
        phone={phone}
        live={false}
        title={other?.title ?? TOPIC.title}
        category={here.board.category}
        look={lookFor(here.board.category)}
        board={{ id: here.board.id, name: here.board.name }}
        onReact={async () => undefined}
        posts={posts}
        poll={other ? undefined : poll}
        onVote={async (id) => setPollChoice((cur) => (cur === id ? null : id))}
        error=""
        locked={locked}
        onSetLocked={async (next) => {
          setClosed(next);
          return null;
        }}
        writing={false}
        notice={notice}
        onCloseNotice={() => setNotice(null)}
        onWriteNow={noop}
        onHome={home}
        onBoard={() => setView("board")}
        onSend={onSend}
        onRetry={noop}
      />
    );
  }
  return frame(
    <Home
      phone={phone}
      live={false}
      categories={categories}
      onLook={(id, look) => {
        const name = categories.find((c) => c.id === id)?.name;
        if (name) setLooks((m) => ({ ...m, [name]: look }));
      }}
      featured={preview === "nofeatured" ? [] : mockFeatured()}
      strip={strip}
      online={ONLINE}
      selfName={selfName}
      stats={STATS}
      writing={false}
      notice={notice}
      onCloseNotice={() => setNotice(null)}
      onWriteNow={noop}
      onSwitchOn={() => setAutonomyOn(true)}
      onBoard={openBoard}
      onTopic={openTopic}
      notices={preview === "nonotices" ? 0 : 3}
      onNotices={() => setView("notices")}
      onNewTopic={() => setView("new")}
      onDefaults={noop}
      onAddBoard={async () => null}
    />
  );
}
