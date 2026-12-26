// Characters go for aims of their own (docs/GOALS.md): the model's plan and its checks, the steps moved on by code, where the city puts the
// character, what the diary, the growth review and the prompts hear of it, and the four "how they think" fields.
import { expect, test } from "bun:test";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const load = (n: string) => import(path.join(root, `plugins/${n}/plugin.js`));
const [goals, city, life, growth, scenes, profiles] = await Promise.all(["goals", "city", "life", "growth", "scenes", "profiles"].map(load));

const HOUR = 3600000;
const DAY = 24 * HOUR;
/** A Monday, 10:00 UTC. */
const T0 = Date.UTC(2026, 0, 5, 10);
const ALL = Array.from({ length: 8 }, () => [1, 1, 1, 1, 1, 1, 1]);
const SHUT = Array.from({ length: 8 }, () => [0, 0, 0, 0, 0, 0, 0]);
const ONLINE = Array.from({ length: 8 }, () => Array(7).fill("online"));

function world() {
  const files = new Map<string, string>();
  const requests: { key: string; req: any }[] = [];
  const put = (p: string, v: unknown) => void files.set(p, JSON.stringify(v));
  const get = (p: string) => JSON.parse(files.get(p)!);
  let results: Record<string, unknown> = {};
  const fsx = {
    read: (p: string) => {
      if (!files.has(p)) throw new Error("ENOENT");
      return files.get(p)!;
    },
    write: (p: string, c: string) => void files.set(p, c),
    remove: (p: string) => void files.delete(p),
    list: (d: string) => {
      const out = [...files.keys()].filter((k) => k.startsWith(d + "/") && !k.slice(d.length + 1).includes("/")).map((k) => k.slice(d.length + 1));
      if (!out.length) throw new Error("ENOENT");
      return out;
    },
  };
  const host = { fs: fsx, get llm() { return { results, request: (key: string, req: any) => void requests.push({ key, req }) }; } };
  put("settings.json", { tzOffset: 0 });
  put("you.json", { active: "u1", personas: [{ id: "u1", name: "Vlad" }] });
  put("profiles/bo.json", { id: "bo", name: "Bohdan", about: "A baker.", schedule: ONLINE, interests: [], habits: [], voice: {} });
  put("profiles/el.json", { id: "el", name: "Elvira", about: "A former scribe. She likes old books.", schedule: ONLINE, interests: ["books"], habits: [], voice: {}, inner: { traits: {}, spectra: {}, wants: ["a trade of her own"], fears: ["crowds"], coping: "", soft: [], blind: "She takes every favour for a debt." } });
  put("city/places.json", { v: 1, districts: [{ id: "c", name: "Centre", kind: "centre" }, { id: "apt", name: "Flat", kind: "apartment", owner: "u:u1" }], places: [
    { id: "library", name: "The library", kind: "library", text: "Quiet shelves.", district: "c", open: ALL, seats: 4, tags: [], by: "stock" },
    { id: "closed", name: "The ruin", kind: "park", text: "", district: "c", open: SHUT, seats: 4, tags: [], by: "you" },
    { id: "room", name: "Kitchen", kind: "park", text: "", district: "apt", open: SHUT, seats: 4, tags: [], by: "you" },
  ] });
  const at = <T,>(ms: number, fn: () => T): T => {
    const real = Date.now;
    Date.now = () => ms;
    try {
      return fn();
    } finally {
      Date.now = real;
    }
  };
  const route = (now: number, method: string, p: string, body?: object, stash?: unknown) => at(now, () => goals.handleRoute({ method, path: p, body, stash }, host));
  const tick = (now: number, r: Record<string, unknown> = {}) => {
    results = r;
    at(now, () => goals.onTick({}, host));
    results = {};
  };
  return { files, requests, put, get, fsx, host, at, route, tick, setResults: (r: Record<string, unknown>) => void (results = r) };
}
type W = ReturnType<typeof world>;
const PLAN = { title: "learn to bind books", why: "She wants a trade of her own.", skill: "bookbinding", steps: [{ do: "read about binding", place: "library", risk: "easy" }, { do: "bind a notebook", place: "", risk: "fair" }, { do: "offer it to the library", place: "library", risk: "hard" }] };
const reply = (o: object) => ({ text: JSON.stringify(o) });
const plan = (w: W, now: number, p: object = PLAN) => w.at(now, () => goals.filePlan(w.fsx, "el", reply(p), now, "model"));
const goalOf = (w: W) => w.get("goals/el.json").goal;
/** Steps are drawn: this makes the draw go one way. */
const loaded = (w: W, risk: string) => {
  const d = w.get("goals/el.json");
  for (const s of d.goal.steps) s.risk = risk;
  w.put("goals/el.json", d);
};

