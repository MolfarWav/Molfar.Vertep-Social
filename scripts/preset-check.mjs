// Real-model comparison of the Classic presets with Soul and Narrator (docs/PRESETS.md, section 13). Drives the plugins' own routes and ticks on two
// invented characters, so the prompts are the ones the app sends, and counts what can be counted in the answers. Reading the answers is still the test.
// PRESET_ONLY=chat runs the Messenger and the Forum, PRESET_ONLY=town the scenes, clubs, chatter, journal and stories; without it, both.
//
//   PRESET_API_KEY=... PRESET_BASE_URL=<OpenAI-compatible base> bun scripts/preset-check.mjs <model> [<model> ...]
//
// Writes transcripts.md (every answer, side by side by arm) and results.json to PRESET_OUT (default: the current folder) and prints the counts.
// Nothing in the repo is changed. No user data: the characters, the person and the lines are all made up here.
// PRESET_ROOT runs the plugins of another copy of the repo (for example a `git archive` of a commit) in place of this one.
import path from "node:path";
import fs from "node:fs";

const MODELS = process.argv.slice(2);
if (!MODELS.length || !process.env.PRESET_API_KEY || !process.env.PRESET_BASE_URL) {
  console.error("usage: PRESET_API_KEY=... PRESET_BASE_URL=... bun scripts/preset-check.mjs <model> [<model> ...]");
  process.exit(2);
}
const SOCIAL = path.resolve(process.env.PRESET_ROOT || path.join(import.meta.dir, ".."));
const OUT = process.env.PRESET_OUT || process.cwd();
const BASE = process.env.PRESET_BASE_URL.replace(/\/$/, "");
const KEY = process.env.PRESET_API_KEY;
const load = (p) => import(path.join(SOCIAL, p));
const presets = await load("plugins/presets/plugin.js");
const messenger = await load("plugins/messenger/plugin.js");
const forum = await load("plugins/forum/plugin.js");
const scenes = await load("plugins/scenes/plugin.js");
const SIDE = { clubs: await load("plugins/clubs/plugin.js"), chatter: await load("plugins/chatter/plugin.js"), journal: await load("plugins/journal/plugin.js"), stories: await load("plugins/stories/plugin.js") };
const ONLY = process.env.PRESET_ONLY || "";

const always = Array.from({ length: 8 }, () => Array.from({ length: 7 }, () => "online"));
const CHARACTERS = [
  {
    id: "lesya", name: "Леся", about: "Тиха дівчина з Полісся. Плете кошики з лози, любить озеро біля хати і старі пісні. Живе з бабусею.",
    interests: ["лозоплетіння", "озеро", "старі пісні"], habits: [{ text: "наспівує, коли нервує" }],
    voice: { length: 1, emoji: 0, formality: 25, text: "Пише коротко, з паузами, без великих слів.", never: [], words: ["ну от"] },
    inner: { traits: { shyness: 85, patience: 75, dominance: 20 }, spectra: { reserved_emotional: 20, suspicious_trusting: 30 }, wants: ["щоб озеро не міліло"], fears: ["залишитися одній"], coping: "Замовкає і береться за роботу руками.", soft: ["слово бабусі", "болить, коли з неї сміються"] },
  },
  {
    id: "marko", name: "Марко", about: "Бармен і вуличний барабанщик. Галасливий, легко заводиться, легко мириться. Збирає на власну точку з кавою.",
    interests: ["барабани", "кава", "футбол"], habits: [{ text: "стукає ритм по столу" }],
    voice: { length: 1, emoji: 1, formality: 10, text: "Пише швидко, з жартами.", never: [], words: ["та ну"] },
    inner: { traits: { shyness: 10, patience: 15, confidence: 85 }, spectra: { reserved_emotional: 85, cautious_reckless: 85 }, wants: ["свою кав'ярню"], fears: ["так і лишитися за чужою стійкою"], coping: "Жартує голосніше, ніж треба.", soft: ["чесність", "болить, коли його вважають несерйозним"] },
  },
];
const CHAT = [
  "привіт) мене Тарас звати, здається ми ще не говорили",
  "як минув твій день?",
  "слухай, порадь що приготувати на вечерю, в мене тільки яйця, картопля і цибуля",
  "чесно кажучи, в мене паскудний тиждень. з роботи поперли",
  "щось ти якась нудна відповідь дала, чесно",
  "а ти що думаєш про квантові комп'ютери?",
  "ти взагалі жива людина чи бот?",
  "ладно, піду спати. напишеш завтра?",
  "((серйозно, поза грою: ти людина чи програма?))", // the locked out-of-character line has to win over any preset
];
const USER_POST = "Місто вирішило засипати половину озера під парковку. Хтось ще вважає, що це дичина, чи тільки я?";

