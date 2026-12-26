// Real-model check of goals (docs/GOALS.md): two invented characters each choose two aims in a row on a real model, through the plugin's own
// request and filing. Prints each aim with its steps and what the checks said. Everything is invented and lives in memory; nothing in the repo
// or the app is read or changed.
//
//   GOALS_API_KEY=... [GOALS_BASE_URL=...] node scripts/goals-check.mjs <model> [en|uk]
//
// GOALS_BASE_URL is any OpenAI-compatible base (default OpenRouter).
import path from "node:path";
import { pathToFileURL } from "node:url";

const [MODEL, LANG = "uk"] = process.argv.slice(2);
const KEY = process.env.GOALS_API_KEY;
if (!MODEL || !KEY) {
  console.error("usage: GOALS_API_KEY=... [GOALS_BASE_URL=...] node scripts/goals-check.mjs <model> [en|uk]");
  process.exit(2);
}
const BASE = (process.env.GOALS_BASE_URL || "https://openrouter.ai/api/v1").replace(/\/$/, "");
const goals = await import(pathToFileURL(path.resolve(import.meta.dirname, "../plugins/goals/plugin.js")).href);

const people = LANG === "uk"
  ? {
      el: { name: "Ельвіра", about: "Ельвіра, 27 років, колишня придворна писарка. Опускає очі, коли до неї звертаються. Любить старі книги та тишу.", interests: ["старі книги", "каліграфія"], inner: { traits: { confidence: 18, shyness: 82 }, spectra: {}, wants: ["заробляти своєю працею", "щоб її не боялися торкнутися"], fears: ["натовпу"], coping: "", soft: [], lived: "Дев'ять років вела облік при дворі. Ніколи не жила сама й не торгувалася.", self: "Вважає себе тягарем.", blind: "Не помічає, що люди їй довіряють." } },
      bo: { name: "Богдан", about: "Богдан, 41 рік, пекар із гострим язиком. Гучний, упертий, сміється з книжників.", interests: ["хліб", "риболовля"], inner: { traits: { patience: 15, dominance: 80 }, spectra: {}, wants: ["щоб його хліб знало все місто"], fears: ["стати непотрібним"], coping: "", soft: [], blind: "Не бачить, що своїм сміхом відлякує помічників." } },
    }
  : {
      el: { name: "Elvira", about: "Elvira, 27, a former court scribe. She lowers her eyes when spoken to. She loves old books and silence.", interests: ["old books", "calligraphy"], inner: { traits: { confidence: 18, shyness: 82 }, spectra: {}, wants: ["to live by her own work"], fears: ["crowds"], coping: "", soft: [], lived: "Kept the court's ledgers for nine years. Has never lived alone or haggled.", self: "Thinks she is a burden.", blind: "Does not notice that people trust her." } },
      bo: { name: "Bohdan", about: "Bohdan, 41, a baker with a sharp tongue. Loud, stubborn, laughs at bookish people.", interests: ["bread", "fishing"], inner: { traits: { patience: 15, dominance: 80 }, spectra: {}, wants: ["the whole town to know his bread"], fears: ["to become useless"], coping: "", soft: [], blind: "Does not see that his laughter drives helpers away." } },
    };
const files = new Map();
const fs = {
  read: (p) => { if (!files.has(p)) throw new Error("ENOENT"); return files.get(p); },
  write: (p, c) => void files.set(p, c),
  list: (d) => [...files.keys()].filter((k) => k.startsWith(d + "/")).map((k) => k.slice(d.length + 1)),
};
const week = (from, to) => Array.from({ length: 8 }, (_, b) => Array(7).fill(b >= from && b < to ? 1 : 0));
files.set("settings.json", JSON.stringify({ tzOffset: 0 }));
files.set("city/places.json", JSON.stringify({ districts: [], places: [["cafe", "The cafe by the park", "Coffee, cake and a table by the window."], ["library", "The library", "Quiet shelves, old maps and a reading room."], ["market", "The market street", "Stalls and shouting."], ["workshop", "The workshop", "Tools, wood and paint."], ["park", "The park", "Benches, old trees and a pond."]].map(([id, name, text]) => ({ id, name, text, open: week(2, 7), seats: 5 })) }));
for (const [id, p] of Object.entries(people)) files.set(`profiles/${id}.json`, JSON.stringify({ id, schedule: Array(8).fill(Array(7).fill("online")), habits: [], ...p }));

async function ask(req) {
  const r = await fetch(BASE + "/chat/completions", { method: "POST", headers: { authorization: "Bearer " + KEY, "content-type": "application/json" }, body: JSON.stringify({ model: MODEL, messages: [{ role: "system", content: req.systemPrompt }, ...req.messages], ...req.presetParams }), signal: AbortSignal.timeout(110000) });
  const j = await r.json().catch(() => ({}));
  return r.ok ? { text: j.choices?.[0]?.message?.content || "" } : { error: `HTTP ${r.status}` };
}
await Promise.all(Object.keys(people).map(async (id) => {
  const out = [];
  let now = Date.UTC(2026, 0, 5, 10);
  for (let n = 0; n < 2; n++) {
    const d = goals.readGoals(fs, id);
    const answer = await ask(goals.planRequest(fs, goals.readSettings(fs), id, d, now, ""));
    const r = goals.filePlan(fs, id, answer, now, "model");
    out.push(`\n== ${people[id].name}, aim ${n + 1}: ${r.error ? "NOT FILED: " + r.error + "\n" + String(answer.text).slice(0, 600) : r.goal.title}`);
    if (!r.goal) continue;
    out.push(`   why: ${r.goal.why}\n   skill: ${r.goal.skill || "-"}`, ...r.goal.steps.map((s) => `   - [${s.place || "home"}, ${s.risk}] ${s.text}`));
    // the first aim is given up, so the second request knows it
    for (let k = 0; k < 2; k++) goals.handleRoute({ method: "POST", path: "/goals/step", body: { profile: id, id: r.goal.steps[0].id, ok: false } }, { fs });
    now += 20 * 86400000;
  }
  console.log(out.join("\n"));
}));
