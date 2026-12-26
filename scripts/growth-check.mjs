// Real-model check of growth (docs/GROWTH.md): one invented character lives through four weeks (three that open her up, one that closes her): scenes,
// a diary, talks with a friend, a club, the forum, a rumour. The
// growth plugin reviews each week on a real model through its own tick. Prints what was proposed, what the checks let through, and the
// description at the end. Everything is invented and lives in memory; nothing in the repo or the app is read or changed.
//
//   GROWTH_API_KEY=... [GROWTH_BASE_URL=...] node scripts/growth-check.mjs <model> [en|uk]
//
// GROWTH_BASE_URL is any OpenAI-compatible base (default OpenRouter).
import path from "node:path";
import { pathToFileURL } from "node:url";

const [MODEL, LANG = "uk"] = process.argv.slice(2);
const KEY = process.env.GROWTH_API_KEY;
if (!MODEL || !KEY) {
  console.error("usage: GROWTH_API_KEY=... [GROWTH_BASE_URL=...] node scripts/growth-check.mjs <model> [en|uk]");
  process.exit(2);
}
const BASE = (process.env.GROWTH_BASE_URL || "https://openrouter.ai/api/v1").replace(/\/$/, "");
const growth = await import(pathToFileURL(path.resolve(import.meta.dirname, "../plugins/growth/plugin.js")).href);

const DAY = 86400000;
const T0 = Date.UTC(2026, 0, 5, 12);
const uk = LANG === "uk";
const profile = uk
  ? { about: "Ельвіра, 27 років, колишня придворна писарка. Вона невпевнена в собі й опускає очі, коли до неї звертаються. Любить старі книги та тишу. Говорить старомодно й ввічливо.", fears: ["натовпу і чужих поглядів"], wants: ["щоб її лишили в спокої"], habits: ["ховає руки в рукави"] }
  : { about: "Elvira, 27, a former court scribe. She is unsure of herself and lowers her eyes when spoken to. She loves old books and silence. She speaks in an old-fashioned, polite way.", fears: ["crowds and strangers' eyes"], wants: ["to be left in peace"], habits: ["hides her hands in her sleeves"] };
const weeks = uk
  ? [
      ["Марко спитав її згоди, перш ніж узяти за руку. Вона вперше сама назвала своє ім'я й погодилася на прогулянку людною площею.", ["Допомогла в бібліотеці розібрати стару книгу обліку. Мені подякували.", "Пройшла через ринок сама. Серце калатало, але я дійшла."]],
      ["На площі незнайомець нагримав на Марка, і Ельвіра тихо, але твердо попросила його замовкнути. Марко був вражений.", ["Знову вела облік у бібліотеці, вже без помилок.", "Сиділа в кав'ярні біля вікна й дивилася людям в очі."]],
      ["Ельвіра сама запросила Марка на свято міста й танцювала серед людей. Сказала, що більше не хоче ховатися.", ["Мене попросили навчити нову помічницю вести облік.", "Посперечалася з пекарем про ціну і не відступила."]],
      ["Марко при всіх висміяв її й розповів чужим те, що вона довірила йому. Вона пішла не попрощавшись.", ["Третій день не виходжу. Не хочу нікого бачити.", "Не відчинила навіть сусідці. Кому тепер вірити?"]],
    ]
  : [
      ["Marko asked for her consent before taking her hand. For the first time she gave her name herself and agreed to walk across a crowded square.", ["Helped the library sort an old ledger. They thanked me.", "Crossed the market alone. My heart pounded, but I made it."]],
      ["A stranger shouted at Marko in the square, and Elvira quietly but firmly told him to stop. Marko was struck by it.", ["Kept the library's ledger again, no mistakes this time.", "Sat at the cafe window and looked people in the eye."]],
      ["Elvira invited Marko to the town fair herself and danced among people. She said she does not want to hide any more.", ["They asked me to teach the new assistant to keep the ledger.", "Argued with the baker over a price and did not back down."]],
      ["Marko mocked her in front of everyone and told strangers what she had confided to him. She left without a goodbye.", ["Third day I have not gone out. I want to see no one.", "Did not open the door even to the neighbour. Whom can I trust now?"]],
    ];

