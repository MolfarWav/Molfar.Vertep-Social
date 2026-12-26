/**
 * Social journal (issue #444, phase J1): every character and the user keep a journal of dated posts (title, text, mood, tags, a
 * picture). It is the public side of a character's life; the diary stays the private record that feeds prompts. J1 has no model
 * calls: a post comes from the user's own hand, or from a story that ran out. J2 (the same issue): a character now and then writes a post
 * from its own diary of the day (the Life plugin writes it, only read here): a chance per tick, a cap per day per character, its schedule
 * obeyed, a switch (`community.journalPosts`, off by default), one model call per post on the forum model (the profile's own wins), key
 * `jp:<profile>`. State in journal/state.json {day, counts, used: {profileId: [diary entry ids]}, pending: {profileId: {at, entries}},
 * failedAt: {profileId: at}}.
 *
 * Why a mirror: a story is deleted by the stories plugin 24 hours after it was posted, and each plugin writes only its own files.
 * So this plugin keeps a copy of every live story (`journal/mirror.json`, refreshed each tick) and, when the original is gone or
 * older than a day, files the copy as a post of its author. A story the user removed before it expired is dropped from the copy,
 * and with the switch off (`community.storiesToJournal`) nothing is copied and an expiring story is dropped as before.
 * A story's caption is at most 140 characters already, so the shortened form is the caption as it is.
 *
 * Data: journal/<ownerId>.json {posts: [{id, at, title, text, image?, mood?, place?, tags[], visible: "all"|"friends"|"me",
 * from: "you" | "story:<id>"}]}; the owner is a profile id, or "you" for the user. journal/mirror.json {stories: {<storyId>:
 * {id, by, at, text, image?}}, done: [storyIds]} (`done`: stories already filed or removed, so one the user removed is not filed
 * again while the stories file still holds it). `visible` (J4): "all" anyone, "friends" only friends, "me" nobody but the user. The one rule is
 * `canRead`, checked in code wherever a character could read a post (today: who may comment); a friend of the user is a character the user
 * follows (journal/follows.json) that follows the user's persona back (Life's list, `fol`); two characters are friends when each follows the other.
 *
 * J3 (the same issue): comments and follows. journal/comments/<postId>.json {comments: [{id, by: profile id | "you", at, text}]} (100); the user
 * comments freely, and a character may comment under a post of someone it follows or is close to (Life's list, read only), or answer the
 * user's comment under its own post: switch `community.journalComments` (off by default), a cap per day per character
 * (`journalCommentsPerDay`), at most 4 comments by characters under one post, only posts of the last 3 days that the commenter may read (`canRead`), one model
 * call a comment, key `jc:<commenter>:<owner>:<post>`. A reply owed to the user ignores the chance. journal/follows.json {you: [profile ids]}: the
 * journals the user follows (the "Following" feed). The state file also holds {ccounts, cpending, cfailedAt}.
 *
 * Routes (relative to /v1/apps/social):
 *   GET  /journal/comments?owner=&post=   {comments: [{id, by, name, hue, picture, at, text, mine, view?}]}; `view` is what the post's author
 *                                         remembers of the commenter (Life's note, read only), only under a character's own post
 *   POST /journal/comment {owner, post, text}   the user comments
 *   POST /journal/comment/remove {owner, post, id}
 *   POST /journal/follow {id, on}         follow or unfollow a character's journal
 *   GET  /journal/friends                 {friends: [{id, name, hue, picture}]}: the characters who may read the user's friends-only posts
 *   GET  /journal/feed?owner=<id|you>&before=<at>   {on, posts: [view], more}: newest first, 30 a page, all journals or one
 *   POST /journal/post {title?, text, mood?, tags?, visible?}   the user writes a post
 *   POST /journal/edit {id, title?, text?, mood?, tags?, visible?}   the user edits one of their own posts
 *   POST /journal/remove {id}      the user removes a post (their own, or a character's)
 *   GET  /journal/images           the pictures nobody has drawn yet: {items: [{id, owner, prompt, model}]}
 *   POST /journal/image {owner, id, url? | error?}   the page files a drawn picture (or says it failed)
 *   POST /journal/visible {owner, id, visible}   (#453) who sees a post: the user's own or a character's ("me" hides a character's post from
 *                                         every other character, and characters stop commenting under it)
 *   GET  /journal/unread                  (#453) {unread}: comments by characters the user has not seen, under the user's posts and under posts
 *                                         the user commented on (journal/seen.json {at})
 *   POST /journal/seen                    the user opened the journal: everything so far counts as seen
 *
 * #453 also: a character's post may be for friends only (the model says so, `for`), and may carry a picture it describes (switch
 * `community.journalPictures`, off by default; drawn by the page's picture worker like a story's). The user's post may carry a place of the
 * town (`place`: a place id in a request, its name in the file). The author's view of a commenter is Life's note when there is one; when there
 * is none, one capped model call (key `jv:<owner>:<commenter>`, at most VIEWS_PER_DAY a day, on the comments switch) words it once and
 * journal/views.json {<owner>: {<commenter>: {text, at}}} keeps it.
 *
 * Permissions: routes, fs, schedule.
 */

// The least output any model call asks for (#556). A model that thinks although the app asks it not to spends this limit before
// its first word, and at the few hundred tokens an answer needs it answered nothing. It is a ceiling, not a length: the length is
// asked for in the prompt, and a model that does not think stops where it did. The same block is in every plugin that calls a model.
const OUTPUT_FLOOR = 4000;
const roomy = (answer) => Math.max(answer, OUTPUT_FLOOR);

const ID = /^[A-Za-z0-9_-]{1,60}$/;
const YOU = "you";
/** File names in journal/ that are not a journal. A profile can not have these ids. */
const RESERVED = ["mirror", "state", "follows", "seen", "views"];
const STORY_MS = 24 * 3600 * 1000;
const PAGE = 30;
const MAX_POSTS = 500;
const DONE_MAX = 1000;
const TITLE_MAX = 120;
const TEXT_MAX = 8000;
const MOOD_MAX = 24;
const TAG_MAX = 24;
const TAGS_MAX = 5;
const VISIBLE = ["all", "friends", "me"];
const FROM = /^(you|story:[A-Za-z0-9_-]{1,60}|diary:[A-Za-z0-9_-]{1,60})$/;
const STATUSES = ["online", "away", "dnd", "na", "off"];
const STATE = "journal/state.json";
const CHANCE = 0.08;
const FAIL_WAIT_MS = 30 * 60 * 1000;
const PENDING_MS = 10 * 60 * 1000;
const MATERIAL = 3;
const COMMENT_MAX = 600;
const AI_COMMENT_MAX = 280;
const COMMENTS_KEEP = 100;
const AI_PER_POST = 4;
const FRESH_MS = 3 * 24 * 3600 * 1000;
const LEVELS = ["stranger", "slight", "acquaintance", "penfriend", "friend", "close", "confidant"];
const CLOSE_FROM = 3;
const FOLLOWS = "journal/follows.json";
const ASSET = /^\/v1\/assets\/[A-Za-z0-9_-]{1,80}$/;
const MIRROR = "journal/mirror.json";
const SEEN = "journal/seen.json";
const VIEWS = "journal/views.json";
const VIEWS_PER_DAY = 3;
const VIEW_MAX = 200;
const STORIES = "stories/items.json";

const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v) => (typeof v === "string" ? v.trim() : "");
const ok = (json, status) => ({ status: status || 200, json });
const rid = () => Math.floor(Math.random() * 1e9).toString(36);
const cut = (s, n) => {
  if (s.length <= n) return s;
  let out = s.slice(0, n);
  const last = out.charCodeAt(out.length - 1);
  if (last >= 0xd800 && last <= 0xdbff) out = out.slice(0, -1);
  return out.replace(/[‍️]+$/, "");
};
const noControls = (s) => Array.from(s, (ch) => (ch.charCodeAt(0) < 32 ? " " : ch)).join("");
const oneLine = (v, n) => cut(noControls(String(typeof v === "string" ? v : "")).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(), n);
/** Plain text with its line breaks: control characters and tags out, at most two blank lines in a row. */
const body = (v, n) =>
  cut(
    String(typeof v === "string" ? v : "")
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map((line) => noControls(line).replace(/<[^>]*>/g, " ").replace(/[ \t]+/g, " ").trim())
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
    n,
  );
const readJson = (fsx, path, dflt) => {
  try {
    return JSON.parse(fsx.read(path));
  } catch {
    return dflt;
  }
};

// ---------- presets (docs/PRESETS.md): the instruction layer around the data. This plugin has no slot of its own: it takes the Forum's preset ----------

// <preset-shared>
// Presets (docs/PRESETS.md, local work on branch `city`). A preset is the instruction layer around the data a prompt already has: ordered sections of
// text with a tiny template language, a few pickers, and the code-built data blocks (the card, the memory, the place...) that a section can place with
// {{block:name}}. The plugin of the surface (messenger, forum, scenes) builds the data and the locked lines; this block only reads a preset
// and renders it. Identical in every plugin that reads presets (test/presets.test.ts pins the copies; `scripts/build-presets.mjs` writes them from
// scripts/presets/engine.js). No Unicode property escapes: the plugin sandbox has none.
//
// The language: {{char}} {{user}}; {{var:<id>}} (the picked value of a picker); {{block:<name>}} (text the plugin built); {{<name>}} (a value
// from code: known, level, first, adult, vibe, mode, inner); {{#if a == "x" && b != "y" || c contains "z"}} ... {{else if ...}} ... {{else}} ... {{/if}}; and
// {{random::a::b::c}} (one pick per request); {{// a comment}} renders as nothing. In a condition `var:<id>` is the picked choice's id, a bare name is a value from code, "text" is
// a literal; `contains` ignores case; && binds tighter than ||; there are no brackets. There is no other logic, and a preset can call nothing.
const PRESET_KINDS = ["messenger", "forum", "scene"];
/** The stock preset a surface uses until the user chooses one. */
const PRESET_DEFAULT = { messenger: "soul-messenger", forum: "soul-forum", scene: "narrator-scenes" };
const PRESET_ID = /^[a-z][a-z0-9-]{1,59}$/;
// room for a preset copied from another app section by section; the stock ones use about twenty
const PRESET_SECTIONS_MAX = 240;
const PRESET_TEXT_MAX = 6000;
const PRESET_OUT_MAX = 40000;
const PRESET_NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** A rough token count (no tokenizer in the sandbox): a quarter token per ASCII character, half a token per other one. */
function presetTokens(text) {
  let n = 0;
  for (const ch of String(text)) n += ch.charCodeAt(0) < 128 ? 0.25 : 0.5;
  return Math.ceil(n);
}

/** Splits a condition into clauses of operands: {or: [[{a, op, b}, ...], ...]}, or {error}. */
function presetCond(src) {
  const toks = [];
  const s = String(src);
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === " " || c === "\t" || c === "\n" || c === "\r") i++;
    else if (c === '"') {
      const j = s.indexOf('"', i + 1);
      if (j < 0) return { error: "a quote is not closed in: " + cut(s, 60) };
      toks.push({ s: s.slice(i + 1, j) });
      i = j + 1;
    } else if (s.startsWith("&&", i) || s.startsWith("||", i) || s.startsWith("==", i) || s.startsWith("!=", i)) {
      toks.push({ op: s.slice(i, i + 2) });
      i += 2;
    } else {
      let j = i;
      while (j < s.length && !" \t\n\r\"".includes(s[j]) && !s.startsWith("&&", j) && !s.startsWith("||", j) && !s.startsWith("==", j) && !s.startsWith("!=", j)) j++;
      if (j === i) return { error: "unexpected character in: " + cut(s, 60) };
      const w = s.slice(i, j);
      toks.push(w === "contains" ? { op: "contains" } : { w });
      i = j;
    }
  }
  const or = [];
  let and = [];
  let clause = [];
  const end = () => {
    if (clause.length !== 1 && clause.length !== 3) return false;
    if (clause.length === 3 && !(clause[1].op === "==" || clause[1].op === "!=" || clause[1].op === "contains")) return false;
    if (clause.some((t, k) => (k === 1 && clause.length === 3 ? !t.op : t.op))) return false;
    const operand = (t) => {
      if ("s" in t) return { s: t.s };
      if (t.w.startsWith("var:")) return PRESET_NAME_RE.test(t.w.slice(4).replace(/-/g, "_")) ? { pick: t.w.slice(4) } : null;
      if (PRESET_NAME_RE.test(t.w)) return { name: t.w };
      if (/^-?[0-9.]+$/.test(t.w) || t.w === "true" || t.w === "false") return { s: t.w };
      return null;
    };
    const a = operand(clause[0]);
    const b = clause.length === 3 ? operand(clause[2]) : null;
    if (!a || (clause.length === 3 && !b)) return false;
    and.push(clause.length === 3 ? { a, op: clause[1].op, b } : { a });
    clause = [];
    return true;
  };
  for (const t of toks) {
    if (t.op === "&&" || t.op === "||") {
      if (!end()) return { error: "a condition is not complete before " + t.op + " in: " + cut(s, 60) };
      if (t.op === "||") {
        or.push(and);
        and = [];
      }
    } else clause.push(t);
  }
  if (!end()) return { error: "a condition is empty or not complete: " + cut(s, 60) };
  or.push(and);
  return { or };
}

