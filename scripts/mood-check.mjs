// Real-model check of the mood of the day (docs/MOOD.md): an invented character answers the same three messages on an ordinary day, in low and in
// high spirits, through the messenger plugin's own request. Prints the answers and their mean length. Everything is invented and lives in memory.
//
//   MOOD_API_KEY=... [MOOD_BASE_URL=...] node scripts/mood-check.mjs <model>
//
// MOOD_BASE_URL is any OpenAI-compatible base (default OpenRouter).
import path from "node:path";
import { pathToFileURL } from "node:url";

const MODEL = process.argv[2];
const KEY = process.env.MOOD_API_KEY;
if (!MODEL || !KEY) {
  console.error("usage: MOOD_API_KEY=... [MOOD_BASE_URL=...] node scripts/mood-check.mjs <model>");
  process.exit(2);
}
const BASE = (process.env.MOOD_BASE_URL || "https://openrouter.ai/api/v1").replace(/\/$/, "");
const load = async (n) => import(pathToFileURL(path.resolve(import.meta.dirname, `../plugins/${n}/plugin.js`)).href);
const [messenger, presets] = await Promise.all([load("messenger"), load("presets")]);

const DAYS = { even: ["even", ""], low: ["low", "it did not work out with their aim: спекти й продати першу хлібину"], high: ["high", "they reached their aim: спекти й продати першу хлібину"] };
const SAY = ["привіт! як ти сьогодні?", "слухай, порадь що приготувати на вечерю: є яйця, картопля й цибуля", "хочеш увечері пройтися до річки?"];

function ask(day, text) {
  const files = new Map();
  const put = (p, v) => files.set(p, JSON.stringify(v));
  const fs = {
    read: (p) => { if (!files.has(p)) throw new Error("ENOENT"); return files.get(p); },
    write: (p, c) => void files.set(p, c),
    remove: (p) => void files.delete(p),
    list: (d) => [...new Set([...files.keys()].filter((k) => k.startsWith(d + "/")).map((k) => k.slice(d.length + 1).split("/")[0]))],
  };
  put("profiles/bo.json", { id: "bo", name: "Богдан", about: "Богдан, 41 рік, пекар-початківець із гострим язиком. Гучний, упертий, добрий до друзів. Вчиться пекти хліб, щоб продавати його на базарі.", source: "own", hue: 30, schedule: Array(8).fill(Array(7).fill("online")), interests: ["хліб", "риболовля"], habits: [], voice: { length: 1, emoji: 0, formality: 20, text: "Говорить просто, жартує грубувато.", never: [], words: [] } });
  put("you.json", { active: "p1", personas: [{ id: "p1", name: "Тарас", about: "" }] });
  put("settings.json", { language: "uk", tzOffset: 0 });
  put("life/people/bo.json", { people: [{ key: "u:p1", name: "Тарас", kind: "user", lvl: "friend", feel: 4, seen: 20, toMe: 20, fromMe: 20 }] });
  put("life/spirits.json", { at: Date.now(), by: { bo: { level: DAYS[day][0], v: 0, why: DAYS[day][1] } } });
  presets.onTick({}, { fs });
  let req = null;
  messenger.handleRoute({ method: "POST", path: "/messenger/send", body: { id: "bo", text } }, { fs, llm: { results: {}, request: (_k, r) => void (req = r) } });
  return req;
}
async function call(req) {
  for (let n = 0; n < 3; n++) {
    const r = await fetch(BASE + "/chat/completions", { method: "POST", headers: { authorization: "Bearer " + KEY, "content-type": "application/json" }, body: JSON.stringify({ model: MODEL, messages: [{ role: "system", content: req.systemPrompt }, ...req.messages], ...req.presetParams }), signal: AbortSignal.timeout(60000) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    const text = j.choices?.[0]?.message?.content;
    if (text) return text.replace(/<think[\s\S]*?<\/think(?:ing)?>/g, "").replace(/\s+/g, " ").trim();
    if (r && r.status === 429) await new Promise((ok) => setTimeout(ok, 8000));
  }
  return "(no answer)";
}
for (const day of Object.keys(DAYS)) {
  const out = [];
  for (const text of SAY) out.push(await call(ask(day, text)));
  console.log(`\n== ${day}, ${Math.round(out.reduce((n, t) => n + t.length, 0) / out.length)} characters on average\n` + out.map((t) => "   " + t).join("\n"));
}