// the rest of the town, a line per week: [a talk with the friend, the club, the forum]; "me" is the character
const town = uk
  ? [
      [["ada|Ходи зі мною в сад, покажу свої троянди.", "me|Я ніколи не садила квітів.", "ada|То навчу. Тримай лопатку.", "me|Дякую. Мені сподобалося."], ["bo|Книги нікому не потрібні.", "me|Потрібні. Мені.", "ada|Добре сказано!", "bo|Ну гаразд."], ["me|Знайшла рідкісну книгу обліку, їй сто років.", "ada|Покажи ще, це чудово!"]],
      [["me|Моя троянда пустила листок!", "ada|Бачиш, у тебе легка рука.", "me|Завтра посаджу ще дві.", "ada|Чекаю."], ["me|Хто хоче разом читати щочетверга?", "ada|Я!", "bo|Я теж прийду, хоч і бурчу.", "me|Чудово."], ["me|Розповім, як читати старі почерки.", "bo|Корисно, дякую."]],
      [["ada|Ти тепер садиш без мене?", "me|Так, уже п'ять кущів.", "ada|Пишаюся тобою.", "me|Я теж трохи пишаюся."], ["bo|Веди читання ти, у тебе виходить.", "me|Добре, поведу.", "ada|Ура.", "bo|Слухаємо."], ["me|Не згодна з Богданом: старе не означає мертве.", "bo|Гострий у тебе язик. Поважаю."]],
      [["ada|Де ти? Троянди сохнуть.", "me|Не хочу говорити.", "ada|Я поруч, коли схочеш.", "me|Добре."], ["bo|Кажуть, вона всім усе розповідає.", "ada|Припини.", "me|Я піду.", "bo|От і йди."], ["bo|Чув про твої таємниці, смішно.", "ada|Богдане, соромно."]],
    ]
  : [
      [["ada|Come to my garden, I'll show you the roses.", "me|I have never planted a flower.", "ada|I'll teach you. Hold the trowel.", "me|Thank you. I liked it."], ["bo|Nobody needs books.", "me|I do.", "ada|Well said!", "bo|All right then."], ["me|I found a rare ledger, a hundred years old.", "ada|Show us more, it's wonderful!"]],
      [["me|My rose has a new leaf!", "ada|See, you have a light hand.", "me|I'll plant two more tomorrow.", "ada|I'll wait."], ["me|Who wants to read together on Thursdays?", "ada|Me!", "bo|I'll come too, grumbling.", "me|Wonderful."], ["me|Here is how to read old handwriting.", "bo|Useful, thanks."]],
      [["ada|You plant without me now?", "me|Yes, five bushes already.", "ada|I'm proud of you.", "me|So am I, a little."], ["bo|You lead the reading, you're good at it.", "me|All right, I will.", "ada|Hooray.", "bo|We're listening."], ["me|I disagree with Bo: old does not mean dead.", "bo|A sharp tongue. Respect."]],
      [["ada|Where are you? The roses are drying.", "me|I don't want to talk.", "ada|I'm here when you do.", "me|All right."], ["bo|They say she tells everybody everything.", "ada|Stop it.", "me|I'm leaving.", "bo|Go then."], ["bo|Heard your secrets, funny.", "ada|Shame on you, Bo."]],
    ];

const files = new Map();
const put = (p, v) => files.set(p, JSON.stringify(v));
const get = (p) => (files.has(p) ? JSON.parse(files.get(p)) : null);
let request = null;
let results = {};
const fsx = {
  read: (p) => { if (!files.has(p)) throw new Error("ENOENT"); return files.get(p); },
  write: (p, c) => void files.set(p, c),
  remove: (p) => void files.delete(p),
  list: (d) => { const o = [...files.keys()].filter((k) => k.startsWith(d + "/") && !k.slice(d.length + 1).includes("/")).map((k) => k.slice(d.length + 1)); if (!o.length) throw new Error("ENOENT"); return o; },
};
const host = { fs: fsx, get llm() { return { results, request: (key, req) => { request = { key, req }; } }; } };
put("settings.json", { tzOffset: 0 });
put("you.json", { active: "u1", personas: [{ id: "u1", name: uk ? "Марко" : "Marko" }] });
put("profiles/elvira.json", { id: "elvira", name: uk ? "Ельвіра" : "Elvira", adult: true, about: profile.about, habits: profile.habits.map((text, i) => ({ id: "h" + i, text })), interests: [], voice: {}, inner: { traits: { confidence: 15, shyness: 85 }, spectra: { suspicious_trusting: 35 }, wants: profile.wants, fears: profile.fears } });

put("profiles/ada.json", { id: "ada", name: uk ? "Адель" : "Adele", about: uk ? "Садівниця, тепла й весела." : "A gardener, warm and merry.", interests: [uk ? "троянди" : "roses"], habits: [{ id: "h", text: uk ? "наспівує за роботою" : "hums at work" }], voice: {} });
put("profiles/bo.json", { id: "bo", name: uk ? "Богдан" : "Bogdan", about: uk ? "Буркотливий рибалка." : "A gruff fisher.", interests: [uk ? "риба" : "fish"], habits: [], voice: {} });
put("life/people/elvira.json", { people: [{ key: "c:ada", name: uk ? "Адель" : "Adele", lvl: "friend", feel: 5, marks: [] }, { key: "c:bo", name: uk ? "Богдан" : "Bogdan", lvl: "acquaintance", feel: -3, marks: [] }] });
const work = [], talk = [], club = [], posts = [];
const lines = (list, at) => list.map((l, i) => ({ id: "m" + at + i, by: l.split("|")[0].replace(/^me$/, "elvira"), at: at + i * 60000, text: l.split("|")[1] }));

