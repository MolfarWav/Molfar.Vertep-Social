// Crossings: one card a day per mode, the answer, the coin, "waiting" characters, the dating rule and the persona's own list.
import { expect, test } from "bun:test";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const cr = await import(path.join(root, "plugins/crossings/plugin.js"));

const noon = Date.UTC(2026, 10, 11, 12, 0, 0);
const DAY = 24 * 3600 * 1000;

function world(profiles: Record<string, object>, extra: Record<string, unknown> = {}) {
  const files = new Map<string, string>();
  files.set("settings.json", JSON.stringify({ tzOffset: 0, ...((extra.settings as object) ?? {}) }));
  for (const [id, p] of Object.entries(profiles)) files.set(`profiles/${id}.json`, JSON.stringify({ name: id.toUpperCase(), ...p }));
  for (const [k, v] of Object.entries(extra)) if (k !== "settings") files.set(k, JSON.stringify(v));
  const fs = {
    read: (p: string) => {
      if (!files.has(p)) throw new Error("ENOENT");
      return files.get(p)!;
    },
    write: (p: string, c: string) => void files.set(p, c),
    remove: (p: string) => void files.delete(p),
    list: (dir: string) => [...files.keys()].filter((k) => k.startsWith(dir + "/")).map((k) => k.slice(dir.length + 1)),
  } as any;
  return { files, fs, host: { fs } as any };
}
const view = (w: any, mode = "friends", at = noon) => cr.crossingsView(w.fs, mode, at);
// the route reads the clock: run it at a fixed time
function act(w: any, body: object, at = noon) {
  const was = Date.now;
  Date.now = () => at;
  try {
    return cr.handleRoute({ method: "POST", path: "/crossings/act", body }, w.host);
  } finally {
    Date.now = was;
  }
}
const many = (n: number, adult = false) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`c${i}`, { interests: ["tea", "books", "rivers", "x"], adult, about: "Quiet one. Likes tea." }]));

test("hash01 is stable and between 0 and 1", () => {
  expect(cr.hash01("a")).toBe(cr.hash01("a"));
  for (const s of ["a", "b", "2026-11-11|x"]) expect(cr.hash01(s)).toBeGreaterThanOrEqual(0);
  expect(cr.hash01("a")).not.toBe(cr.hash01("b"));
});

test("the day's card is the same all day, has up to three tags and a line, and changes with the day", () => {
  const w = world(many(6));
  const a = view(w).card;
  expect(a).not.toBeNull();
  expect(a.tags).toEqual(["tea", "books", "rivers"]);
  expect(a.about).toBe("Quiet one.");
  expect(view(w).card.id).toBe(a.id);
  const ids = new Set([0, 1, 2, 3, 4, 5].map((d) => view(w, "friends", noon + d * DAY).card.id));
  expect(ids.size).toBeGreaterThan(1);
});

test("an answer ends the day's card; tomorrow there is a new one; a pass hides the character for a week", () => {
  const w = world(many(6));
  const first = view(w).card.id;
  const r = act(w, { mode: "friends", id: first, act: "pass" });
  expect(r.json.ok).toBe(true);
  const v = view(w);
  expect(v.card).toBeNull();
  expect(v.doneToday).toBe(true);
  for (let d = 1; d <= 6; d++) {
    const c = view(w, "friends", noon + d * DAY).card;
    expect(c?.id).not.toBe(first);
  }
  expect(view(w, "friends", noon + 8 * DAY).card).not.toBeNull();
});

test("only today's card can be answered; a bad answer or mode is refused", () => {
  const w = world(many(4));
  const card = view(w).card.id;
  const other = ["c0", "c1", "c2", "c3"].find((x) => x !== card)!;
  expect(act(w, { mode: "friends", id: other, act: "like" }).status).toBe(409);
  expect(act(w, { mode: "friends", id: card, act: "wave" }).status).toBe(400);
  expect(act(w, { mode: "nope", id: card, act: "like" }).status).toBe(400);
  expect(act(w, { mode: "friends", id: "zz", act: "like" }).status).toBe(404);
});

test("the coin is a draw by the pair and the day: the same answer for the same pair; a warm character is likelier", () => {
  expect(cr.mutualChance({ lvl: 0, feel: 0 })).toBeCloseTo(0.35);
  expect(cr.mutualChance({ lvl: 4, feel: 5 })).toBeCloseTo(0.7);
  expect(cr.mutualChance({ lvl: 0, feel: -5 })).toBeCloseTo(0.1);
  expect(cr.mutualChance({ lvl: 6, feel: 12 })).toBeLessThanOrEqual(0.9);
  const runs = Array.from({ length: 12 }, (_, i) => {
    const w = world(many(1), { "life/people/c0.json": { people: [{ key: "u:p1", lvl: "friend", feel: 6 }] }, "you.json": { active: "p1" } });
    return act(w, { mode: "friends", id: "c0", act: "like" }, noon + i * 0).json.mutual;
  });
  expect(new Set(runs).size).toBe(1);
});

test("a crossing shows in the list, a quiet no does not; both are kept per persona and never come back as a card", () => {
  const w = world(many(3));
  w.files.set("crossings/state.json", JSON.stringify({ you: { mutual: { c0: { at: noon, mode: "friends", day: "2026-11-11" } }, liked: { c1: { at: noon, mode: "friends" } } } }));
  const v = view(w);
  expect(v.list.map((x: any) => [x.id, x.kind, x.today])).toEqual([["c0", "mutual", true]]);
  expect(v.card.id).toBe("c2");
});