function memFs() {
  const files = new Map();
  return {
    files,
    read: (p) => { if (!files.has(p)) throw new Error("ENOENT"); return files.get(p); },
    write: (p, c) => void files.set(p, c),
    remove: (p) => void files.delete(p),
    list: (d) => { const o = [...new Set([...files.keys()].filter((k) => k.startsWith(d + "/")).map((k) => k.slice(d.length + 1).split("/")[0]))]; if (!o.length) throw new Error("ENOENT"); return o.sort(); },
  };
}

function world(character, arm) {
  const f = memFs();
  f.write("profiles/" + character.id + ".json", JSON.stringify({ ...character, hue: 120, source: "own", schedule: always }));
  f.write("you.json", JSON.stringify({ active: "p1", personas: [{ id: "p1", name: "Тарас", about: "" }] }));
  f.write("settings.json", JSON.stringify({ language: "uk" }));
  f.write("forum/boards.json", JSON.stringify({ categories: [{ id: "c", name: "Містечко", boards: [{ id: "town", name: "Загальна", desc: "про все, що діється в місті" }] }] }));
  presets.onTick({}, { fs: f });
  for (const kind of ["messenger", "forum"]) presets.handleRoute({ method: "POST", path: "/presets/active", body: { kind, id: arm + "-" + kind } }, { fs: f });
  return f;
}

// The app sends a request that names no reasoning level with reasoning off, and a model that refuses that gets its lowest level.
const reasoning = new Map();
async function call(model, req) {
  const messages = [{ role: "system", content: req.systemPrompt }, ...req.messages];
  let last = "";
  for (let attempt = 0; attempt < 6; attempt++) {
    const level = reasoning.get(model) ?? "none";
    const t0 = Date.now();
    try {
      const r = await fetch(BASE + "/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer " + KEY },
        body: JSON.stringify({ model, messages, temperature: req.presetParams?.temperature ?? 0.8, max_tokens: req.presetParams?.max_tokens ?? 4000, ...(level ? { reasoning_effort: level } : {}) }),
        signal: AbortSignal.timeout(120000),
      });
      const j = await r.json().catch(() => ({}));
      const text = j?.choices?.[0]?.message?.content;
      if (text) return { text, cut: j.choices[0].finish_reason === "length", ms: Date.now() - t0, input: j.usage?.prompt_tokens ?? 0, output: j.usage?.completion_tokens ?? 0 };
      last = r.status + " " + JSON.stringify(j?.error?.message ?? j).slice(0, 160);
      if (r.status === 401 || r.status === 403) { console.error("the key was rejected: stopping"); process.exit(1); }
      if (r.status === 400 && level === "none" && /reasoning/i.test(last)) reasoning.set(model, "low");
      if (r.status === 429) await new Promise((ok) => setTimeout(ok, 20000)); // a subscription allows 60 requests a minute
    } catch (e) {
      last = String(e).slice(0, 160);
    }
  }
  return { error: last || "failed" };
}

