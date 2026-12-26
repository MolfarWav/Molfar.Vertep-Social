// The city clock file (.cache/city/clock.json): the city plugin rewrites it on every tick, and a long silence between two ticks is
// kept as a gap (the app was closed).
import { expect, test } from "bun:test";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const city = await import(path.join(root, "plugins/city/plugin.js"));

function memFs() {
  const files = new Map<string, string>();
  const fsx = {
    read: (p: string) => {
      if (!files.has(p)) throw new Error("ENOENT");
      return files.get(p)!;
    },
    write: (p: string, c: string) => void files.set(p, c),
    remove: (p: string) => void files.delete(p),
    list: (d: string) => {
      const o = [...files.keys()].filter((k) => k.startsWith(d + "/") && !k.slice(d.length + 1).includes("/")).map((k) => k.slice(d.length + 1));
      if (!o.length) throw new Error("ENOENT");
      return o;
    },
  } as any;
  files.set("settings.json", JSON.stringify({ tzOffset: -120 }));
  return { files, fsx, host: { fs: fsx } as any };
}
const tickAt = (w: ReturnType<typeof memFs>, t: number) => {
  const n = Date.now;
  Date.now = () => t;
  try {
    city.onTick({}, w.host);
  } finally {
    Date.now = n;
  }
};

const T0 = Date.UTC(2026, 11, 17, 7, 0, 0); // 09:00 local at UTC+2, Thursday, band 3

test("the first tick writes the clock with no previous tick and no gap, even with no profiles", () => {
  const w = memFs();
  tickAt(w, T0);
  const c = city.readClock(w.fsx);
  expect(c).toEqual({ v: 1, at: T0, tz: -120, day: "2026-12-17", band: 3, weekday: 3, minute: 540, bandId: "2026-12-17#3", lastTick: null, gap: null });
});

test("a tick a minute later has the previous tick and no gap", () => {
  const w = memFs();
  tickAt(w, T0);
  tickAt(w, T0 + 60000);
  const c = city.readClock(w.fsx);
  expect(c.lastTick).toBe(T0);
  expect(c.at).toBe(T0 + 60000);
  expect(c.gap).toBeNull();
});

test("a tick two hours later sets the gap, and the next normal tick keeps it", () => {
  const w = memFs();
  tickAt(w, T0);
  const later = T0 + 2 * 3600000;
  tickAt(w, later);
  expect(city.readClock(w.fsx).gap).toEqual({ from: T0, to: later });
  tickAt(w, later + 60000);
  const c = city.readClock(w.fsx);
  expect(c.gap).toEqual({ from: T0, to: later });
  expect(c.lastTick).toBe(later);
  // a newer gap replaces it
  const much = later + 5 * 3600000;
  tickAt(w, much);
  expect(city.readClock(w.fsx).gap).toEqual({ from: later + 60000, to: much });
});

test("exactly ten minutes is not a gap, and a clock that moved back is not either", () => {
  const w = memFs();
  tickAt(w, T0);
  tickAt(w, T0 + 10 * 60000);
  expect(city.readClock(w.fsx).gap).toBeNull();
  tickAt(w, T0);
  expect(city.readClock(w.fsx).gap).toBeNull();
});

test("a file that is not ours reads as null and is written over", () => {
  const w = memFs();
  w.files.set(".cache/city/clock.json", "{not json");
  expect(city.readClock(w.fsx)).toBeNull();
  tickAt(w, T0);
  expect(city.readClock(w.fsx)?.lastTick).toBeNull();
});

test("no tz in settings stores null and still works", () => {
  const w = memFs();
  w.files.set("settings.json", "{}");
  tickAt(w, T0);
  expect(city.readClock(w.fsx)?.tz).toBeNull();
});

test("the first tick after a gap replays the missed bands once and marks the gap caught", () => {
  const w = memFs();
  w.files.set("profiles/sam.json", JSON.stringify({ name: "Sam", hue: 100, about: "x", workplace: "shop", interests: [], schedule: Array.from({ length: 8 }, () => Array.from({ length: 7 }, () => "na")) }));
  const wed = Date.UTC(2026, 11, 16, 9, 0, 0); // band 3, a work band
  tickAt(w, wed); // first run: marks the band, no gap
  expect(JSON.parse(w.files.get("city/purses.json")!).coins).toEqual({});
  tickAt(w, wed + 60000);
  expect(city.readClock(w.fsx).gap).toBeNull();
  // the app is shut for six hours: bands 4 and 5 are missed, the tick lands in band 5 of the same day (15:00)
  const back = wed + 6 * 3600000;
  tickAt(w, back);
  const c = city.readClock(w.fsx);
  expect(c.gap).toMatchObject({ from: wed + 60000, to: back });
  expect(c.gap.caught).toBe(back);
  expect(JSON.parse(w.files.get("city/purses.json")!).coins.sam).toBe(110);
  // a normal tick later keeps the mark and pays nothing for the same band
  tickAt(w, back + 60000);
  expect(city.readClock(w.fsx).gap.caught).toBe(back);
  expect(JSON.parse(w.files.get("city/purses.json")!).coins.sam).toBe(110);
  // normal ticks across the band's end (no gap) keep the mark; the band after the work hours earns nothing
  for (let m = 2; m <= 190; m += 1) tickAt(w, back + m * 60000);
  expect(city.readClock(w.fsx).gap.caught).toBe(back);
  expect(JSON.parse(w.files.get("city/purses.json")!).coins.sam).toBe(110);
  // another long silence is a new gap with its own mark
  const again = back + 190 * 60000 + 2 * 3600000;
  tickAt(w, again);
  expect(city.readClock(w.fsx).gap).toMatchObject({ from: back + 190 * 60000, to: again, caught: again });
});
