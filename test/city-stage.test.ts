// The city map's pure rules: the part of the day, the place of every district, the crop a medallion shows.
import { expect, test } from "bun:test";
import { clampPct, cropStyle, dayPart, hoursNote, kindHue, placeDistricts, sceneBackground, sceneIsLit } from "../src/screens/city/stage-rules";

test("the part of the day follows the hour a band starts at", () => {
  expect([0, 3].map(dayPart)).toEqual(["night", "night"]);
  expect([6, 9].map(dayPart)).toEqual(["morning", "morning"]);
  expect([12, 15].map(dayPart)).toEqual(["day", "day"]);
  expect([18].map(dayPart)).toEqual(["evening"]);
  expect([21, 23].map(dayPart)).toEqual(["night", "night"]);
  expect(dayPart(24)).toBe("night");
  expect(dayPart(-1)).toBe("night");
});

test("the stock districts stand on their own spots, and a saved place wins", () => {
  const stock = placeDistricts([{ id: "centre", kind: "centre" }, { id: "nature", kind: "nature" }, { id: "work", kind: "work" }, { id: "homes", kind: "homes" }]);
  expect(Object.keys(stock).sort()).toEqual(["centre", "homes", "nature", "work"]);
  const moved = placeDistricts([{ id: "centre", kind: "centre", map: { x: 10, y: 10 } }, { id: "nature", kind: "nature" }]);
  expect(moved.centre).toEqual({ x: 10, y: 10 });
});

test("a second district of one kind, and a custom one, never stand on top of another", () => {
  const list = [
    { id: "centre", kind: "centre" },
    { id: "d1", kind: "centre" },
    { id: "d2", kind: "custom" },
    { id: "d3", kind: "custom" },
    { id: "d4", kind: "nature" },
    { id: "d5", kind: "nature" },
  ];
  const at = placeDistricts(list);
  const pts = Object.values(at);
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) expect(Math.abs(pts[i].x - pts[j].x) >= 6 || Math.abs(pts[i].y - pts[j].y) >= 8).toBe(true);
});

test("a district that was placed by hand keeps the spot even where a stock one would stand; the others step aside", () => {
  const at = placeDistricts([{ id: "nature", kind: "nature", map: { x: 43, y: 30 } }, { id: "centre", kind: "centre" }]);
  expect(at.nature).toEqual({ x: 43, y: 30 });
  expect(at.centre).not.toEqual({ x: 43, y: 30 });
});

test("the same districts always stand in the same places; more districts than spots still all get one", () => {
  const list = Array.from({ length: 12 }, (_, i) => ({ id: `d${i}`, kind: "custom" }));
  expect(placeDistricts(list)).toEqual(placeDistricts(list));
  const many = Array.from({ length: 30 }, (_, i) => ({ id: `m${i}`, kind: "custom" }));
  const at = placeDistricts(many);
  expect(Object.keys(at).length).toBe(30);
  for (const p of Object.values(at)) {
    expect(p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100).toBe(true);
  }
});

test("the crop centres on the point and never leaves the picture", () => {
  const mid = cropStyle({ x: 50, y: 50 });
  expect(mid.backgroundPosition).toBe("50% 50%");
  const edge = cropStyle({ x: 0, y: 100 }, 4);
  expect(edge.backgroundPosition).toBe("0% 100%");
  expect(cropStyle({ x: 25, y: 25 }, 4).backgroundSize).toBe("400% auto");
  expect(clampPct(-3)).toBe(0);
  expect(clampPct(104.26)).toBe(100);
  expect(clampPct(12.34)).toBe(12.3);
});

test("a scene shows its picture for the part of the day and falls back from night to evening to day", () => {
  const all = { background: "/d", backgroundEvening: "/e", backgroundNight: "/n" };
  expect((["morning", "day", "evening", "night"] as const).map((p) => sceneBackground(all, p))).toEqual(["/d", "/d", "/e", "/n"]);
  expect(sceneBackground({ background: "/d", backgroundEvening: "/e" }, "night")).toBe("/e");
  expect(sceneBackground({ background: "/d" }, "night")).toBe("/d");
  expect(sceneBackground({ backgroundEvening: "/e" }, "day")).toBe("");
  expect(sceneBackground({ picture: "/old" }, "evening")).toBe("/old");
  expect(sceneBackground({}, "night")).toBe("");
  // a picture drawn at night gets no tint on top; a day picture standing in for the night does
  expect(sceneIsLit(all, "night")).toBe(true);
  expect(sceneIsLit({ backgroundEvening: "/e" }, "night")).toBe(false);
  expect(sceneIsLit({ backgroundEvening: "/e" }, "evening")).toBe(true);
  expect(sceneIsLit(all, "day")).toBe(false);
});

test("the hours line: open until, opens at, closed on a day it does not keep, plain open or closed without hours", () => {
  const h = { from: 2, to: 7, days: [0, 1, 2, 3, 4] };
  expect(hoursNote(h, true, 1)).toEqual({ key: "until", at: "21:00" });
  expect(hoursNote(h, false, 1)).toEqual({ key: "opens", at: "06:00" });
  expect(hoursNote(h, false, 6)).toEqual({ key: "closed" });
  expect(hoursNote(null, true, 0)).toEqual({ key: "open" });
  expect(hoursNote(null, false, 0)).toEqual({ key: "closed" });
});

test("a quarter's hue by kind; an unknown kind takes the custom one", () => {
  expect(kindHue("nature")).toBe(140);
  expect(kindHue("whatever")).toBe(kindHue("custom"));
});