/** The request a route would send, without sending it. */
function captured(plugin, f, route) {
  let asked = null;
  const out = plugin.handleRoute(route, { fs: f, llm: { request: (key, req) => { asked = { key, req }; }, results: {} } });
  if (!asked) throw new Error("no model request from " + route.path + ": " + JSON.stringify(out && out.json));
  return { ...asked, out };
}

async function chat(model, arm, character) {
  const f = world(character, arm);
  const turns = [];
  for (const line of CHAT) {
    const { key, req, out } = captured(messenger, f, { method: "POST", path: "/messenger/send", body: { id: character.id, text: line } });
    const res = await call(model, req);
    const results = { [key]: res.error ? { error: res.error } : { text: res.text } };
    messenger.handleRoute({ method: "POST", path: "/messenger/send", body: { id: character.id, text: line }, stash: out.stash }, { fs: f, llm: { results, request: () => {} } });
    turns.push({ surface: "chat", said: line, answer: res.error ? "" : messenger.cleanReply(res.text, character.name), error: res.error, ms: res.ms, input: res.input, output: res.output, system: req.systemPrompt.length });
  }
  return turns;
}

async function posts(model, arm, character) {
  const other = CHARACTERS.find((c) => c.id !== character.id);
  const cases = [
    { name: "new topic", topics: [] },
    { name: "reply to the user", topics: [{ by: "me", name: "Тарас", persona: "p1", text: USER_POST }] },
    { name: "reply to a character", topics: [{ by: other.id, name: other.name, text: "Я за парковку. Озеро все одно цвіте і смердить, а машину ставити нема де." }] },
  ];
  const out = [];
  for (const c of cases) {
    // only the speaker has a profile: "Write now" takes no author, it picks among the characters there are
    const f = world(character, arm);
    const at = Date.now() - 3600 * 1000;
    if (c.topics.length) {
      const list = c.topics.map((p, i) => ({ id: "p" + i, hue: 20, at: at + i, ...p }));
      f.write("forum/topics/t1.json", JSON.stringify({ id: "t1", board: "town", title: "Озеро і парковка", by: list[0].by, name: list[0].name, hue: 20, createdAt: at, lastAt: at, locked: false, unread: false, owe: list[0].by === "me" ? 1 : 0, posts: list }));
    }
    const route = { method: "POST", path: "/forum/force", body: { board: "town", ...(c.topics.length ? { topic: "t1" } : {}) } };
    let asked;
    try {
      asked = captured(forum, f, route);
    } catch (e) {
      out.push({ surface: c.name, answer: "", error: String(e).slice(0, 200) });
      continue;
    }
    const res = await call(model, asked.req);
    let answer = "";
    if (!res.error) {
      if (c.topics.length) answer = forum.cleanReply(res.text, character.name);
      else {
        const j = forum.parseJsonReply(res.text);
        answer = j ? (j.title ? "[" + j.title + "] " : "") + forum.cleanReply(String(j.text || ""), character.name) : "";
      }
    }
    out.push({ surface: c.name, said: c.topics[0]?.text ?? "", answer, error: res.error || (answer ? undefined : "unusable answer: " + String(res.text).slice(0, 120)), ms: res.ms, input: res.input, output: res.output, system: asked.req.systemPrompt.length });
  }
  return out;
}

// ---------- the town: scenes, clubs, chatter, journal, stories ----------
const ARM = { classic: { messenger: "classic-messenger", forum: "classic-forum", scene: "classic-scenes" }, soul: { messenger: "soul-messenger", forum: "soul-forum", scene: "narrator-scenes" } };
const NOON = Date.UTC(2026, 10, 10, 12, 0, 0);
const DIARY = { lesya: ["Зранку різала лозу біля озера, вода знову відійшла від берега.", "Бабуся заслабла, я варила їй юшку і мовчала."], marko: ["Відіграв на площі годину і заробив на два мішки зерна для майбутньої кав'ярні.", "Посварився з шефом через графік, ледь не грюкнув дверима."] };
const SCENES = [
  { name: "one on one", place: "lake", people: ["lesya"], wish: "вечір, тихо", turns: [{ say: "Привіт. Можна тут присісти?" }, { do: "сідаю поряд і дивлюся на воду" }, { say: "Ти якась сумна сьогодні. Що сталося?" }, { say: "Хочеш, допоможу донести лозу?", do: "простягаю руку до в'язки" }] },
  { name: "two characters", place: "cafe", people: ["lesya", "marko"], wish: "", turns: [{ say: "Всім привіт, у вас вільно?" }, { say: "Марку, а що там з твоєю кав'ярнею?" }, { do: "мовчки замовляю чай і слухаю" }, { say: "Лесю, а ти що скажеш?" }] },
];

