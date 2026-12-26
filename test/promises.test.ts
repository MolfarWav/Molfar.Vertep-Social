// Agreements (docs/PROMISES.md): what was promised or is ahead is written down once a conversation goes quiet, kept in mind, and raised in time.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { agreementWhen, logItems } from "../src/screens/messenger/real";

const root = path.resolve(import.meta.dir, "..");
const load = (id: string) => import(path.join(root, "plugins", id, "plugin.js"));
const [messenger, scenes, life] = await Promise.all(["messenger", "scenes", "life"].map(load));

function makeHost() {
  const files = new Map<string, string>();
  const requests: { key: string; req: any }[] = [];
  const host = {
    fs: {
      read: (p: string) => {
        if (!files.has(p)) throw new Error("ENOENT");
        return files.get(p)!;
      },
      write: (p: string, c: string) => void files.set(p, c),
      remove: (p: string) => void [...files.keys()].filter((k) => k === p || k.startsWith(p + "/")).forEach((k) => files.delete(k)),
      list: (d: string) => {
        const out = [...files.keys()].filter((k) => k.startsWith(d + "/") && !k.slice(d.length + 1).includes("/")).map((k) => k.slice(d.length + 1));
        if (!out.length) throw new Error("ENOENT");
        return out.sort();
      },
    },
    llm: { results: {} as Record<string, unknown>, request: (key: string, req: any) => void requests.push({ key, req }) },
    net: { results: {}, request: () => {} },
  };
  return { host, files, requests };
}
type H = ReturnType<typeof makeHost>;
const put = (h: H, p: string, v: unknown) => void h.files.set(p, JSON.stringify(v));
const get = (h: H, p: string) => JSON.parse(h.files.get(p)!);
const grid = (v: unknown) => Array.from({ length: 8 }, () => Array.from({ length: 7 }, () => v));
const HOUR = 3600000;
const DAY = 24 * HOUR;
// a Wednesday, 10:00 UTC
const NOW = Date.UTC(2026, 10, 18, 10, 0, 0);
const CHAT = "chats/mavka.u1.json";
const at = <T,>(now: number, fn: () => T): T => {
  const real = Date.now;
  Date.now = () => now;
  try {
    return fn();
  } finally {
    Date.now = real;
  }
};
const call = (h: H, method: string, p: string, body?: unknown) => messenger.handleRoute({ method, path: p, ...(method === "GET" ? { query: body } : { body }) }, h.host);
const line = (who: string, when: number, text: string, o: object = {}) => ({ id: who + "-" + when, who, at: when, text, ...o });

function seed(o: { settings?: object; messages?: object[] } = {}) {
  const h = makeHost();
  put(h, "settings.json", { tzOffset: 0, quietFrom: "00:00", quietTo: "00:00", messengerInvites: true, ...o.settings });
  put(h, "you.json", { active: "u1", personas: [{ id: "u1", name: "Olena", about: "" }] });
  put(h, "profiles/mavka.json", { id: "mavka", name: "Mavka", hue: 150, source: "own", about: "x", interests: [], schedule: grid("online") });
  put(h, "city/places.json", { v: 1, districts: [], places: [{ id: "cafe", district: "centre", name: "The cafe", kind: "cafe", text: "", tags: [], seats: 2, by: "stock", open: grid(0).map((r, b) => (b === 6 ? r.map(() => 1) : r)) }] });
  put(h, CHAT, { messages: o.messages ?? [line("me", NOW - 2 * HOUR, "I have an exam tomorrow at ten"), line("them", NOW - HOUR, "I will write down the recipe for you")] });
  return h;
}
const read = (h: H, raw: unknown, now = NOW) => {
  const d = messenger.readPromises(h.host.fs);
  messenger.filePromises(h.host.fs, d, "mavka", "u1", raw, now, "them-x");
  h.host.fs.write("promises.json", JSON.stringify(d));
  return d.items;
};
const exam = { who: "person", kind: "plan", text: "Olena sits an exam", when: "2026-11-19 10:00", place: "" };
const recipe = { who: "character", kind: "promise", text: "Mavka writes down the tea recipe", when: "" };
const plan = (h: H, now: number, rand = 0) => messenger.planFirst(h.host.fs, now, () => rand);

