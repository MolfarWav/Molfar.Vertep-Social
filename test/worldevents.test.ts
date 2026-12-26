// World events: the runner that starts events by the user's rules and writes the log the Lore plugin reads.
import { expect, test } from "bun:test";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const we = await import(path.join(root, "plugins/worldevents/plugin.js"));
const lore = await import(path.join(root, "plugins/lore/plugin.js"));

const midnight = Date.UTC(2026, 11, 19, 0, 0, 0); // tzOffset 0 below: the local day starts here
const H = 3600 * 1000;
const DAY = 24 * H;

function world(settings: object = {}, files: Record<string, unknown> = {}) {
  const store = new Map<string, string>();
  store.set("settings.json", JSON.stringify({ tzOffset: 0, ...settings }));
  store.set("profiles/anna.json", JSON.stringify({ name: "Anna" }));
  store.set("profiles/boris.json", JSON.stringify({ name: "Boris" }));
  for (const [k, v] of Object.entries(files)) store.set(k, JSON.stringify(v));
  const fs = {
    read: (p: string) => {
      if (!store.has(p)) throw new Error("ENOENT");
      return store.get(p)!;
    },
    write: (p: string, c: string) => void store.set(p, c),
    remove: (p: string) => void store.delete(p),
    list: (dir: string) => [...store.keys()].filter((k) => k.startsWith(dir + "/")).map((k) => k.slice(dir.length + 1)),
  } as any;
  const host = { fs } as any;
  const at = <T>(ms: number, fn: () => T): T => {
    const was = Date.now;
    Date.now = () => ms;
    try {
      return fn();
    } finally {
      Date.now = was;
    }
  };
  const route = (method: string, p: string, body?: object, ms = midnight + 10 * H) => at(ms, () => we.handleRoute({ method, path: p, body }, host));
  const tick = (ms: number) => at(ms, () => we.onTick({}, host));
  const log = () => (JSON.parse(store.get("worldevents/log.json") ?? '{"events":[]}') as { events: any[] }).events;
  return { store, fs, host, route, tick, log, at };
}

const RULE = { title: "Energy emission", text: "A wave of raw energy crossed the zone; the lamps flickered.", chance: 100, from: 9, to: 10 };
const made = (w: ReturnType<typeof world>, body: object = RULE, ms = midnight + H) => w.route("POST", "/worldevents/rule", body, ms).json.rule;

test("the local day follows tzOffset (minutes, as getTimezoneOffset): the key and the first moment", () => {
  const w = world({ tzOffset: -120 }); // UTC+2
  const d = we.dayOf(w.fs, Date.UTC(2026, 11, 19, 23, 0, 0)); // 01:00 on the 20th there
  expect(d.key).toBe("20261220");
  expect(d.start).toBe(Date.UTC(2026, 11, 19, 22, 0, 0));
  expect(we.dayOf(world().fs, midnight + 5 * H)).toMatchObject({ key: "20261219", start: midnight });
});

test("the roll is a hash of rule and day: the same every time, the hour inside the window, the chance respected", () => {
  const rule = we.cleanRule({ id: "r1", title: "T", text: "X", chance: 100, from: 9, to: 12 }, null);
  const day = { key: "20261219", start: midnight, off: 0 };
  const at = we.plannedAt(rule, day);
  expect(at).toBe(we.plannedAt(rule, day));
  expect(at).toBeGreaterThanOrEqual(midnight + 9 * H);
  expect(at).toBeLessThanOrEqual(midnight + 12 * H);
  let hits = 0;
  const ten = { ...rule, chance: 10 };
  for (let i = 0; i < 400; i++) if (we.plannedAt(ten, { key: String(i), start: 0, off: 0 })) hits++;
  expect(hits).toBeGreaterThan(20);
  expect(hits).toBeLessThan(65);
});

test("a rule is cleaned: a title and text are needed, numbers clamped, the window ordered, witnesses must exist", () => {
  const r = we.cleanRule({ id: "r1", title: " <b>Storm</b> ", text: "Wind.", chance: 500, from: 30, to: 3, place: "cafe", district: "bad id!", witnesses: ["anna", "ghost", "anna"] }, ["anna", "boris"]);
  expect(r).toMatchObject({ id: "r1", title: "Storm", chance: 100, from: 23, to: 24, place: "cafe", district: "", witnesses: ["anna"], on: true });
  expect(we.cleanRule({ id: "r1", title: "", text: "x" }, null)).toBeNull();
  expect(we.cleanRule({ id: "r1", title: "x", text: "" }, null)).toBeNull();
  expect(we.cleanRule({ id: "bad id", title: "x", text: "x" }, null)).toBeNull();
});

