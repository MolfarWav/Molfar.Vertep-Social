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
