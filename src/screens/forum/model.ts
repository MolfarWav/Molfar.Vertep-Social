// What the Forum screens draw, and the engine's answers turned into it. Pure: no React and no network, so
// test/forum-real.test.ts can drive it. The mock data (src/mock/forum.ts) is shaped like these types too, so
// the design preview and the real forum share every component.
import type { MsgImage } from "@/pictures/MsgPicture";

export type Translate = (key: string, vars?: Record<string, string | number>) => string;

// ---------- what the components draw ----------

export interface ForumLast {
  /** The topic of the last post, so a click opens it (real mode). */
  topicId?: string;
  title: string;
  who: string;
  hue?: number;
  /** Desktop byline time, e.g. "today 20:41". */
  when: string;
  /** Phone byline time, shorter. */
  whenShort: string;
}

export interface ForumBoard {
  id: string;
  name: string;
  desc: string;
  /** Shorter description on phone, where the board has one (mock). */
  descPhone?: string;
  subs?: string;
  /** The real forum's sub-forums: links under the description. */
  subList?: { id: string; name: string; unread: boolean }[];
  topics: number;
  posts: number;
  last: ForumLast | null;
  unread: boolean;
  /** false: the phone board leaves this row out (mock). */
  onPhone?: boolean;
}

export interface ForumCategory {
  id: string;
  name: string;
  /** The category's look on its screens (#356); none = the app theme. */
  look?: string;
  boards: ForumBoard[];
}

/** One line of a board page: a topic with its replies and its last post. */
export interface TopicRow {
  id: string;
  title: string;
  who: string;
  hue?: number;
  me: boolean;
  replies: number;
  last: { who: string; hue?: number; when: string; whenShort: string };
  locked: boolean;
  unread: boolean;
  /** The kind of event the moderator opened this topic for (contest, rumour, announcement, question, game, chronicle); absent for a plain topic. */
  event?: string;
  /** The first picture the topic carries (an engine asset URL); empty = the page draws the board's colour. */
  picture?: string;
}

/** A big card of the front page (concept boards M1, frames 106 and 107): why it is there, and what it looks like. */
export interface FeaturedTopic {
  id: string;
  title: string;
  board: { id: string; name: string };
  who: string;
  hue?: number;
  me: boolean;
  replies: number;
  when: string;
  /** "event": the Moderator's; "hot": much talked about lately; "new": just the newest. */
  kind: "event" | "hot" | "new";
  event?: string;
  picture: string;
}

export interface ShownPost {
  id: string;
  /** The place in the topic, 1-based, printed as #n. */
  n: number;
  who: string;
  me?: boolean;
  hue?: number;
  /** The author's picture (an engine asset URL); empty = the letter. */
  picture?: string;
  role: string;
  count: number;
  joined: string;
  subject: string;
  /** "HH:MM" and the full label ("Today, 20:41"). */
  clock: string;
  when?: string;
  text: string;
  quote?: { who: string; text: string };
  image?: MsgImage;
  sig?: string;
  /** false: the author is offline now (real mode). Undefined counts as online. */
  online?: boolean;
  removed?: boolean;
  /** Reactions as drawn: emoji, how many, whether the user gave one, and who (names, for the tooltip). */
  react?: { emoji: string; n: number; mine: boolean; who: string }[];
  /** A repost: drawn quieter (issue #367). */
  repost?: boolean;
}

/** The autonomy strip: the engine's state and the numbers. */
export type StripState = "on" | "off" | "limit" | "quiet" | "nobody";
export interface StripData {
  state: StripState;
  posted: number;
  max: number;
  quietFrom: string;
  quietTo: string;
  /** Minutes to the next autonomous post; null when none is planned. */
  nextMin: number | null;
  error: { error: string; code?: "no-model" } | null;
}

// ---------- what the engine answers (plugins/forum/plugin.js) ----------