test("the tick writes the event once its hour has come, once a day, with the time it was meant for", () => {
  const w = world();
  const rule = made(w);
  w.tick(midnight + 8 * H);
  expect(w.log()).toEqual([]);
  w.tick(midnight + 15 * H); // a late tick
  const ev = w.log();
  expect(ev).toHaveLength(1);
  expect(ev[0]).toMatchObject({ id: rule.id + "-20261219", title: "Energy emission", rule: rule.id });
  expect(ev[0].at).toBeGreaterThanOrEqual(midnight + 9 * H);
  expect(ev[0].at).toBeLessThanOrEqual(midnight + 10 * H);
  w.tick(midnight + 16 * H);
  expect(w.log()).toHaveLength(1);
  w.tick(midnight + DAY + 15 * H); // the next day: one more
  expect(w.log().map((e) => e.id)).toEqual([rule.id + "-20261219", rule.id + "-20261220"]);
});

test("nothing for a rule that is off, saved after its hour, or while Settings > Lore is off; the place, quarter and witnesses ride along", () => {
  const w = world();
  made(w, { ...RULE, on: false });
  made(w, { ...RULE, title: "Late", text: "x" }, midnight + 12 * H); // saved at noon: 9:00 to 10:00 is gone
  w.tick(midnight + 15 * H);
  expect(w.log()).toEqual([]);
  const v = world({ lore: { on: false } });
  made(v);
  v.tick(midnight + 15 * H);
  expect(v.log()).toEqual([]);
  const u = world();
  made(u, { ...RULE, place: "cafe", district: "centre", witnesses: ["boris", "ghost"] });
  u.tick(midnight + 15 * H);
  expect(u.log()[0]).toMatchObject({ place: "cafe", district: "centre", witnesses: ["boris"] });
});

test("the Lore plugin reads what the runner logged: a world-book event with its place and witnesses, already over", () => {
  const w = world();
  made(w, { ...RULE, place: "cafe", witnesses: ["anna"] });
  w.tick(midnight + 15 * H);
  const [e] = lore.loreLogEntries(w.fs);
  expect(e).toMatchObject({ book: "world", kind: "event", by: "runner", title: "Energy emission", place: ["cafe"] });
  expect(e.text.startsWith("On 2026-12-19: ")).toBe(true);
  expect(e.event.witnesses).toEqual(["anna"]);
  expect(lore.loreEventState(e, midnight + 15 * H)).toBe("over");
});

test("routes: make, replace, remove a rule; the limit; a missing title; unknown ids", () => {
  const w = world();
  expect(w.route("POST", "/worldevents/rule", { title: "", text: "x" }).status).toBe(400);
  const r = made(w);
  expect(r.id.startsWith("we-")).toBe(true);
  const again = w.route("POST", "/worldevents/rule", { ...RULE, id: r.id, title: "Renamed", chance: 5 });
  expect(again.json.rule).toMatchObject({ id: r.id, title: "Renamed", chance: 5 });
  expect(w.route("GET", "/worldevents").json.rules).toHaveLength(1);
  expect(w.route("POST", "/worldevents/rule", { ...RULE, id: "we-nope" }).status).toBe(404);
  expect(w.route("POST", "/worldevents/rule/remove", { id: "we-nope" }).status).toBe(404);
  expect(w.route("POST", "/worldevents/rule/remove", { id: r.id }).json.ok).toBe(true);
  for (let i = 0; i < 20; i++) made(w, { ...RULE, title: "R" + i });
  expect(w.route("POST", "/worldevents/rule", RULE).status).toBe(409);
  expect(we.handleRoute({ method: "GET", path: "/lore" }, w.host)).toBeNull();
});

test("Happen now writes an event at once, does not use up the day's roll, and a logged event can be removed", () => {
  const w = world();
  const rule = made(w, { ...RULE, from: 20, to: 21 });
  const fired = w.route("POST", "/worldevents/fire", { id: rule.id }, midnight + 10 * H);
  expect(fired.json.event).toMatchObject({ rule: rule.id, manual: true, at: midnight + 10 * H });
  expect(w.route("POST", "/worldevents/fire", { id: "we-nope" }).status).toBe(404);
  w.tick(midnight + 23 * H); // the roll of the day still happens
  expect(w.log()).toHaveLength(2);
  expect(w.route("GET", "/worldevents").json.log[0].id).toBe(rule.id + "-20261219"); // newest first
  expect(w.route("POST", "/worldevents/log/remove", { id: fired.json.event.id }).json.ok).toBe(true);
  expect(w.log()).toHaveLength(1);
  expect(w.route("POST", "/worldevents/log/remove", { id: "nope" }).status).toBe(404);
});

test("the log keeps the newest hundred", () => {
  const w = world();
  const rule = made(w);
  for (let i = 0; i < 110; i++) w.route("POST", "/worldevents/fire", { id: rule.id }, midnight + i * 1000);
  expect(w.log()).toHaveLength(100);
  expect(w.log()[99].at).toBe(midnight + 109 * 1000);
});
