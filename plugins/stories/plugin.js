/**
 * Social stories (issue #358): a character now and then posts a story, a short line (and a picture, when pictures are on) that
 * disappears after 24 hours. It is made from the character's own diary of today (the Life plugin writes it, only read here), so it
 * says something true about the day; the picture goes through the same worker as the pictures in messages and posts: a plugin can
 * only write text, so the story is filed with a `pending` image and the Social page draws it (src/pictures/worker.ts).
 *
 * Data: stories/items.json {day, counts: {profileId: n today}, stories: [{id, by, name, hue, picture?, place?, at, text, image?}] (`place` is the name of where the character was when it posted, from the city's file),
 * seen: [ids], used: {profileId: [diary entry ids]}, pending: {profileId: at}, failedAt: {profileId: at}}.
 * Settings (settings.json `community`): stories (switch, off by default), storiesPerDay per character; `images.on` decides
 * whether a story has a picture (without it, one model-free text story from the diary line).
 *
 * Routes (relative to /v1/apps/social):
 *   GET  /stories                  {stories: [{id, by, name, hue, picture, at, until, text, image?, seen}], on}: the live ones, newest first
 *   POST /stories/seen {id}        the user saw it
 *   POST /stories/remove {id}      the user removes it
 *   GET  /stories/images           the pictures nobody has drawn yet: {items: [{id, prompt, model}]}
 *   POST /stories/image {id, url? | error?}   the page files a drawn picture (or says it failed)
 *
 * Permissions: routes, fs, llm, schedule.
 */

// The least output any model call asks for (#556). A model that thinks although the app asks it not to spends this limit before
// its first word, and at the few hundred tokens an answer needs it answered nothing. It is a ceiling, not a length: the length is
// asked for in the prompt, and a model that does not think stops where it did. The same block is in every plugin that calls a model.
const OUTPUT_FLOOR = 4000;
const roomy = (answer) => Math.max(answer, OUTPUT_FLOOR);

const ID = /^[A-Za-z0-9_-]{1,60}$/;
const STATUSES = ["online", "away", "dnd", "na", "off"];
const STORY_MS = 24 * 3600 * 1000;
const CHANCE = 0.1;
const MAX_LIVE = 24;
const FAIL_WAIT_MS = 30 * 60 * 1000;
const PENDING_MS = 10 * 60 * 1000;
const CAPTION_MAX = 140;
const FILE = "stories/items.json";

const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v) => (typeof v === "string" ? v.trim() : "");
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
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
const ASSET = /^\/v1\/assets\/[A-Za-z0-9_-]{1,80}$/;

// ---------- time (copies of the forum's) ----------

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

// ---------- settings, profiles, diary ----------