test("a like is stored as a crossing or a quiet no, by the coin; both end the day's card", () => {
  const seen = new Set<boolean>();
  for (let d = 0; d < 40 && seen.size < 2; d++) {
    const at = noon + d * DAY;
    const w = world(many(1));
    const id = view(w, "friends", at).card.id;
    const r = act(w, { mode: "friends", id, act: "like" }, at);
    seen.add(r.json.mutual);
    const v = view(w, "friends", at);
    expect(v.doneToday).toBe(true);
    expect(v.list.some((x: any) => x.id === id)).toBe(r.json.mutual);
  }
  expect(seen.size).toBe(2);
});

test("waiting characters: a warm one may like the user first; answering them is always a crossing", () => {
  const profiles = many(8);
  const people: Record<string, unknown> = {};
  for (const id of Object.keys(profiles)) people[`life/people/${id}.json`] = { people: [{ key: "u:p1", lvl: "friend", feel: 5 }] };
  const w = world(profiles, { ...people, "you.json": { active: "p1" } });
  let found: any = null;
  for (let d = 0; d < 20 && !found; d++) {
    const v = view(w, "friends", noon + d * DAY);
    found = v.list.find((x: any) => x.kind === "waiting") ? { at: noon + d * DAY, v } : null;
  }
  expect(found).not.toBeNull();
  const waiting = found.v.list.filter((x: any) => x.kind === "waiting");
  expect(waiting.length).toBeLessThanOrEqual(2);
  const r = act(w, { mode: "friends", id: waiting[0].id, act: "like" }, found.at);
  expect(r.json.mutual).toBe(true);
  expect(view(w, "friends", found.at).list.find((x: any) => x.id === waiting[0].id)?.kind).toBe("mutual");
  // answering a waiting one does not use up the day's card
  expect(view(w, "friends", found.at).doneToday).toBe(false);
});

test("dating shows adult characters only, and not at the tone none; hobbies need an interest", () => {
  const profiles = { a: { adult: true, interests: ["x"] }, b: { adult: false, interests: ["x"] }, c: { adult: true, interests: [] } };
  const w = world(profiles);
  expect(["a", "c"]).toContain(view(w, "dating").card?.id);
  const none = world(profiles, { settings: { community: { tone: "none" } } });
  expect(view(none, "dating").card).toBeNull();
  expect(view(none, "dating").modes.find((m: any) => m.id === "dating").on).toBe(false);
  expect(act(none, { mode: "dating", id: "a", act: "like" }).status).toBe(409);
  const hob = view(world(profiles), "hobbies");
  expect(["a", "b"]).toContain(hob.card.id);
  const noInterest = world({ c: { interests: [] } });
  expect(view(noInterest, "hobbies").card).toBeNull();
  expect(view(noInterest, "friends").card?.id).toBe("c");
});

test("the place comes from city/now.json only for the band it is for", () => {
  const w = world(many(1), {
    "city/places.json": { places: [{ id: "cafe", name: "Lipa", by: "stock" }] },
    "city/now.json": { id: "2026-11-11#4", where: { c0: "cafe" } },
  });
  expect(view(w).card.place).toEqual({ id: "cafe", name: "Lipa", by: "stock" });
  expect(view(w, "friends", noon + DAY).card.place).toBeNull();
});

test("every persona has its own list", () => {
  const w = world(many(1), { "you.json": { active: "p1" } });
  const id = view(w).card.id;
  w.files.set("crossings/state.json", JSON.stringify({ p1: { mutual: { [id]: { at: noon, mode: "friends", day: "2026-11-11" } } } }));
  expect(view(w).list.length).toBe(1);
  w.files.set("you.json", JSON.stringify({ active: "p2" }));
  expect(view(w).list.length).toBe(0);
});

test("the plugin's routes answer only their own paths", () => {
  const w = world(many(1));
  expect(cr.handleRoute({ method: "GET", path: "/city" }, w.host)).toBeNull();
  expect(cr.handleRoute({ method: "GET", path: "/crossings/other" }, w.host).status).toBe(404);
  expect(cr.handleRoute({ method: "GET", path: "/crossings", query: { mode: "hobbies" } }, w.host).json.mode).toBe("hobbies");
});

test("your card: the words are cleaned, kept per persona, shown as shared on a card and make the coin likelier", () => {
  expect(cr.cleanLikes(" Tea, #Rivers,tea, , a very long word that goes past the limit of twenty four, x1,x2,x3,x4")).toEqual(["tea", "rivers", "a very long word that go", "x1", "x2"]);
  expect(cr.mutualChance({ lvl: 0, feel: 0 }, 1)).toBeCloseTo(0.43);
  expect(cr.mutualChance({ lvl: 0, feel: 0 }, 9)).toBeCloseTo(0.55);
  const w = world(many(1), { "you.json": { active: "p1" } });
  const r = cr.handleRoute({ method: "POST", path: "/crossings/likes", body: { likes: ["Tea", "Books", "boats"] } }, w.host);
  expect(r.json.likes).toEqual(["tea", "books", "boats"]);
  const v = view(w);
  expect(v.likes).toEqual(["tea", "books", "boats"]);
  expect(v.card.shared).toEqual(["tea", "books"]);
  w.files.set("you.json", JSON.stringify({ active: "p2" }));
  expect(view(w).likes).toEqual([]);
  expect(view(w).card.shared).toEqual([]);
});