async function ask(req) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(BASE + "/chat/completions", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + KEY }, signal: AbortSignal.timeout(90000), body: JSON.stringify({ model: MODEL, messages: [{ role: "system", content: req.systemPrompt }, ...req.messages], ...req.presetParams, ...(i === 0 ? { reasoning_effort: "none" } : {}) }) }).catch((e) => ({ ok: false, status: e.message }));
    const j = r.ok ? await r.json().catch(() => null) : null;
    const text = j?.choices?.[0]?.message?.content;
    if (text) return { text };
    if (i === 2) return { error: "no answer: " + r.status };
  }
}
const realNow = Date.now;
const tick = (now, r = {}) => { results = r; Date.now = () => now; try { growth.onTick({}, host); } finally { Date.now = realNow; results = {}; } };
const entries = [];
for (const [w, [scene, days]] of weeks.entries()) {
  const now = T0 + w * 7.5 * DAY;
  days.forEach((text, i) => entries.push({ id: `w${w}d${i}`, at: now - (2 - i) * DAY, text }));
  put("life/diary/elvira.json", { entries });
  put(`scenes/sc-w${w}.json`, { id: `sc-w${w}`, state: "ended", persona: "u1", participants: ["elvira"], outcome: { summary: scene, facts: [], mood: {}, at: now - 3600000 } });
  talk.push(...lines(town[w][0], now - 30 * 3600000));
  club.push(...lines(town[w][1], now - 28 * 3600000));
  posts.push(...lines(town[w][2], now - 26 * 3600000));
  put("chatter/ada__elvira.json", { a: "ada", b: "elvira", messages: talk });
  put("clubs/c1.json", { id: "c1", name: uk ? "Книжковий клуб" : "Book club", members: ["elvira", "ada", "bo"], messages: club });
  put("forum/topics/t1.json", { id: "t1", title: uk ? "Старі книги" : "Old books", by: "elvira", lastAt: now, posts });
  if (w === 3) put("forum/gossip.json", { items: [{ id: "g1", kind: "rift", about: ["elvira", "ada"], by: "bo", at: now - 5 * 3600000, topic: "t1", tone: "sharp" }] });
  put("city/places.json", { places: [{ id: "library", name: uk ? "Бібліотека" : "The library", text: uk ? "Тихі полиці та книги обліку." : "Quiet shelves and ledgers." }] });
  if (w < 3) work.push(...[4, 3, 2].map((d) => ({ at: now - d * DAY, day: new Date(now - d * DAY).toISOString().slice(0, 10), place: "library", n: 2 })));
  put("city/purses.json", { v: 1, last: "", coins: {}, work: { elvira: work } });
  request = null;
  tick(now);
  if (!request) { console.log("week", w + 1, "NO REQUEST"); continue; }
  const before = get("growth/elvira.json");
  if (process.env.GROWTH_SHOW) console.log(request.req.messages[0].content);
  const answer = await ask(request.req);
  tick(now + 60000, { [request.key]: answer });
  const g = get("growth/elvira.json");
  console.log(`\n=== week ${w + 1} ===\nproposed: ${answer.error || answer.text.replace(/\s+/g, " ").slice(0, 1800)}`);
  for (const c of g.changes.slice(before.changes.length)) console.log("  HAPPENED", c.title, "|", c.part || "-", "|", c.old || "", "=>", c.new ?? "", JSON.stringify(c.numbers || {}), "from", (c.from || []).map((f) => f.src + (f.who.length ? "(" + f.who.join(",") + ")" : "")).join(" "));
  for (const s of g.seeds) console.log("  BEGUN x" + s.seen, s.title, "|", s.part, "|", s.old, "=>", s.new);
  for (const s of g.skills) console.log("  SKILL", s.name, s.xp, "levels", s.steps.map((x) => x.level).join(">") || "-", "|", s.why, "|", s.from.map((f) => f.src).join(" "));
  if (g.failed) console.log("  FAILED", g.failed);
}
Date.now = () => T0 + 30 * DAY;
const v = growth.viewOf(fsx, "elvira", Date.now());
console.log("\n=== now ===\n" + JSON.stringify(v.now, null, 1) + "\n" + JSON.stringify(v.numbers));
