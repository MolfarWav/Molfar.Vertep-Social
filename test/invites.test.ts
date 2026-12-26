// Invitations (docs/INVITES.md): a character asks the user to a place of the town, really waits there, and remembers what came of it.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { inviteDay, inviteHours, logItems, standingInvite } from "../src/screens/messenger/real";

const root = path.resolve(import.meta.dir, "..");
const load = (id: string) => import(path.join(root, "plugins", id, "plugin.js"));
const [messenger, city, scenes, life, profiles] = await Promise.all(["messenger", "city", "scenes", "life", "profiles"].map(load));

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
// a Wednesday, 10:00 UTC
const NOW = Date.UTC(2026, 10, 18, 10, 0, 0);
const SLOT = Date.UTC(2026, 10, 18, 18, 0, 0);

function seed(o: { lvl?: string; feel?: number; settings?: object } = {}) {
  const h = makeHost();
  put(h, "settings.json", { tzOffset: 0, quietFrom: "00:00", quietTo: "00:00", ...o.settings });
  put(h, "you.json", { active: "u1", personas: [{ id: "u1", name: "Olena", about: "" }, { id: "u2", name: "Ira", about: "" }] });
  put(h, "profiles/mavka.json", { id: "mavka", name: "Mavka", hue: 150, source: "own", about: "x", interests: ["tea"], schedule: grid("online") });
  put(h, "life/people/mavka.json", { people: [{ key: "u:u1", name: "Olena", lvl: o.lvl ?? "friend", feel: o.feel ?? 2, seen: 9, toMe: 9, fromMe: 9, first: 1, last: 2 }] });
  put(h, "city/places.json", {
    v: 1,
    districts: [{ id: "centre", name: "Centre", kind: "centre", by: "stock" }, { id: "apt-1", name: "Flat", kind: "apartment", owner: "u:u1", by: "you" }],
    places: [
      { id: "cafe", district: "centre", name: "The cafe", kind: "cafe", icon: "", text: "Coffee.", tags: ["tea"], seats: 1, by: "stock", open: grid(1) },
      { id: "room", district: "apt-1", name: "Living room", kind: "custom", icon: "", text: "", tags: [], seats: 4, by: "you", open: grid(1) },
    ],
  });
  return h;
}
const person = { lvl: "friend", feel: 2 };
const profile = (h: H) => ({ ...get(h, "profiles/mavka.json") });
const subject = (h: H, x: unknown = person, persona = "u1", rand = () => 0) => messenger.inviteSubject(h.host.fs, profile(h), x, persona, messenger.readInvites(h.host.fs), NOW, 0, rand);
const item = (o: object = {}) => ({ id: "inv-1", profile: "mavka", persona: "u1", place: "cafe", name: "The cafe", stock: true, slot: SLOT, state: "asked", at: NOW, msg: "them-1", ...o });
const scene = (o: object = {}) => ({ id: "sc-1", place: { id: "cafe", name: "The cafe" }, participants: ["mavka"], persona: "u1", state: "active", started: SLOT + HOUR, log: [{ id: "a", by: "me", at: SLOT + HOUR + 1000, say: "Hi" }], ...o });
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

test("an invitation names an open place of the town, hours ahead, and never a room of a flat", () => {
  const h = seed();
  const s = subject(h);
  expect(s.invite.place).toBe("cafe");
  expect(s.invite.slot).toBeGreaterThanOrEqual(NOW + 1.5 * HOUR);
  expect(s.invite.slot % (3 * HOUR)).toBe(0);
  expect(s.text).toContain("The cafe");
  expect(s.text).toMatch(/today, between \d\d:00 and \d\d:00/);
  for (let i = 0; i < 40; i++) {
    let n = 0;
    const got = subject(h, person, "u1", () => (n++ === 0 ? 0 : (i + 0.5) / 40));
    expect(got.invite.place).toBe("cafe");
    expect(got.invite.slot - NOW).toBeLessThanOrEqual(48 * HOUR);
    expect(new Date(got.invite.slot).getUTCHours()).toBeGreaterThanOrEqual(9);
  }
});

test("only someone who knows the user a little asks, and the switch and the persona count", () => {
  const h = seed();
  expect(subject(h, { lvl: "stranger", feel: 0 })).toBeNull();
  expect(subject(h, { lvl: "friend", feel: -5 })).toBeNull();
  expect(subject(h, null)).toBeNull();
  expect(subject(h, person, "")).toBeNull();
  expect(subject(h, person, "u1", () => 0.9)).toBeNull();
  expect(subject(seed({ settings: { messengerInvites: false } }))).toBeNull();
});

