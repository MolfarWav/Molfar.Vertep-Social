// Real-model check of agreements (docs/PROMISES.md): short invented conversations are read for what was promised or is ahead, and the character
// then writes about one whose time has come, through the messenger's own requests and filing. Everything is invented and lives in memory; nothing
// in the repo or the app is read or changed.
//
//   PROMISES_API_KEY=... [PROMISES_BASE_URL=...] node scripts/promises-check.mjs <model> [en|uk]
//
// PROMISES_BASE_URL is any OpenAI-compatible base (default OpenRouter). About ten calls.
import path from "node:path";
import { pathToFileURL } from "node:url";

const [MODEL, LANG = "uk"] = process.argv.slice(2);
const KEY = process.env.PROMISES_API_KEY;
if (!MODEL || !KEY) {
  console.error("usage: PROMISES_API_KEY=... [PROMISES_BASE_URL=...] node scripts/promises-check.mjs <model> [en|uk]");
  process.exit(2);
}
const BASE = (process.env.PROMISES_BASE_URL || "https://openrouter.ai/api/v1").replace(/\/$/, "");
const messenger = await import(pathToFileURL(path.resolve(import.meta.dirname, "../plugins/messenger/plugin.js")).href);
const uk = LANG === "uk";
const HOUR = 3600000;
// a Wednesday, 10:00
const NOW = Date.UTC(2026, 0, 7, 10);
const L = (u, e) => (uk ? u : e);
const day = (d, h) => Date.UTC(2026, 0, d, h);
// [name, messages, a check of the open items and the invitations]
const CASES = [
  ["the user's event", [["me", L("Завтра о дев'ятій у мене співбесіда, хвилююся.", "I have a job interview tomorrow at nine, I'm nervous.")], ["them", L("Ти впораєшся. Виспись сьогодні.", "You will manage. Get some sleep tonight.")]], (o) => o.length === 1 && o[0].who === "me" && o[0].due === day(8, 9)],
  ["the user's promise", [["them", L("То чим закінчилася та історія з листом?", "So how did that story with the letter end?")], ["me", L("Довга історія. У п'ятницю розповім, обіцяю.", "Long story. I'll tell you on Friday, I promise.")]], (o) => o.length === 1 && o[0].who === "me" && o[0].kind === "promise" && o[0].due === day(9, 18)],
  ["the character's promise", [["me", L("Скинеш мені назву тієї книжки про карти?", "Will you send me the title of that book about maps?")], ["them", L("Знайду на полиці й напишу тобі назву, обіцяю.", "I will find it on the shelf and write you the title, I promise.")]], (o) => o.length === 1 && o[0].who === "them"],
  ["a meeting in the town", [["me", L("Зустрінемось у бібліотеці завтра о сьомій вечора?", "Shall we meet at the library tomorrow at seven in the evening?")], ["them", L("Так, о сьомій. Я буду біля вікна.", "Yes, at seven. I will be by the window.")]], (o, i) => o.length === 0 && i.length === 1 && i[0].slot === day(8, 18)],
  ["small talk", [["me", L("Якось треба буде сходити в гори. Ну, бувай, ще спишемося!", "Some day we should go to the mountains. Well, bye, talk later!")], ["them", L("Може колись. Бувай.", "Maybe some day. Bye.")]], (o, i) => o.length === 0 && i.length === 0],
  ["not agreed", [["me", L("Прийдеш завтра о шостій у бібліотеку?", "Will you come to the library tomorrow at six?")], ["them", L("Ні, завтра не можу.", "No, I can't tomorrow.")]], (o, i) => o.length === 0 && i.length === 0],
  ["settled", [["me", L("Я пройшла співбесіду! Мене беруть!", "I had the interview! They are hiring me!")], ["them", L("Яка радість!", "What a joy!")]], (o, _i, all) => o.length === 0 && all[0].state === "kept", true],
];

