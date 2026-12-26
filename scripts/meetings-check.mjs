// Real-model check of meetings (docs/MEETINGS.md): two invented characters meet three times on a real model, once as friends and twice
// after a quarrel, through the plugin's own request and filing. Prints the talk, the sentence and the feelings. Everything is invented and lives in
// memory; nothing in the repo or the app is read or changed.
//
//   MEETINGS_API_KEY=... [MEETINGS_BASE_URL=...] node scripts/meetings-check.mjs <model> [en|uk]
//
// MEETINGS_BASE_URL is any OpenAI-compatible base (default OpenRouter).
import path from "node:path";
import { pathToFileURL } from "node:url";

const [MODEL, LANG = "uk"] = process.argv.slice(2);
const KEY = process.env.MEETINGS_API_KEY;
if (!MODEL || !KEY) {
  console.error("usage: MEETINGS_API_KEY=... [MEETINGS_BASE_URL=...] node scripts/meetings-check.mjs <model> [en|uk]");
  process.exit(2);
}
const BASE = (process.env.MEETINGS_BASE_URL || "https://openrouter.ai/api/v1").replace(/\/$/, "");
const meet = await import(pathToFileURL(path.resolve(import.meta.dirname, "../plugins/meetings/plugin.js")).href);

const uk = LANG === "uk";
const people = uk
  ? {
      el: { name: "Ельвіра", about: "Ельвіра, 27 років, колишня придворна писарка. Опускає очі, коли до неї звертаються. Любить старі книги та тишу.", voice: { text: "Говорить тихо, добирає слова, інколи вставляє суху іронію.", never: ["круто"] } },
      bo: { name: "Богдан", about: "Богдан, 41 рік, пекар із гострим язиком. Гучний, упертий, сміється з книжників.", voice: { text: "Говорить голосно й коротко, жартує грубувато.", never: [] } },
    }
  : {
      el: { name: "Elvira", about: "Elvira, 27, a former court scribe. She lowers her eyes when spoken to. She loves old books and silence.", voice: { text: "Speaks quietly, picks her words, dry now and then.", never: ["awesome"] } },
      bo: { name: "Bohdan", about: "Bohdan, 41, a baker with a sharp tongue. Loud, stubborn, laughs at bookish people.", voice: { text: "Loud and short, rough jokes.", never: [] } },
    };
const files = new Map();
const put = (p, v) => files.set(p, JSON.stringify(v));
const fs = {
  read: (p) => { if (!files.has(p)) throw new Error("ENOENT"); return files.get(p); },
  write: (p, c) => void files.set(p, c),
  list: (d) => [...files.keys()].filter((k) => k.startsWith(d + "/")).map((k) => k.slice(d.length + 1)),
};
put("settings.json", { tzOffset: 0 });
put("city/places.json", { districts: [], places: [{ id: "library", name: uk ? "Бібліотека" : "The library", text: uk ? "Тихі полиці й читальна зала." : "Quiet shelves and a reading room.", open: Array(8).fill(Array(7).fill(1)) }] });
for (const [id, p] of Object.entries(people)) put(`profiles/${id}.json`, { id, schedule: Array(8).fill(Array(7).fill("online")), interests: [], habits: [], ...p });
put("life/diary/bo.json", { entries: [{ at: 1, text: uk ? "Зіпсував цілу піч хліба: зачитався рецептом, який сам же й висміював." : "Ruined a whole batch: got lost in the very recipe I had laughed at." }] });

async function ask(req) {
  const r = await fetch(BASE + "/chat/completions", { method: "POST", headers: { authorization: "Bearer " + KEY, "content-type": "application/json" }, body: JSON.stringify({ model: MODEL, messages: [{ role: "system", content: req.systemPrompt }, ...req.messages], ...req.presetParams }), signal: AbortSignal.timeout(110000) });
  const j = await r.json().catch(() => ({}));
  return r.ok ? { text: j.choices?.[0]?.message?.content || "" } : { error: `HTTP ${r.status}` };
}
const DAY = 86400000;
const slot = Math.floor(Date.now() / DAY) * DAY - 10 * DAY + 12 * 3600000;
const items = [
  { id: "me-17", a: "bo", b: "el", place: "library", name: uk ? "Бібліотека" : "The library", slot, why: "aim", about: uk ? "знайти книгу про закваску" : "find a book about sourdough", at: slot - DAY, state: "ahead", tries: 0 },
  // the ids draw how it goes (`turnOf`): 17 = something small goes wrong, 2 = nothing is settled, 3 = it gets worse
  { id: "me-2", a: "el", b: "bo", place: "library", name: uk ? "Бібліотека" : "The library", slot: slot + 5 * DAY, why: "rift", at: slot + 4 * DAY, state: "ahead", tries: 0 },
  { id: "me-3", a: "el", b: "bo", place: "library", name: uk ? "Бібліотека" : "The library", slot: slot + 9 * DAY, why: "rift", at: slot + 8 * DAY, state: "ahead", tries: 0 },
];
put("meetings.json", { items });
for (const [id, lvl, feel, note] of [["me-17", "friend", 3, ""], ["me-2", "friend", -4, uk ? "Насміявся з мене при людях." : "Laughed at me in front of people."], ["me-3", "friend", -5, uk ? "Насміявся з мене при людях." : "Laughed at me in front of people."]]) {
  for (const [a, b] of [["bo", "el"], ["el", "bo"]]) put(`life/people/${a}.json`, { people: [{ key: "c:" + b, name: people[b].name, lvl, feel, note: a === "el" ? note : "" }] });
  const d = meet.readMeetings(fs);
  const x = d.items.find((m) => m.id === id);
  const answer = await ask(meet.talkRequest(fs, meet.readSettings(fs), x, d));
  const r = meet.fileTalk(fs, id, answer, x.slot + 3600000);
  if (r.error) console.log(`\n== ${id}: NOT FILED: ${r.error}\n${String(answer.text).slice(0, 800)}`);
  else console.log([`\n== ${id} (${x.why})`, ...r.meeting.talk.map((l) => `   ${people[l.by].name}: ${l.text}`), `   => ${r.meeting.sum}`, `   feel: ${JSON.stringify(r.meeting.feel)}`].join("\n"));
}