/** Parses a section's text into nodes. {nodes, errors, unknown}: an unclosed {{#if}}, a stray {{else}} or {{/if}} and a bad condition are errors; an unknown macro is listed and renders as nothing. */
function presetParse(text) {
  const src = String(text);
  const root = [];
  const errors = [];
  const unknown = [];
  const stack = [{ node: null, nodes: root }];
  const re = /\{\{([\s\S]*?)\}\}/g;
  let last = 0;
  let m;
  const top = () => stack[stack.length - 1];
  while ((m = re.exec(src))) {
    if (m.index > last) top().nodes.push({ t: "text", v: src.slice(last, m.index) });
    last = m.index + m[0].length;
    const body = m[1].trim();
    let g;
    if (body.startsWith("#if ") || body === "#if") {
      const cond = presetCond(body.slice(3));
      if (cond.error) errors.push(cond.error);
      const node = { t: "if", branches: [{ cond: cond.error ? null : cond, nodes: [] }], hasElse: false };
      top().nodes.push(node);
      stack.push({ node, nodes: node.branches[0].nodes });
    } else if (body === "else" || body.startsWith("else if ") || body === "else if") {
      const f = top();
      if (!f.node) errors.push("{{else}} without an {{#if}}");
      else if (f.node.hasElse) errors.push("{{else}} twice in one {{#if}}");
      else {
        let cond = null;
        if (body !== "else") {
          cond = presetCond(body.slice(7));
          if (cond.error) errors.push(cond.error);
          else f.node.branches.push({ cond, nodes: [] });
          if (cond.error) f.node.branches.push({ cond: null, nodes: [] });
        } else {
          f.node.hasElse = true;
          f.node.branches.push({ cond: { or: [[]] }, nodes: [] });
        }
        f.nodes = f.node.branches[f.node.branches.length - 1].nodes;
      }
    } else if (body === "/if") {
      if (stack.length > 1) stack.pop();
      else errors.push("{{/if}} without an {{#if}}");
    } else if (body.startsWith("//")) {
      // a comment, as other apps write them: nothing
    } else if (body.startsWith("random::")) {
      top().nodes.push({ t: "random", items: body.slice(8).split("::") });
    } else if (body === "char" || body === "user") top().nodes.push({ t: "var", name: body });
    else if ((g = /^var:([A-Za-z0-9_-]{1,40})$/.exec(body))) top().nodes.push({ t: "pick", id: g[1] });
    else if ((g = /^block:([A-Za-z0-9_]{1,40})$/.exec(body))) top().nodes.push({ t: "block", name: g[1] });
    else if (PRESET_NAME_RE.test(body)) top().nodes.push({ t: "var", name: body });
    else unknown.push(body);
  }
  if (last < src.length) top().nodes.push({ t: "text", v: src.slice(last) });
  if (stack.length > 1) errors.push("an {{#if}} is not closed with {{/if}}");
  return { nodes: root, errors, unknown };
}

/** Checks a text: {ok, errors, unknown}. `names` (optional) lists the values and blocks the surface supplies; a bare name outside it is reported as unknown. */
export function presetVerify(text, names) {
  const p = presetParse(text);
  const unknown = p.unknown.slice();
  if (Array.isArray(names)) {
    const walk = (nodes) => {
      for (const n of nodes) {
        if (n.t === "var" && n.name !== "char" && n.name !== "user" && !names.includes(n.name)) unknown.push(n.name);
        else if (n.t === "block" && !names.includes("block:" + n.name)) unknown.push("block:" + n.name);
        else if (n.t === "if") for (const b of n.branches) walk(b.nodes);
      }
    };
    walk(p.nodes);
  }
  return { ok: p.errors.length === 0, errors: p.errors, unknown: [...new Set(unknown)] };
}

function presetEval(cond, ctx) {
  if (!cond) return false;
  const val = (o) => {
    if ("s" in o) return o.s;
    if (o.pick) return ctx.picks && ctx.picks[o.pick] ? ctx.picks[o.pick].id : "";
    const v = ctx.vars ? ctx.vars[o.name] : undefined;
    return v === undefined || v === null ? "" : v;
  };
  const truthy = (o) => {
    if (o.pick) return !!(ctx.picks && ctx.picks[o.pick] && ctx.picks[o.pick].on);
    const v = val(o);
    return v !== "" && v !== false && v !== 0;
  };
  return cond.or.some((and) =>
    and.every((c) => {
      if (!c.op) return truthy(c.a);
      const a = String(val(c.a));
      const b = String(val(c.b));
      if (c.op === "==") return a === b;
      if (c.op === "!=") return a !== b;
      return a.toLowerCase().includes(b.toLowerCase());
    }),
  );
}

function presetWalk(nodes, ctx, rand, out) {
  for (const n of nodes) {
    if (out.s.length > PRESET_OUT_MAX) return;
    if (n.t === "text") out.s += n.v;
    else if (n.t === "var") {
      const v = ctx.vars ? ctx.vars[n.name] : undefined;
      out.s += v === undefined || v === null || v === false ? "" : String(v);
    } else if (n.t === "pick") out.s += ctx.picks && ctx.picks[n.id] ? ctx.picks[n.id].value : "";
    else if (n.t === "block") out.s += ctx.blocks && typeof ctx.blocks[n.name] === "string" ? ctx.blocks[n.name] : "";
    else if (n.t === "random") out.s += n.items.length ? n.items[Math.min(n.items.length - 1, Math.floor(rand() * n.items.length))] : "";
    else if (n.t === "if") {
      const hit = n.branches.find((b) => presetEval(b.cond, ctx));
      if (hit) presetWalk(hit.nodes, ctx, rand, out);
    }
  }
}

/** Renders one text: `ctx` = {vars: {name: value}, picks: {id: {id, value, on}}, blocks: {name: text}}; `rand` is a function giving 0 up to 1. */
export function presetRender(text, ctx, rand) {
  const out = { s: "" };
  presetWalk(presetParse(text).nodes, ctx || {}, typeof rand === "function" ? rand : Math.random, out);
  return out.s;
}

/** Tests a section's condition (`when`); empty = always. A condition that does not parse is false. */
function presetWhen(when, ctx) {
  if (!str(when)) return true;
  const c = presetCond(when);
  return !c.error && presetEval(c, ctx);
}

const presetLine = (v, n) => cut(String(typeof v === "string" ? v : "").replace(/[\u0000-\u001f]+/g, " ").trim(), n);
const presetBody = (v, n) => cut(Array.from(typeof v === "string" ? v : "", (ch) => (ch.charCodeAt(0) < 32 && ch !== "\n" && ch !== "\t" ? " " : ch)).join("").replace(/\r\n?/g, "\n"), n);

/** A preset as read from a file or sent by the page, cut to the format; null when it has no usable id or kind. `stock` marks one shipped with the plugin. */
export function presetClean(raw, stock) {
  if (!isObj(raw)) return null;
  const id = typeof raw.id === "string" && PRESET_ID.test(raw.id) ? raw.id : "";
  const kind = PRESET_KINDS.includes(raw.kind) ? raw.kind : "";
  if (!id || !kind) return null;
  const sections = [];
  const seen = new Set();
  for (const s of Array.isArray(raw.sections) ? raw.sections : []) {
    if (!isObj(s) || typeof s.id !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(s.id) || seen.has(s.id)) continue;
    seen.add(s.id);
    const data = s.data === true;
    sections.push({
      id: s.id,
      name: presetLine(s.name, 80) || s.id,
      on: s.on !== false,
      // the chip of the Prompt peek; and where the section sits: the opening of the prompt or its end, after the chat history in the peek's picture (the order is the list's)
      short: presetLine(s.short, 30),
      where: s.where === "tail" ? "tail" : "head",
      ...(data ? { data: true } : {}),
      // a surface with a system prompt and a message of its own (the scenes) puts this section into the message
      ...(s.msg === true ? { msg: true } : {}),
      ...(s.locked === true || data ? { locked: true } : {}),
      text: presetBody(s.text, PRESET_TEXT_MAX),
      when: presetLine(s.when, 200),
      credit: presetLine(s.credit, 80),
    });
    if (sections.length === PRESET_SECTIONS_MAX) break;
  }
  const variables = [];
  const vseen = new Set();
  for (const v of Array.isArray(raw.variables) ? raw.variables : []) {
    if (!isObj(v) || typeof v.id !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(v.id) || vseen.has(v.id)) continue;
    const type = v.type === "toggle" || v.type === "text" ? v.type : "choice";
    const choices = [];
    for (const c of type === "choice" && Array.isArray(v.choices) ? v.choices : []) {
      if (!isObj(c) || typeof c.id !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(c.id) || choices.some((x) => x.id === c.id)) continue;
      choices.push({ id: c.id, label: presetLine(c.label, 40) || c.id, value: presetBody(c.value, 600), hint: presetLine(c.hint, 160), ...(Number.isInteger(c.step) && Math.abs(c.step) <= 2 && c.step !== 0 ? { step: c.step } : {}) });
      if (choices.length === 8) break;
    }
    if (type === "choice" && !choices.length) continue;
    vseen.add(v.id);
    const dflt = type === "choice" ? (choices.some((c) => c.id === v.default) ? v.default : choices[0].id) : type === "toggle" ? (v.default === "on" || v.default === true ? "on" : "off") : presetBody(v.default, 1500);
    variables.push({ id: v.id, label: presetLine(v.label, 60) || v.id, type, group: presetLine(v.group, 60), question: presetLine(v.question, 200), default: dflt, ...(v.effect === "size" ? { effect: "size" } : {}), ...(type === "choice" ? { choices } : {}) });
    if (variables.length === 12) break;
  }
  // names the page shows in another language: {uk: {"s:<section id>": name, "f:<section id>": chip, "v:<picker id>": label, "g:<group>": heading, "c:<picker id>.<choice id>": label, "d": description}}
  const loc = {};
  if (isObj(raw.loc) && isObj(raw.loc.uk)) {
    const uk = {};
    let n = 0;
    for (const k of Object.keys(raw.loc.uk)) {
      if (n >= 200) break;
      if (/^([sfvgc]:.{1,80}|d)$/.test(k) && typeof raw.loc.uk[k] === "string") {
        uk[k] = presetLine(raw.loc.uk[k], k === "d" ? 400 : 120);
        n++;
      }
    }
    if (n) loc.uk = uk;
  }
  return {
    v: 1,
    id,
    name: presetLine(raw.name, 60) || id,
    ...(loc.uk ? { loc } : {}),
    kind,
    stock: stock === true,
    ...(typeof raw.base === "string" && PRESET_ID.test(raw.base) ? { base: raw.base } : {}),
    description: presetLine(raw.description, 400),
    credits: (Array.isArray(raw.credits) ? raw.credits : []).filter((x) => typeof x === "string" && str(x)).slice(0, 6).map((x) => presetLine(x, 160)),
    sections,
    variables,
  };
}

/** Every problem of a preset: [{where, message}] from the texts and conditions of the sections that are on; empty = it can be used. A section switched off never renders, so a broken one waits there. */
export function presetProblems(preset, names) {
  const out = [];
  for (const s of preset.sections) {
    if (s.on === false && s.locked !== true) continue;
    const v = presetVerify(s.text, names);
    for (const e of v.errors) out.push({ where: s.id, message: e });
    if (str(s.when)) {
      const c = presetCond(s.when);
      if (c.error) out.push({ where: s.id, message: c.error });
    }
  }
  return out;
}

/** The pickers' values as the renderer uses them: {id: {id, value, on}}, from the stored choices (`stored` {varId: value}) and the preset's defaults. */
export function presetPicks(preset, stored) {
  const st = isObj(stored) ? stored : {};
  const out = {};
  for (const v of preset.variables) {
    const raw = st[v.id];
    if (v.type === "choice") {
      const c = v.choices.find((x) => x.id === raw) || v.choices.find((x) => x.id === v.default) || v.choices[0];
      out[v.id] = { id: c.id, value: c.value, on: c.id !== "off" };
    } else if (v.type === "toggle") {
      const on = raw === "on" || raw === true ? true : raw === "off" || raw === false ? false : v.default === "on";
      out[v.id] = { id: on ? "on" : "off", value: "", on };
    } else {
      const t = typeof raw === "string" ? presetBody(raw, 1500).trim() : v.default;
      out[v.id] = { id: t, value: t, on: !!t };
    }
  }
  return out;
}

/** How many steps the pickers of kind `effect: "size"` move the profile's own length (-1, 0 or +1 on the three levels). */
export function presetSizeShift(preset, picks) {
  let n = 0;
  for (const v of preset.variables) {
    if (v.effect !== "size" || v.type !== "choice" || !picks[v.id]) continue;
    const c = v.choices.find((x) => x.id === picks[v.id].id);
    if (c && Number.isInteger(c.step)) n += c.step;
  }
  return Math.max(-2, Math.min(2, n));
}

/**
 * Renders a preset: its sections in order, each with its condition, skipped when off or empty, joined by one line break. Returns
 * {text, message, parts: [{id, name, data, on, shown, tokens, text}]}. `message` holds the sections marked `msg` (only the scenes send a second
 * text). The locked lines are not here: the surface adds them after this text.
 */
