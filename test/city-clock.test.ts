// One city clock: the time functions every plugin needs live in one block between `// <clock-shared>` markers, copied into
// each plugin (the sandbox has no imports) and pinned here, like `<city-shared>` in test/city-readers.test.ts.
import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const PLUGINS = ["chatter", "city", "clubs", "crossings", "forum", "goals", "journal", "life", "meetings", "messenger", "scenes", "stories", "tales", "festivals"];
const source = (n: string) => fs.readFileSync(path.join(root, `plugins/${n}/plugin.js`), "utf8").replace(/\r\n/g, "\n");
const block = (n: string) => {
  const m = /\/\/ <clock-shared>\n([\s\S]*?)\/\/ <\/clock-shared>/.exec(source(n));
  return m ? m[1] : "";
};
const mods: Record<string, any> = {};
for (const n of PLUGINS) mods[n] = await import(path.join(root, `plugins/${n}/plugin.js`));

test("the clock block is identical in every plugin, and no plugin keeps its own copy outside it", () => {
  const first = block("city");
  for (const fn of ["function localDay", "function minutesOfDay", "function bandNow", "const isWorkBand", "function statusAt"]) expect(first).toContain(fn);
  for (const n of PLUGINS) {
    expect(block(n), n).toBe(first);
    const outside = source(n).replace(/\/\/ <clock-shared>[\s\S]*?\/\/ <\/clock-shared>/, "");
    for (const re of [/function statusAt\b/, /\blocalDay\s*=/, /function localDay\b/, /function minutesOfDay\b/, /function bandNow\b/, /\bisWorkBand\s*=/, /\boffsetOf\s*=/, /\blocalOf\s*=/]) {
      expect(re.test(outside), `${n}: ${re}`).toBe(false);
    }
  }
});

test("statusAt reads the same STATUSES list in every plugin", () => {
  const line = (n: string) => (/^const STATUSES = .*$/m.exec(source(n)) || [""])[0];
  for (const n of PLUGINS) expect(line(n), n).toBe('const STATUSES = ["online", "away", "dnd", "na", "off"];');
});

// The statusAt every plugin but the city had before the block: the block must give the same answer.
function oldStatusAt(schedule: any, date: Date, tz: any) {
  const STATUSES = ["online", "away", "dnd", "na", "off"];
  const off = Number.isFinite(tz) ? tz : date.getTimezoneOffset();
  const local = new Date(date.getTime() - off * 60000);
  const band = Math.floor(local.getUTCHours() / 3);
  const day = (local.getUTCDay() + 6) % 7;
  const row = Array.isArray(schedule) ? schedule[band] : null;
  const s = Array.isArray(row) ? row[day] : null;
  return STATUSES.includes(s) ? s : "off";
}

test("statusAt gives the old answer for every band, day and offset", () => {
  const S = ["online", "away", "dnd", "na", "off", "bogus"];
  const sched = Array.from({ length: 8 }, (_, b) => Array.from({ length: 7 }, (_, d) => S[(b * 7 + d) % S.length]));
  let seed = 3;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const offsets = [null, undefined, 0, -120, -180, 60, 330, -840, 840, NaN];
  for (let i = 0; i < 3000; i++) {
    const date = new Date(Date.UTC(2026, 0, 1) + Math.floor(rand() * 400 * 86400000));
    const tz = offsets[i % offsets.length];
    for (const n of ["city", "messenger"]) expect(mods[n].statusAt(sched, date, tz)).toBe(oldStatusAt(sched, date, tz));
  }
  expect(mods.city.statusAt(null, new Date(), 0)).toBe("off");
});

test("bandNow, localDay and minutesOfDay in the user's time", () => {
  const { bandNow, localDay, minutesOfDay, isWorkBand } = mods.city;
  const t = Date.UTC(2026, 11, 18, 22, 30); // Friday 22:30 UTC = Saturday 00:30 at UTC+2
  expect(bandNow(t, -120)).toEqual({ band: 0, weekday: 5, day: "2026-12-19", id: "2026-12-19#0", minute: 30 });
  expect(bandNow(t, 0)).toEqual({ band: 7, weekday: 4, day: "2026-12-18", id: "2026-12-18#7", minute: 1350 });
  expect(localDay(t, -120)).toBe("2026-12-19");
  expect(minutesOfDay(t, -120)).toBe(30);
  expect(mods.city.bandId(t, -120)).toBe("2026-12-19#0");
  expect([isWorkBand(3, 0), isWorkBand(5, 4), isWorkBand(2, 0), isWorkBand(6, 0), isWorkBand(4, 5)]).toEqual([true, true, false, false, false]);
});

test("clubs bandOf gives the old id and end, and the city-shared band id is bandNow's", () => {
  const old = (now: number, tz: number | null) => {
    const off = Number.isFinite(tz as number) ? (tz as number) : new Date(now).getTimezoneOffset();
    const local = new Date(now - off * 60000);
    const band = Math.floor(local.getUTCHours() / 3);
    const into = (local.getUTCHours() % 3) * 3600000 + local.getUTCMinutes() * 60000 + local.getUTCSeconds() * 1000 + local.getUTCMilliseconds();
    return { id: local.toISOString().slice(0, 10) + "#" + band, end: now + 3 * 3600000 - into };
  };
  let seed = 11;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
  for (let i = 0; i < 400; i++) {
    const now = Date.UTC(2026, 0, 1) + Math.floor(rand() * 400 * 86400000);
    const tz = [null, 0, -120, 300, -330, 840, -840][i % 7];
    expect(mods.clubs.bandOf(now, tz)).toEqual(old(now, tz));
    expect(mods.city.bandId(now, tz)).toBe(old(now, tz).id);
  }
  for (const n of PLUGINS) expect(/getUTCHours\(\) \/ 3/.test(source(n).replace(/\/\/ <clock-shared>[\s\S]*?\/\/ <\/clock-shared>/, "")), n).toBe(false);
});
