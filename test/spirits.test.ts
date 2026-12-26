// The mood of the day (docs/MOOD.md): what makes it, how long it lasts, the user's hand on it, and what the prompts, the city, the meetings,
// the aims and the first messages do with it.
import { expect, test } from "bun:test";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const load = (n: string) => import(path.join(root, `plugins/${n}/plugin.js`));
const [life, city, meet, goals, messenger, profiles] = await Promise.all(["life", "city", "meetings", "goals", "messenger", "profiles"].map(load));

const HOUR = 3600000;
const T0 = Date.UTC(2026, 0, 5, 12);

function world() {
  const files = new Map<string, string>();
  const put = (p: string, v: unknown) => void files.set(p, JSON.stringify(v));
  const get = (p: string) => JSON.parse(files.get(p)!);
  const fsx = {
    read: (p: string) => {
      if (!files.has(p)) throw new Error("ENOENT");
      return files.get(p)!;
    },
    write: (p: string, c: string) => void files.set(p, c),
    remove: (p: string) => void files.delete(p),
    list: (d: string) => [...files.keys()].filter((k) => k.startsWith(d + "/") && !k.slice(d.length + 1).includes("/")).map((k) => k.slice(d.length + 1)),
  };
  put("settings.json", { tzOffset: 0 });
  put("you.json", { active: "u1", personas: [{ id: "u1", name: "Vlad" }] });
  for (const [id, name] of [["el", "Elvira"], ["bo", "Bohdan"]]) put(`profiles/${id}.json`, { id, name, about: "Lives here.", schedule: Array(8).fill(Array(7).fill("online")), interests: [], habits: [], voice: { length: 1 } });
  const at = <T,>(ms: number, fn: () => T): T => {
    const real = Date.now;
    Date.now = () => ms;
    try {
      return fn();
    } finally {
      Date.now = real;
    }
  };
  /** The mood without the draw of the day. */
  const v = (id: string, now: number) => life.spiritsOf(fsx, id, now, 0).causes.filter((c: any) => c.src !== "day").reduce((n: number, c: any) => n + c.v, 0);
  const mood = (level: string, now = T0, why = "") => put("life/spirits.json", { at: now, by: { el: { level, v: 0, why } } });
  return { files, put, get, fsx, at, v, mood };
}

test("what happened makes the mood, fades by half in twelve hours and is over after a day and a half", () => {
  const w = world();
  expect(w.v("el", T0)).toBe(0);
  w.put("goals/el.json", { goal: { title: "bake bread", state: "active", steps: [], log: [{ id: "l", at: T0, text: "first loaf", ok: false }] } });
  expect(w.v("el", T0)).toBeCloseTo(-1.5);
  expect(w.v("el", T0 + 12 * HOUR)).toBeCloseTo(-0.75);
  expect(w.v("el", T0 + 37 * HOUR)).toBe(0);
  w.put("meetings.json", { items: [{ id: "me-1", a: "bo", b: "el", place: "cafe", name: "Cafe", slot: T0 - HOUR, state: "held", sum: "They argued.", feel: { bo: 1, el: -2 }, done: T0 }] });
  w.put("invites.json", { items: [{ profile: "el", persona: "u1", place: "cafe", slot: T0 - 3 * HOUR, state: "missed", done: T0 }] });
  const s = life.spiritsOf(w.fsx, "el", T0, 0);
  expect(s.level).toBe("low");
  expect(s.causes.map((c: any) => c.src).filter((x: string) => x !== "day")).toEqual(["invite", "meet", "goal"]);
  expect(w.v("bo", T0)).toBeCloseTo(0.9);
});

test("kind words of the user lift, sharp ones weigh, never more than one cause's worth", () => {
  const w = world();
  const chat = (text: string, n: number) => w.put("chats/el.u1.json", { persona: "u1", messages: Array.from({ length: n }, (_, i) => ({ id: "m" + i, who: "me", at: T0, text })) });
  chat("Thank you, you are wonderful, I love it", 1);
  const one = w.v("el", T0);
  expect(one).toBeGreaterThan(0);
  chat("Thank you, you are wonderful, I love it", 30);
  expect(w.v("el", T0)).toBeCloseTo(1.5);
  chat("I hate you, you are stupid", 30);
  expect(w.v("el", T0)).toBeCloseTo(-1.5);
});

test("with nothing happening most days are ordinary and few are extreme", () => {
  const w = world();
  const n: Record<string, number> = {};
  for (let i = 0; i < 2000; i++) {
    const l = life.spiritsOf(w.fsx, "el", T0 + i * 24 * HOUR, 0).level;
    n[l] = (n[l] || 0) + 1;
  }
  expect(n.even! / 2000).toBeGreaterThan(0.65);
  expect(n.low || 0).toBe(0);
  expect(n.high || 0).toBe(0);
});