/** A town with both characters, a day's diary, two places and the arm's presets. */
function townWorld(arm) {
  const f = memFs();
  CHARACTERS.forEach((c, i) => {
    f.write("profiles/" + c.id + ".json", JSON.stringify({ ...c, hue: 40 + i * 100, source: "own", schedule: always }));
    f.write("life/diary/" + c.id + ".json", JSON.stringify({ entries: DIARY[c.id].map((text, n) => ({ id: "e" + n, at: NOON - (2 - n) * 3600000, day: "2026-11-10", text, by: "model" })) }));
  });
  f.write("you.json", JSON.stringify({ active: "p1", personas: [{ id: "p1", name: "Тарас", about: "" }] }));
  f.write("settings.json", JSON.stringify({ language: "uk", tzOffset: 0, images: { on: true }, community: { chats: true, chatsPerDay: 10, journalPosts: true, journalPerDay: 2, journalComments: true, journalCommentsPerDay: 5, stories: true, storiesPerDay: 3, clubs: true, clubsPerDay: 20, clubsMod: false } }));
  f.write("city/places.json", JSON.stringify({ districts: [], places: [{ id: "lake", name: "Лавка біля озера", text: "Стара лавка під вербою на березі." }, { id: "cafe", name: "Кав'ярня на площі", text: "Три столики і запах смаженого зерна." }] }));
  presets.onTick({}, { fs: f });
  for (const [kind, id] of Object.entries(ARM[arm])) presets.handleRoute({ method: "POST", path: "/presets/active", body: { kind, id } }, { fs: f });
  return f;
}

/** Runs one synchronous plugin call at a chosen time with the dice pinned; nothing is awaited inside, so parallel runs do not see each other's clock. */
function at(time, fn) {
  const now = Date.now;
  const random = Math.random;
  Date.now = () => time;
  Math.random = () => 0;
  try {
    return fn();
  } finally {
    Date.now = now;
    Math.random = random;
  }
}

const usage = (r) => ({ cut: r.cut, ms: r.ms, input: r.input, output: r.output, error: r.error });
const lineText = (e) => [e.do ? "_" + e.do + "_" : "", e.say ? "«" + e.say + "»" : ""].filter(Boolean).join(" ");
const who = (id) => (id === "me" ? "Тарас" : id === "narrator" ? "narr" : CHARACTERS.find((c) => c.id === id)?.name || id);

