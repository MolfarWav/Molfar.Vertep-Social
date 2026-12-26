import { describe, expect, test } from "bun:test";
import { adjustWindow, dragBox, fitRect, fullRect, readSaved, snapRect, SNAP_EDGE, WIN_MIN } from "../src/lib/popup-window";
import { frontOf, goWindows } from "../src/shell/nav";
import { parseSides, saveSides, SIDES_KEY } from "../src/screens/messenger/sides";

const W = 1280;
const H = 800;
const RAIL = 88;

describe("popup window geometry", () => {
  test("a rectangle stays inside the work area and never covers the rail", () => {
    const r = fitRect({ x: 0, y: -50, w: 5000, h: 5000 }, W, H, RAIL);
    expect(r.x).toBeGreaterThanOrEqual(RAIL + 8);
    expect(r.y).toBe(8);
    expect(r.x + r.w).toBeLessThanOrEqual(W - 8);
    expect(r.y + r.h).toBeLessThanOrEqual(H - 8);
  });

  test("a tiny rectangle is lifted to the minimum", () => {
    const r = fitRect({ x: 300, y: 300, w: 10, h: 10 }, W, H, RAIL);
    expect(r.w).toBe(320);
    expect(r.h).toBe(200);
  });

  test("the full rectangle is the work area with a margin", () => {
    expect(fullRect(W, H, RAIL)).toEqual({ x: 96, y: 8, w: 1176, h: 784 });
  });

  test("the sides snap to halves, the middle does not", () => {
    const left = snapRect(RAIL + SNAP_EDGE - 1, W, H, RAIL)!;
    const right = snapRect(W - 1, W, H, RAIL)!;
    expect(left.x).toBe(RAIL + 8);
    expect(right.x).toBeGreaterThan(left.x + left.w);
    expect(left.w).toBeCloseTo(right.w, 5);
    expect(left.x + left.w).toBeLessThan(right.x);
    expect(right.x + right.w).toBeLessThanOrEqual(W - 8 + 0.5);
    expect(snapRect(W / 2, W, H, RAIL)).toBeNull();
  });

  test("a move keeps a strip on screen and stays right of the rail", () => {
    const start = { x: 400, y: 100, w: 600, h: 400 };
    const far = dragBox(start, "", 5000, 5000, W, H, RAIL);
    expect(far.x).toBe(W - 80);
    expect(far.y).toBe(H - 52);
    expect(dragBox(start, "", -5000, -5000, W, H, RAIL)).toMatchObject({ x: RAIL, y: 0 });
  });

  test("a resize from a corner changes the size and never goes below the minimum", () => {
    const start = { x: 400, y: 100, w: 600, h: 400 };
    expect(dragBox(start, "se", 100, 50, W, H, RAIL)).toMatchObject({ x: 400, y: 100, w: 700, h: 450 });
    const shrunk = dragBox(start, "nw", 5000, 5000, W, H, RAIL);
    expect(shrunk.w).toBe(320);
    expect(shrunk.h).toBe(200);
    expect(shrunk.x + shrunk.w).toBe(1000);
    expect(shrunk.y + shrunk.h).toBe(500);
  });

  test("a saved place reads back, and rubbish is no place", () => {
    expect(readSaved(JSON.stringify({ x: 1, y: 2, w: 3, h: 4, max: true }))).toEqual({ rect: { x: 1, y: 2, w: 3, h: 4 }, max: true });
    expect(readSaved(null)).toEqual({ rect: null, max: false });
    expect(readSaved("{")).toEqual({ rect: null, max: false });
    expect(readSaved(JSON.stringify({ x: "a", y: 2, w: 3, h: 4 }))).toEqual({ rect: null, max: false });
  });
});

describe("messenger sides", () => {
  test("both open unless the browser kept otherwise", () => {
    expect(parseSides(null)).toEqual({ list: true, info: true });
    expect(parseSides("{")).toEqual({ list: true, info: true });
    expect(parseSides(JSON.stringify({ list: false }))).toEqual({ list: false, info: true });
    expect(parseSides(JSON.stringify({ list: false, info: false }))).toEqual({ list: false, info: false });
  });

  test("saving both open forgets the choice", () => {
    const store = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
    saveSides({ list: false, info: true });
    expect(store.get(SIDES_KEY)).toBe(JSON.stringify({ list: false, info: true }));
    saveSides({ list: true, info: true });
    expect(store.has(SIDES_KEY)).toBe(false);
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });
});

describe("place windows", () => {
  test("a window moves whole inside the work area and never goes under the rail", () => {
    const r = adjustWindow({ x: 300, y: 100, w: 900, h: 600 }, "move", -5000, -5000, W, H, RAIL);
    expect(r).toMatchObject({ x: RAIL + 8, y: 8, w: 900, h: 600 });
    const far = adjustWindow({ x: 300, y: 100, w: 900, h: 600 }, "move", 5000, 5000, W, H, RAIL);
    expect(far.x + far.w).toBe(W - 8);
    expect(far.y + far.h).toBe(H - 8);
  });

  test("a window never shrinks below its minimum", () => {
    const r = adjustWindow({ x: 300, y: 100, w: 900, h: 600 }, "nw", 5000, 5000, W, H, RAIL);
    expect(r.w).toBe(WIN_MIN.w);
    expect(r.h).toBe(WIN_MIN.h);
  });

  test("the front window is the last one that is not tucked away; none means the map", () => {
    expect(frontOf([], [])).toBe("city");
    expect(frontOf(["messenger", "forum"], [])).toBe("forum");
    expect(frontOf(["messenger", "forum"], ["forum"])).toBe("messenger");
    expect(frontOf(["messenger", "forum"], ["forum", "messenger"])).toBe("city");
  });

  test("opening a place brings it to the front and out of the dock; the city tucks every window away", () => {
    const s = { win: ["messenger", "forum"] as any[], min: ["messenger"] as any[] };
    expect(goWindows(s, "messenger")).toEqual({ win: ["forum", "messenger"], min: [] });
    expect(goWindows(s, "journal")).toEqual({ win: ["messenger", "forum", "journal"], min: ["messenger"] });
    expect(goWindows(s, "city")).toEqual({ win: ["messenger", "forum"], min: ["messenger", "forum"] });
    expect(goWindows(s, "more")).toBe(s);
  });
});