test("the tick asks for one aim at a time, from the character's wishes and the town, and files it", () => {
  const w = world();
  w.tick(T0);
  expect(w.requests.map((r) => r.key)).toEqual(["go:bo"]);
  w.tick(T0 + 60000);
  expect(w.requests.length).toBe(1);
  w.tick(T0 + 120000, { "go:bo": { error: "boom" } });
  expect(w.get("goals/bo.json").failed).toBe("boom");
  w.tick(T0 + 180000);
  expect(w.requests[1]!.key).toBe("go:el");
  const text = w.requests[1]!.req.messages[0].content;
  expect(text).toContain("They want: a trade of her own.");
  expect(text).toContain("What they do not see about themselves: She takes every favour for a debt.");
  expect(text).toContain("- library: The library. Quiet shelves.");
  expect(text).not.toContain("Kitchen");
  w.tick(T0 + 240000, { "go:el": reply(PLAN) });
  const g = goalOf(w);
  expect(g.title).toBe("learn to bind books");
  expect(g.steps.map((s: any) => s.place)).toEqual(["library", "", "library"]);
  expect(g.steps[0].slot).toBeGreaterThan(T0);
  expect(g.steps[1].slot).toBe(0);
  // the failed one waits six hours, the busy one is not asked again
  w.tick(T0 + 300000);
  expect(w.requests.length).toBe(2);
  w.tick(T0 + 7 * HOUR);
  expect(w.requests.map((r) => r.key)).toEqual(["go:bo", "go:el", "go:bo"]);
});

test("an aim that names someone, is explicit or has too few steps is not filed; an unknown place means at home", () => {
  const w = world();
  expect(plan(w, T0, { ...PLAN, title: "win over Bohdan" }).error).toBeTruthy();
  expect(plan(w, T0, { ...PLAN, title: "impress Vlad" }).error).toBeTruthy();
  expect(plan(w, T0, { ...PLAN, steps: PLAN.steps.slice(0, 1) }).error).toBeTruthy();
  expect(plan(w, T0, { ...PLAN, steps: [{ do: "ask Bohdan", place: "" }, { do: "read", place: "" }] }).error).toBeTruthy();
  expect(goals.readGoals(w.fsx, "el").goal).toBe(null);
  expect(plan(w, T0, { ...PLAN, steps: [{ do: "read", place: "moon" }, { do: "write", place: "room" }] }).goal.steps.map((s: any) => s.place)).toEqual(["", ""]);
});

test("a step happens in a free band: not at night, not when away from the world, not while the place is shut", () => {
  const night = { schedule: ONLINE };
  const lib = { id: "library", open: ALL };
  for (let i = 0; i < 40; i++) {
    const s = goals.slotFor(night, { id: "s" + i, tries: 0 }, lib, T0 + i * HOUR, 0);
    expect(new Date(s.slot).getUTCHours()).toBeGreaterThanOrEqual(6);
    expect(new Date(s.slot).getUTCHours() % 3).toBe(0);
    expect(s.slot).toBeGreaterThan(T0 + i * HOUR);
  }
  expect(goals.slotFor(night, { id: "s", tries: 0 }, { id: "closed", open: SHUT }, T0, 0).home).toBe(true);
  const never = { schedule: Array.from({ length: 8 }, () => Array(7).fill("off")) };
  expect(goals.slotFor(never, { id: "s", tries: 0 }, lib, T0, 0)).toBe(null);
});

