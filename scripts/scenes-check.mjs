// Real-model check of a scene (local work, branch city). Drives the scenes plugin's own routes and tick with two characters and a scripted user:
// walk in (the model writes the script; the first run is a meeting of strangers), play several turns, end the scene, then show what the
// Messenger would tell the character about it. Prints the transcript and a summary: did the script and every turn parse, how many lines were
// filed, how many turns failed, whether a character wrote the user's words, the summary and facts, and the memory block.
//
//   SCENES_API_KEY=... bun scripts/scenes-check.mjs <model> [turns]
//
// SCENES_BASE_URL is any OpenAI-compatible base (default OpenRouter: https://openrouter.ai/api/v1), so a free model works:
//   SCENES_API_KEY=sk-or-... bun scripts/scenes-check.mjs google/gemma-3-27b-it:free 5
// <turns> is how many turns the user plays (default 4). Writes scenes-<model>.json to SCENES_OUT (default: the current folder).
// Nothing in the repo is changed; the data lives in memory.
import fs from "node:fs";
import path from "node:path";

const MODEL = process.argv[2];
if (!MODEL || !process.env.SCENES_API_KEY) {
  console.error("usage: SCENES_API_KEY=... [SCENES_BASE_URL=...] bun scripts/scenes-check.mjs <model> [turns]");
  process.exit(2);
}
const TURNS = Number(process.argv[3] || 4);
const SOCIAL = path.resolve(import.meta.dir, "..");
const OUT = process.env.SCENES_OUT || process.cwd();
const BASE = (process.env.SCENES_BASE_URL || "https://openrouter.ai/api/v1").replace(/\/$/, "");
const KEY = process.env.SCENES_API_KEY;
const scenes = await import(path.join(SOCIAL, "plugins/scenes/plugin.js"));
const messenger = await import(path.join(SOCIAL, "plugins/messenger/plugin.js"));

const files = new Map();
const results = {};
let pendingReq = null;
const fsx = {
  read: (p) => { if (!files.has(p)) throw new Error("ENOENT"); return files.get(p); },
  write: (p, c) => void files.set(p, c),
  remove: (p) => void files.delete(p),
  list: (d) => { const o = [...new Set([...files.keys()].filter((k) => k.startsWith(d + "/")).map((k) => k.slice(d.length + 1).split("/")[0]))]; if (!o.length) throw new Error("ENOENT"); return o.sort(); },
};
const host = { fs: fsx, llm: { results, request: (key, req) => { pendingReq = { key, req }; } } };

const always = Array.from({ length: 8 }, () => Array.from({ length: 7 }, () => "online"));
const cast = [
  ["mavka", "Mavka", "A quiet girl of the lake, curious about people, speaks softly and a little dreamily."],
  ["boris", "Boris", "A gruff fisher who has opinions about everything and is secretly kind."],
];
for (const [id, name, about] of cast) files.set(`profiles/${id}.json`, JSON.stringify({ id, name, hue: 100, source: "own", about, interests: ["tea", "weather"], schedule: always, knows: "stranger", voice: { length: 1, emoji: 0, formality: 20 } }));
files.set("settings.json", JSON.stringify({ tzOffset: 0 }));
files.set("you.json", JSON.stringify({ active: "u1", personas: [{ id: "u1", name: "Marko", about: "A musician." }] }));
files.set("city/places.json", JSON.stringify({ places: [{ id: "cafe", name: "Cafe Linden", text: "Coffee, pie and a table by the window." }] }));

async function ask(req) {
  const messages = [{ role: "system", content: req.systemPrompt }, ...req.messages];
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(BASE + "/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer " + KEY },
        body: JSON.stringify({ model: MODEL, messages, temperature: req.presetParams?.temperature ?? 0.9, max_tokens: Math.max(req.presetParams?.max_tokens ?? 600, 800) }),
      });
      const j = await r.json().catch(() => ({}));
      const text = j?.choices?.[0]?.message?.content;
      if (text) return { text };
      console.error("empty answer", r.status, JSON.stringify(j).slice(0, 200));
      if (r.status === 401 || r.status === 403) { console.error("the key was rejected: stopping"); process.exit(1); }
      if (r.status === 429) await new Promise((ok) => setTimeout(ok, 15000));
    } catch (e) { console.error("call failed", String(e).slice(0, 150)); }
  }
  return { error: "failed" };
}