export interface EngineLast {
  topicId: string;
  title: string;
  by: string;
  name: string;
  hue: number;
  at: number;
}
/** A sub-forum as the home and the board page list it. */
export interface EngineSub {
  id: string;
  name: string;
  topics: number;
  posts: number;
  unread: boolean;
}
export interface EngineBoard {
  id: string;
  name: string;
  desc: string;
  /** Its sub-forums (their numbers are counted into the board's own). */
  subs?: EngineSub[];
  topics: number;
  posts: number;
  unread: boolean;
  last: EngineLast | null;
}
export interface EngineFeatured {
  id: string;
  title: string;
  board: { id: string; name: string };
  by: string;
  name: string;
  hue: number;
  replies: number;
  lastAt: number;
  kind: "event" | "hot" | "new";
  event?: string;
  picture?: string;
}
export interface EngineHome {
  /** Pictures by shown name, for rows that carry none of their own. */
  faces?: Record<string, string>;
  categories: { id: string; name: string; look?: string; boards: EngineBoard[] }[];
  strip: {
    state: StripState;
    posted: number;
    max: number;
    quietFrom: string;
    quietTo: string;
    nextInMin: number | null;
    error: { at: number; error: string; code?: "no-model" } | null;
    profiles: number;
    boards: number;
  };
  online: { id: string; name: string }[];
  /** Replies and reactions to the user's posts not seen yet. */
  notices?: number;
  /** The topics of the front page's big cards. */
  featured?: EngineFeatured[];
  stats: { posts: number; topics: number; members: number; newest: string };
  unread: number;
  now: number;
}
export interface EngineTopicRow {
  id: string;
  title: string;
  by: string;
  name: string;
  hue: number;
  createdAt: number;
  replies: number;
  lastAt: number;
  lastBy: string;
  lastName: string;
  lastHue: number;
  locked: boolean;
  unread: boolean;
  event?: string;
  picture?: string;
}
export interface EngineBoardPage {
  /** Pictures by shown name, for rows that carry none of their own. */
  faces?: Record<string, string>;
  board: { id: string; name: string; desc: string; category: string; look?: string; parent?: { id: string; name: string }; subs?: (EngineSub & { desc: string })[] };
  topics: EngineTopicRow[];
}
export interface EnginePost {
  id: string;
  by: string;
  name: string;
  hue: number;
  at: number;
  text: string;
  quote?: { by: string; name: string; text: string };
  /** A post by the user: the persona it is shown as (null: "You"). */
  as?: { name: string; hue: number; picture: string } | null;
  /** A picture the user attached or a character sent (drawn, or waiting to be). */
  image?: MsgImage;
  /** The user removed it: the text is gone, the place stays. */
  removed?: boolean;
  /** Reactions: emoji to who ("me" is the user; a character's profile id). */
  react?: Record<string, string[]>;
  /** A character passed the quoted post on (issue #367). */
  repost?: boolean;
}
/** A poll as the page draws it: each option with its count, whether the user chose it and who voted (names). */
export interface PollData {
  closed: boolean;
  total: number;
  options: { id: string; text: string; n: number; mine: boolean; who: string[] }[];
}
export interface EngineAuthor {
  name: string;
  hue: number;
  picture?: string;
  rank: string;
  signature: string;
  count: number;
  joined: number;
  online: boolean;
}
export interface EngineTopicPage {
  topic: {
    id: string;
    title: string;
    board: { id: string; name: string; category: string; look?: string };
    createdAt: number;
    lastAt: number;
    locked: boolean;
    unread: boolean;
    event?: string;
    poll?: PollData;
    posts: EnginePost[];
  };
  /** Which page of the topic this is; absent from an engine that does not page. */
  paging?: EnginePaging;
  authors: Record<string, EngineAuthor>;
  /** Names of those who reacted, by id ("" for the user). */
  reactors?: Record<string, string>;
}
/** One page of a topic: `from` is the index (0-based) of its first post in the whole topic. */
export interface EnginePaging {
  page: number;
  pages: number;
  size: number;
  total: number;
  from: number;
  /** The posts that still exist (a removed post keeps its place but is not counted). */
  live?: number;
}
/** One topic that matched a search: the first matching post, a snippet around the match and the page that post is on. */
export interface EngineSearchHit {
  id: string;
  title: string;
  board: { id: string; name: string };
  category: string;
  by: string;
  name: string;
  hue: number;
  at: number;
  n: number;
  page: number;
  matches: number;
  titleHit: boolean;
  snippet: string;
  lastAt: number;
}
export interface EngineSearch {
  /** Pictures by shown name, for rows that carry none of their own. */
  faces?: Record<string, string>;
  q: string;
  words: string[];
  topics: EngineSearchHit[];
  tooShort: boolean;
  truncated: boolean;
}
/** The answer of POST /forum/force. */
export interface ForceAnswer {
  ok: boolean;
  written?: number;
  error?: string;
  code?: string;
  errors?: { error: string; code?: string }[];
}