test("steps move on by themselves until the aim is reached; the next one is after a rest", () => {
  const w = world();
  plan(w, T0);
  w.put("growth/el.json", { changes: [], seeds: [], skills: [{ id: "k", name: "Bookbinding", xp: 45 }] });
  let now = T0;
  for (let i = 0; i < 40 * 8 && w.get("goals/el.json").goal; i++) {
    loaded(w, "easy");
    w.tick((now += 3 * HOUR));
  }
  const d = w.get("goals/el.json");
  expect(d.goal).toBe(null);
  expect(d.past.length).toBe(1);
  const g = d.past[0];
  expect(["reached", "dropped"]).toContain(g.state);
  expect(g.state === "reached").toBe(g.steps.every((s: any) => s.state === "done"));
  expect(d.restUntil).toBeGreaterThan(now);
  // the log is in order and a step is never settled before its own time
  for (let i = 1; i < g.log.length; i++) expect(g.log[i].at).toBeGreaterThan(g.log[i - 1].at);
});

test("two failures of one step give the aim up, a second try after one failure is likelier to work", () => {
  const w = world();
  plan(w, T0);
  const id = goalOf(w).steps[0].id;
  expect(w.route(T0, "POST", "/goals/step", { profile: "el", id, ok: false }).json.goal.steps[0]).toMatchObject({ tries: 1, state: "wait" });
  expect(goals.chanceOf({ risk: "fair", tries: 1 }, {})).toBeGreaterThan(goals.chanceOf({ risk: "fair", tries: 0 }, {}));
  expect(goals.chanceOf({ risk: "hard", tries: 0 }, { level: 2, helped: true })).toBeGreaterThan(goals.chanceOf({ risk: "hard", tries: 0 }, {}));
  const v = w.route(T0 + HOUR, "POST", "/goals/step", { profile: "el", id, ok: false }).json;
  expect(v.goal).toBe(null);
  expect(v.past[0].state).toBe("dropped");
});

test("a closed app settles one step only, a paused aim stands still and gets a new time", () => {
  const w = world();
  plan(w, T0);
  w.tick(T0 + 60 * DAY);
  const d = goals.readGoals(w.fsx, "el");
  expect(d.goal.log.length).toBe(1);
  expect(d.goal.steps.find((s: any) => s.state === "wait").slot).toBeGreaterThan(T0 + 60 * DAY);
  w.route(T0 + 60 * DAY, "POST", "/goals/pause", { profile: "el", paused: true });
  w.tick(T0 + 80 * DAY);
  expect(goals.readGoals(w.fsx, "el").goal.log.length).toBe(1);
  const v = w.route(T0 + 80 * DAY, "POST", "/goals/pause", { profile: "el", paused: false }).json;
  expect(v.goal.log.length).toBe(1);
  expect(v.goal.steps.find((s: any) => s.state === "wait").slot).toBeGreaterThan(T0 + 80 * DAY);
});

test("the routes: a wish goes to the model, edit, stop and its memory; the switch stops everything", () => {
  const w = world();
  const first = w.route(T0, "POST", "/goals/new", { profile: "el", wish: "make friends with <b>cats</b>" });
  expect(first.__llmPending).toBe(true);
  expect(w.requests[0]!.req.messages[0].content).toContain("make friends with");
  w.setResults({ goal: reply(PLAN) });
  const v = w.route(T0, "POST", "/goals/new", { profile: "el" }, first.stash).json;
  expect(v.goal.by).toBe("you");
  expect(v.goal.steps[0].where).toEqual({ id: "library", name: "The library", by: "stock" });
  const e = w.route(T0, "POST", "/goals/edit", { profile: "el", id: v.goal.steps[0].id, text: "ask at the desk", place: "" }).json;
  expect(e.goal.steps[0]).toMatchObject({ text: "ask at the desk", place: "" });
  expect(e.goal.steps[0].slot).toBeGreaterThan(T0);
  expect(w.route(T0, "POST", "/goals/edit", { profile: "el", id: v.goal.steps[0].id, place: "room" }).status).toBe(404);
  const s = w.route(T0, "POST", "/goals/stop", { profile: "el" }).json;
  expect(s.past[0].state).toBe("stopped");
  expect(goals.planRequest(w.fsx, goals.readSettings(w.fsx), "el", goals.readGoals(w.fsx, "el"), T0, "").messages[0].content).toContain("The user said no to these:\n- learn to bind books");
  expect(w.route(T0, "GET", "/goals?profile=nobody").status).toBe(404);
  w.put("settings.json", { tzOffset: 0, life: { goals: false } });
  const n = w.requests.length;
  w.tick(T0 + 30 * DAY);
  expect(w.requests.length).toBe(n);
});