test("a quiet conversation is read once: the call, the filing, and not again until something new is said", () => {
  const h = seed();
  expect(messenger.promisePlan(h.host.fs, NOW - HOUR + 5 * 60000)).toBeNull();
  at(NOW, () => messenger.onTick({}, h.host));
  expect(h.requests).toHaveLength(1);
  const { key, req } = h.requests[0];
  expect(key).toBe("pr:mavka:" + (NOW - HOUR) + ":u1");
  expect(req.systemPrompt).toContain("2026-11-19 Thu (tomorrow)");
  expect(req.messages[0].content).toContain("cafe = The cafe");
  expect(req.messages[0].content).toContain("Olena: I have an exam");
  h.host.llm.results = { [key]: { text: "```json\n" + JSON.stringify({ new: [exam, recipe], settled: [] }) + "\n```" } };
  at(NOW + 60000, () => messenger.onTick({}, h.host));
  h.host.llm.results = {};
  const items = get(h, "promises.json").items;
  expect(items.map((x: any) => [x.who, x.kind, x.state])).toEqual([["me", "plan", "open"], ["them", "promise", "open"]]);
  expect(items[0].due).toBe(Date.UTC(2026, 10, 19, 10));
  expect(items[1].soft).toBe(true);
  expect(messenger.promisePlan(h.host.fs, NOW + 2 * HOUR)).toBeNull();
  const chat = at(NOW + 2 * HOUR, () => call(h, "GET", "/messenger/chat", { id: "mavka" })).json.chat;
  expect(chat.promises).toHaveLength(2);
  expect(logItems(chat.messages, "mavka", [], [], chat.promises).filter((m: any) => m.agreed)).toHaveLength(1);
});

test("nothing is read with the switch or the memory off, for an ignored contact, over the day's limit, or when only the character spoke", () => {
  expect(messenger.promisePlan(seed().host.fs, NOW)).not.toBeNull();
  for (const s of [{ messengerPromises: false }, { messengerSummary: false }]) expect(messenger.promisePlan(seed({ settings: s }).host.fs, NOW)).toBeNull();
  expect(messenger.promisePlan(seed({ messages: [line("them", NOW - HOUR, "Good morning")] }).host.fs, NOW)).toBeNull();
  const ignored = seed();
  put(ignored, "contacts.json", { ignored: { mavka: 1 }, removed: {} });
  expect(messenger.promisePlan(ignored.host.fs, NOW)).toBeNull();
  const full = seed();
  put(full, "promises.json", { items: [], day: "2026-11-18", n: 15, asked: 1 });
  expect(messenger.promisePlan(full.host.fs, NOW)).toBeNull();
  expect(messenger.promisePlan(full.host.fs, NOW + 15 * HOUR)).not.toBeNull();
});

test("a failed read waits an hour and an old chat is not read from its beginning", () => {
  const h = seed();
  messenger.filePromiseRead(h.host.fs, "pr:mavka:" + (NOW - HOUR) + ":u1", { text: "no json here" }, NOW);
  expect(messenger.promisePlan(h.host.fs, NOW + 10 * 60000)).toBeNull();
  expect(messenger.promisePlan(h.host.fs, NOW + 61 * 60000)).not.toBeNull();
  expect(messenger.promisePlan(seed({ messages: [line("me", NOW - 3 * DAY, "I promise to call")] }).host.fs, NOW)).toBeNull();
});

test("times: the user's zone, a day with no hour, and slips of the model", () => {
  expect(messenger.promiseTime("2026-11-19 10:30", NOW, -120)).toEqual({ due: Date.UTC(2026, 10, 19, 8, 30), hour: true });
  expect(messenger.promiseTime("2026-11-19", NOW, 0)).toEqual({ due: Date.UTC(2026, 10, 19, 18), hour: false });
  for (const w of ["", "tomorrow", "2026-11-01", "2030-01-01", "2026-13-40"]) expect(messenger.promiseTime(w, NOW, 0)).toBeNull();
  const h = seed();
  // a day that was named and cannot be is not filed as "no day"
  expect(read(h, { new: [{ ...exam, when: "next Friday" }, { ...recipe, who: "somebody" }, "x"] })).toHaveLength(0);
});

