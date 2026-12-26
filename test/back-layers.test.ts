import { expect, test } from "bun:test";
import { createBackLayers, depthOf } from "../src/lib/back-layers";
import { writeRoute } from "../src/lib/route-history";

/** A browser history with its entries, and the jobs that wait for "later". */
function browser() {
  const entries: unknown[] = [null];
  let at = 0;
  const jobs: (() => void)[] = [];
  let layers: ReturnType<typeof createBackLayers>;
  const history = {
    get state() { return entries[at]; },
    pushState(s: unknown) { entries.splice(at + 1); entries.push(s); at++; },
    replaceState(s: unknown) { entries[at] = s; },
    go(n?: number) { jobs.push(() => { at += n ?? 0; layers.popped(); }); },
  };
  const win = { history: history as unknown as History, later: (job: () => void) => void jobs.push(job) };
  layers = createBackLayers(win);
  const settle = () => { while (jobs.length) jobs.shift()!(); };
  return { win, layers, settle, back: () => { at--; layers.popped(); settle(); }, at: () => at, state: () => entries[at] };
}

test("Back closes the layer on top, one at a time", () => {
  const b = browser();
  const shut: string[] = [];
  const offs: Record<string, () => void> = {};
  for (const id of ["chat", "sheet"]) offs[id] = b.layers.open({ close: () => { shut.push(id); offs[id](); } });
  b.settle();
  expect(b.at()).toBe(2);
  b.back();
  expect(shut).toEqual(["sheet"]);
  b.back();
  expect(shut).toEqual(["sheet", "chat"]);
  expect(b.at()).toBe(0);
});

test("a layer closed with its own button takes its entry back", () => {
  const b = browser();
  const off = b.layers.open({ close: () => {} });
  b.settle();
  off();
  b.settle();
  expect(b.at()).toBe(0);
});

test("one layer in the place of another keeps one entry", () => {
  const b = browser();
  const off = b.layers.open({ close: () => {} });
  b.settle();
  off();
  let shut = 0;
  b.layers.open({ close: () => shut++ });
  b.settle();
  expect(b.at()).toBe(1);
  expect(shut).toBe(0);
});

test("a chat opened together with its page is above it", () => {
  const b = browser();
  const shut: string[] = [];
  b.layers.open({ level: 1, close: () => shut.push("chat") });
  b.layers.open({ level: 0, close: () => shut.push("page") });
  b.settle();
  b.back();
  expect(shut).toEqual(["chat"]);
});

test("a layer that asks first stays, and Back works on it again", () => {
  const b = browser();
  let asked = 0;
  b.layers.open({ close: () => asked++ });
  b.settle();
  b.back();
  expect(b.at()).toBe(1);
  b.back();
  expect(asked).toBe(2);
});

test("the forum's route survives a sheet, and a page opened from a sheet is not undone", () => {
  const b = browser();
  writeRoute(b.win, { view: "topic" }, false);
  const off = b.layers.open({ close: () => {} });
  b.settle();
  expect(b.state()).toMatchObject({ socialForumRoute: { view: "topic" } });
  expect(depthOf(b.state())).toBe(1);
  // the sheet picks a board: the page moves and the sheet closes in the same step
  writeRoute(b.win, { view: "board" }, false);
  off();
  b.settle();
  expect(b.state()).toMatchObject({ socialForumRoute: { view: "board" } });
  expect(depthOf(b.state())).toBe(0);
  b.back();
  expect(b.state()).toMatchObject({ socialForumRoute: { view: "topic" } });
  expect(depthOf(b.state())).toBe(0);
});