test("one invitation at a time, one a day, and the same character waits before it asks again", () => {
  const h = seed();
  const with_ = (o: object) => {
    put(h, "invites.json", { items: [item(o)] });
    return subject(h);
  };
  expect(with_({})).toBeNull();
  expect(with_({ profile: "other" })).toBeNull();
  expect(with_({ profile: "other", slot: NOW - 9 * HOUR, at: NOW - 12 * HOUR, state: "kept" })).toBeNull();
  expect(with_({ slot: NOW - 40 * HOUR, at: NOW - 50 * HOUR, state: "kept" })).toBeNull();
  expect(with_({ slot: NOW - 110 * HOUR, at: NOW - 120 * HOUR, state: "no" })).toBeNull();
  expect(with_({ slot: NOW - 110 * HOUR, at: NOW - 120 * HOUR, state: "kept" })).not.toBeNull();
  expect(with_({ persona: "u2" })).not.toBeNull();
});

test("a step of its own aim is where it asks to come along", () => {
  const h = seed();
  const slot = NOW + 26 * HOUR + 0;
  put(h, "goals/mavka.json", { goal: { title: "Sing in public", steps: [{ id: "s1", text: "Sing one song at the cafe.", place: "cafe", state: "wait", slot }], log: [] } });
  const s = subject(h);
  expect(s.invite.slot).toBe(slot);
  expect(s.invite.why).toBe("Sing one song at the cafe.");
  expect(s.text).toContain("something of your own: Sing one song at the cafe.");
});

test("the invitation stands once its message is written, and is gone when the call failed", () => {
  const h = seed();
  put(h, "invites.json", { items: [item({ state: "draft", msg: undefined })] });
  h.host.llm.results = { "fm:mavka:inv-1:u1": { text: "Come to the cafe at six? [[invite: yes]]" } };
  at(NOW + 60000, () => messenger.onTick({}, h.host));
  const x = get(h, "invites.json").items[0];
  const m = get(h, "chats/mavka.u1.json").messages[0];
  expect(x.state).toBe("asked");
  expect(x.msg).toBe(m.id);
  expect(m.text).toBe("Come to the cafe at six?");
  const chat = at(NOW + 60000, () => call(h, "GET", "/messenger/chat", { id: "mavka" })).json.chat;
  expect(chat.invites).toEqual([{ id: "inv-1", msg: m.id, place: "cafe", name: "The cafe", stock: true, from: SLOT, to: SLOT + 3 * HOUR, state: "asked" }]);
  const f = seed();
  put(f, "invites.json", { items: [item({ state: "draft", msg: undefined })] });
  f.host.llm.results = { "fm:mavka:inv-1:u1": { error: "down" } };
  at(NOW, () => messenger.onTick({}, f.host));
  expect(get(f, "invites.json").items).toEqual([]);
});

test("the buttons answer it until the hours are over", () => {
  const h = seed();
  put(h, "invites.json", { items: [item()] });
  const say = (answer: string, now = NOW) => at(now, () => call(h, "POST", "/messenger/invite", { id: "mavka", invite: "inv-1", answer }));
  expect(say("maybe").status).toBe(400);
  expect(say("no").json.chat.invites[0].state).toBe("no");
  expect(say("yes").json.chat.invites[0].state).toBe("yes");
  expect(h.requests.length).toBe(0);
  expect(say("yes", SLOT + 4 * HOUR).status).toBe(409);
  expect(get(h, "invites.json").items[0].state).toBe("missed");
});

test("an answer in words: the mark is taken and never shown", () => {
  expect(messenger.takeInvite("Good. [[invite: yes]]")).toEqual({ text: "Good. ", answer: "yes" });
  expect(messenger.takeInvite("Hm [[Invite:maybe]] ok [[ invite : no ]]")).toEqual({ text: "Hm  ok ", answer: "no" });
  const h = seed();
  put(h, "invites.json", { items: [item()] });
  const now = NOW + HOUR;
  const pass = (stash?: unknown) => at(now, () => messenger.handleRoute({ method: "POST", path: "/messenger/send", body: { id: "mavka", text: "I will be there" }, ...(stash ? { stash } : {}) }, h.host));
  const first = pass();
  expect(h.requests[0].req.systemPrompt).toContain("You invited Olena to meet you in the town: at The cafe, today, between 18:00 and 21:00.");
  expect(h.requests[0].req.systemPrompt).toContain("[[invite: yes]]");
  h.host.llm.results = { reply: { text: "Then I will wait. [[invite: yes]]" } };
  const r = pass(first.stash);
  expect(r.json.chat.messages.at(-1).text).toBe("Then I will wait.");
  expect(r.json.chat.invites[0].state).toBe("yes");
});

