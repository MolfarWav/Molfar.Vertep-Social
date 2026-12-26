// The loop (docs/GROWTH.md, "The loop"): what others say to a character makes its mood and its diary; what it has become shows in where it goes,
// whom it meets, who writes first and what stands in the prompts of the other places.
import { expect, test } from "bun:test";
import * as city from "../plugins/city/plugin.js";
import * as forum from "../plugins/forum/plugin.js";
import * as growth from "../plugins/growth/plugin.js";
import * as journal from "../plugins/journal/plugin.js";
import * as life from "../plugins/life/plugin.js";
import * as meetings from "../plugins/meetings/plugin.js";

const HOUR = 3600000;
const DAY = 24 * HOUR;
const T0 = Date.UTC(2026, 0, 5, 12);
const online = Array(8).fill(Array(7).fill("online"));

function world() {
  const files = new Map<string, string>();
  const put = (p: string, v: unknown) => void files.set(p, JSON.stringify(v));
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
  for (const [id, name] of [["el", "Elvira"], ["bo", "Bohdan"]]) put(`profiles/${id}.json`, { id, name, about: "Lives here.", schedule: online, interests: [], habits: [], voice: { length: 1 } });
  return { put, fsx, get: (p: string) => JSON.parse(files.get(p)!) };
}
/** Bohdan answers Elvira on the forum. */
const answer = (text: string, by = "bo") => ({ id: "t1", title: "Old wells", board: "b", lastAt: T0 - HOUR, posts: [{ id: "p1", by: "el", name: "Elvira", at: T0 - 2 * HOUR, text: "I drew a map." }, { id: "p2", by, name: by === "bo" ? "Bohdan" : "Vlad", at: T0 - HOUR, text, quote: { by: "el", text: "I drew a map." } }] });
const moved = (numbers: unknown, interest = "") => ({ changes: [{ id: "g1", at: T0, on: true, numbers, ...(interest ? { part: "interests", old: "", new: interest } : {}) }] });

test("a sharp or a kind word on the forum moves the mood, and the public reason names nobody", () => {
  const v = (text: string) => {
    const w = world();
    w.put("forum/topics/t1.json", answer(text));
    life.writeSpirits(w.fsx, T0, 0);
    return { cause: life.spiritsOf(w.fsx, "el", T0, 0).causes.find((c: any) => c.src === "forum")?.v ?? 0, why: w.get("life/spirits.json").by.el.why };
  };
  expect(v("Thank you, this is wonderful!").cause).toBeGreaterThan(0.3);
  expect(v("You are stupid and I hate this.").cause).toBeLessThan(-0.3);
  expect(v("You are stupid and I hate this.").why).not.toContain("Bohdan");
  expect(v("A map.").cause).toBe(0);
});

test("a talk with others moves the mood too, but its reason stays out of what everybody reads", () => {
  const w = world();
  w.put("chatter/bo__el.json", { a: "bo", b: "el", on: true, messages: [{ id: "l", by: "el", at: T0 - 2 * HOUR, text: "Well?" }, { id: "m", by: "bo", at: T0 - HOUR, text: "I hate you, you are stupid." }] });
  expect(life.spiritsOf(w.fsx, "el", T0, 0).causes.find((c: any) => c.src === "talk").v).toBeLessThan(-0.3);
  life.writeSpirits(w.fsx, T0, 0);
  expect(w.get("life/spirits.json").by.el.why).toBe("");
});

test("an answer of another character stays in the diary about every second day; the user's never does", () => {
  const days = (by: string) => {
    let n = 0;
    for (let i = 0; i < 40; i++) {
      const w = world();
      const now = T0 + i * DAY;
      const t = answer("Which well is the oldest?", by);
      w.put("forum/topics/t1.json", { ...t, lastAt: now - HOUR, posts: t.posts.map((p) => ({ ...p, at: now - HOUR })) });
      const d = life.dayNews(w.fsx, "el", { entries: [] }, now);
      if (d) {
        n++;
        expect(d.kind).toBe("social");
        expect(d.line).toContain("Bohdan");
      }
    }
    return n;
  };
  expect(days("bo")).toBeGreaterThan(10);
  expect(days("bo")).toBeLessThan(30);
  expect(days("me")).toBe(0);
});