/** One route call through both passes, answering the model request the route made. */
async function route(method, p, body, query) {
  let t = scenes.handleRoute({ method, path: p, body, query }, host);
  let guard = 0;
  while (t && t.__llmPending && guard++ < 3) {
    const req = pendingReq;
    pendingReq = null;
    results[req.key] = await ask(req.req);
    t = scenes.handleRoute({ method, path: p, body, query, stash: t.stash }, host);
    delete results[req.key];
  }
  return t;
}

let clock = 1_700_000_000_000;
Date.now = () => clock;
const tick = () => { clock += 60_000; };

const userLines = [
  { say: "Hi. Is this seat free? I am new in town and I have no idea where to sit." },
  { do: "orders a tea and glances at the window" , say: "What do you recommend here?" },
  { say: "That sounds good. What brings you here on a day like this?" },
  { say: "I should go soon, but this was nice. Maybe we meet again." },
  { say: "Thank you both. See you." },
];

const report = { model: MODEL, scenario: false, turns: 0, failedTurns: 0, lines: 0, userWordsWritten: 0, ended: false, transcript: [] };
const started = await route("POST", "/scenes/start", { place: "cafe", participants: cast.map((c) => c[0]) });
if (started.status !== 200) {
  console.error("the script failed:", JSON.stringify(started.json));
  fs.writeFileSync(path.join(OUT, `scenes-${MODEL.replace(/[^\w.-]+/g, "_")}.json`), JSON.stringify({ ...report, error: started.json }, null, 2));
  process.exit(1);
}
report.scenario = true;
let view = started.json.scene;
const id = view.id;
console.log("\n== premise ==\n" + view.premise);
for (const e of view.log.filter((x) => x.by !== "narrator")) console.log(`${e.name}: ${e.do ? "*" + e.do + "* " : ""}${e.say ?? ""}`);

for (let i = 0; i < TURNS; i++) {
  tick();
  const turn = userLines[i % userLines.length];
  const r = await route("POST", "/scenes/turn", { id, ...turn });
  report.turns++;
  if (!r.json.ok) { report.failedTurns++; console.log(`-- turn ${i + 1} failed: ${r.json.error}`); continue; }
  view = r.json.scene;
  console.log(`\nMarko: ${turn.do ? "*" + turn.do + "* " : ""}${turn.say ?? ""}`);
  const mine = view.log.lastIndexOf(view.log.filter((x) => x.by === "me").at(-1));
  for (const e of view.log.slice(mine + 1)) {
    report.lines++;
    const text = `${e.do ?? ""} ${e.say ?? ""}`;
    if (/\b(Marko)\s*(says|asks|replies|smiles|nods)\b/i.test(text)) report.userWordsWritten++;
    console.log(`${e.name}: ${e.do ? "*" + e.do + "* " : ""}${e.say ?? ""}`);
  }
  if (view.suggestEnd) console.log("   (the model suggests the end)");
}

tick();
const ended = await route("POST", "/scenes/end", { id });
report.ended = !!ended.json.ok;
if (ended.json.ok) {
  const o = ended.json.scene.outcome;
  console.log("\n== summary ==\n" + o.summary + "\nfacts: " + JSON.stringify(o.facts) + "\nmood: " + JSON.stringify(o.mood));
  report.outcome = o;
} else console.log("-- the end failed: " + ended.json.error);

const profile = JSON.parse(files.get("profiles/mavka.json"));
const mem = messenger.sceneMemory(fsx, profile, "u1", clock);
console.log("\n== what the Messenger tells Mavka ==\nmet: " + mem.met + "\n" + mem.text);
report.memory = mem;
report.transcript = view.log;
tick();
console.log(`\n== summary of the run ==\nscript: ${report.scenario}, turns: ${report.turns}, failed: ${report.failedTurns}, lines: ${report.lines}, user's words written by the model: ${report.userWordsWritten}, ended: ${report.ended}`);
fs.writeFileSync(path.join(OUT, `scenes-${MODEL.replace(/[^\w.-]+/g, "_")}.json`), JSON.stringify(report, null, 2));
