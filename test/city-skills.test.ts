// The starting four skills (local work): talking grows from scenes played to the end, business takes a share off a purchase, talking helps
// in Crossings, and the ids of the earlier set are read as the ones that took them over. Code only: nothing here talks to a model.
import { expect, test } from "bun:test";
import path from "node:path";
import { coinsText, levelOf, priceFor } from "@/screens/city/wallet-rules";
import type { CityAction } from "@/screens/city/api";

const root = path.resolve(import.meta.dir, "..");
const city = await import(path.join(root, "plugins/city/plugin.js"));
const crossings = await import(path.join(root, "plugins/crossings/plugin.js"));

const NOW = Date.UTC(2026, 11, 16, 12, 0, 0);
const DAY = 86400000;

function makeFs(extra: Record<string, unknown> = {}) {
  const files = new Map<string, string>(
    Object.entries({ "you.json": { active: "p1", personas: [{ id: "p1", name: "Ann" }] }, ...extra }).map(([k, v]) => [k, JSON.stringify(v)]),
  );
  const fs = {
    read: (p: string) => {
      if (!files.has(p)) throw new Error("ENOENT");
      return files.get(p)!;
    },
    write: (p: string, c: string) => void files.set(p, c),
    remove: (p: string) => void files.delete(p),
    list: (d: string) => {
      const out = [...files.keys()].filter((k) => k.startsWith(d + "/")).map((k) => k.slice(d.length + 1).split("/")[0]!);
      if (!out.length) throw new Error("ENOENT");
      return [...new Set(out)].sort();
    },
  };
  return { fs, files };
}
const scene = (over: object = {}) => ({ state: "ended", persona: "p1", ended: NOW - 60000, log: [{ by: "me" }, { by: "mavka" }, { by: "me" }, { by: "me" }], ...over });

test("a scene played to the end gives talking experience once", () => {
  const { fs } = makeFs({ "scenes/a.json": scene() });
  const res = city.cleanResident(null, "p1");
  expect(city.talkFromScenes(fs, res, "p1", NOW, 0)).toBe(true);
  expect(res.skills.talk).toBe(2);
  expect(city.talkFromScenes(fs, res, "p1", NOW, 0)).toBe(false);
  expect(city.cleanResident(JSON.parse(JSON.stringify(res)), "p1").talked).toEqual(["a"]);
});

test("a short, unfinished, old or another persona's scene gives nothing", () => {
  const { fs } = makeFs({
    "scenes/short.json": scene({ log: [{ by: "me" }, { by: "me" }] }),
    "scenes/going.json": scene({ state: "active", ended: undefined }),
    "scenes/old.json": scene({ ended: NOW - 3 * DAY }),
    "scenes/theirs.json": scene({ persona: "p2" }),
  });
  const res = city.cleanResident(null, "p1");
  expect(city.talkFromScenes(fs, res, "p1", NOW, 0)).toBe(false);
  expect(res.skills).toEqual({});
});

test("three scenes a day count; the fourth is seen and gives nothing later", () => {
  const { fs } = makeFs(Object.fromEntries(["a", "b", "c", "d"].map((id) => [`scenes/${id}.json`, scene()])));
  const res = city.cleanResident(null, "p1");
  city.talkFromScenes(fs, res, "p1", NOW, 0);
  expect(res.skills.talk).toBe(6);
  expect(res.talked).toHaveLength(4);
  expect(res.log.filter((l: any) => l.kind === "level")).toHaveLength(1);
  city.talkFromScenes(fs, res, "p1", NOW + DAY, 0);
  expect(res.skills.talk).toBe(6);
});

test("the tick counts scenes and writes the resident", () => {
  const { fs, files } = makeFs({ "settings.json": { tzOffset: 0 }, "scenes/a.json": scene({ ended: Date.now() - 60000 }) });
  city.onTick({}, { fs });
  expect(JSON.parse(files.get("city/residents/u-p1.json")!).skills).toEqual({ talk: 2 });
});

test("business takes 10% a level off a purchase, at most half, the same on the page and in the plugin", () => {
  const buy: CityAction = { id: "film", kind: "buy", label: "Film", minutes: 120, cost: 12 };
  for (const xp of [0, 4, 5, 15, 30, 75, 275]) expect(priceFor(buy, { business: xp })).toBe(city.priceFor({ skills: { business: xp } }, buy));
  expect(priceFor(buy, {})).toBe(12);
  expect(priceFor(buy, { business: 5 })).toBe(10);
  expect(priceFor(buy, { business: 275 })).toBe(6);
  expect(priceFor({ ...buy, cost: 1 }, { business: 275 })).toBe(1);
  expect(priceFor({ ...buy, cost: 0 }, { business: 275 })).toBe(0);
  expect(coinsText(buy, { business: 5 })).toBe("-10");
});

test("experience of the earlier skills is read as the new ones", () => {
  expect(city.cleanResident({ skills: { trade: 3, office: 4, repair: 2, cooking: 1 } }, "p1").skills).toEqual({ business: 7, craft: 2, cooking: 1 });
});

test("talking helps in Crossings, by the same levels as the City's", () => {
  for (const xp of [0, 4, 5, 15, 74, 75, 275, 9999]) {
    const { fs } = makeFs({ "city/residents/u-p1.json": { skills: { talk: xp } } });
    expect(crossings.talkLevel(fs, "p1")).toBe(levelOf(xp));
  }
  expect(crossings.talkLevel(makeFs().fs, "p1")).toBe(0);
  expect(crossings.talkLevel(makeFs().fs, "")).toBe(0);
  expect(crossings.mutualChance({ lvl: 0, feel: 0 }, 0, 5)).toBeCloseTo(0.5);
  expect(crossings.mutualChance({ lvl: 6, feel: 12 }, 9, 10)).toBe(0.9);
});