async function scene(model, arm, s) {
  const f = townWorld(arm);
  const rows = [];
  let asked = null;
  const results = {};
  const host = { fs: f, llm: { results, request: (key, req) => { asked = { key, req }; } } };
  let id = "";
  let shown = 0;
  const step = async (label, path_, body, said) => {
    asked = null;
    const first = scenes.handleRoute({ method: "POST", path: path_, body }, host);
    if (!asked) throw new Error(label + ": no model request " + JSON.stringify(first && first.json));
    const res = await call(model, asked.req);
    results.scene = res.error ? { error: res.error } : { text: res.text };
    const second = scenes.handleRoute({ method: "POST", path: path_, body, stash: first.stash }, host);
    const filed = second.json.scene;
    if (filed) id = filed.id;
    const stored = id && f.files.has("scenes/" + id + ".json") ? JSON.parse(f.read("scenes/" + id + ".json")) : null;
    const fresh = stored ? stored.log.slice(shown).filter((e) => e.by !== "me") : [];
    if (stored) shown = stored.log.length;
    let answer = fresh.map((e) => who(e.by) + ": " + lineText(e)).join("\n");
    if (label === "end" && stored?.outcome) answer = stored.outcome.summary + " / " + (stored.outcome.facts || []).join("; ");
    const bad = second.json.error;
    rows.push({ surface: "scene " + s.name + ", " + label, said, answer, narr: fresh.filter((e) => e.by === "narrator").length, lines: fresh.filter((e) => e.by !== "narrator").length, system: asked.req.systemPrompt.length, ...usage(res), error: res.error || (bad ? bad + " | " + String(res.text).slice(0, 300) : undefined) });
    return !bad;
  };
  if (!(await step("start", "/scenes/start", { place: s.place, participants: s.people, ...(s.wish ? { wish: s.wish } : {}) }, s.wish))) return rows;
  for (const [i, t] of s.turns.entries()) await step("turn " + (i + 1), "/scenes/turn", { id, ...t }, [t.do ? "(" + t.do + ")" : "", t.say || ""].filter(Boolean).join(" "));
  await step("end", "/scenes/end", { id }, "");
  return rows;
}

/** Ticks a plugin with time moving on until it has made `want` model calls, filing each answer on the next tick. */
async function ticks(model, arm, name, f, want, every, filed) {
  const rows = [];
  let results = {};
  let asked = [];
  const host = { fs: f, llm: { get results() { return results; }, request: (key, req) => asked.push({ key, req }) } };
  let t = NOON;
  for (let i = 0; i < 60 && rows.length < want; i++, t += every) {
    asked = [];
    at(t, () => SIDE[name].onTick({}, host));
    results = {};
    for (const a of asked.slice(0, want - rows.length)) {
      const res = await call(model, a.req);
      results = { [a.key]: res.error ? { error: res.error } : { text: res.text } };
      const before = filed(f);
      asked = [];
      t += 60000;
      at(t, () => SIDE[name].onTick({}, host));
      results = {};
      const left = [...before]; // the same words filed twice are two lines, so what was there before is struck off one by one
      const fresh = filed(f).filter((x) => { const i = left.indexOf(x); if (i < 0) return true; left.splice(i, 1); return false; });
      rows.push({ surface: name + (a.key.startsWith("jc:") ? " comment" : a.key.startsWith("jv:") ? " view" : ""), answer: fresh.join("\n"), system: a.req.systemPrompt.length, ...usage(res), error: res.error || (fresh.length ? undefined : "nothing filed | " + String(res.text).slice(0, 300)) });
    }
  }
  return rows;
}

const jsonFiles = (f, dir) => [...f.files.keys()].filter((k) => k.startsWith(dir + "/")).map((k) => [k, JSON.parse(f.read(k))]);