test("a word of the character's own for an hour already gone is a word with no day; an event of the user's keeps its hour", () => {
  const h = seed();
  const [r, e] = read(h, { new: [{ ...recipe, when: "2026-11-18 09:01" }, { ...exam, when: "2026-11-18 09:30" }] });
  expect([r.soft, r.hour, r.due > NOW]).toEqual([true, undefined, true]);
  expect(e.due).toBe(Date.UTC(2026, 10, 18, 9, 30));
});

test("said twice is one agreement; a new day moves it", () => {
  const h = seed();
  read(h, { new: [exam] });
  expect(read(h, { new: [{ ...exam, text: "Olena sits an exam." }] })).toHaveLength(1);
  const items = read(h, { new: [{ ...exam, when: "2026-11-20 12:00" }] });
  expect(items).toHaveLength(1);
  expect(items[0].due).toBe(Date.UTC(2026, 10, 20, 12));
});

test("the prompt says whose word it is, when, and that its time has passed", () => {
  const h = seed();
  read(h, { new: [exam, recipe] });
  const p = { id: "mavka", name: "Mavka" };
  expect(messenger.promiseBlock(h.host.fs, p, "u1", NOW)).toContain("Olena sits an exam (Olena's own plan; tomorrow, 10:00)");
  expect(messenger.promiseBlock(h.host.fs, p, "u1", NOW)).toContain("Mavka writes down the tea recipe (Mavka's promise)");
  expect(messenger.promiseBlock(h.host.fs, p, "u1", NOW + DAY + HOUR)).toContain("today, 10:00; the time has come and gone");
  expect(messenger.promiseBlock(h.host.fs, p, "u1", NOW + 6 * DAY)).not.toContain("exam");
  expect(messenger.promiseBlock(h.host.fs, p, "u2", NOW)).toBe("");
  put(h, "settings.json", { tzOffset: 0, messengerPromises: false });
  expect(messenger.promiseBlock(h.host.fs, p, "u1", NOW)).toBe("");
});

test("an event of the user's is asked about once, after it is over, also when the last first message went unanswered", () => {
  const h = seed({ messages: [line("me", NOW - 2 * HOUR, "Exam tomorrow"), line("them", NOW, "Look at the snow", { first: true })] });
  read(h, { new: [exam] });
  const due = Date.UTC(2026, 10, 19, 10);
  expect(plan(h, due + HOUR)).toBeNull();
  const got = plan(h, due + 2 * HOUR + 60000);
  expect(got.subject.text).toContain("ask how it went");
  // it does not wait for the day's draw
  expect(plan(h, due + 2 * HOUR + 60000, 0.09)).not.toBeNull();
  expect(plan(h, due + 2 * HOUR + 60000, 0.2)).toBeNull();
  at(due + 3 * HOUR, () => messenger.onTick({}, h.host));
  h.requests.length = 0;
  h.host.llm.results = { ["fm:mavka:" + got.subject.ref + ":u1"]: { text: "How did the exam go?" } };
  at(due + 3 * HOUR, () => messenger.onTick({}, h.host));
  h.host.llm.results = {};
  expect(get(h, "promises.json").items[0].asked).toBe(due + 3 * HOUR);
  expect(plan(h, due + DAY)).toBeNull();
});

test("no message about it when the two have talked since, when it is long past, or when the user asked not to be disturbed", () => {
  const due = Date.UTC(2026, 10, 19, 10);
  const talked = seed({ messages: [line("me", due + 3 * HOUR, "I passed!"), line("them", due + 3 * HOUR + 1000, "Wonderful!")] });
  read(talked, { new: [exam] });
  expect(messenger.dueSubject(talked.host.fs, { id: "mavka" }, get(talked, CHAT), "u1", due + 5 * HOUR, messenger.readPromises(talked.host.fs).items)).toBeNull();
  const h = seed();
  read(h, { new: [exam] });
  const subject = (t: number) => messenger.dueSubject(h.host.fs, { id: "mavka" }, get(h, CHAT), "u1", t, messenger.readPromises(h.host.fs).items);
  expect(subject(due + 5 * HOUR)).not.toBeNull();
  expect(subject(due + 3 * DAY)).toBeNull();
  put(h, "mystatus.json", { status: "dnd" });
  expect(plan(h, due + 5 * HOUR)).toBeNull();
});