test("with no invitation the prompt has no word of it", () => {
  const h = seed();
  at(NOW, () => call(h, "POST", "/messenger/send", { id: "mavka", text: "hello" }));
  expect(h.requests[0].req.systemPrompt).not.toMatch(/invite/i);
});

test("a scene there in those hours keeps it; a yes with no visit is missed, silence is only unanswered", () => {
  const run = (o: object, sc: object | null, now: number) => {
    const h = seed();
    put(h, "invites.json", { items: [item(o)] });
    if (sc) put(h, "scenes/sc-1.json", sc);
    messenger.settleInvites(h.host.fs, now);
    return get(h, "invites.json").items[0].state;
  };
  const after = SLOT + 3 * HOUR + 1;
  expect(run({ state: "yes" }, scene(), SLOT + 2 * HOUR)).toBe("kept");
  expect(run({ state: "asked" }, scene(), after)).toBe("kept");
  expect(run({ state: "yes" }, null, SLOT + HOUR)).toBe("yes");
  expect(run({ state: "yes" }, null, after)).toBe("missed");
  expect(run({ state: "asked" }, null, after)).toBe("unanswered");
  expect(run({ state: "no" }, null, after)).toBe("no");
  // another place, another persona, before the hour, or walking in and saying nothing do not count
  expect(run({ state: "yes" }, scene({ place: { id: "park", name: "Park" } }), after)).toBe("missed");
  expect(run({ state: "yes" }, scene({ persona: "u2" }), after)).toBe("missed");
  expect(run({ state: "yes" }, scene({ started: SLOT - 5 * HOUR, log: [{ by: "me", at: SLOT - 5 * HOUR, say: "Hi" }] }), after)).toBe("missed");
  expect(run({ state: "yes" }, scene({ log: [], state: "ended" }), after)).toBe("missed");
  expect(run({ state: "yes" }, scene({ log: [] }), after)).toBe("yes");
});

test("the town puts the character there, past the seats and the draw, and says whom it waits for", () => {
  const h = seed();
  put(h, "profiles/aaa.json", { id: "aaa", name: "Aaa", hue: 1, source: "own", about: "", interests: ["tea"], schedule: grid("online") });
  put(h, "invites.json", { items: [item({ state: "yes" })] });
  expect(city.whereAll(h.host.fs, SLOT + 1000, 0).mavka).toBe("cafe");
  put(h, "city/now.json", { id: city.bandId(SLOT + 1000, 0), at: SLOT, where: { mavka: "cafe" } });
  const people = (persona: string) => {
    put(h, "you.json", { ...get(h, "you.json"), active: persona });
    const v = at(SLOT + 1000, () => city.handleRoute({ method: "GET", path: "/city" }, h.host)).json;
    return v.districts.flatMap((d: any) => d.places).find((p: any) => p.id === "cafe").people.find((x: any) => x.id === "mavka");
  };
  expect(people("u1").waits).toBe(true);
  expect(people("u2").waits).toBeUndefined();
  // turned down: nobody sits there for nothing
  put(h, "invites.json", { items: [item({ state: "no" })] });
  const off = { ...profile(h), schedule: grid("off") };
  put(h, "profiles/mavka.json", off);
  expect(city.whereAll(h.host.fs, SLOT + 1000, 0).mavka).toBe("home");
});

test("a scene there says they have been waiting; a later one remembers the broken promise", () => {
  const h = seed();
  const p = { id: "mavka", name: "Mavka" };
  put(h, "invites.json", { items: [item({ state: "yes" })] });
  expect(scenes.invitedLine(h.host.fs, scene(), p, "Olena", SLOT + HOUR)).toContain("they have been waiting, and now Olena has come as promised.");
  expect(scenes.invitedLine(h.host.fs, scene({ place: { id: "park" } }), p, "Olena", SLOT + HOUR)).toBe("");
  put(h, "invites.json", { items: [item({ state: "missed", done: SLOT + 3 * HOUR })] });
  expect(scenes.invitedLine(h.host.fs, scene({ started: SLOT + 20 * HOUR }), p, "Olena", SLOT + 20 * HOUR)).toContain("waited in vain");
});