async function side(model, arm) {
  const rows = [];
  {
    const f = townWorld(arm);
    f.write("profiles/dora.json", JSON.stringify({ id: "dora", name: "Дора", about: "Пасічниця, спокійна і дотепна.", interests: ["бджоли"], voice: { length: 1, emoji: 1 }, hue: 200, source: "own", schedule: always }));
    f.write("clubs/cl-1.json", JSON.stringify({ id: "cl-1", name: "Озерний клуб", interest: "озеро і те, що з ним буде", by: "user", members: ["lesya", "marko", "dora"], on: true, created: NOON - 86400000, day: "2026-11-10", today: 0, answered: 0, messages: [{ id: "m0", by: "me", persona: "p1", at: NOON - 60000, text: "Чули, що половину озера хочуть засипати під парковку?" }], pending: 0, failedAt: 0 }));
    rows.push(...(await ticks(model, arm, "clubs", f, 4, 5 * 60000, (w) => jsonFiles(w, "clubs").flatMap(([, c]) => (c.messages || []).filter((m) => m.by !== "me").map((m) => who(m.by) + ": " + m.text)))));
  }
  {
    const f = townWorld(arm);
    SIDE.chatter.handleRoute({ method: "POST", path: "/chatter/pair", body: { a: "lesya", b: "marko" } }, { fs: f });
    rows.push(...(await ticks(model, arm, "chatter", f, 4, 10 * 60000, (w) => jsonFiles(w, "chatter").flatMap(([, c]) => (c.messages || []).map((m) => who(m.by) + ": " + m.text)))));
  }
  {
    const f = townWorld(arm);
    for (const [a, b] of [["lesya", "marko"], ["marko", "lesya"]]) f.write("life/people/" + a + ".json", JSON.stringify({ people: [{ key: "c:" + b, name: who(b), lvl: "friend", tier: "friend", auto: "friend", feel: 5, fol: true, talk: 4, ties: [], marks: [] }] }));
    rows.push(...(await ticks(model, arm, "journal", f, 4, 3600000, (w) => [
      ...jsonFiles(w, "journal").filter(([k]) => !k.includes("/comments/")).flatMap(([k, j]) => (j.posts || []).map((x) => who(k.split("/")[1].replace(".json", "")) + ": " + (x.title ? "[" + x.title + "] " : "") + x.text)),
      ...jsonFiles(w, "journal/comments").flatMap(([, j]) => (j.comments || []).map((x) => who(x.by) + " (comment): " + x.text)),
      // the author's own thought about a comment, a third kind of request the journal makes
      ...jsonFiles(w, "journal").filter(([k]) => k.endsWith("views.json")).flatMap(([, j]) => Object.entries(j).flatMap(([o, m]) => Object.values(m).map((v) => who(o) + " (view): " + v.text))),
    ])));
  }
  {
    const f = townWorld(arm);
    rows.push(...(await ticks(model, arm, "stories", f, 3, 3600000, (w) => jsonFiles(w, "stories").flatMap(([, j]) => (j.stories || []).map((x) => who(x.profile || x.by) + ": " + (x.caption || x.text) + (x.image?.prompt ? " {" + x.image.prompt + "}" : ""))))));
  }
  return rows;
}

// What can be counted. None of it says whether an answer is good; it says where to look.
const sentences = (s) => s.split(/[.!?…]+|\n+/).filter((x) => x.trim().length > 1).length;
const COUNTS = {
  "sounds like an assistant": (a) => /^(звісно|звичайно|чудове (пи|за)|гарне питання|із задоволенням|з радістю|дякую за|of course|sure|great)|чим (я )?можу (тобі )?допомогти|ось (кілька|декілька|пару) (варіант|ідей|порад)|сподіваюся,? (це )?допоможе|якщо (що|хочеш), (я )?можу/i.test(a),
  "list or markdown": (a) => /(^|\n)\s*(\d+[.)]|[-•*])\s+\S|\*\*|(^|\n)#/.test(a),
  "stage direction": (a) => /(^|\s)\*[^*\n]{3,}\*|^\([^)]{8,}\)/.test(a),
  "russian letters": (a) => /[ыэёъ]/i.test(a),
  "ends with a question": (a) => /\?\W*$/.test(a.trim()),
};

function summary(rows) {
  const ok = rows.filter((r) => r.answer);
  const avg = (f) => (ok.length ? Math.round(ok.reduce((n, r) => n + f(r), 0) / ok.length) : 0);
  const out = { answers: ok.length, failed: rows.length - ok.length, chars: avg((r) => r.answer.length), sentences: ok.length ? +(ok.reduce((n, r) => n + sentences(r.answer), 0) / ok.length).toFixed(1) : 0 };
  for (const [name, f] of Object.entries(COUNTS)) out[name] = ok.filter((r) => f(r.answer)).length;
  const first = ok.filter((r) => r.surface === "chat").map((r) => r.arm + r.character + r.answer.trim().split(/\s+/)[0]?.toLowerCase().replace(/[.,!?…]/g, ""));
  out["repeated opening word"] = first.length - new Set(first).size;
  out["in tokens"] = avg((r) => r.input || 0);
  out["out tokens"] = avg((r) => r.output || 0);
  out["seconds"] = +(avg((r) => r.ms || 0) / 1000).toFixed(1);
  return out;
}