// ---------- notices: who answered you or reacted to your post (#367) ----------

export interface EngineNotice {
  id: string;
  kind: "reply" | "react" | "repost" | "follow";
  by: string;
  name: string;
  hue: number;
  picture?: string;
  topic: string;
  post: string;
  at: number;
  emoji?: string;
  excerpt?: string;
  /** Only for "follow" (#368): the user's persona the character started following. */
  persona?: string;
  title: string;
  new: boolean;
}
export interface EngineNotices {
  items: EngineNotice[];
  unread: number;
  seenAt: number;
}
export interface NoticeRow {
  id: string;
  kind: EngineNotice["kind"];
  topic: string;
  who: string;
  hue: number;
  picture: string;
  emoji: string;
  excerpt: string;
  /** Only for "follow": the persona that was followed; such a row opens nothing. */
  persona?: string;
  title: string;
  when: string;
  isNew: boolean;
}

export function noticeRowsFromEngine(n: EngineNotices, now: number, lang: string, t: Translate): NoticeRow[] {
  return n.items.map((i) => ({ id: i.id, kind: i.kind, topic: i.topic, who: i.name, hue: i.hue, picture: i.picture ?? "", emoji: i.emoji ?? "", excerpt: i.excerpt ?? "", persona: i.persona ?? "", title: i.title, when: whenLabel(i.at, now, lang, t), isNew: i.new }));
}

// ---------- times ----------