test("who was left waiting writes about it once, and its feeling and diary know", () => {
  const h = seed({ settings: { messengerPerDay: 50 } });
  const done = SLOT + 3 * HOUR;
  put(h, "invites.json", { items: [item({ state: "missed", done })] });
  put(h, "chats/mavka.u1.json", { messages: [{ id: "them-1", who: "them", at: NOW, text: "Come?", first: true }], shared: ["inv-1"] });
  const plan = messenger.planFirst(h.host.fs, done + HOUR, () => 0);
  expect(plan.subject.ref).toBe("missed-inv-1");
  put(h, "chats/mavka.u1.json", { messages: [{ id: "them-1", who: "them", at: NOW, text: "Come?", first: true }], shared: ["inv-1", "missed-inv-1"] });
  expect(messenger.planFirst(h.host.fs, done + HOUR, () => 0)).toBeNull();
  expect(life.invitesSince(h.host.fs, "mavka", done - 1).length).toBe(1);
  const day = life.waitedDay(h.host.fs, "mavka", { entries: [] }, done + HOUR);
  expect(day.kind).toBe("waited");
  expect(day.line).toContain("The cafe");
  expect(day.line).not.toContain("Olena");
  expect(life.waitedDay(h.host.fs, "mavka", { entries: [{ at: done + 1 }] }, done + HOUR)).toBeNull();
});

test("they go with the chat, the contact, the persona and the character", () => {
  const h = seed();
  const fresh = () => put(h, "invites.json", { items: [item()] });
  const left = () => at(NOW, () => messenger.settleInvites(h.host.fs, NOW)).length;
  fresh();
  at(NOW, () => call(h, "POST", "/messenger/clear", { id: "mavka" }));
  expect(left()).toBe(0);
  fresh();
  at(NOW, () => call(h, "POST", "/messenger/contact", { id: "mavka", act: "ignore" }));
  expect(left()).toBe(0);
  fresh();
  put(h, "you.json", { active: "u2", personas: [{ id: "u2", name: "Ira", about: "" }] });
  expect(left()).toBe(0);
  expect(profiles.RESET_PARTS.chats).toContain("invites.json");
});

test("the shared reader is the same in every plugin", () => {
  const block = (id: string) => /\/\/ <invite-shared>[\s\S]*?\/\/ <\/invite-shared>/.exec(readFileSync(path.join(root, "plugins", id, "plugin.js"), "utf8").replace(/\r\n/g, "\n"))?.[0];
  expect(block("messenger")).toBeTruthy();
  expect(block("city")).toBe(block("messenger")!);
  expect(block("scenes")).toBe(block("messenger")!);
});

test("the page hangs an invitation under its message", () => {
  const inv = { id: "inv-1", msg: "m2", place: "cafe", name: "The cafe", from: SLOT, to: SLOT + 3 * HOUR, state: "asked" as const };
  const items = logItems([{ id: "m1", who: "me", at: 1, text: "a" }, { id: "m2", who: "them", at: 2, text: "b" }], "mavka", [], [inv]);
  expect(items.map((m) => (m.kind === "msg" ? !!m.invite : null))).toEqual([false, true]);
  expect(standingInvite(items, SLOT)?.id).toBe("inv-1");
  expect(standingInvite(items, SLOT + 3 * HOUR)).toBeNull();
  expect(inviteDay(SLOT, SLOT - 86400000, "en", (k) => k)).toBe("messenger.invite.tomorrow");
  expect(inviteHours(inv)).toMatch(/^\d\d:00–\d\d:00$/);
});

test("an evening of the town is the best reason to ask along, and nobody is stood up at it", () => {
  const h = seed();
  const slot = SLOT + 24 * HOUR;
  const fair = { id: "ev-1", kind: "fair", place: "cafe", name: "The cafe", slot, host: "", persona: "", state: "ahead", people: [{ id: "mavka", answer: "yes", why: "interest" }] };
  h.host.fs.write("festivals.json", JSON.stringify({ items: [fair] }));
  const s = subject(h);
  expect(s.invite).toMatchObject({ place: "cafe", slot, event: "fair" });
  expect(s.text).toContain("the town's fair");
  // somebody else's birthday, or a party at a home, is not theirs to invite to
  for (const x of [{ ...fair, kind: "birthday", host: "bo" }, { ...fair, kind: "party", persona: "u1" }]) {
    h.host.fs.write("festivals.json", JSON.stringify({ items: [x] }));
    expect(subject(h)?.invite?.event).toBeUndefined();
  }
  const settle = (o: object) => {
    h.host.fs.write("invites.json", JSON.stringify({ items: [item({ state: "yes", ...o })] }));
    return messenger.settleInvites(h.host.fs, SLOT + 5 * HOUR)[0].state;
  };
  expect(settle({})).toBe("missed");
  expect(settle({ event: "fair" })).toBe("unanswered");
});