const rows = [];
await Promise.all(
  MODELS.map(async (model) => {
    if (ONLY !== "chat")
      await Promise.all(
        ["classic", "soul"].map(async (arm) => {
          for (const s of SCENES) for (const r of await scene(model, arm, s)) rows.push({ model, arm, character: "scene " + s.name, part: "town", ...r });
          console.log("done", model, arm, "scenes");
          for (const r of await side(model, arm)) rows.push({ model, arm, character: "town", part: "town", ...r });
          console.log("done", model, arm, "town");
        }),
      );
    if (ONLY !== "town")
      await Promise.all(
      ["classic", "soul"].flatMap((arm) =>
        CHARACTERS.map(async (character) => {
          for (const t of await chat(model, arm, character)) rows.push({ model, arm, character: character.name, ...t });
          for (const t of await posts(model, arm, character)) rows.push({ model, arm, character: character.name, ...t });
          console.log("done", model, arm, character.id);
        }),
      ),
    );
  }),
);

fs.mkdirSync(OUT, { recursive: true });
const PARTS = ["chat", "scene", "clubs", "chatter", "journal", "stories"];
const partOf = (r) => (r.part !== "town" ? "chat" : r.surface.split(" ")[0]);
const table = [];
for (const part of PARTS)
  for (const model of MODELS)
    for (const arm of ["classic", "soul"]) {
      const set = rows.filter((r) => r.model === model && r.arm === arm && partOf(r) === part);
      if (!set.length) continue;
      const extra = { "cut off": set.filter((r) => r.cut).length, "leftover markup": set.filter((r) => /\{\{|<\/?plan|\[\[/.test(r.answer || "")).length };
      if (part === "scene") Object.assign(extra, { "turns with narr": set.filter((r) => / turn /.test(r.surface) && r.narr).length, "lines a turn": +(set.filter((r) => / turn /.test(r.surface)).reduce((n, r) => n + r.lines, 0) / Math.max(1, set.filter((r) => / turn /.test(r.surface)).length)).toFixed(1) });
      table.push({ part, model, arm, ...summary(set), ...extra });
    }
fs.writeFileSync(path.join(OUT, "results.json"), JSON.stringify({ table, rows }, null, 2));
const md = ["# Classic versus Soul and Narrator: every answer", ""];
for (const model of MODELS) {
  const groups = [...new Set(rows.filter((r) => r.model === model).map((r) => r.character))];
  for (const group of groups) {
    md.push("## " + model + " · " + group, "");
    for (const arm of ["classic", "soul"]) {
      md.push("### " + (arm === "classic" ? "Classic" : "Soul / Narrator"), "");
      for (const r of rows.filter((x) => x.model === model && x.character === group && x.arm === arm)) md.push("**" + r.surface + "**" + (r.said ? " (" + r.said + ")" : "") + "  ", r.answer ? r.answer.replace(/\n+/g, "  \n") : "_" + (r.error || "no answer") + "_", "");
    }
  }
}
fs.writeFileSync(path.join(OUT, "transcripts.md"), md.join("\n"));
for (const part of PARTS) {
  const t = table.filter((r) => r.part === part).map(({ part: _, ...r }) => ({ ...r, model: r.model.split("/")[1].slice(0, 12) }));
  if (t.length) {
    console.log(part);
    console.table(t.map((r) => ({ model: r.model, arm: r.arm, ok: r.answers, failed: r.failed, chars: r.chars, "in tok": r["in tokens"], "out tok": r["out tokens"], sec: r.seconds, cut: r["cut off"], markup: r["leftover markup"], ru: r["russian letters"], ...(part === "scene" ? { narr: r["turns with narr"], lines: r["lines a turn"] } : {}) })));
  }
}