export function clock(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

const dayStart = (ms: number): number => {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

/** "today 20:41", "yesterday 22:15", "6 Nov 19:30". */
export function whenLabel(ms: number, now: number, lang: string, t: Translate): string {
  const days = Math.round((dayStart(now) - dayStart(ms)) / 86400000);
  if (days <= 0) return t("forum.when.today", { time: clock(ms) });
  if (days === 1) return t("forum.when.yesterday", { time: clock(ms) });
  return `${new Date(ms).toLocaleDateString(lang, { day: "numeric", month: "short" })} ${clock(ms)}`;
}

/** The phone's short form: the time today, "yesterday", or the date. */
export function whenShort(ms: number, now: number, lang: string, t: Translate): string {
  const days = Math.round((dayStart(now) - dayStart(ms)) / 86400000);
  if (days <= 0) return clock(ms);
  if (days === 1) return t("forum.when.yesterdayShort");
  return new Date(ms).toLocaleDateString(lang, { day: "numeric", month: "short" });
}

/** The join date as DD.MM.YYYY; "" when unknown. */
export function joinedLabel(ms: number): string {
  if (!ms) return "";
  const d = new Date(ms);
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
}

// ---------- engine to view ----------

export function categoriesFromEngine(home: EngineHome, lang: string, t: Translate): ForumCategory[] {
  return home.categories.map((c) => ({
    id: c.id,
    name: c.name,
    ...(c.look ? { look: c.look } : {}),
    boards: c.boards.map((b) => ({
      id: b.id,
      name: b.name,
      desc: b.desc,
      ...(b.subs && b.subs.length ? { subList: b.subs.map((s) => ({ id: s.id, name: s.name, unread: s.unread })) } : {}),
      topics: b.topics,
      posts: b.posts,
      unread: b.unread,
      last: b.last
        ? {
            topicId: b.last.topicId,
            title: b.last.title,
            who: b.last.name || (b.last.by === "me" ? t("shell.me") : ""),
            hue: b.last.by === "me" ? undefined : b.last.hue,
            when: whenLabel(b.last.at, home.now, lang, t),
            whenShort: whenShort(b.last.at, home.now, lang, t),
          }
        : null,
    })),
  }));
}

export function featuredFromEngine(home: EngineHome, now: number, lang: string, t: Translate): FeaturedTopic[] {
  return (home.featured ?? []).map((f) => ({
    id: f.id,
    title: f.title,
    board: f.board,
    who: f.by === "me" ? f.name || t("shell.me") : f.name,
    hue: f.by === "me" ? undefined : f.hue,
    me: f.by === "me",
    replies: f.replies,
    when: whenShort(f.lastAt, now, lang, t),
    kind: f.kind,
    ...(f.event ? { event: f.event } : {}),
    picture: f.picture ?? "",
  }));
}

export function stripFromEngine(home: EngineHome): StripData {
  const s = home.strip;
  return {
    state: s.state,
    posted: s.posted,
    max: s.max,
    quietFrom: s.quietFrom,
    quietTo: s.quietTo,
    nextMin: s.nextInMin,
    error: s.error ? { error: s.error.error, ...(s.error.code ? { code: s.error.code } : {}) } : null,
  };
}

/** Who is on the forum now: the user first (the screen prints it in the accent colour), then the profiles online. */
export function onlineNames(home: EngineHome, me: string): string[] {
  return [me, ...home.online.map((o) => o.name)];
}

export function rowsFromEngine(page: EngineBoardPage, now: number, lang: string, t: Translate): TopicRow[] {
  return page.topics.map((r) => ({
    id: r.id,
    title: r.title,
    who: r.by === "me" ? r.name || t("shell.me") : r.name,
    hue: r.by === "me" ? undefined : r.hue,
    me: r.by === "me",
    replies: r.replies,
    last: {
      who: r.lastBy === "me" ? r.lastName || t("shell.me") : r.lastName,
      hue: r.lastBy === "me" ? undefined : r.lastHue,
      when: whenLabel(r.lastAt, now, lang, t),
      whenShort: whenShort(r.lastAt, now, lang, t),
    },
    locked: r.locked,
    unread: r.unread,
    ...(r.event ? { event: r.event } : {}),
    ...(r.picture ? { picture: r.picture } : {}),
  }));
}

/** The reactions of a post, as they came (the engine keeps them in the order of its fixed set). */
export function reactionsOf(react: Record<string, string[]>, reactors: Record<string, string>, me: string): NonNullable<ShownPost["react"]> {
  return Object.entries(react)
    .filter(([, who]) => who.length > 0)
    .map(([emoji, who]) => ({ emoji, n: who.length, mine: who.includes("me"), who: who.map((w) => (w === "me" ? me : reactors[w] || "")).filter(Boolean).join(", ") }));
}

/** The reactions a user may give: the engine's fixed set (plugins/forum, REACTIONS). */
export const REACTION_SET = ["\u{1F44D}", "\u2764\uFE0F", "\u{1F602}", "\u{1F62E}", "\u{1F622}", "\u{1F525}"];

export function postsFromEngine(page: EngineTopicPage, now: number, lang: string, t: Translate): ShownPost[] {
  const title = page.topic.title;
  const from = page.paging?.from ?? 0;
  return page.topic.posts.map((p, i) => {
    const a = page.authors[p.by];
    const me = p.by === "me";
    return {
      id: p.id,
      n: from + i + 1,
      who: me ? p.as?.name || p.name || t("shell.me") : (a?.name ?? p.name),
      me,
      hue: me ? undefined : (a?.hue ?? p.hue),
      picture: me ? p.as?.picture || undefined : (a?.picture || undefined),
      role: me ? t("forum.role.owner") : (a?.rank ?? ""),
      count: a?.count ?? 0,
      joined: a ? joinedLabel(a.joined) : "",
      subject: from + i === 0 ? title : `Re: ${title}`,
      clock: clock(p.at),
      when: whenLabel(p.at, now, lang, t).replace(/^./, (c) => c.toUpperCase()),
      text: p.text,
      ...(p.image && !p.removed ? { image: p.image } : {}),
      ...(p.removed ? { removed: true } : {}),
      ...(p.repost && !p.removed ? { repost: true } : {}),
      ...(p.react && !p.removed ? { react: reactionsOf(p.react, page.reactors ?? {}, t("shell.me")) } : {}),
      ...(p.quote ? { quote: { who: p.quote.by === "me" ? p.quote.name || t("shell.me") : p.quote.name, text: p.quote.text } } : {}),
      ...(a?.signature ? { sig: a.signature } : {}),
      online: a?.online ?? false,
    };
  });
}

/** One line of the search results. */
export interface SearchRow {
  id: string;
  title: string;
  where: string;
  who: string;
  hue?: number;
  me: boolean;
  when: string;
  /** The number of the first matching post, and the page it is on. */
  n: number;
  page: number;
  matches: number;
  titleHit: boolean;
  snippet: string;
}

export function searchRowsFromEngine(s: EngineSearch, now: number, lang: string, t: Translate): SearchRow[] {
  return s.topics.map((h) => {
    const me = h.by === "me";
    return {
      id: h.id,
      title: h.title,
      where: [h.category, h.board.name].filter(Boolean).join(" › "),
      who: me ? h.name || t("shell.me") : h.name,
      hue: me ? undefined : h.hue,
      me,
      when: whenLabel(h.at, now, lang, t),
      n: h.n,
      page: h.page,
      matches: h.matches,
      titleHit: h.titleHit,
      snippet: h.snippet,
    };
  });
}

/** `text` cut into pieces, the ones that hold a searched word marked `hit` (any case; the words are plain text, not patterns). */
export function highlightParts(text: string, words: string[]): { text: string; hit: boolean }[] {
  const list = words.filter(Boolean).sort((a, b) => b.length - a.length);
  if (!list.length || !text) return [{ text, hit: false }];
  const re = new RegExp(list.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "giu");
  const out: { text: string; hit: boolean }[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m[0] === "") continue;
    const i = m.index ?? 0;
    if (i > last) out.push({ text: text.slice(last, i), hit: false });
    out.push({ text: m[0], hit: true });
    last = i + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), hit: false });
  return out;
}