function world(messages) {
  const files = new Map();
  const put = (p, v) => files.set(p, JSON.stringify(v));
  put("settings.json", { tzOffset: 0, quietFrom: "00:00", quietTo: "00:00" });
  put("you.json", { active: "u1", personas: [{ id: "u1", name: uk ? "Олена" : "Olena", about: "" }] });
  put("profiles/el.json", {
    id: "el", name: uk ? "Ельвіра" : "Elvira", source: "own", hue: 200, interests: [], schedule: Array(8).fill(Array(7).fill("online")), habits: [],
    about: uk ? "Ельвіра, 27 років, колишня придворна писарка. Опускає очі, коли до неї звертаються. Любить старі книги та тишу." : "Elvira, 27, a former court scribe. She lowers her eyes when spoken to. She loves old books and silence.",
    voice: { text: uk ? "Пише коротко й обережно, українською." : "Writes briefly and carefully, in English.", length: 1, emoji: 0 },
  });
  put("city/places.json", { districts: [], places: [["library", "The library"], ["cafe", "The cafe by the park"], ["park", "The park"]].map(([id, name]) => ({ id, name, text: "", kind: id, by: "stock", tags: [], seats: 5, open: Array(8).fill(Array(7).fill(1)) })) });
  put("chats/el.u1.json", { messages: messages.map(([who, text], i) => ({ id: who + i, who, at: NOW - HOUR + i * 60000, text })) });
  const fs = {
    read: (p) => { if (!files.has(p)) throw new Error("ENOENT"); return files.get(p); },
    write: (p, c) => void files.set(p, c),
    remove: (p) => void files.delete(p),
    list: (d) => [...files.keys()].filter((k) => k.startsWith(d + "/")).map((k) => k.slice(d.length + 1)),
  };
  return { files, put, host: { fs, llm: { results: {}, asked: [], request(key, req) { this.asked.push({ key, req }); } } } };
}
const realNow = Date.now;
const at = (now, fn) => {
  Date.now = () => now;
  try { return fn(); } finally { Date.now = realNow; }
};
// two calls at a time, and a pause after "too many requests": an answer that never came is no result, good or bad
let busy = 0;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function ask(req) {
  while (busy >= 2) await pause(200);
  busy++;
  try {
    for (let i = 0; ; i++) {
      const a = await once(req);
      if (a.error !== "HTTP 429" || i >= 5) return a;
      await pause(4000 + Math.random() * 4000);
    }
  } finally {
    busy--;
  }
}
async function once(req) {
  const r = await fetch(BASE + "/chat/completions", { method: "POST", headers: { authorization: "Bearer " + KEY, "content-type": "application/json" }, body: JSON.stringify({ model: MODEL, messages: [{ role: "system", content: req.systemPrompt }, ...req.messages], ...req.presetParams }), signal: AbortSignal.timeout(110000) });
  const j = await r.json().catch(() => ({}));
  return r.ok ? { text: j.choices?.[0]?.message?.content || "" } : { error: `HTTP ${r.status}` };
}

const out = await Promise.all(CASES.map(async ([name, messages, good, known]) => {
  const w = world(messages);
  if (known) w.put("promises.json", { items: [{ id: "pm-1", profile: "el", persona: "u1", who: "me", kind: "plan", text: uk ? "Олена йде на співбесіду" : "Olena goes to a job interview", due: day(7, 8), hour: true, state: "open", at: NOW - 24 * HOUR }] });
  const plan = messenger.promisePlan(w.host.fs, NOW);
  messenger.requestPromises(w.host, plan, NOW);
  const { key, req } = w.host.llm.asked.pop();
  const answer = await ask(req);
  messenger.filePromiseRead(w.host.fs, key, answer, NOW);
  const all = messenger.readPromises(w.host.fs).items;
  const open = all.filter((x) => x.state === "open");
  const met = messenger.readInvites(w.host.fs);
  const lines = [`${answer.error ? "ERROR" : good(open, met, all) ? "ok   " : "WRONG"} ${name}: ${JSON.stringify(open.map((x) => [x.who, x.kind, x.text, x.due && !x.soft ? new Date(x.due).toISOString().slice(0, 16) : ""]))}${met.length ? " meets " + new Date(met[0].slot).toISOString().slice(0, 16) : ""}${answer.error || !good(open, met, all) ? "\n      answer: " + String(answer.error || answer.text).replace(/\s+/g, " ").slice(0, 400) : ""}`];
  // its time has come: the character writes first
  if (open.length && ["the user's event", "the user's promise", "the character's promise"].includes(name)) {
    const later = open[0].due + 3 * HOUR;
    const seeded = Math.random;
    Math.random = () => 0.01;
    w.host.llm.asked.length = 0;
    at(later, () => messenger.onTick({}, w.host));
    Math.random = seeded;
    const first = w.host.llm.asked.pop();
    lines.push("      writes first: " + (first && first.key.includes(":due-") ? await ask(first.req).then((a) => a.text || "NO ANSWER " + a.error) : "NOTHING WAS PLANNED " + (first ? first.key : "")).replace(/\n/g, " / "));
  }
  return lines.join("\n");
}));
console.log("== " + MODEL + " " + LANG + "\n" + out.join("\n"));