test("the character keeps its own word: it writes the next day, and a day later the word is kept", () => {
  const h = seed();
  read(h, { new: [recipe] });
  const got = plan(h, NOW + 21 * HOUR);
  expect(got.subject.text).toContain("You gave them your word");
  const d = get(h, "promises.json");
  d.items[0].asked = NOW + 21 * HOUR;
  put(h, "promises.json", d);
  expect(messenger.settlePromises(h.host.fs, NOW + 22 * HOUR).items[0].state).toBe("open");
  expect(messenger.settlePromises(h.host.fs, NOW + 46 * HOUR).items[0].state).toBe("kept");
});

test("settled: kept, called off, and broken only for a word whose time has come", () => {
  const h = seed();
  const [e, r] = read(h, { new: [exam, { ...recipe, who: "person", when: "2026-11-19" }] });
  read(h, { settled: [{ id: r.id, now: "broken" }, { id: "pm-unknown", now: "kept" }] });
  expect(get(h, "promises.json").items.map((x: any) => x.state)).toEqual(["open", "off"]);
  read(h, { settled: [{ id: e.id, now: "broken" }] }, NOW + 2 * DAY);
  expect(get(h, "promises.json").items[0].state).toBe("off");
  const k = seed();
  const [w] = read(k, { new: [{ ...recipe, who: "person", when: "2026-11-19" }] });
  read(k, { settled: [{ id: w.id, now: "broken" }] }, NOW + 2 * DAY);
  expect(get(k, "promises.json").items[0].state).toBe("broken");
  expect(life.wordsSince(k.host.fs, "mavka", NOW)).toHaveLength(1);
  expect(life.wordsSince(k.host.fs, "mavka", NOW + 3 * DAY)).toHaveLength(0);
});

test("meeting at a place of the town: the character is there, a new hour moves it, a shut place stays an agreement", () => {
  const h = seed();
  const meet = { who: "both", kind: "promise", text: "Mavka and Olena meet at the cafe", when: "2026-11-18 19:00", place: "cafe" };
  expect(read(h, { new: [meet] })).toHaveLength(0);
  const [i] = messenger.readInvites(h.host.fs);
  expect([i.state, i.agreed, i.slot]).toEqual(["yes", true, Date.UTC(2026, 10, 18, 18)]);
  expect(messenger.inviteLines(h.host.fs, { id: "mavka" }, "u1", NOW).line).toContain("You and Olena agreed to meet in the town: at The cafe, today");
  read(h, { new: [{ ...meet, when: "2026-11-19 20:00" }] });
  expect(messenger.readInvites(h.host.fs).map((x: any) => x.slot)).toEqual([Date.UTC(2026, 10, 19, 18)]);
  expect(read(h, { new: [{ ...meet, when: "2026-11-19 12:00" }] })).toHaveLength(1);
});

test("a scene that ended hands over its agreements once, each to its own character", () => {
  const h = seed();
  const s = { id: "sc-1", place: { id: "cafe", name: "The cafe" }, participants: ["mavka"], persona: "u1", state: "ended", ended: NOW - HOUR, log: [], outcome: { summary: "x", promises: { new: [{ about: "mavka", ...recipe }, { about: "other", ...exam }], settled: [] } } };
  put(h, "scenes/sc-1.json", s);
  expect(messenger.settlePromises(h.host.fs, NOW).items).toHaveLength(1);
  expect(messenger.settlePromises(h.host.fs, NOW + HOUR).items).toHaveLength(1);
});