test("the city puts the character where its step is, and says why", () => {
  const w = world();
  plan(w, T0);
  const slot = goalOf(w).steps[0].slot;
  const during = slot + HOUR;
  expect(city.aimNow(w.fsx, "el", during, 0)).toEqual({ place: "library", text: "read about binding" });
  expect(city.aimNow(w.fsx, "el", slot - HOUR, 0)).toBe(null);
  const seen = w.at(during, () => city.handleRoute({ method: "GET", path: "/city" }, w.host)).json;
  const lib = seen.districts.flatMap((d: any) => d.places).find((p: any) => p.id === "library");
  expect(lib.people.find((x: any) => x.id === "el").doing).toBe("read about binding");
  w.put("settings.json", { tzOffset: 0, life: { goals: false } });
  expect(city.aimNow(w.fsx, "el", during, 0)).toBe(null);
});

test("the diary tells the step once and never changes how it went", () => {
  const w = world();
  plan(w, T0);
  w.route(T0 + HOUR, "POST", "/goals/step", { profile: "el", id: goalOf(w).steps[0].id, ok: false });
  const day = life.aimDay(w.fsx, "el", { entries: [] }, T0 + 2 * HOUR);
  expect(day.kind).toBe("goal");
  expect(day.line).toContain("learn to bind books");
  expect(day.line).toContain("(at: The library)");
  expect(day.line).toContain("It did not work out. You mean to try once more.");
  expect(life.aimDay(w.fsx, "el", { entries: [{ at: T0 + 90 * 60000 }] }, T0 + 2 * HOUR)).toBe(null);
  expect(life.aimDay(w.fsx, "bo", { entries: [] }, T0 + 2 * HOUR)).toBe(null);
});

test("growth counts a step as something that happened, and the diary of it is not a second time", () => {
  const w = world();
  plan(w, T0);
  w.route(T0 + HOUR, "POST", "/goals/step", { profile: "el", id: goalOf(w).steps[0].id, ok: true });
  w.put("life/diary/el.json", { entries: [{ id: "e1", at: T0 + 2 * HOUR, text: "Read about binding.", kind: "goal" }, { id: "e2", at: T0 + 3 * HOUR, text: "Rain.", kind: "small" }] });
  const events = growth.eventsOf(w.fsx, "el", T0 - DAY, 0);
  expect(events.find((e: any) => e.src === "goal").text).toContain("It went well.");
  expect(events.filter((e: any) => e.src === "diary").map((e: any) => e.id)).toEqual(["dg-e1", "di-e2"]);
});

test("a prompt hears one sentence about the aim, and nothing while it is off or paused", () => {
  const w = world();
  plan(w, T0);
  const about = () => w.at(T0, () => scenes.readProfile(w.fsx, "el")).about;
  expect(about()).toContain("Their own aim these weeks: learn to bind books.");
  w.route(T0 + HOUR, "POST", "/goals/step", { profile: "el", id: goalOf(w).steps[0].id, ok: true });
  expect(about()).toContain("Last time: read about binding (it went well).");
  expect(w.get("profiles/el.json").about).not.toContain("aim");
  w.route(T0, "POST", "/goals/pause", { profile: "el", paused: true });
  expect(about()).not.toContain("aim");
});

test("how they think: kept in the profile, read from a card's Cognition, replaced by growth", () => {
  const inner = profiles.innerFromSoul(null, { cognition: { livedExperience: "Kept a ledger.", selfPerception: "Thinks she is a burden.", blindSpots: "", thinkingStyle: "Counts first." } });
  expect(inner).toMatchObject({ lived: "Kept a ledger.", self: "Thinks she is a burden.", think: "Counts first." });
  expect("blind" in inner).toBe(false);
  expect(profiles.innerFromSoul(null, { cognition: { livedExperience: "x" }, sections: { cognition: false } })).toBe(null);
  expect(profiles.emptyFields(profiles.cleanProfile({ name: "X", inner }, "x", 1, null), ["lived", "blind"])).toEqual(["blind"]);
  const p = growth.growthApply({ about: "", inner }, [{ id: "g", at: 1, on: true, part: "self", old: "Thinks she is a burden.", new: "Knows she is useful." }]);
  expect(p.inner.self).toBe("Knows she is useful.");
  expect(inner.self).toBe("Thinks she is a burden.");
});