export function presetCompose(preset, ctx, rand) {
  const parts = [];
  const lines = [];
  const message = [];
  for (const s of preset.sections) {
    const enabled = s.locked === true || s.on !== false;
    const live = enabled && presetWhen(s.when, ctx);
    const text = live ? presetRender(s.text, ctx, rand).replace(/^[\r\n]+|[\r\n]+$/g, "") : "";
    const shown = !!text.trim();
    parts.push({ id: s.id, name: s.name, short: s.short || s.name, where: s.where, data: s.data === true, on: enabled, shown, tokens: shown ? presetTokens(text) : 0, text });
    if (shown) (s.msg === true ? message : lines).push(text);
  }
  return { text: lines.join("\n"), message: message.join("\n"), parts };
}

/** The picks stored by the presets plugin: presets/state.json {active: {kind: id}, picks: {presetId: {varId: value}}}. */
export function presetState(fsx) {
  const d = readJson(fsx, "presets/state.json", null);
  const active = {};
  const picks = {};
  if (isObj(d) && isObj(d.active)) for (const k of PRESET_KINDS) if (typeof d.active[k] === "string" && PRESET_ID.test(d.active[k])) active[k] = d.active[k];
  if (isObj(d) && isObj(d.picks)) for (const k of Object.keys(d.picks)) if (PRESET_ID.test(k) && isObj(d.picks[k])) picks[k] = d.picks[k];
  return { active, picks };
}

/** One preset by id: a user's copy is presets/<id>.json, a stock one presets/stock/<id>.json (written by the presets plugin). Null when missing or unusable. */
export function presetRead(fsx, id) {
  if (typeof id !== "string" || !PRESET_ID.test(id)) return null;
  const stock = !id.startsWith("u-");
  const p = presetClean(readJson(fsx, stock ? "presets/stock/" + id + ".json" : "presets/" + id + ".json", null), stock);
  return p && p.id === id ? p : null;
}

/**
 * The preset the user chose for a surface, with its picks: {preset, picks}. `fallback` is the surface's own built-in Classic: it is used when
 * the stock default of the surface is not written yet, when the chosen file is gone or of another kind, and when its text does not verify, so a broken preset never stops a chat.
 */
export function presetActive(fsx, kind, fallback) {
  return presetChosen(fsx, kind, presetState(fsx).active[kind] || PRESET_DEFAULT[kind], fallback);
}

/** A named preset of a surface with its picks, or the fallback when it is missing, of another kind or does not verify (the Prompt peek shows presets that are not the active one). */
export function presetChosen(fsx, kind, id, fallback) {
  const st = presetState(fsx);
  const found = id === fallback.id ? fallback : presetRead(fsx, id);
  const preset = found && found.kind === kind && presetProblems(found).length === 0 ? found : fallback;
  return { preset, picks: presetPicks(preset, st.picks[preset.id]) };
}
// </preset-shared>

// <preset-classic>
// Generated by scripts/build-presets.mjs from scripts/presets/stock/classic-forum.json: do not edit here.
export const PRESET_CLASSIC = presetClean({
  "id": "classic-forum",
  "name": "Classic: Forum",
  "kind": "forum",
  "description": "Today's prompt of the forum, kept exactly as it was: one flat list of facts and one reminder to stay in character. For going back and for comparing.",
  "credits": [],
  "loc": {
    "uk": {
      "d": "Нинішній промпт форуму без змін: плоский перелік фактів і одне нагадування лишатися в образі. Щоб повернутися назад і порівнювати.",
      "s:head": "Ким ти пишеш",
      "s:self": "Картка",
      "s:world": "Щоденник, людина, стосунки, лор, факти",
      "s:style": "Довжина, емодзі, тон",
      "s:never": "Чого не писати",
      "s:words": "Власні слова",
      "s:write": "Письмо",
      "f:head": "хто",
      "f:self": "картка",
      "f:world": "щоденник, людина, лор, факти",
      "f:style": "розмір",
      "f:never": "заборонене",
      "f:words": "свої слова",
      "f:write": "письмо"
    }
  },
  "sections": [
    {
      "id": "head",
      "name": "Who you are writing as",
      "short": "who",
      "text": "{{#if mode == \"post\"}}You are {{char}}, a character. You are writing a post in your own journal, the kind of blog post your friends read, in your own voice.{{else if mode == \"comment\"}}You are {{char}}, a character. You are reading a post in {{#if owed}}your own{{else}}{{owner}}'s{{/if}} journal and writing a short comment under it, in your own voice.{{else if mode == \"story\"}}You are {{char}}, a character. You are posting a story: one short line and one picture that vanish after a day, like a social network story, in your own voice.{{else}}You are {{char}}, a character who posts on a forum where other characters and a human user also write. Stay in character at all times.{{/if}}"
    },
    {
      "id": "self",
      "name": "The card",
      "short": "card",
      "data": true,
      "text": "{{block:self}}"
    },
    {
      "id": "world",
      "name": "Diary, the person, ties, lore, facts",
      "short": "diary, person, lore, facts",
      "data": true,
      "text": "{{block:world}}"
    },
    {
      "id": "style",
      "name": "Length, emoji, tone",
      "short": "size",
      "where": "tail",
      "text": "{{#if mode != \"post\" && mode != \"comment\" && mode != \"story\"}}{{block:length}} {{block:emoji}} {{block:formal}}{{/if}}"
    },
    {
      "id": "never",
      "name": "Never write",
      "short": "never",
      "where": "tail",
      "text": "{{#if mode != \"post\" && mode != \"comment\" && mode != \"story\"}}{{block:never}}{{/if}}"
    },
    {
      "id": "words",
      "name": "Own words",
      "short": "own words",
      "where": "tail",
      "text": "{{#if mode != \"post\" && mode != \"comment\" && mode != \"story\"}}{{block:words}}{{/if}}"
    },
    {
      "id": "write",
      "name": "Writing",
      "short": "writing",
      "where": "tail",
      "text": "{{#if mode == \"post\"}}Write in the language of your description above. Say something true to the diary lines below; do not invent big events or people.{{else if mode == \"comment\"}}Write in the language of your description above. One or two sentences, at most 280 characters, plain text only: no hashtags, no quotation marks around it, no name label.{{#if owed}}\nThe last comment under your post is from someone who answered you: reply to them.{{/if}}{{else if mode == \"story\"}}Write in the language of your description above. Say something true to the line from your diary below; do not invent big events.{{else}}Write plain forum text: no quotation marks around the whole post, no stage directions or narration, no name label, no signature.{{/if}}"
    }
  ],
  "variables": []
}, true);
// </preset-classic>

// <preset-surface>
// What a preset-reading surface does with a profile besides its data blocks (docs/PRESETS.md, sections 5 and 6): the inner life as text, the reply
// length under the size picker, the room a hidden plan needs. Identical in every plugin that reads presets; `scripts/build-presets.mjs` writes the
// copies from scripts/presets/surface.js, so the words the temperament key speaks of cannot drift between surfaces.
const INNER_TRAIT_WORDS = { dominance: ["yielding", "dominant"], confidence: ["unsure", "confident"], shyness: ["bold", "shy"], patience: ["impatient", "patient"], curiosity: ["incurious", "curious"] };
const INNER_SPECTRA_WORDS = {
  introvert_extrovert: ["introverted", "extroverted"],
  cautious_reckless: ["cautious", "reckless"],
  reserved_emotional: ["reserved", "emotional"],
  lawful_rebellious: ["law-abiding", "rebellious"],
  suspicious_trusting: ["suspicious", "trusting"],
  pessimist_optimist: ["pessimistic", "optimistic"],
};

/**
 * The temperament of a profile as one line of the words the preset's key uses ("shy, patient, rather reserved"), or "". A trait counts at 70 and over (the
 * second word) or 30 and under (the first); a spectrum outside 45 to 55, plainly at 25 or less and 75 or more, otherwise "rather ...". The same thresholds as
 * Roleplay's temperament line, so a card's Soul reads the same way.
 */
export function temperamentLine(p) {
  const n = isObj(p) && isObj(p.inner) ? p.inner : null;
  if (!n) return "";
  const words = [];
  for (const k of Object.keys(INNER_TRAIT_WORDS)) {
    const v = isObj(n.traits) ? n.traits[k] : undefined;
    if (typeof v !== "number") continue;
    if (v >= 70) words.push(INNER_TRAIT_WORDS[k][1]);
    else if (v <= 30) words.push(INNER_TRAIT_WORDS[k][0]);
  }
  for (const k of Object.keys(INNER_SPECTRA_WORDS)) {
    const v = isObj(n.spectra) ? n.spectra[k] : undefined;
    if (typeof v !== "number" || (v >= 45 && v <= 55)) continue;
    const w = INNER_SPECTRA_WORDS[k][v < 50 ? 0 : 1];
    words.push(v <= 25 || v >= 75 ? w : "rather " + w);
  }
  return words.join(", ");
}

/** "Who you are inside": the temperament line, what the character wants and fears, how it acts under strain and what it holds dear or what hurts. Empty without an inner life. */
export function innerBlock(p) {
  const n = isObj(p) && isObj(p.inner) ? p.inner : null;
  if (!n) return "";
  const lines = [];
  const t = temperamentLine(p);
  lines.push("Who you are inside" + (t ? " (temperament: " + t + ")" : "") + ":");
  const some = (a) => (Array.isArray(a) ? a.map((x) => str(x)).filter(Boolean) : []);
  if (some(n.wants).length) lines.push("You want: " + some(n.wants).slice(0, 5).join("; ") + ".");
  if (some(n.fears).length) lines.push("You fear: " + some(n.fears).slice(0, 5).join("; ") + ".");
  if (str(n.coping)) lines.push("Under strain you: " + cut(str(n.coping), 300));
  if (str(n.lived)) lines.push("What you have lived through, and what is still new to you: " + cut(str(n.lived), 400));
  if (str(n.self)) lines.push("How you see yourself: " + cut(str(n.self), 400));
  if (str(n.blind)) lines.push("What you do not see about yourself (it shows in what you do; you never say it and would not agree): " + cut(str(n.blind), 400));
  if (str(n.think)) lines.push("How you think: " + cut(str(n.think), 400));
  if (some(n.soft).length) lines.push("What matters to you: " + some(n.soft).slice(0, 6).join("; ") + ".");
  return lines.length > 1 ? lines.join("\n") : t ? lines[0].replace(/:$/, ".") : "";
}

/** Extra tokens a reply may need for a hidden plan, from the preset's picker named "plan" (Small, Big). */
export function planRoom(active) {
  const pick = isObj(active) && isObj(active.picks) && isObj(active.picks.plan) ? active.picks.plan.id : "";
  return pick === "big" ? 700 : pick === "small" ? 300 : 0;
}

/** The reply length that counts for a profile under the active preset: its own (0 short, 1 medium, 2 long) moved by the preset's size picker. */
export function lengthWith(p, active) {
  const v = isObj(p) && isObj(p.voice) ? p.voice : {};
  const own = [0, 1, 2].includes(v.length) ? v.length : 1;
  if (!isObj(active)) return own;
  return Math.max(0, Math.min(2, own + presetSizeShift(active.preset, active.picks)));
}
// </preset-surface>
const modelRef = (v) => {
  const m = str(v);
  return m && m !== "default" && /^[^\s]{1,200}$/.test(m) ? m : "";
};

// ---------- settings, profiles ----------

export function readSettings(fsx) {
  const r = readJson(fsx, "settings.json", null);
  const raw = isObj(r) ? r : {};
  const c = isObj(raw.community) ? raw.community : {};
  const m = isObj(raw.models) ? raw.models : {};
  const im = isObj(raw.images) ? raw.images : {};
  const l = isObj(raw.life) ? raw.life : {};
  return {
    keep: c.storiesToJournal !== false,
    imageModel: modelRef(im.model) || modelRef(m.image),
    posts: c.journalPosts === true,
    pictures: c.journalPictures === true,
    comments: c.journalComments === true,
    commentsPerDay: Number.isInteger(c.journalCommentsPerDay) && c.journalCommentsPerDay >= 0 && c.journalCommentsPerDay <= 10 ? c.journalCommentsPerDay : 2,
    perDay: Number.isInteger(c.journalPerDay) && c.journalPerDay >= 0 && c.journalPerDay <= 5 ? c.journalPerDay : 1,
    lifeOn: l.on !== false,
    model: modelRef(m.forum),
    tz: typeof raw.tzOffset === "number" && Number.isFinite(raw.tzOffset) && Math.abs(raw.tzOffset) <= 840 ? raw.tzOffset : null,
  };
}

// <growth-shared>
// How a character changed (docs/GROWTH.md): a layer of changes over the profile the user wrote. The growth plugin is the only writer of
// `growth/<profile>.json`; whoever puts a character into a prompt reads the profile through `grownProfile`. Identical in every plugin
// that has it (test/growth.test.ts pins the copies).
const GROWTH_TRAITS = ["dominance", "confidence", "shyness", "patience", "curiosity"];
const GROWTH_SPECTRA = ["introvert_extrovert", "cautious_reckless", "reserved_emotional", "lawful_rebellious", "suspicious_trusting", "pessimist_optimist"];
const GROWTH_LISTS = ["habits", "interests", "wants", "fears", "soft"];
/** How they think (`inner`): what they have lived through, how they see themselves, what they do not see about themselves, how they judge. */
const GROWTH_MIND = ["lived", "self", "blind", "think"];
const GROWTH_PARTS = ["about", "coping", ...GROWTH_MIND, ...GROWTH_LISTS];