test("the file tells only what the whole town may hear; the user's hand holds until the day is over", () => {
  const w = world();
  w.put("invites.json", { items: [{ profile: "el", persona: "u1", place: "cafe", slot: T0, state: "missed", done: T0 }] });
  w.put("scenes/sc-1.json", { participants: ["el"], outcome: { at: T0, feel: { el: -2 } } });
  life.writeSpirits(w.fsx, T0, 0);
  expect(w.get("life/spirits.json").by.el).toMatchObject({ level: "low", why: "" });
  const host = { fs: w.fsx };
  const put = (level: string, now: number) => w.at(now, () => life.handleRoute({ method: "PUT", path: "/life/diary/el/state", body: { spirits: level } }, host)).json.spirits;
  expect(put("high", T0)).toMatchObject({ level: "high", hand: true });
  life.writeSpirits(w.fsx, T0 + HOUR, 0);
  expect(w.get("life/spirits.json").by.el.level).toBe("high");
  expect(put("", T0 + 2 * HOUR)).toMatchObject({ level: "low", hand: false });
  put("high", T0);
  life.writeSpirits(w.fsx, T0 + 13 * HOUR, 0);
  expect(w.get("life/spirits.json").by.el.hand).toBeUndefined();
  expect(w.files.has("life/diary/el.json")).toBe(false);
  expect(profiles.RESET_PARTS.diaries).toContain("life/spirits.json");
});

test("a prompt hears of it with a public reason; an old file or the switch makes it silent", () => {
  const w = world();
  const said = (now = T0) => w.at(now, () => meet.talkRequest(w.fsx, meet.readSettings(w.fsx), { id: "me-1", a: "el", b: "bo", place: "cafe", name: "Cafe", slot: T0, why: "miss" }, { items: [] }).messages[0].content);
  expect(said()).not.toContain("Today they are");
  w.mood("low", T0, "it did not work out with their aim: bake bread");
  expect(said()).toContain("Today they are in low spirits (it did not work out with their aim: bake bread): their words come shorter");
  expect(said(T0 + 7 * HOUR)).not.toContain("Today they are");
  w.put("settings.json", { tzOffset: 0, life: { spirits: false } });
  expect(said()).not.toContain("Today they are");
  expect(city.spiritsNow(w.fsx, "el", T0)).toBe("");
});

test("a bad day keeps a character at home, a good one draws it to its friends", () => {
  const w = world();
  const places = Array.from({ length: 10 }, (_, i) => ({ id: "p" + i, open: Array(8).fill(Array(7).fill(1)), seats: 9, tags: [] }));
  const p = { id: "el", lifeOn: true, schedule: Array(8).fill(Array(7).fill("online")), interests: [] };
  const share = (mood: string, want: string) => {
    let n = 0;
    for (let i = 0; i < 1500; i++) if (city.placeAt(p, { places, band: 4, weekday: 1, day: "d" + i, tz: 0, now: T0, seats: {}, placed: { bo: "p3" }, close: new Set(["bo"]), mood }) === want) n++;
    return n / 1500;
  };
  expect(share("", "home")).toBeLessThan(0.2);
  expect(share("low", "home")).toBeGreaterThan(0.45);
  expect(share("low", "home")).toBeLessThan(0.65);
  expect(share("high", "p3")).toBeGreaterThan(share("", "p3") * 1.2);
});

test("a friend comes to cheer, others are met less; aims and first messages lean with it", () => {
  const w = world();
  w.put("life/people/el.json", { people: [{ key: "c:bo", name: "Bohdan", lvl: "friend", feel: 3 }] });
  const plain = w.at(T0, () => meet.reasonFor(w.fsx, "bo", "el")).w;
  w.mood("low");
  expect(w.at(T0, () => meet.reasonFor(w.fsx, "bo", "el"))).toMatchObject({ why: "cheer", about: "Elvira", w: 2 * plain });
  w.put("life/people/el.json", { people: [{ key: "c:bo", name: "Bohdan", lvl: "acquaintance", feel: 0 }] });
  const low = w.at(T0, () => meet.reasonFor(w.fsx, "bo", "el")).w;
  w.mood("high");
  expect(w.at(T0, () => meet.reasonFor(w.fsx, "bo", "el")).w).toBeGreaterThan(4 * low);
  const step = { risk: "fair", tries: 0 };
  expect(goals.chanceOf(step, { mood: "high" }) - goals.chanceOf(step, { mood: "low" })).toBeCloseTo(0.16);
  expect(messenger.moodWeight("low", { lvl: "friend" })).toBeLessThan(1);
  expect(messenger.moodWeight("low", { lvl: "close" })).toBeGreaterThan(1);
  expect(messenger.moodWeight(undefined, null)).toBe(1);
});