/** The line under the strip after "Write now": what came of it. `kind` picks the style. */
export interface WriteNotice {
  kind: "ok" | "error";
  text: string;
  /** The error is "no model": the line offers the Settings link. */
  noModel?: boolean;
}

export function noticeFromForce(ans: ForceAnswer, plural: (n: number) => string, t: Translate): WriteNotice {
  if (ans.ok) return { kind: "ok", text: t("forum.notice.written", { posts: plural(ans.written ?? 1) }) };
  const first = ans.errors?.[0];
  const code = ans.code ?? first?.code;
  if (code === "no-model") return { kind: "error", text: t("forum.notice.noModel"), noModel: true };
  if (code === "no-profiles") return { kind: "error", text: t("forum.notice.noProfiles") };
  if (code === "no-target") return { kind: "error", text: ans.error === "there are no boards yet" ? t("forum.notice.noBoards") : t("forum.notice.noTarget") };
  return { kind: "error", text: t("forum.notice.failed", { error: ans.error ?? first?.error ?? "" }) };
}

/** The boards "Create default boards" makes: neutral names in the user's language, no setting of any world. */
export function defaultBoards(t: Translate): { name: string; boards: { name: string; desc: string }[] }[] {
  return [
    {
      name: t("forum.defaults.general"),
      boards: [
        { name: t("forum.defaults.welcome"), desc: t("forum.defaults.welcome.desc") },
        { name: t("forum.defaults.talk"), desc: t("forum.defaults.talk.desc") },
        { name: t("forum.defaults.news"), desc: t("forum.defaults.news.desc") },
      ],
    },
    {
      name: t("forum.defaults.interests"),
      boards: [
        { name: t("forum.defaults.stories"), desc: t("forum.defaults.stories.desc") },
        { name: t("forum.defaults.games"), desc: t("forum.defaults.games.desc") },
      ],
    },
  ];
}