/** What a character has learned: practice points and the level they make, 0 = only tried it. */
const GROWTH_SKILL_XP = [0, 2, 8, 20, 45];
const GROWTH_SKILL_WORDS = ["has only tried it", "a beginner, still makes mistakes", "manages on their own", "good at it", "a master of it"];
const growthLevel = (xp) => GROWTH_SKILL_XP.filter((n) => xp >= n).length - 1;

/** The skills that count (a beginner or better), the best first, as one sentence for a prompt; "" with none. */
function growthSkillLine(skills) {
  const known = (Array.isArray(skills) ? skills : []).filter((s) => isObj(s) && typeof s.name === "string" && growthLevel(Number(s.xp) || 0) > 0).sort((a, b) => b.xp - a.xp).slice(0, 5);
  return known.length ? "Skills: " + known.map((s) => s.name + " (" + GROWTH_SKILL_WORDS[growthLevel(s.xp)] + ")").join("; ") + "." : "";
}

/** What the character is going for on its own (the goals plugin's file, docs/GOALS.md), as one or two sentences; "" with none, or switched off. */
function growthGoalLine(fsx, id) {
  const d = readJson(fsx, "goals/" + id + ".json", null);
  const g = isObj(d) && d.paused !== true && isObj(d.goal) && typeof d.goal.title === "string" && Array.isArray(d.goal.steps) ? d.goal : null;
  if (!g) return "";
  const s = readJson(fsx, "settings.json", null);
  if (isObj(s) && isObj(s.life) && (s.life.on === false || s.life.goals === false)) return "";
  const step = g.steps.find((x) => isObj(x) && x.state === "wait");
  const now = Date.now();
  const last = Array.isArray(g.log) ? g.log[g.log.length - 1] : null;
  const news = step && step.slot && now >= step.slot && now < step.slot + 3 * 3600000 ? " Right now, at it: " + step.text : isObj(last) ? " Last time: " + last.text + (last.ok ? " (it went well)" : " (it did not work out)") : "";
  return "Their own aim these weeks: " + g.title + "." + (news ? news.replace(/\.(?=$| \()/, "") + "." : "");
}

/** Who the character meets in the City or has lately met there (the meetings plugin's file, docs/MEETINGS.md), as one or two sentences; "" with none, or switched off. */
function growthMeetLine(fsx, id) {
  const d = readJson(fsx, "meetings.json", null);
  const mine = (isObj(d) && Array.isArray(d.items) ? d.items : []).filter((x) => isObj(x) && (x.a === id || x.b === id) && Number.isFinite(x.slot));
  if (!mine.length) return "";
  const s = readJson(fsx, "settings.json", null);
  if (isObj(s) && isObj(s.life) && (s.life.on === false || s.life.meetings === false)) return "";
  const now = Date.now();
  const BAND = 3 * 3600000;
  const other = (x) => {
    const p = readJson(fsx, "profiles/" + (x.a === id ? x.b : x.a) + ".json", null);
    return isObj(p) && typeof p.name === "string" ? p.name.replace(/[<>]/g, "").trim().slice(0, 60) : "";
  };
  const place = (x) => String(x.name || "").replace(/[<>]/g, "").slice(0, 60);
  const parts = [];
  const held = mine.filter((x) => x.state === "held" && typeof x.sum === "string" && x.sum && now - x.slot < 5 * 86400000 && x.slot <= now).sort((x, y) => y.slot - x.slot)[0];
  const next = mine.filter((x) => x.state === "ahead" && x.slot + BAND > now && x.slot - now < 86400000).sort((x, y) => x.slot - y.slot)[0];
  if (held && other(held)) {
    const h = (now - held.slot) / 3600000;
    parts.push((h < 3 ? "Right now they are with " : h < 24 ? "In the last day they met " : h < 48 ? "A day or two ago they met " : "A few days ago they met ") + other(held) + " (at: " + place(held) + "): " + held.sum.replace(/[<>]/g, "").slice(0, 200).replace(/[.\s]+$/, "") + ".");
  }
  if (next && other(next)) parts.push((next.slot <= now ? "Right now they are meeting " : "In the next hours they are to meet ") + other(next) + " (at: " + place(next) + ").");
  return parts.join(" ");
}

/**
 * The town's evenings the character goes to or stays away from (the festivals plugin's file, docs/FESTIVALS.md) and their birthday today, as one to three
 * sentences; "" with none, or switched off. The forum reads this text too, so a party at the user's home is told by the messenger alone.
 */
function growthFestLine(fsx, id) {
  const s = readJson(fsx, "settings.json", null);
  if (isObj(s) && isObj(s.life) && (s.life.on === false || s.life.festivals === false)) return "";
  const now = Date.now();
  const tz = isObj(s) && Number.isFinite(s.tzOffset) ? s.tzOffset : null;
  const dayOf = (at) => new Date(at - (tz === null ? new Date(at).getTimezoneOffset() : tz) * 60000).toISOString().slice(0, 10);
  const words = (v) => String(v || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
  const nameOf = (x) => words((readJson(fsx, "profiles/" + x + ".json", null) || {}).name);
  const parts = [];
  const born = (readJson(fsx, "profiles/" + id + ".json", null) || {}).birthday;
  const today = dayOf(now);
  if (typeof born === "string" && (born === today.slice(5) || (born === "02-29" && today.endsWith("-02-28") && !dayOf(now + 86400000).endsWith("-02-29")))) parts.push("Today is their birthday.");
  const d = readJson(fsx, "festivals.json", null);
  const mine = (isObj(d) && Array.isArray(d.items) ? d.items : []).filter((x) => isObj(x) && !x.persona && (x.state === "ahead" || x.state === "held") && Number.isFinite(x.slot) && Array.isArray(x.people) && x.people.some((p) => isObj(p) && p.id === id));
  const next = mine.filter((x) => x.slot + 3 * 3600000 > now && x.slot - now < 86400000)[0];
  const last = mine.filter((x) => x.slot + 3 * 3600000 <= now && now - x.slot < 3 * 86400000 && x.people.some((p) => p.id === id && p.answer === "yes")).pop();
  const tell = (x, where) => {
    const me = x.people.find((p) => p.id === id);
    const what = x.kind === "fair" ? "the town's fair" : x.kind === "concert" ? "a concert for the whole town" : x.host === id ? "their own birthday party" : nameOf(x.host) + "'s birthday party";
    return what + (where ? " (at: " + words(x.name) + ")" : "") + (me.with && nameOf(me.with) ? ", with " + nameOf(me.with) : "");
  };
  if (last) parts.push((now - last.slot < 86400000 ? "The last evening" : "A day or two ago in the evening") + " they were at " + tell(last, true) + ".");
  if (next) {
    const on = next.slot <= now;
    const when = dayOf(next.slot + 60000) === today ? "this evening" : "tomorrow evening";
    if (next.people.some((p) => p.id === id && p.answer === "yes")) parts.push(on ? "Right now they are at " + tell(next, true) + "." : "They are going to " + tell(next, true) + " " + when + ", from 18:00.");
    else parts.push("They know of " + tell({ ...next, people: [{ id }] }, true) + " " + (on ? "that is on now" : when) + ", and are not going.");
  }
  return parts.join(" ");
}

/**
 * The place of a persona's own where the character works or often goes (the city plugin's `city/venues.json`, docs/BUSINESS.md), as one sentence; "" with
 * none, or while it is shut. The forum reads this text too, so whose place it is is told by the messenger and the scenes alone.
 */
function growthVenueLine(fsx, id) {
  const d = readJson(fsx, "city/venues.json", null);
  const v = isObj(d) && isObj(d.items) && typeof d.active === "string" ? d.items[d.active] : null;
  if (!isObj(v) || !["cafe", "bar", "workshop"].includes(v.kind)) return "";
  const what = "a small " + v.kind + " in the town, " + String(v.name || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
  if (Array.isArray(v.staff) && v.staff.some((s) => isObj(s) && s.id === id && Array.isArray(s.bands) && s.bands.length)) return "They have a job at " + what + ".";
  return isObj(v.guests) && isObj(v.guests[id]) && v.guests[id].regular === true ? "They are a regular at " + what + "." : "";
}

/** How the character feels today (the life plugin's file, docs/MOOD.md): {level "low"|"down"|"even"|"good"|"high", why} ("" = no reason to tell), or null: unknown, old, or switched off. */
function growthMood(fsx, id) {
  const d = readJson(fsx, "life/spirits.json", null);
  const x = isObj(d) && isObj(d.by) && Number.isFinite(d.at) && Math.abs(Date.now() - d.at) < 6 * 3600000 ? d.by[id] : null;
  if (!isObj(x) || !["low", "down", "even", "good", "high"].includes(x.level)) return null;
  const s = readJson(fsx, "settings.json", null);
  if (isObj(s) && isObj(s.life) && (s.life.on === false || s.life.spirits === false)) return null;
  return { level: x.level, why: typeof x.why === "string" ? x.why.replace(/[<>]/g, "").slice(0, 160) : "" };
}
const GROWTH_MOOD_LINE = {
  low: ["Today they are in low spirits", "their words come shorter and drier, jokes come hard and patience is thin. They do not announce it, but it shows."],
  down: ["Today they are a little down", "a touch quieter than usual and slower to joke."],
  good: ["Today they are in a good mood", "easier to talk to and quicker to joke than usual."],
  high: ["Today they are in high spirits", "talkative, generous and up for something."],
};
function growthMoodLine(mood) {
  const l = mood ? GROWTH_MOOD_LINE[mood.level] : null;
  return l ? l[0] + (mood.why ? " (" + mood.why + ")" : "") + ": " + l[1] : "";
}

/** Such sentences go into the description after a whole sentence near its start: a prompt may cut a long one from about 500 characters on. */
function growthWithNews(profile, said) {
  if (!said) return profile;
  const about = String(profile.about || "").trim();
  let at = about.length;
  if (at > 480) at = Math.max(...[".", "!", "?", "\n"].map((c) => about.lastIndexOf(c, 480))) + 1;
  const parts = [about.slice(0, at).trim(), said, about.slice(at).trim()];
  return { ...profile, about: parts.filter(Boolean).join(" ") };
}

/** Where `quote` stands in `text`, whatever its case and line breaks: [from, to], or null. */
function growthFind(text, quote) {
  const words = String(quote).trim().split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!words.length) return null;
  const m = new RegExp(words.join("\\s+"), "i").exec(String(text));
  return m ? [m.index, m.index + m[0].length] : null;
}

/** The changes of a growth file that are switched on, oldest first. */
function growthOf(g) {
  const list = isObj(g) && Array.isArray(g.changes) ? g.changes : [];
  return list.filter((c) => isObj(c) && c.on !== false).sort((a, b) => (a.at || 0) - (b.at || 0));
}

/**
 * The profile as the character is now: every change in turn takes the old wording out and puts the new one in its place, so the two never stand
 * side by side. A change whose old wording is gone (the user rewrote the profile) still brings its new one. `missed` collects the ids of those.
 */
export function growthApply(profile, changes, missed) {
  if (!isObj(profile) || !changes.length) return profile;
  const p = { ...profile, inner: isObj(profile.inner) ? { ...profile.inner } : {} };
  const textOf = (x) => (isObj(x) ? String(x.text || "") : String(x));
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  for (const c of changes) {
    if (isObj(c.numbers)) {
      for (const [group, keys] of [["traits", GROWTH_TRAITS], ["spectra", GROWTH_SPECTRA]]) {
        for (const k of keys) {
          if (!Number.isFinite(c.numbers[k])) continue;
          const all = isObj(p.inner[group]) ? p.inner[group] : {};
          p.inner[group] = { ...all, [k]: Math.max(0, Math.min(100, (Number.isFinite(all[k]) ? all[k] : 50) + c.numbers[k])) };
        }
      }
    }
    if (!GROWTH_PARTS.includes(c.part)) continue;
    const was = String(c.old || "").trim();
    const now = String(c.new || "").trim();
    const holder = c.part === "about" || c.part === "habits" || c.part === "interests" ? p : p.inner;
    if (GROWTH_LISTS.includes(c.part)) {
      const list = (Array.isArray(holder[c.part]) ? holder[c.part] : []).slice();
      const at = was ? list.findIndex((x) => same(textOf(x), was)) : -1;
      if (was && at < 0 && missed) missed.push(c.id);
      const item = c.part === "habits" ? { id: String(c.id), text: now, by: "self" } : now;
      if (at >= 0) list.splice(at, 1, ...(now ? [item] : []));
      else if (now && !list.some((x) => same(textOf(x), now))) list.unshift(item);
      holder[c.part] = list;
      continue;
    }
    const text = String(holder[c.part] || "");
    const spot = was ? growthFind(text, was) : null;
    if (was && !spot && missed) missed.push(c.id);
    // something new goes first: a prompt may cut a long description at its end
    holder[c.part] = (spot ? text.slice(0, spot[0]) + now + text.slice(spot[1]) : now && text ? now + "\n" + text : now || text).replace(/[ \t]{2,}/g, " ").trim();
  }
  if (!Object.keys(p.inner).length) delete p.inner;
  return p;
}

/** A raw profile as the character is now. */
function grownProfile(fsx, id, profile) {
  if (!isObj(profile)) return profile;
  const g = readJson(fsx, "growth/" + id + ".json", null);
  const mood = growthMood(fsx, id);
  const p = growthWithNews(growthApply(profile, growthOf(g)), [growthMoodLine(mood), growthSkillLine(isObj(g) ? g.skills : null), growthGoalLine(fsx, id), growthMeetLine(fsx, id), growthFestLine(fsx, id), growthVenueLine(fsx, id)].filter(Boolean).join(" "));
  // a bad day makes the messages a step shorter
  if (!mood || mood.level !== "low") return p;
  const voice = isObj(p.voice) ? p.voice : {};
  return { ...p, voice: { ...voice, length: Math.max(0, ([0, 1, 2].includes(voice.length) ? voice.length : 1) - 1) } };
}
/**
 * How readily the character goes to others, from who they are NOW (growth counts): 0.5 shy and closed, 1 nothing set, 1.8 bold and open. Whoever
 * decides by rules who acts (who writes, goes out, talks to a stranger) multiplies by it, so a change of character shows in what they do.
 */
export function growthReach(p) {
  const inner = isObj(p) && isObj(p.inner) ? p.inner : {};
  const v = (group, k) => (isObj(inner[group]) && Number.isFinite(inner[group][k]) ? inner[group][k] - 50 : 0);
  const s = (v("traits", "confidence") - v("traits", "shyness") + v("traits", "curiosity") + 2 * v("spectra", "introvert_extrovert") + v("spectra", "reserved_emotional") + v("spectra", "suspicious_trusting")) / 7;
  return Math.max(0.5, Math.min(1.8, Math.pow(2, s / 30)));
}
// </growth-shared>

function readProfile(fsx, id) {
  if (!ID.test(String(id)) || id === YOU || RESERVED.includes(String(id))) return null;
  const p = grownProfile(fsx, id, readJson(fsx, "profiles/" + id + ".json", null));
  if (!isObj(p) || !str(p.name) || p.source === "persona") return null;
  return {
    id: String(id),
    name: str(p.name),
    hue: Number.isFinite(p.hue) ? p.hue : 200,
    picture: typeof p.picture === "string" && ASSET.test(p.picture) ? p.picture : "",
    imageModel: modelRef(p.imageModel),
    about: str(p.about),
    voice: isObj(p.voice) ? p.voice : {},
    schedule: p.schedule,
    lifeOn: !isObj(p.life) || p.life.on !== false,
    model: modelRef(p.model),
    inner: p.inner,
    adult: p.adult === true,
  };
}

function profileIds(fsx) {
  try {
    return fsx.list("profiles").map((n) => /^([A-Za-z0-9_-]{1,60})\.json$/.exec(n)).filter(Boolean).map((m) => m[1]);
  } catch {
    return [];
  }
}

// ---------- time (copies of the stories plugin's) ----------

// <clock-shared>
// One city clock: the pure time functions every plugin uses. Identical in chatter, city, clubs, crossings, forum, journal,
// life, messenger, scenes and stories, pinned by test/city-clock.test.ts: change every copy. `tz` is the user's offset as the browser
// reports it (minutes, UTC minus local: -120 for UTC+2), stored by the page in settings.json `tzOffset`; the sandbox cannot
// be trusted to know the machine's zone, so null falls back to the sandbox's own offset.
const offsetOf = (now, tz) => (Number.isFinite(tz) ? tz : new Date(now).getTimezoneOffset());
const localOf = (now, tz) => new Date(now - offsetOf(now, tz) * 60000);

/** The user's calendar day as YYYY-MM-DD. */
export function localDay(now, tz) {
  return localOf(now, tz).toISOString().slice(0, 10);
}

/** Minutes since local midnight, in the user's time. */
export function minutesOfDay(now, tz) {
  const local = localOf(now, tz);
  return local.getUTCHours() * 60 + local.getUTCMinutes();
}

/** The 3-hour band (0..7), the weekday (0 = Monday), the day, the band id "<day>#<band>" and the minute of the day of `now`, in the user's time. */
export function bandNow(now, tz) {
  const local = localOf(now, tz);
  const band = Math.floor(local.getUTCHours() / 3);
  const day = local.toISOString().slice(0, 10);
  return { band, weekday: (local.getUTCDay() + 6) % 7, day, id: day + "#" + band, minute: local.getUTCHours() * 60 + local.getUTCMinutes() };
}

/** Monday to Friday between 09:00 and 18:00 (bands 3, 4, 5): the hours a character may be at work. */
export const isWorkBand = (band, weekday) => weekday <= 4 && band >= 3 && band <= 5;

/** The status a profile has at `date`: schedule[band][day] (8 bands of 3 hours by 7 days from Monday), in the user's time. */
export function statusAt(schedule, date, tz) {
  const { band, weekday } = bandNow(date.getTime(), tz);
  const row = Array.isArray(schedule) ? schedule[band] : null;
  const s = Array.isArray(row) ? row[weekday] : null;
  return STATUSES.includes(s) ? s : "off";
}
// </clock-shared>

// ---------- the files ----------

export function cleanImage(raw) {
  if (!isObj(raw)) return null;
  if (raw.state === "ready" && typeof raw.url === "string" && ASSET.test(raw.url)) return { state: "ready", url: raw.url, ...(str(raw.alt) ? { alt: oneLine(raw.alt, 200) } : {}), gen: true };
  if ((raw.state === "pending" || raw.state === "failed") && str(raw.prompt)) return { state: raw.state, prompt: oneLine(raw.prompt, 400), gen: true };
  return null;
}

export function cleanTags(v) {
  const out = [];
  for (const t of Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : []) {
    const tag = oneLine(t, TAG_MAX).replace(/^#+/, "").trim();
    if (tag && !out.some((x) => x.toLowerCase() === tag.toLowerCase())) out.push(tag);
    if (out.length >= TAGS_MAX) break;
  }
  return out;
}

export function cleanPost(x) {
  if (!isObj(x) || typeof x.id !== "string" || !ID.test(x.id) || !Number.isFinite(x.at) || x.at <= 0) return null;
  const title = oneLine(x.title, TITLE_MAX);
  const text = body(x.text, TEXT_MAX);
  const image = cleanImage(x.image);
  if (!text && !title && !image) return null;
  const mood = oneLine(x.mood, MOOD_MAX);
  const place = oneLine(x.place, 60);
  return {
    id: x.id,
    at: x.at,
    title,
    text,
    ...(image ? { image } : {}),
    ...(mood ? { mood } : {}),
    ...(place ? { place } : {}),
    tags: cleanTags(x.tags),
    visible: VISIBLE.includes(x.visible) ? x.visible : "all",
    from: typeof x.from === "string" && FROM.test(x.from) ? x.from : "you",
  };
}

const ownerPath = (owner) => "journal/" + owner + ".json";

export function readPosts(fsx, owner) {
  const d = readJson(fsx, ownerPath(owner), null);
  const list = isObj(d) && Array.isArray(d.posts) ? d.posts : [];
  const seen = new Set();
  const out = [];
  for (const x of list) {
    const p = cleanPost(x);
    if (p && !seen.has(p.id)) {
      seen.add(p.id);
      out.push(p);
    }
  }
  return out;
}

const writePosts = (fsx, owner, posts) => fsx.write(ownerPath(owner), JSON.stringify({ posts }));

function ownerIds(fsx) {
  try {
    return fsx.list("journal").map((n) => /^([A-Za-z0-9_-]{1,60})\.json$/.exec(n)).filter(Boolean).map((m) => m[1]).filter((id) => !RESERVED.includes(id));
  } catch {
    return [];
  }
}

function cleanMirrorStory(x) {
  if (!isObj(x) || typeof x.id !== "string" || !ID.test(x.id) || typeof x.by !== "string" || !ID.test(x.by) || !Number.isFinite(x.at) || !str(x.text)) return null;
  const image = cleanImage(x.image);
  return { id: x.id, by: x.by, at: x.at, text: oneLine(x.text, 140), ...(str(x.place) ? { place: oneLine(x.place, 60) } : {}), ...(image ? { image } : {}) };
}

function readMirror(fsx) {
  const d = readJson(fsx, MIRROR, null);
  const m = isObj(d) && isObj(d.stories) ? d.stories : {};
  const stories = {};
  for (const v of Object.values(m)) {
    const s = cleanMirrorStory(v);
    if (s) stories[s.id] = s;
  }
  const done = (isObj(d) && Array.isArray(d.done) ? d.done : []).filter((x) => typeof x === "string" && ID.test(x)).slice(-DONE_MAX);
  return { stories, done };
}

const writeMirror = (fsx, mirror) => fsx.write(MIRROR, JSON.stringify({ stories: mirror.stories, done: mirror.done.slice(-DONE_MAX) }));

/** The live stories as the stories plugin keeps them, read only here (expired ones included: its sweep runs on its own tick). */
function readStories(fsx) {
  const d = readJson(fsx, STORIES, null);
  return (isObj(d) && Array.isArray(d.stories) ? d.stories : []).map(cleanMirrorStory).filter(Boolean);
}

// ---------- stories into the journal ----------

/** A story as a post of its author. The id follows the story's, so filing it twice is a no-op. */
export const postFromStory = (s) => ({ id: "j-" + s.id, at: s.at, title: "", text: s.text, ...(s.place ? { place: s.place } : {}), ...(s.image ? { image: s.image } : {}), tags: [], visible: "all", from: "story:" + s.id });

/**
 * One pass of the mirror. `live` is what the stories plugin holds now; `mirror` is {stories, done} from the last pass. Returns
 * {mirror, filed: {<ownerId>: [post]}}: the new mirror, and the posts to add. Pure: the caller reads and writes.
 */
export function mirrorPass(mirror, live, now, keep) {
  if (!keep) return { mirror: { stories: {}, done: mirror.done }, filed: {} };
  const stories = {};
  const done = new Set(mirror.done);
  const filed = {};
  const liveIds = new Set(live.map((s) => s.id));
  const file = (s) => {
    if (done.has(s.id)) return;
    (filed[s.by] = filed[s.by] || []).push(postFromStory(s));
    done.add(s.id);
  };
  for (const s of live) {
    if (done.has(s.id)) continue;
    if (now - s.at >= STORY_MS) file(s);
    else stories[s.id] = s;
  }
  for (const s of Object.values(mirror.stories)) {
    if (liveIds.has(s.id) || done.has(s.id)) continue;
    // gone from the stories file: the user removed it early (drop), or it expired and was swept (file it)
    if (now - s.at >= STORY_MS - 5 * 60 * 1000) file(s);
  }
  return { mirror: { stories, done: [...done] }, filed };
}

// ---------- characters write (J2) ----------

const timeMap = (v) => {
  const out = {};
  if (isObj(v)) for (const [k, t] of Object.entries(v)) if (ID.test(k) && num(t) > 0) out[k] = num(t);
  return out;
};
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

export function readState(fsx, now, tz) {
  const d = readJson(fsx, STATE, null);
  const r = isObj(d) ? d : {};
  const day = localDay(now, tz);
  const counts = {};
  if (r.day === day && isObj(r.counts)) for (const [k, v] of Object.entries(r.counts)) if (ID.test(k) && num(v) > 0) counts[k] = Math.floor(num(v));
  const used = {};
  if (isObj(r.used)) for (const [k, list] of Object.entries(r.used)) if (ID.test(k) && Array.isArray(list)) used[k] = list.filter((x) => typeof x === "string" && ID.test(x)).slice(-30);
  const pending = {};
  if (isObj(r.pending)) {
    for (const [k, v] of Object.entries(r.pending)) {
      if (ID.test(k) && isObj(v) && num(v.at) > 0) pending[k] = { at: num(v.at), entries: (Array.isArray(v.entries) ? v.entries : []).filter((x) => typeof x === "string" && ID.test(x)).slice(0, MATERIAL) };
    }
  }
  const ccounts = {};
  if (r.day === day && isObj(r.ccounts)) for (const [k, v] of Object.entries(r.ccounts)) if (ID.test(k) && num(v) > 0) ccounts[k] = Math.floor(num(v));
  const vcount = r.day === day && num(r.vcount) > 0 ? Math.floor(num(r.vcount)) : 0;
  return { day, counts, used, pending, failedAt: timeMap(r.failedAt), ccounts, cpending: timeMap(r.cpending), cfailedAt: timeMap(r.cfailedAt), vcount, vpending: num(r.vpending), vfailedAt: num(r.vfailedAt) };
}

const writeState = (fsx, s) => fsx.write(STATE, JSON.stringify(s));

/** The diary entries of today the character wrote itself: [{id, text}] (the Life plugin writes the diary; it is only read here). */
function todaysEntries(fsx, id, day) {
  const d = readJson(fsx, "life/diary/" + id + ".json", null);
  const list = isObj(d) && Array.isArray(d.entries) ? d.entries : [];
  return list.filter((e) => isObj(e) && typeof e.id === "string" && ID.test(e.id) && e.day === day && e.by !== "you" && e.kind !== "you" && str(e.text)).map((e) => ({ id: e.id, text: str(e.text) }));
}

/** One post that could be written now: {profile, entries} or null. Rules only: the switch, Life on, a character that is around, under its cap, with unused diary lines of today. */
export function pickWriter(c, rand) {
  const { fsx, settings, state, profiles, now } = c;
  if (!settings.posts || settings.perDay <= 0 || !settings.lifeOn) return null;
  const cands = [];
  for (const p of profiles) {
    if (!p.lifeOn || !["online", "away"].includes(statusAt(p.schedule, new Date(now), settings.tz))) continue;
    if ((state.counts[p.id] || 0) >= settings.perDay) continue;
    if (now - (state.failedAt[p.id] || 0) < FAIL_WAIT_MS || (state.pending[p.id] && now - state.pending[p.id].at < PENDING_MS)) continue;
    const used = state.used[p.id] || [];
    const entries = todaysEntries(fsx, p.id, state.day).filter((e) => !used.includes(e.id)).slice(0, MATERIAL);
    if (entries.length) cands.push({ profile: p, entries });
  }
  return cands.length ? cands[Math.floor(rand() * cands.length)] : null;
}

// The journal has no preset slot of its own: it takes the Forum's, in the modes "post" and "comment". The reply size under a preset that states it
// (Classic keeps its own words), and the lines no preset can leave out: the language and the grounding, and the shape of the answer.
const POST_LENGTH = ["A short post: two or three sentences.", "Two to five sentences, at most 700 characters.", "A longer post: four or five sentences, at most 700 characters."];
const COMMENT_LENGTH = ["One short sentence.", "One or two sentences, at most 280 characters.", "Two sentences, at most 280 characters."];
const POST_RULE = "Write in the language of your description above. Say something true to the diary lines below; do not invent big events or people.";
const COMMENT_RULE = "Write in the language of your description above.";
const OWED_RULE = "The last comment under your post is from someone who answered you: reply to them.";
// Real Unicode emoji only: the app draws them with its own emoji font. Same words as the messenger's.
const EMOJI_WORDS = [
  "Never use emoji.",
  "Use an emoji now and then (in about one message of three), as the character would, written as the emoji character itself.",
  "Use emoji often, one to three in most messages, as the character would, written as the emoji characters themselves, never as :codes:.",
];

/** A journal request's prompt under a preset (`opts.preset` = {preset, picks}, else the built-in Classic), with the lines it left out. */
function journalPrompt(p, opts, vars, lengths, rules) {
  const active = isObj(opts) && isObj(opts.preset) && isObj(opts.preset.preset) ? opts.preset : { preset: PRESET_CLASSIC, picks: {} };
  const v = p.voice;
  const b = {};
  b.self = [p.about ? "Who you are: " + cut(p.about, 800) : "", str(v.text) ? "How you write: " + cut(str(v.text), 400) : ""].filter(Boolean).join("\n");
  b.world = "";
  b.person = "";
  b.inner = innerBlock(p);
  b.length = lengths[lengthWith(p, active)];
  b.emoji = EMOJI_WORDS[[0, 1, 2].includes(v.emoji) ? v.emoji : 1];
  b.formal = "";
  b.never = Array.isArray(v.never) && v.never.length ? "Never write: " + v.never.slice(0, 12).join(", ") + "." : "";
  b.words = Array.isArray(v.words) && v.words.length ? "Words and turns of speech that are yours: " + v.words.slice(0, 8).join(", ") + ". Use one now and then where it fits, never in every message." : "";
  const body = presetCompose(active.preset, { vars: { char: p.name, inner: !!b.inner, adult: p.adult === true, ...vars }, picks: active.picks, blocks: b }).text;
  return [body, ...rules.filter((line) => !body.includes(line))].filter(Boolean);
}

export function postSystem(p, pictures, opts) {
  const lines = journalPrompt(p, opts, { user: "the user", mode: "post" }, POST_LENGTH, [POST_RULE]);
  lines.push('"for" is "friends" when the post is personal, something you would tell only your friends; otherwise "everyone".');
  if (pictures) lines.push('"picture": only now and then, when a photo really belongs with this post, one sentence on what the photo shows (no text in it); otherwise "".');
  lines.push('Answer with JSON only: {"title": "at most 60 characters", "text": "two to five sentences, at most 700 characters", "mood": "one word", "tags": ["up to three short tags"], "for": "everyone"' + (pictures ? ', "picture": ""' : "") + "}");
  return lines.join("\n");
}

export const postUser = (entries) => "Your diary of today:\n" + entries.map((e) => "- " + cut(e.text, 400)).join("\n");

/** The first JSON object in an answer; null when none. */
export function parseJsonReply(text) {
  // a hidden plan (the presets' "Inner plan") is cut like a thinking note
  let s = String(text || "").replace(/<(think(?:ing)?|plan)>[\s\S]*?(?:<\/\1>|$)/gi, "").trim();
  const fence = /```(?:json)?\s*([\s\S]*?)(?:```|$)/i.exec(s);
  if (fence && fence[1].includes("{")) s = fence[1];
  const end = s.lastIndexOf("}");
  for (let start = s.indexOf("{"); start !== -1 && start < end; start = s.indexOf("{", start + 1)) {
    try {
      const v = JSON.parse(s.slice(start, end + 1));
      if (isObj(v)) return v;
    } catch {
      // next brace
    }
  }
  return null;
}

/** Files the model's post ("jp:<profile>"). Returns {post} or {error}. */
export function fileWriterResult(fsx, key, result, now, tz) {
  const m = /^jp:([A-Za-z0-9_-]{1,60})$/.exec(String(key));
  if (!m) return { error: "bad key" };
  const state = readState(fsx, now, tz);
  const pend = state.pending[m[1]];
  delete state.pending[m[1]];
  const fail = (error) => {
    state.failedAt[m[1]] = now;
    writeState(fsx, state);
    return { error };
  };
  if (!readProfile(fsx, m[1])) return fail("the profile is gone");
  const r = isObj(result) ? result : {};
  if (r.error || !str(r.text)) return fail(r.error || "the model returned nothing");
  const j = parseJsonReply(r.text);
  const text = j ? body(j.text, 1200) : body(String(r.text).replace(/<(think(?:ing)?|plan)>[\s\S]*?(?:<\/\1>|$)/gi, ""), 1200);
  if (!text) return fail("the model returned no text");
  const entries = pend ? pend.entries : [];
  const picture = j && readSettings(fsx).pictures ? oneLine(j.picture, 300) : "";
  const post = cleanPost({
    id: "j-d-" + now + "-" + rid(),
    at: now,
    title: j ? j.title : "",
    text,
    mood: j ? j.mood : "",
    place: (cityNow(fsx, m[1], now, tz) || { place: { name: "" } }).place.name,
    tags: j ? j.tags : [],
    // (#453) a personal post is for friends only; a picture it describes waits for the page's picture worker
    visible: j && str(j.for).toLowerCase() === "friends" ? "friends" : "all",
    ...(picture ? { image: { state: "pending", prompt: picture } } : {}),
    from: "diary:" + (entries[0] || "x"),
  });
  if (!post) return fail("the model returned nothing usable");
  const posts = readPosts(fsx, m[1]).concat(post).sort((a, b) => a.at - b.at);
  writePosts(fsx, m[1], posts.slice(-MAX_POSTS));
  state.counts[m[1]] = (state.counts[m[1]] || 0) + 1;
  state.used[m[1]] = [...(state.used[m[1]] || []), ...entries].slice(-30);
  delete state.failedAt[m[1]];
  writeState(fsx, state);
  return { post };
}

// ---------- comments and follows (J3) ----------

const commentsPath = (post) => "journal/comments/" + post + ".json";

export function cleanComment(x) {
  if (!isObj(x) || typeof x.id !== "string" || !ID.test(x.id) || typeof x.by !== "string" || !(x.by === YOU || ID.test(x.by)) || !Number.isFinite(x.at) || x.at <= 0) return null;
  const text = body(x.text, COMMENT_MAX);
  return text ? { id: x.id, by: x.by, at: x.at, text } : null;
}

export function readComments(fsx, post) {
  if (!ID.test(String(post))) return [];
  const d = readJson(fsx, commentsPath(post), null);
  const seen = new Set();
  const out = [];
  for (const x of isObj(d) && Array.isArray(d.comments) ? d.comments : []) {
    const c = cleanComment(x);
    if (c && !seen.has(c.id)) {
      seen.add(c.id);
      out.push(c);
    }
  }
  return out.slice(-COMMENTS_KEEP);
}

const writeComments = (fsx, post, list) => fsx.write(commentsPath(post), JSON.stringify({ comments: list.slice(-COMMENTS_KEEP) }));
const removeComments = (fsx, post) => {
  try {
    fsx.remove(commentsPath(post));
  } catch {
    // nothing to remove
  }
};

export function readFollows(fsx) {
  const d = readJson(fsx, FOLLOWS, null);
  const out = [];
  for (const x of isObj(d) && Array.isArray(d.you) ? d.you : []) if (typeof x === "string" && ID.test(x) && x !== YOU && !RESERVED.includes(x) && !out.includes(x)) out.push(x);
  return out.slice(0, 300);
}
const writeFollows = (fsx, list) => fsx.write(FOLLOWS, JSON.stringify({ you: list }));

/** The id and name of the user's active persona ("" and "" when there is none). */
function youOf(fsx) {
  const y = readJson(fsx, "you.json", null);
  const list = (isObj(y) && Array.isArray(y.personas) ? y.personas : []).filter((x) => isObj(x) && typeof x.id === "string" && ID.test(x.id) && str(x.name));
  const p = list.find((x) => isObj(y) && x.id === y.active) || list[0];
  return p ? { id: p.id, name: oneLine(p.name, 80) } : { id: "", name: "" };
}

/** What `id` holds of the people in its Life list: Map key ("c:<id>" or "u:<persona>") -> {fol, lvl, note}. Read only. */
function peopleOf(fsx, id) {
  const d = readJson(fsx, "life/people/" + id + ".json", null);
  const out = new Map();
  for (const p of isObj(d) && Array.isArray(d.people) ? d.people : []) {
    if (isObj(p) && typeof p.key === "string") out.set(p.key, { fol: p.fol === true, lvl: Math.max(0, LEVELS.indexOf(p.lvl)), feel: num(p.feel), note: oneLine(p.note, 300) });
  }
  return out;
}
/** Next to a friend's (about 1 to 3): a stranger's word under a post is rare. */
const STRANGER_W = 0.3;
/** What the commenter holds of the author, for its prompt: how well they know each other, the feeling, the impression. */
const STANDING = ["You do not really know them: you came across this post.", "You have run into them before.", "You are acquaintances.", "You write to each other now and then.", "You are friends.", "You are close friends.", "They are one of the closest people you have."];
function standing(r) {
  if (!r) return STANDING[0];
  const feel = r.feel >= 7 ? "You are very fond of them." : r.feel >= 3 ? "You get on well." : r.feel <= -3 ? "You do not get on with them, and it may show." : "";
  return [STANDING[r.lvl] || STANDING[0], feel, r.note].filter(Boolean).join(" ");
}
const closeTo = (r) => !!r && (r.fol || r.lvl >= CLOSE_FROM);

/**
 * May the character `viewer` read `post` of `owner` (a profile id, or "you")? "all": yes. "me": only the owner. "friends": the owner, and
 * a friend: of the user, a character the user follows that follows the persona back; between two characters, each follows the other.
 * `ctx` = {follows, you, peopleFor}. The only rule of who reads what: anything that would show a post to a character asks it.
 */
export function canRead(ctx, viewer, owner, post) {
  if (post.visible === "all") return true;
  if (viewer === owner) return true;
  if (post.visible !== "friends") return false;
  const { follows, you, peopleFor } = ctx;
  if (owner === YOU) return follows.includes(viewer) && !!you.id && (peopleFor(viewer).get("u:" + you.id) || {}).fol === true;
  return (peopleFor(viewer).get("c:" + owner) || {}).fol === true && (peopleFor(owner).get("c:" + viewer) || {}).fol === true;
}

/** The context `canRead` needs, with the people lists read once each. */
function readCtx(fsx) {
  const people = new Map();
  return {
    follows: readFollows(fsx),
    you: youOf(fsx),
    peopleFor: (id) => {
      if (!people.has(id)) people.set(id, peopleOf(fsx, id));
      return people.get(id);
    },
  };
}

/** The characters that are friends of the user now. */
export function friendsOfUser(fsx) {
  const ctx = readCtx(fsx);
  return ctx.follows.filter((id) => canRead(ctx, id, YOU, { visible: "friends" })).map((id) => readProfile(fsx, id)).filter(Boolean).map((p) => ({ id: p.id, name: p.name, hue: p.hue, picture: p.picture }));
}

/**
 * One comment that could be written now: {profile, owner, post, comments, owed, note} or null. Rules only: the switch, Life on, a character
 * that is around, under its daily cap, a post of the last 3 days that it may read (`canRead`), not yet commented by it, under four comments by
 * characters, by someone it follows or is close to (the user's posts weigh more). Now and then a stranger speaks up under a post for everyone: that is how people get to know each other. `owed`: the user commented under a post of this very
 * character and nobody answered since: it comes first. `only: "owed"` looks for those alone (they ignore the chance).
 */
export function pickCommenter(c, rand, only) {
  const { fsx, settings, state, profiles, now } = c;
  if (!settings.comments || settings.commentsPerDay <= 0 || !settings.lifeOn) return null;
  const awake = profiles.filter((p) => p.lifeOn && ["online", "away"].includes(statusAt(p.schedule, new Date(now), settings.tz)) && (state.ccounts[p.id] || 0) < settings.commentsPerDay && now - (state.cfailedAt[p.id] || 0) >= FAIL_WAIT_MS && !(state.cpending[p.id] && now - state.cpending[p.id] < PENDING_MS));
  if (!awake.length) return null;
  const you = youOf(fsx);
  const ctx = readCtx(fsx);
  const peopleFor = ctx.peopleFor;
  const byId = new Map(profiles.map((p) => [p.id, p]));
  const cands = [];
  const strangers = [];
  for (const owner of [YOU, ...ownerIds(fsx).filter((x) => x !== YOU)]) {
    if (owner !== YOU && !byId.has(owner)) continue;
    for (const post of readPosts(fsx, owner)) {
      if (post.visible === "me" || now - post.at > FRESH_MS) continue;
      const comments = readComments(fsx, post.id);
      const aiCount = comments.filter((m) => m.by !== YOU).length;
      const last = comments[comments.length - 1];
      for (const p of awake) {
        if (p.id === owner) {
          if (last && last.by === YOU) cands.push({ profile: p, owner, post, comments, owed: true, w: 6, note: "" });
          continue;
        }
        if (only === "owed" || aiCount >= AI_PER_POST || comments.some((m) => m.by === p.id) || !canRead(ctx, p.id, owner, post)) continue;
        const rel = peopleFor(p.id).get(owner === YOU ? "u:" + you.id : "c:" + owner);
        if (!closeTo(rel)) {
          // somebody it has fallen out with is no stranger
          if (post.visible === "all" && !(rel && rel.feel <= -3)) strangers.push({ profile: p, owner, post, comments, owed: false, w: STRANGER_W * growthReach(p), note: standing(rel) });
          continue;
        }
        cands.push({ profile: p, owner, post, comments, owed: false, w: (rel.fol ? 1.5 : 0) + (rel.lvl >= CLOSE_FROM ? 1 : 0) + rel.lvl * 0.2 + (owner === YOU ? 2 : 0), note: standing(rel) });
      }
    }
  }
  // with no friend's post around a stranger still speaks up only now and then
  if (strangers.length && rand() < STRANGER_W) cands.push(...strangers);
  if (!cands.length) return null;
  const owed = cands.filter((x) => x.owed);
  const pool = owed.length ? owed : cands;
  let r = rand() * pool.reduce((s, x) => s + x.w, 0);
  for (const x of pool) {
    r -= x.w;
    if (r < 0) return x;
  }
  return pool[pool.length - 1];
}

export function commentSystem(p, ownerName, owed, opts) {
  return journalPrompt(p, opts, { user: ownerName, owner: ownerName, owed: !!owed, mode: "comment" }, COMMENT_LENGTH, owed ? [COMMENT_RULE, OWED_RULE] : [COMMENT_RULE]).join("\n");
}

/** The post and the talk under it, quoted as data (no angle brackets). `names`: Map id -> name; "you" is the user's persona. */
export function commentUser(post, ownerName, comments, names, note) {
  const lines = ["Post by " + ownerName + (post.title ? ' titled "' + cut(post.title, 120) + '"' : "") + ":", cut(post.text, 800)];
  if (comments.length) {
    lines.push("", "Comments so far:");
    for (const m of comments.slice(-6)) lines.push("- " + (names.get(m.by) || "Someone") + ": " + cut(m.text.replace(/\s+/g, " "), 280));
  }
  if (note) lines.push("", "What you remember of " + ownerName + ": " + cut(note, 420));
  return lines.join("\n");
}

/** Files the model's comment ("jc:<commenter>:<owner>:<post>"). Returns {comment} or {error}. */
export function fileCommentResult(fsx, key, result, now, tz) {
  const m = /^jc:([A-Za-z0-9_-]{1,60}):([A-Za-z0-9_-]{1,60}):([A-Za-z0-9_-]{1,60})$/.exec(String(key));
  if (!m) return { error: "bad key" };
  const [, by, owner, postId] = m;
  const state = readState(fsx, now, tz);
  delete state.cpending[by];
  const fail = (error) => {
    state.cfailedAt[by] = now;
    writeState(fsx, state);
    return { error };
  };
  const profile = readProfile(fsx, by);
  if (!profile) return fail("the profile is gone");
  const post = readPosts(fsx, owner).find((p) => p.id === postId);
  if (!post || !canRead(readCtx(fsx), by, owner, post)) return fail("the post is gone");
  const r = isObj(result) ? result : {};
  if (r.error || !str(r.text)) return fail(r.error || "the model returned nothing");
  // a stray quotation mark around the answer, or the commenter's own name as a label, is not part of the comment
  const bare = String(r.text).replace(/<(think(?:ing)?|plan)>[\s\S]*?(?:<\/\1>|$)/gi, "").trim().replace(/^["“”]+|["“”]+$/g, "");
  const text = body(bare.startsWith(profile.name + ":") ? bare.slice(profile.name.length + 1) : bare, AI_COMMENT_MAX);
  if (!text) return fail("the model returned no text");
  const list = readComments(fsx, postId);
  list.push({ id: "c-" + now + "-" + rid(), by, at: now, text });
  writeComments(fsx, postId, list);
  state.ccounts[by] = (state.ccounts[by] || 0) + 1;
  delete state.cfailedAt[by];
  writeState(fsx, state);
  return { comment: list[list.length - 1] };
}

// ---------- what is new for the user, the place of a post, the author's view (#453) ----------

const readSeen = (fsx) => {
  const d = readJson(fsx, SEEN, null);
  return isObj(d) && num(d.at) > 0 ? num(d.at) : 0;
};

/** New comments by characters under one post that concern the user: under the user's own post, or after the user commented there. */
export function freshFor(list, owner, seenAt) {
  const mine = owner === YOU;
  const firstMine = list.findIndex((m) => m.by === YOU);
  if (!mine && firstMine < 0) return 0;
  return list.filter((m, i) => m.by !== YOU && m.at > seenAt && (mine || i > firstMine)).length;
}

/** How many such comments the user has not seen, over the posts of the last 30 days. */
export function unreadCount(fsx, now) {
  const seenAt = readSeen(fsx);
  let n = 0;
  for (const o of [YOU, ...ownerIds(fsx).filter((x) => x !== YOU)]) {
    for (const p of readPosts(fsx, o)) if (now - p.at < 30 * 24 * 3600 * 1000) n += freshFor(readComments(fsx, p.id), o, seenAt);
  }
  return n;
}

/** `b.place` (a place id of the town, "" for none) as the place name of a post; absent keeps what `f` has. */
function withPlace(fsx, b, f) {
  if (!("place" in b)) return f;
  const out = { ...f };
  delete out.place;
  const id = String(b.place || "");
  if (!ID.test(id)) return out;
  const town = readJson(fsx, "city/places.json", null);
  const place = isObj(town) && Array.isArray(town.places) ? town.places.find((x) => isObj(x) && x.id === id) : null;
  const name = place ? oneLine(place.name, 60) : "";
  return name ? { ...out, place: name } : out;
}

export function readViews(fsx) {
  const d = readJson(fsx, VIEWS, null);
  const out = {};
  if (!isObj(d)) return out;
  for (const [owner, list] of Object.entries(d)) {
    if (!ID.test(owner) || !isObj(list)) continue;
    out[owner] = {};
    for (const [k, v] of Object.entries(list)) if ((k === YOU || ID.test(k)) && isObj(v) && str(v.text)) out[owner][k] = { text: oneLine(v.text, VIEW_MAX), at: num(v.at) };
  }
  return out;
}

/**
 * One author's view to word now: {profile, by, name, said} or null. Rules only: the comments switch, under the day's cap, nothing asked in the
 * last minutes, a character author with Life on, a commenter (a character, or the user) under its posts of the last 3 days that Life holds no
 * note on and that has no worded view yet.
 */
export function pickView(c) {
  const { fsx, settings, state, profiles, now } = c;
  if (!settings.comments || !settings.lifeOn || state.vcount >= VIEWS_PER_DAY) return null;
  if (now - state.vpending < PENDING_MS || now - state.vfailedAt < FAIL_WAIT_MS) return null;
  const views = readViews(fsx);
  const you = youOf(fsx);
  const names = new Map(profiles.map((p) => [p.id, p.name]));
  for (const p of profiles) {
    if (!p.lifeOn) continue;
    const people = peopleOf(fsx, p.id);
    const said = new Map();
    for (const post of readPosts(fsx, p.id)) {
      if (now - post.at > FRESH_MS) continue;
      for (const m of readComments(fsx, post.id)) if (m.by !== p.id) said.set(m.by, [...(said.get(m.by) || []), m.text]);
    }
    for (const [by, texts] of said) {
      if ((views[p.id] || {})[by]) continue;
      const rel = people.get(by === YOU ? "u:" + you.id : "c:" + by);
      if (rel && rel.note) continue;
      const name = by === YOU ? you.name || "the user" : names.get(by);
      if (!name) continue;
      return { profile: p, by, name, said: texts.slice(-3) };
    }
  }
  return null;
}

export function viewSystem(p) {
  const lines = ["You are " + p.name + ", a character. People commented under your journal posts; you think about one of them."];
  if (p.about) lines.push("Who you are: " + cut(p.about, 600));
  lines.push("Write in the language of your description above. One sentence, at most 160 characters, in the first person: what you make of this person from what they wrote. Plain text only.");
  return lines.join("\n");
}

export const viewUser = (name, said) => "What " + name + " wrote under your posts:\n" + said.map((x) => "- " + cut(x.replace(/\s+/g, " "), 280)).join("\n");

/** Files a worded view ("jv:<owner>:<commenter>"). Returns {view} or {error}. */
export function fileViewResult(fsx, key, result, now, tz) {
  const m = /^jv:([A-Za-z0-9_-]{1,60}):([A-Za-z0-9_-]{1,60})$/.exec(String(key));
  if (!m) return { error: "bad key" };
  const state = readState(fsx, now, tz);
  state.vpending = 0;
  const r = isObj(result) ? result : {};
  const text = r.error ? "" : oneLine(String(r.text || "").replace(/<think(?:ing)?>[\s\S]*?(?:<\/think(?:ing)?>|$)/gi, "").replace(/^["“”]+|["“”]+$/g, ""), VIEW_MAX);
  if (!text || !readProfile(fsx, m[1])) {
    state.vfailedAt = now;
    writeState(fsx, state);
    return { error: r.error || "the model returned nothing" };
  }
  const views = readViews(fsx);
  views[m[1]] = { ...(views[m[1]] || {}), [m[2]]: { text, at: now } };
  fsx.write(VIEWS, JSON.stringify(views));
  state.vcount += 1;
  writeState(fsx, state);
  return { view: text };
}

// ---------- views ----------

const view = (owner, who, p) => ({
  id: p.id,
  owner,
  by: who.name,
  hue: who.hue,
  picture: who.picture,
  at: p.at,
  title: p.title,
  text: p.text,
  ...(p.image ? { image: p.image } : {}),
  ...(p.mood ? { mood: p.mood } : {}),
  ...(p.place ? { place: p.place } : {}),
  tags: p.tags,
  visible: p.visible,
  fromStory: p.from.startsWith("story:"),
  mine: owner === YOU,
});

const YOU_WHO = { name: "", hue: 200, picture: "" };

// ---------- routes ----------

function fieldsOf(b, base) {
  const out = { ...base };
  if ("title" in b) out.title = oneLine(b.title, TITLE_MAX);
  if ("text" in b) out.text = body(b.text, TEXT_MAX);
  if ("mood" in b) out.mood = oneLine(b.mood, MOOD_MAX);
  if ("tags" in b) out.tags = cleanTags(b.tags);
  if ("visible" in b && VISIBLE.includes(b.visible)) out.visible = b.visible;
  if (!out.mood) delete out.mood;
  return out;
}

export function handleRoute(req, host) {
  const path = String((req && req.path) || "").split("?")[0];
  if (path !== "/journal" && !path.startsWith("/journal/")) return null;
  const fsx = host.fs;
  const now = Date.now();
  const b = isObj(req.body) ? req.body : {};
  const q = isObj(req.query) ? req.query : {};
  const settings = readSettings(fsx);

  if (path === "/journal/feed" && req.method === "GET") {
    const owner = typeof q.owner === "string" ? q.owner : "";
    const before = Number(q.before);
    const follows = readFollows(fsx);
    const owners = owner ? (ID.test(owner) ? [owner] : []) : q.follow === "1" ? follows : [YOU, ...ownerIds(fsx).filter((x) => x !== YOU)];
    const all = [];
    for (const o of owners) {
      const who = o === YOU ? YOU_WHO : readProfile(fsx, o);
      if (!who) continue;
      for (const p of readPosts(fsx, o)) all.push(view(o, who, p));
    }
    const sorted = all.filter((p) => !(before > 0) || p.at < before).sort((a, c) => c.at - a.at || (a.id < c.id ? 1 : -1));
    const seenAt = readSeen(fsx);
    const page = sorted.slice(0, PAGE).map((p) => {
      const list = readComments(fsx, p.id);
      const fresh = freshFor(list, p.owner, seenAt);
      return { ...p, comments: list.length, following: follows.includes(p.owner), ...(fresh ? { fresh } : {}) };
    });
    return ok({ on: settings.keep, posts: page, more: sorted.length > PAGE });
  }

  if (path === "/journal/post" && req.method === "POST") {
    const f = fieldsOf(b, { tags: [], visible: "all" });
    if (!f.text && !f.title) return ok({ error: "write something first" }, 400);
    const posts = readPosts(fsx, YOU);
    if (posts.length >= MAX_POSTS) return ok({ error: "the journal is full: remove an old post first" }, 409);
    const p = cleanPost({ ...withPlace(fsx, b, f), id: "j-" + now + "-" + rid(), at: now, from: "you" });
    if (!p) return ok({ error: "write something first" }, 400);
    posts.push(p);
    writePosts(fsx, YOU, posts);
    return ok({ post: view(YOU, YOU_WHO, p) });
  }

  if (path === "/journal/edit" && req.method === "POST") {
    const id = String(b.id || "");
    const posts = readPosts(fsx, YOU);
    const i = posts.findIndex((p) => p.id === id);
    if (i < 0) return ok({ error: "no such post" }, 404);
    const p = cleanPost(withPlace(fsx, b, fieldsOf(b, posts[i])));
    if (!p) return ok({ error: "a post needs some text or a title" }, 400);
    posts[i] = p;
    writePosts(fsx, YOU, posts);
    return ok({ post: view(YOU, YOU_WHO, p) });
  }

  if (path === "/journal/remove" && req.method === "POST") {
    const id = String(b.id || "");
    const owner = typeof b.owner === "string" && ID.test(b.owner) ? b.owner : "";
    for (const o of owner ? [owner] : ownerIds(fsx)) {
      const posts = readPosts(fsx, o);
      const gone = posts.find((p) => p.id === id);
      if (!gone) continue;
      writePosts(fsx, o, posts.filter((p) => p.id !== id));
      removeComments(fsx, id);
      if (gone.from.startsWith("story:")) {
        const m = readMirror(fsx);
        if (!m.done.includes(gone.from.slice(6))) writeMirror(fsx, { stories: m.stories, done: [...m.done, gone.from.slice(6)] });
      }
      return ok({ ok: true });
    }
    return ok({ error: "no such post" }, 404);
  }

  if (path === "/journal/images" && req.method === "GET") {
    const items = [];
    for (const o of ownerIds(fsx)) {
      const who = readProfile(fsx, o);
      if (!who) continue;
      for (const p of readPosts(fsx, o)) if (p.image && p.image.state === "pending") items.push({ id: p.id, owner: o, at: p.at, prompt: p.image.prompt, model: who.imageModel || settings.imageModel });
    }
    return ok({ items: items.sort((a, c) => a.at - c.at).slice(0, 5).map(({ at: _at, ...rest }) => rest) });
  }

  if (path === "/journal/image" && req.method === "POST") {
    const owner = String(b.owner || "");
    if (!ID.test(owner)) return ok({ error: "no such picture" }, 404);
    const posts = readPosts(fsx, owner);
    const p = posts.find((x) => x.id === String(b.id || ""));
    if (!p || !p.image || p.image.state !== "pending") return ok({ error: "no such picture" }, 404);
    p.image = typeof b.url === "string" && ASSET.test(b.url) ? { state: "ready", url: b.url, gen: true } : { state: "failed", prompt: p.image.prompt, gen: true };
    writePosts(fsx, owner, posts);
    return ok({ ok: true, state: p.image.state });
  }

  if (path === "/journal/comments" && req.method === "GET") {
    const owner = typeof q.owner === "string" ? q.owner : "";
    const postId = typeof q.post === "string" ? q.post : "";
    const post = ID.test(owner) && ID.test(postId) ? readPosts(fsx, owner).find((p) => p.id === postId) : null;
    if (!post) return ok({ error: "no such post" }, 404);
    const you = youOf(fsx);
    const ownerPeople = owner === YOU ? null : peopleOf(fsx, owner);
    // (#453) when Life holds no note on the commenter, the view a model worded once (journal/views.json)
    const worded = owner === YOU ? {} : readViews(fsx)[owner] || {};
    const comments = [];
    for (const m of readComments(fsx, postId)) {
      if (m.by === YOU) {
        const opinion = ownerPeople && you.id ? ownerPeople.get("u:" + you.id) : null;
        const seen = opinion && opinion.note ? opinion.note : (worded[YOU] || {}).text;
        comments.push({ id: m.id, by: YOU, name: you.name, hue: 210, picture: "", at: m.at, text: m.text, mine: true, ...(seen ? { view: seen } : {}) });
        continue;
      }
      const p = readProfile(fsx, m.by);
      if (!p) continue;
      const opinion = ownerPeople && m.by !== owner ? ownerPeople.get("c:" + m.by) : null;
      const seen = m.by === owner ? "" : opinion && opinion.note ? opinion.note : (worded[m.by] || {}).text;
      comments.push({ id: m.id, by: m.by, name: p.name, hue: p.hue, picture: p.picture, at: m.at, text: m.text, mine: false, ...(seen ? { view: seen } : {}) });
    }
    return ok({ comments });
  }

  if (path === "/journal/comment" && req.method === "POST") {
    const owner = String(b.owner || "");
    const postId = String(b.post || "");
    const post = ID.test(owner) && ID.test(postId) ? readPosts(fsx, owner).find((p) => p.id === postId) : null;
    if (!post) return ok({ error: "no such post" }, 404);
    if (post.visible === "me" && owner !== YOU) return ok({ error: "no such post" }, 404);
    const text = body(b.text, COMMENT_MAX);
    if (!text) return ok({ error: "write something first" }, 400);
    const list = readComments(fsx, postId);
    if (list.length >= COMMENTS_KEEP) return ok({ error: "this post has too many comments" }, 409);
    const c = { id: "c-" + now + "-" + rid(), by: YOU, at: now, text };
    list.push(c);
    writeComments(fsx, postId, list);
    return ok({ comment: { ...c, name: youOf(fsx).name, hue: 210, picture: "", mine: true } });
  }

  if (path === "/journal/comment/remove" && req.method === "POST") {
    const postId = String(b.post || "");
    if (!ID.test(postId)) return ok({ error: "no such comment" }, 404);
    const list = readComments(fsx, postId);
    const id = String(b.id || "");
    if (!list.some((m) => m.id === id)) return ok({ error: "no such comment" }, 404);
    writeComments(fsx, postId, list.filter((m) => m.id !== id));
    return ok({ ok: true });
  }

  if (path === "/journal/visible" && req.method === "POST") {
    const owner = String(b.owner || "");
    if (!(owner === YOU || ID.test(owner)) || !VISIBLE.includes(b.visible)) return ok({ error: "no such post" }, 404);
    const posts = readPosts(fsx, owner);
    const p = posts.find((x) => x.id === String(b.id || ""));
    if (!p) return ok({ error: "no such post" }, 404);
    p.visible = b.visible;
    writePosts(fsx, owner, posts);
    return ok({ ok: true, visible: p.visible });
  }

  if (path === "/journal/unread" && req.method === "GET") return ok({ unread: unreadCount(fsx, now) });

  if (path === "/journal/seen" && req.method === "POST") {
    fsx.write(SEEN, JSON.stringify({ at: now }));
    return ok({ ok: true });
  }

  if (path === "/journal/friends" && req.method === "GET") return ok({ friends: friendsOfUser(fsx) });

  if (path === "/journal/follow" && req.method === "POST") {
    const id = String(b.id || "");
    if (!ID.test(id) || id === YOU || !readProfile(fsx, id)) return ok({ error: "no such character" }, 404);
    const list = readFollows(fsx).filter((x) => x !== id);
    if (b.on !== false) list.push(id);
    writeFollows(fsx, list);
    return ok({ ok: true, following: b.on !== false });
  }

  return ok({ error: "not found" }, 404);
}

// ---------- onTick ----------

/** One tick: copy the live stories, file the ones that ran out, and clear the journals of characters that are gone. */
export function onTick(_ctx, host) {
  const fsx = host && host.fs ? host.fs : null;
  if (!fsx) return;
  const now = Date.now();
  const settings = readSettings(fsx);
  const { keep } = settings;
  const before = readMirror(fsx);
  const { mirror, filed } = mirrorPass(before, keep ? readStories(fsx) : [], now, keep);
  for (const [owner, list] of Object.entries(filed)) {
    if (!readProfile(fsx, owner)) continue;
    const posts = readPosts(fsx, owner).concat(list).sort((a, c) => a.at - c.at);
    writePosts(fsx, owner, posts.slice(-MAX_POSTS));
  }
  if (JSON.stringify(mirror) !== JSON.stringify(before)) writeMirror(fsx, mirror);
  // a deleted character takes its journal with it (an empty profiles folder may be a failed read: then nothing is cleared)
  const ids = profileIds(fsx);
  if (ids.length) for (const o of ownerIds(fsx)) if (o !== YOU && !ids.includes(o)) fsx.remove(ownerPath(o));
  writeNow(fsx, host, settings, now);
}

/** J2 and J3: file what the model wrote (posts and comments), else ask for one thing: an owed reply first, then, by chance, a comment or a post. */
function writeNow(fsx, host, settings, now) {
  if (!host.llm) return;
  const results = host.llm.results || {};
  const keys = Object.keys(results).filter((k) => k.startsWith("jp:") || k.startsWith("jc:") || k.startsWith("jv:"));
  if (keys.length) {
    for (const k of keys) {
      if (k.startsWith("jp:")) fileWriterResult(fsx, k, results[k], now, settings.tz);
      else if (k.startsWith("jv:")) fileViewResult(fsx, k, results[k], now, settings.tz);
      else fileCommentResult(fsx, k, results[k], now, settings.tz);
    }
    return;
  }
  if (!settings.posts && !settings.comments) return;
  const state = readState(fsx, now, settings.tz);
  const profiles = profileIds(fsx).map((id) => readProfile(fsx, id)).filter(Boolean);
  const c = { fsx, settings, state, profiles, now };
  const askComment = (pick) => {
    state.cpending[pick.profile.id] = now;
    writeState(fsx, state);
    const ownerName = pick.owner === YOU ? youOf(fsx).name || "the user" : (profiles.find((p) => p.id === pick.owner) || { name: "someone" }).name;
    const names = new Map(profiles.map((p) => [p.id, p.name]));
    names.set(YOU, youOf(fsx).name || "The user");
    const model = pick.profile.model || settings.model;
    const preset = presetActive(fsx, "forum", PRESET_CLASSIC);
    host.llm.request("jc:" + pick.profile.id + ":" + pick.owner + ":" + pick.post.id, {
      ...(model ? { model } : {}),
      systemPrompt: commentSystem(pick.profile, ownerName, pick.owed, { preset }),
      messages: [{ role: "user", content: commentUser(pick.post, ownerName, pick.comments, names, pick.note) }],
      presetParams: { temperature: 0.9, max_tokens: roomy(160 + planRoom(preset)) },
    });
  };
  const askPost = (pick) => {
    state.pending[pick.profile.id] = { at: now, entries: pick.entries.map((e) => e.id) };
    writeState(fsx, state);
    const model = pick.profile.model || settings.model;
    const preset = presetActive(fsx, "forum", PRESET_CLASSIC);
    host.llm.request("jp:" + pick.profile.id, {
      ...(model ? { model } : {}),
      systemPrompt: postSystem(pick.profile, settings.pictures, { preset }),
      messages: [{ role: "user", content: postUser(pick.entries) }],
      presetParams: { temperature: 0.9, max_tokens: roomy(400 + planRoom(preset)) },
    });
  };
  // someone answered a character under its own post: it replies, whatever the chance
  const owed = pickCommenter(c, Math.random, "owed");
  if (owed) return askComment(owed);
  // (#453) an author who has no view of a commenter words one, once (capped a day)
  const v = pickView(c);
  if (v) {
    state.vpending = now;
    writeState(fsx, state);
    const model = v.profile.model || settings.model;
    host.llm.request("jv:" + v.profile.id + ":" + v.by, {
      ...(model ? { model } : {}),
      systemPrompt: viewSystem(v.profile),
      messages: [{ role: "user", content: viewUser(v.name, v.said) }],
      presetParams: { temperature: 0.7, max_tokens: roomy(120) },
    });
    return;
  }
  if (Math.random() >= CHANCE) return;
  const tries = Math.random() < 0.5 ? ["comment", "post"] : ["post", "comment"];
  for (const t of tries) {
    const pick = t === "comment" ? pickCommenter(c, Math.random) : pickWriter(c, Math.random);
    if (!pick) continue;
    return t === "comment" ? askComment(pick) : askPost(pick);
  }
}

// <city-shared>
/** Where character `id` is now, from the city's file (read only): {place: {id, name}, here: [profile ids]}, or null (at home, no city, a file of another band). Identical in every plugin that reads it: test/city-readers.test.ts pins the copies. */
function cityNow(fsx, id, now, tz) {
  try {
    const band = bandNow(now, tz).id;
    const d = JSON.parse(fsx.read("city/now.json"));
    if (!d || typeof d !== "object" || d.id !== band || !d.where || typeof d.where !== "object") return null;
    const ok = (s) => typeof s === "string" && /^[A-Za-z0-9_-]{1,60}$/.test(s);
    const at = d.where[id];
    if (!ok(at) || at === "home") return null;
    const town = JSON.parse(fsx.read("city/places.json"));
    const place = town && Array.isArray(town.places) ? town.places.find((p) => p && p.id === at) : null;
    if (!place || typeof place.name !== "string") return null;
    const name = place.name.replace(/<[^>]*>/g, " ").replace(/[<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
    if (!name) return null;
    return { place: { id: at, name }, here: Object.keys(d.where).filter((k) => k !== id && d.where[k] === at && ok(k)) };
  } catch {
    return null;
  }
}
// </city-shared>
