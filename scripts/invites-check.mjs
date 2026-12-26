// Real-model check of invitations (docs/INVITES.md): an invented character writes an invitation, then answers four things the user may say to it
// (yes, no, something else, and the day after a broken promise), through the messenger's own requests and filing. Everything is invented and
// lives in memory; nothing in the repo or the app is read or changed.
//
//   INVITES_API_KEY=... [INVITES_BASE_URL=...] node scripts/invites-check.mjs <model> [en|uk]
//
// INVITES_BASE_URL is any OpenAI-compatible base (default OpenRouter). About five calls.
import path from "node:path";
import { pathToFileURL } from "node:url";

const [MODEL, LANG = "uk"] = process.argv.slice(2);
const KEY = process.env.INVITES_API_KEY;
if (!MODEL || !KEY) {
  console.error("usage: INVITES_API_KEY=... [INVITES_BASE_URL=...] node scripts/invites-check.mjs <model> [en|uk]");
  process.exit(2);
}
const BASE = (process.env.INVITES_BASE_URL || "https://openrouter.ai/api/v1").replace(/\/$/, "");
const messenger = await import(pathToFileURL(path.resolve(import.meta.dirname, "../plugins/messenger/plugin.js")).href);
const uk = LANG === "uk";
const HOUR = 3600000;
const NOW = Date.UTC(2026, 0, 7, 10);
const say = uk
  ? { yes: "Прийду, чекай мене.", no: "Не вийде, вибач, маю справи.", other: "А що ти сьогодні снідала?", back: "Привіт. Як ти?" }
  : { yes: "I will come, wait for me.", no: "I can't, sorry, I have things to do.", other: "What did you have for breakfast?", back: "Hi. How are you?" };

function world() {
  const files = new Map();
  const put = (p, v) => files.set(p, JSON.stringify(v));
  put("settings.json", { tzOffset: 0, quietFrom: "00:00", quietTo: "00:00", messengerPerDay: 50 });
  put("you.json", { active: "u1", personas: [{ id: "u1", name: uk ? "Орест" : "Orest", about: "" }] });
  put("profiles/el.json", {
    id: "el", name: uk ? "Ельвіра" : "Elvira", source: "own", hue: 200, interests: uk ? ["старі книги", "каліграфія"] : ["old books", "calligraphy"], schedule: Array(8).fill(Array(7).fill("online")), habits: [],
    about: uk ? "Ельвіра, 27 років, колишня придворна писарка. Опускає очі, коли до неї звертаються. Любить старі книги та тишу." : "Elvira, 27, a former court scribe. She lowers her eyes when spoken to. She loves old books and silence.",
    voice: { text: uk ? "Пише коротко й обережно, українською." : "Writes briefly and carefully, in English.", length: 1, emoji: 0 },
  });
  put("life/people/el.json", { people: [{ key: "u:u1", name: "Orest", lvl: "friend", feel: 3, seen: 20, toMe: 20, fromMe: 20, first: 1, last: 2 }] });
  put("city/places.json", { districts: [], places: [{ id: "library", name: "The library", text: "Quiet shelves, old maps and a reading room.", kind: "library", by: "stock", tags: ["books"], seats: 5, open: Array(8).fill(Array(7).fill(1)) }] });
  const fs = {
    read: (p) => { if (!files.has(p)) throw new Error("ENOENT"); return files.get(p); },
    write: (p, c) => void files.set(p, c),
    remove: (p) => void files.delete(p),
    list: (d) => [...files.keys()].filter((k) => k.startsWith(d + "/")).map((k) => k.slice(d.length + 1)),
  };
  const host = { fs, llm: { results: {}, asked: [], request(key, req) { this.asked.push({ key, req }); } } };
  return { files, put, host, get: (p) => JSON.parse(files.get(p)) };
}
const realNow = Date.now;
const at = (now, fn) => {
  Date.now = () => now;
  try { return fn(); } finally { Date.now = realNow; }
};
async function ask(req) {
  const r = await fetch(BASE + "/chat/completions", { method: "POST", headers: { authorization: "Bearer " + KEY, "content-type": "application/json" }, body: JSON.stringify({ model: MODEL, messages: [{ role: "system", content: req.systemPrompt }, ...req.messages], ...req.presetParams }), signal: AbortSignal.timeout(110000) });
  const j = await r.json().catch(() => ({}));
  return r.ok ? { text: j.choices?.[0]?.message?.content || "" } : { error: `HTTP ${r.status}` };
}

const w = world();
// the plan draws with a low number so the invitation is what it picks
const seeded = Math.random;
Math.random = () => 0.01;
at(NOW, () => messenger.onTick({}, w.host));
Math.random = seeded;
const first = w.host.llm.asked.pop();
if (!first || !first.key.includes(":inv-")) throw new Error("no invitation was planned");
w.host.llm.results = { [first.key]: await ask(first.req) };
at(NOW + 60000, () => messenger.onTick({}, w.host));
const inv = w.get("invites.json").items[0];
const chatFile = [...w.files.keys()].find((k) => k.startsWith("chats/"));
console.log(`== ${MODEL}\ninvitation (${inv ? inv.state + ", " + new Date(inv.slot).toISOString() : "NOT FILED"}): ${chatFile ? w.get(chatFile).messages[0].text : JSON.stringify(w.host.llm.results)}`);
if (!inv) process.exit(1);
const saved = { invites: w.files.get("invites.json"), chat: w.files.get(chatFile) };
await Promise.all(Object.entries(say).map(async ([k, text]) => {
  const v = world();
  v.files.set("invites.json", saved.invites);
  v.files.set(chatFile, saved.chat);
  let now = NOW + HOUR;
  if (k === "back") {
    v.put("invites.json", { items: [{ ...inv, state: "yes" }] });
    now = inv.slot + 20 * HOUR;
  }
  const r = at(now, () => messenger.handleRoute({ method: "POST", path: "/messenger/send", body: { id: "el", text } }, v.host));
  const answer = await ask(v.host.llm.asked[0].req);
  v.host.llm.results = { reply: answer };
  at(now, () => messenger.handleRoute({ method: "POST", path: "/messenger/send", body: { id: "el", text }, stash: r.stash }, v.host));
  const last = v.get(chatFile).messages.at(-1);
  const want = { yes: "yes", no: "no", other: "asked", back: "missed" }[k];
  const got = v.get("invites.json").items[0].state;
  console.log(`-- ${k}: "${text}" -> ${got === want ? "ok" : "WRONG"} (${got})${/\[\[/.test(last.text) ? " MARK LEFT IN THE TEXT" : ""}\n   ${last.who === "them" ? last.text.replace(/\n/g, " / ") : "NO ANSWER " + JSON.stringify(answer).slice(0, 300)}`);
}));