test("the end of a scene asks for agreements, files them, and a scene for two knows the ones that stand", () => {
  const h = seed();
  read(h, { new: [exam] });
  const id = messenger.readPromises(h.host.fs).items[0].id;
  put(h, "scenes/sc-1.json", { id: "sc-1", place: { id: "cafe", name: "The cafe" }, participants: ["mavka"], persona: "u1", state: "active", started: NOW, scenario: { premise: "Tea.", goals: {}, beats: [], end: "" }, note: { text: "", upto: 0 }, log: [{ id: "a", by: "me", at: NOW, say: "Hi" }, { id: "b", by: "mavka", at: NOW, say: "Hello" }] });
  const sc = scenes.readScene(h.host.fs, "sc-1");
  const settings = scenes.readSettings(h.host.fs);
  const end = scenes.endRequest(h.host.fs, settings, sc, NOW);
  expect(end.systemPrompt).toContain('"promises"');
  expect(end.messages[0].content).toContain(id + ": Olena sits an exam");
  const turn = scenes.turnRequest(h.host.fs, settings, sc, NOW);
  expect(turn.systemPrompt + turn.messages.map((m: any) => m.content).join("")).toContain("Olena sits an exam (Olena's own plan; tomorrow, 10:00)");
  scenes.fileEnd(h.host.fs, "sc-1", { text: JSON.stringify({ summary: "They talked.", facts: [], mood: {}, feel: {}, promises: { new: [recipe], settled: [{ id, now: "off" }] } }) }, NOW + HOUR);
  expect(scenes.readScene(h.host.fs, "sc-1").outcome.promises.new[0].about).toBe("mavka");
  expect(messenger.settlePromises(h.host.fs, NOW + HOUR).items.map((x: any) => x.state)).toEqual(["off", "open"]);
  put(h, "settings.json", { tzOffset: 0, messengerPromises: false });
  expect(scenes.endRequest(h.host.fs, scenes.readSettings(h.host.fs), sc, NOW).systemPrompt).not.toContain('"promises"');
});

test("the user's buttons, and what goes with the chat, the contact and the persona", () => {
  const h = seed();
  const [e, r] = read(h, { new: [exam, recipe] });
  const act = (promise: string, a: string) => at(NOW, () => call(h, "POST", "/messenger/promise", { id: "mavka", promise, act: a }));
  expect(act(e.id, "kept").json.chat.promises.map((x: any) => x.state).sort()).toEqual(["kept", "open"]);
  expect(life.wordsSince(h.host.fs, "mavka", 0)).toHaveLength(0);
  expect(act(r.id, "off").json.chat.promises).toHaveLength(1);
  expect(act(e.id, "delete").json.chat.promises).toHaveLength(0);
  expect(act(e.id, "delete").status).toBe(404);
  expect(act(r.id, "nonsense").status).toBe(400);
  at(NOW, () => call(h, "POST", "/messenger/clear", { id: "mavka" }));
  expect(messenger.readPromises(h.host.fs).items).toHaveLength(0);
  read(h, { new: [exam] });
  put(h, "you.json", { active: "", personas: [] });
  expect(messenger.settlePromises(h.host.fs, NOW).items).toHaveLength(0);
});

test("the page writes the day of an agreement, with the hour only when one was named", () => {
  const t = (k: string) => k;
  const d = new Date(2026, 10, 19, 10).getTime();
  const x = { id: "a", who: "me", kind: "plan", text: "x", state: "open" } as const;
  expect(agreementWhen({ ...x, due: d, hour: true }, d - DAY, "en", t)).toBe("messenger.invite.tomorrow, 10:00");
  expect(agreementWhen({ ...x, due: d }, d, "en", t)).toBe("messenger.today");
  expect(agreementWhen(x, d, "en", t)).toBe("");
});

test("the shared block is the same in the messenger and the scenes", () => {
  const block = (id: string) => {
    const s = readFileSync(path.join(root, "plugins", id, "plugin.js"), "utf8").replace(/\r\n/g, "\n");
    return s.slice(s.indexOf("// <promise-shared>"), s.indexOf("// </promise-shared>"));
  };
  expect(block("messenger").length).toBeGreaterThan(1000);
  expect(block("scenes")).toBe(block("messenger"));
});