test("reach: shy and closed 0.5, nothing set 1, bold and open 1.8", () => {
  expect(growth.growthReach({})).toBe(1);
  expect(growth.growthReach({ inner: { traits: { shyness: 100, confidence: 0, curiosity: 0 }, spectra: { introvert_extrovert: 0 } } })).toBe(0.5);
  expect(growth.growthReach({ inner: { traits: { shyness: 0, confidence: 100, curiosity: 100 }, spectra: { introvert_extrovert: 100, reserved_emotional: 100, suspicious_trusting: 100 } } })).toBe(1.8);
});

test("who has grown bolder is out in the town more, and a new taste draws to its place", () => {
  const w = world();
  w.put("city/places.json", { v: 1, districts: [{ id: "d", name: "Centre", kind: "centre" }], places: [["library", ["books"]], ["sports", ["sport"]]].map(([id, tags]) => ({ id, name: id, district: "d", kind: "x", tags, seats: 9, open: Array(8).fill(Array(7).fill(1)) })) });
  const count = () => {
    const n: Record<string, number> = {};
    for (let i = 0; i < 400; i++) {
      const at = city.whereAll(w.fsx, T0 + i * 3 * HOUR, 0).el;
      n[at] = (n[at] ?? 0) + 1;
    }
    return n;
  };
  const before = count();
  w.put("growth/el.json", moved({ confidence: 40, shyness: -40, introvert_extrovert: 40 }, "books"));
  const after = count();
  expect(after.home).toBeLessThan(before.home * 0.7);
  expect(after.library).toBeGreaterThan(before.library * 1.3);
  // the profile the user wrote is as it was
  expect(w.get("profiles/el.json").interests).toEqual([]);
});

test("a taste both have now is a reason to meet", () => {
  const w = world();
  const p = w.get("profiles/bo.json");
  w.put("profiles/bo.json", { ...p, interests: ["old books"] });
  expect(meetings.reasonFor(w.fsx, "el", "bo", null)).toBeNull();
  w.put("growth/el.json", moved(undefined, "old books"));
  expect(meetings.reasonFor(w.fsx, "el", "bo", null)).toMatchObject({ why: "new", about: "old books" });
});

test("the forum: the bolder of two equals writes more", () => {
  const author = (id: string, confidence: number) => ({ id, name: id, schedule: online, interests: [], inner: { traits: { confidence, shyness: 100 - confidence }, spectra: { introvert_extrovert: confidence } }, forum: { frequency: 50, opensOwn: true, favourites: [] } });
  let bold = 0;
  for (let i = 0; i < 300; i++) {
    const a = forum.planAction({ profiles: [author("shy", 10), author("bold", 90)], topics: [], boards: { categories: [{ id: "c", name: "C", boards: [{ id: "b", name: "B" }] }] }, settings: { writers: "weighted", postsPerAuthor: 9, newTopicShare: 100 }, log: { byAuthor: {}, lastAuthor: "" }, now: T0, tz: 0, mode: "auto" }, () => ((i * 7 + 3) % 300) / 300);
    if (a?.author.id === "bold") bold++;
  }
  expect(bold).toBeGreaterThan(200);
});

test("a comment knows how the two stand", () => {
  const note = (person: unknown) => {
    const w = world();
    w.put("journal/bo.json", { posts: [{ id: "p1", at: T0 - HOUR, title: "", text: "Snow.", visible: "all", by: "model" }] });
    if (person) w.put("life/people/el.json", { people: [person] });
    const who = (id: string, name: string) => ({ id, name, lifeOn: true, schedule: online });
    return journal.pickCommenter({ fsx: w.fsx, settings: { comments: true, commentsPerDay: 2, lifeOn: true, tz: 0 }, state: { ccounts: {}, cfailedAt: {}, cpending: {} }, profiles: [who("el", "Elvira"), who("bo", "Bohdan")], now: T0 }, () => 0)?.note;
  };
  expect(note(null)).toContain("do not really know them");
  expect(note({ key: "c:bo", name: "Bohdan", lvl: "friend", feel: 5, note: "Draws well." })).toBe("You are friends. You get on well. Draws well.");
});