export function readSettings(fsx) {
  const r = readJson(fsx, "settings.json", null);
  const raw = isObj(r) ? r : {};
  const c = isObj(raw.community) ? raw.community : {};
  const im = isObj(raw.images) ? raw.images : {};
  const l = isObj(raw.life) ? raw.life : {};
  const m = isObj(raw.models) ? raw.models : {};
  return {
    on: c.stories === true,
    perDay: Number.isInteger(c.storiesPerDay) && c.storiesPerDay >= 0 && c.storiesPerDay <= 10 ? c.storiesPerDay : 1,
    pictures: im.on === true,
    lifeOn: l.on !== false,
    model: modelRef(m.forum),
    imageModel: modelRef(m.image),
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
  if (!ID.test(String(id))) return null;
  const p = grownProfile(fsx, id, readJson(fsx, "profiles/" + id + ".json", null));
  if (!isObj(p) || !str(p.name) || p.source === "persona") return null;
  return {
    id: String(id),
    name: str(p.name),
    hue: Number.isFinite(p.hue) ? p.hue : 200,
    about: str(p.about),
    voice: isObj(p.voice) ? p.voice : {},
    picture: typeof p.picture === "string" && ASSET.test(p.picture) ? p.picture : "",
    schedule: p.schedule,
    lifeOn: !isObj(p.life) || p.life.on !== false,
    model: modelRef(p.model),
    imageModel: modelRef(p.imageModel),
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

/** The diary entries of today the character wrote itself: [{id, text}]. */
function todaysEntries(fsx, id, day) {
  const d = readJson(fsx, "life/diary/" + id + ".json", null);
  const list = isObj(d) && Array.isArray(d.entries) ? d.entries : [];
  return list.filter((e) => isObj(e) && typeof e.id === "string" && ID.test(e.id) && e.day === day && e.by !== "you" && e.kind !== "you" && str(e.text)).map((e) => ({ id: e.id, text: str(e.text) }));
}

// ---------- the file ----------

export function cleanImage(raw) {
  if (!isObj(raw)) return null;
  if (raw.state === "ready" && typeof raw.url === "string" && ASSET.test(raw.url)) return { state: "ready", url: raw.url, ...(str(raw.alt) ? { alt: oneLine(raw.alt, 200) } : {}), gen: true };
  if ((raw.state === "pending" || raw.state === "failed") && str(raw.prompt)) return { state: raw.state, prompt: oneLine(raw.prompt, 400), gen: true };
  return null;
}

function cleanStory(x) {
  if (!isObj(x) || typeof x.id !== "string" || !ID.test(x.id) || typeof x.by !== "string" || !ID.test(x.by) || !Number.isFinite(x.at) || !str(x.text)) return null;
  const image = cleanImage(x.image);
  return { id: x.id, by: x.by, name: oneLine(x.name, 80), hue: Number.isFinite(x.hue) ? x.hue : 200, ...(typeof x.picture === "string" && ASSET.test(x.picture) ? { picture: x.picture } : {}), ...(str(x.place) ? { place: oneLine(x.place, 60) } : {}), at: x.at, text: oneLine(x.text, CAPTION_MAX), ...(image ? { image } : {}) };
}

const idMap = (v, cap) => {
  const out = {};
  if (isObj(v)) for (const [k, list] of Object.entries(v)) if (ID.test(k) && Array.isArray(list)) out[k] = list.filter((x) => typeof x === "string" && ID.test(x)).slice(-cap);
  return out;
};
const timeMap = (v) => {
  const out = {};
  if (isObj(v)) for (const [k, t] of Object.entries(v)) if (ID.test(k) && num(t) > 0) out[k] = num(t);
  return out;
};

export function readFile(fsx, now, tz) {
  const d = readJson(fsx, FILE, null);
  const r = isObj(d) ? d : {};
  const day = localDay(now, tz);
  const same = r.day === day;
  const counts = {};
  if (same && isObj(r.counts)) for (const [k, v] of Object.entries(r.counts)) if (ID.test(k) && num(v) > 0) counts[k] = Math.floor(num(v));
  return {
    day,
    counts,
    stories: (Array.isArray(r.stories) ? r.stories : []).map(cleanStory).filter((s) => s && now - s.at < STORY_MS),
    seen: (Array.isArray(r.seen) ? r.seen : []).filter((x) => typeof x === "string" && ID.test(x)).slice(-200),
    used: idMap(r.used, 30),
    pending: timeMap(r.pending),
    failedAt: timeMap(r.failedAt),
  };
}

const writeFile = (fsx, f) => fsx.write(FILE, JSON.stringify(f));

// ---------- choosing and wording ----------

/** One story that could be made now: {profile, entry} or null. Rules only: the switch, a character that is around, under its daily cap, with a diary line of today it has not used. */
export function pickStory(c, rand) {
  const { fsx, settings, file, profiles, now } = c;
  if (!settings.on || settings.perDay <= 0 || !settings.lifeOn || file.stories.length >= MAX_LIVE) return null;
  const cands = [];
  for (const p of profiles) {
    if (!p.lifeOn || !["online", "away"].includes(statusAt(p.schedule, new Date(now), settings.tz))) continue;
    if ((file.counts[p.id] || 0) >= settings.perDay) continue;
    if (now - (file.failedAt[p.id] || 0) < FAIL_WAIT_MS || now - (file.pending[p.id] || 0) < PENDING_MS) continue;
    const used = file.used[p.id] || [];
    for (const e of todaysEntries(fsx, p.id, file.day)) if (!used.includes(e.id)) cands.push({ profile: p, entry: e });
  }
  return cands.length ? cands[Math.floor(rand() * cands.length)] : null;
}

// Stories have no preset slot of their own: they take the Forum's, in the mode "story". The line no preset can leave out, and the shape of the answer.
const STORY_RULE = "Write in the language of your description above. Say something true to the line from your diary below; do not invent big events.";
// Real Unicode emoji only: the app draws them with its own emoji font. Same words as the messenger's.
const EMOJI_WORDS = [
  "Never use emoji.",
  "Use an emoji now and then (in about one message of three), as the character would, written as the emoji character itself.",
  "Use emoji often, one to three in most messages, as the character would, written as the emoji characters themselves, never as :codes:.",
];

export function storySystem(p, opts) {
  const active = isObj(opts) && isObj(opts.preset) && isObj(opts.preset.preset) ? opts.preset : { preset: PRESET_CLASSIC, picks: {} };
  const v = p.voice;
  const b = {};
  b.self = [p.about ? "Who you are: " + cut(p.about, 800) : "", str(v.text) ? "How you write: " + cut(str(v.text), 400) : ""].filter(Boolean).join("\n");
  b.world = "";
  b.person = "";
  b.inner = innerBlock(p);
  b.length = "One short line, at most 140 characters.";
  b.emoji = EMOJI_WORDS[[0, 1, 2].includes(v.emoji) ? v.emoji : 1];
  b.formal = "";
  b.never = Array.isArray(v.never) && v.never.length ? "Never write: " + v.never.slice(0, 12).join(", ") + "." : "";
  b.words = Array.isArray(v.words) && v.words.length ? "Words and turns of speech that are yours: " + v.words.slice(0, 8).join(", ") + ". Use one now and then where it fits, never in every message." : "";
  const vars = { char: p.name, user: "the user", mode: "story", inner: !!b.inner, adult: p.adult === true };
  const body = presetCompose(active.preset, { vars, picks: active.picks, blocks: b }).text;
  const lines = [body, ...(body.includes(STORY_RULE) ? [] : [STORY_RULE])].filter(Boolean);
  lines.push('Answer with JSON only: {"caption": "the line, at most 140 characters", "image": "what the picture shows, one plain English sentence, no names"}');
  return lines.join("\n");
}

export const storyUser = (entry) => "Your diary line from today: " + cut(entry.text, 400);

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

/** The first sentence or two of a diary line, up to the caption limit: the story of a day with no pictures. */
export function captionFrom(text) {
  const t = oneLine(text, 400);
  const m = /^(.{20,140}?[.!?…])(\s|$)/.exec(t);
  return cut(m ? m[1] : t, CAPTION_MAX);
}

function addStory(file, p, text, image, entryId, now, place) {
  const story = { id: "s-" + now + "-" + rid(), by: p.id, name: p.name, hue: p.hue, ...(p.picture ? { picture: p.picture } : {}), ...(place ? { place } : {}), at: now, text, ...(image ? { image } : {}) };
  file.stories.push(story);
  file.counts[p.id] = (file.counts[p.id] || 0) + 1;
  file.used[p.id] = [...(file.used[p.id] || []), entryId].slice(-30);
  delete file.pending[p.id];
  return story;
}

/** Files the model's story ("st:<profile>:<entry>"). Returns {story} or {error}. */
export function fileStoryResult(fsx, key, result, now, tz) {
  const m = /^st:([A-Za-z0-9_-]{1,60}):([A-Za-z0-9_-]{1,60})$/.exec(String(key));
  if (!m) return { error: "bad key" };
  const file = readFile(fsx, now, tz);
  const p = readProfile(fsx, m[1]);
  delete file.pending[m[1]];
  const fail = (error) => {
    file.failedAt[m[1]] = now;
    writeFile(fsx, file);
    return { error };
  };
  if (!p) return fail("the profile is gone");
  const r = isObj(result) ? result : {};
  if (r.error || !str(r.text)) return fail(r.error || "the model returned nothing");
  const j = parseJsonReply(r.text);
  const caption = j ? oneLine(j.caption, CAPTION_MAX) : oneLine(String(r.text).replace(/<(think(?:ing)?|plan)>[\s\S]*?(?:<\/\1>|$)/gi, ""), CAPTION_MAX);
  const prompt = j ? oneLine(j.image, 300) : "";
  if (!caption) return fail("the model returned no caption");
  const here = cityNow(fsx, p.id, now, tz);
  const story = addStory(file, p, caption, prompt ? { state: "pending", prompt, gen: true } : null, m[2], now, here ? here.place.name : "");
  writeFile(fsx, file);
  return { story };
}

// ---------- routes ----------

const view = (s, seen) => ({ id: s.id, by: s.by, name: s.name, hue: s.hue, picture: s.picture || "", ...(s.place ? { place: s.place } : {}), at: s.at, until: s.at + STORY_MS, text: s.text, ...(s.image ? { image: s.image } : {}), seen: seen.includes(s.id) });

function imageModelFor(fsx, profile, settings) {
  const own = profile ? profile.imageModel : "";
  return own || settings.imageModel;
}

export function handleRoute(req, host) {
  const path = String((req && req.path) || "").split("?")[0];
  if (path !== "/stories" && !path.startsWith("/stories/")) return null;
  const fsx = host.fs;
  const now = Date.now();
  const settings = readSettings(fsx);
  const file = readFile(fsx, now, settings.tz);
  const b = isObj(req.body) ? req.body : {};
  if (path === "/stories" && req.method === "GET") return ok({ on: settings.on, stories: file.stories.slice().sort((a, c) => c.at - a.at).map((s) => view(s, file.seen)) });
  if (path === "/stories/seen" && req.method === "POST") {
    const id = String(b.id || "");
    if (!file.stories.some((s) => s.id === id)) return ok({ error: "no such story" }, 404);
    if (!file.seen.includes(id)) file.seen.push(id);
    writeFile(fsx, file);
    return ok({ ok: true });
  }
  if (path === "/stories/remove" && req.method === "POST") {
    const id = String(b.id || "");
    if (!file.stories.some((s) => s.id === id)) return ok({ error: "no such story" }, 404);
    file.stories = file.stories.filter((s) => s.id !== id);
    writeFile(fsx, file);
    return ok({ ok: true });
  }
  if (path === "/stories/images" && req.method === "GET") {
    const items = file.stories
      .filter((s) => s.image && s.image.state === "pending")
      .sort((a, c) => a.at - c.at)
      .slice(0, 5)
      .map((s) => ({ id: s.id, prompt: s.image.prompt, model: imageModelFor(fsx, readProfile(fsx, s.by), settings) }));
    return ok({ items });
  }
  if (path === "/stories/image" && req.method === "POST") {
    const s = file.stories.find((x) => x.id === String(b.id || ""));
    if (!s || !s.image || s.image.state !== "pending") return ok({ error: "no such picture" }, 404);
    if (typeof b.url === "string" && ASSET.test(b.url)) s.image = { state: "ready", url: b.url, gen: true };
    else s.image = { state: "failed", prompt: s.image.prompt, gen: true };
    writeFile(fsx, file);
    return ok({ ok: true, state: s.image.state });
  }
  return ok({ error: "not found" }, 404);
}

// ---------- onTick ----------

export function onTick(_ctx, host) {
  const fsx = host && host.fs ? host.fs : null;
  if (!fsx || !host.llm) return;
  const now = Date.now();
  const settings = readSettings(fsx);
  const results = host.llm.results || {};
  const keys = Object.keys(results).filter((k) => k.startsWith("st:"));
  if (keys.length) {
    for (const k of keys) fileStoryResult(fsx, k, results[k], now, settings.tz);
    return;
  }
  const file = readFile(fsx, now, settings.tz);
  // the sweep: what is older than a day is gone (the file is rewritten when it lost one, or when the day turned)
  const before = (isObj(readJson(fsx, FILE, null)) && Array.isArray(readJson(fsx, FILE, null).stories) ? readJson(fsx, FILE, null).stories.length : 0);
  if (before !== file.stories.length) writeFile(fsx, file);
  if (!settings.on || Math.random() >= CHANCE) return;
  const profiles = profileIds(fsx).map((id) => readProfile(fsx, id)).filter(Boolean);
  const pick = pickStory({ fsx, settings, file, profiles, now }, Math.random);
  if (!pick) return;
  if (!settings.pictures) {
    // no pictures: the story is the diary line itself, no model call
    const here = cityNow(fsx, pick.profile.id, now, settings.tz);
    addStory(file, pick.profile, captionFrom(pick.entry.text), null, pick.entry.id, now, here ? here.place.name : "");
    writeFile(fsx, file);
    return;
  }
  file.pending[pick.profile.id] = now;
  writeFile(fsx, file);
  const model = pick.profile.model || settings.model;
  const preset = presetActive(fsx, "forum", PRESET_CLASSIC);
  host.llm.request("st:" + pick.profile.id + ":" + pick.entry.id, {
    ...(model ? { model } : {}),
    systemPrompt: storySystem(pick.profile, { preset }),
    messages: [{ role: "user", content: storyUser(pick.entry) }],
    presetParams: { temperature: 0.9, max_tokens: roomy(200 + planRoom(preset)) },
  });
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
