// A phone's Back button closes what lies on top (a sheet, a chat, a card, a page opened from More) instead of leaving the app. Every open
// layer keeps one browser history entry: opening pushes it, Back pops it and the layer closes, closing the layer another way takes the entry
// back. The depth lives in `history.state` under one key beside the forum's route (route-history.ts), so the two never undo each other: an
// entry written for a layer carries the route of the page under it. A layer that asks first (unsaved text) stays open and gets its entry again.
// Pure of React in `createBackLayers`, so the rules are tested (test/back-layers.test.ts). In a frame without a writable history nothing happens.
import { useEffect, useRef } from "react";

export const LAYER_KEY = "socialLayers";
/** Set on an entry written by a page's own route: such an entry is renumbered, never taken back. */
export const ROUTE_MARK = "socialRouted";

type Hist = Pick<History, "pushState" | "replaceState" | "state" | "go">;
export interface LayerWin {
  history: Hist;
  /** Runs a job after the current updates; the tests run it by hand. */
  later: (job: () => void) => void;
}

/** How many layers the entry stands for; anything unreadable is none. */
export function depthOf(state: unknown): number {
  const n = state && typeof state === "object" ? (state as Record<string, unknown>)[LAYER_KEY] : 0;
  return typeof n === "number" && Number.isInteger(n) && n > 0 ? n : 0;
}

/** `level` puts a layer above the ones of a lower level whatever opened first (React runs a child's effects before its parent's): 0 a page, 1 a screen in it, 2 a card on that screen, 3 a window. */
export interface Layer {
  close: () => void;
  level?: number;
}

export function createBackLayers(win: LayerWin) {
  const stack: Layer[] = [];
  let planned = false;
  let moving = false;
  const base = () => (win.history.state && typeof win.history.state === "object" ? (win.history.state as Record<string, unknown>) : {});
  const plan = () => {
    if (planned) return;
    planned = true;
    win.later(sync);
  };
  const sync = () => {
    planned = false;
    if (moving) return;
    const d = depthOf(win.history.state);
    try {
      if (d < stack.length) {
        const { [ROUTE_MARK]: _routed, ...state } = base();
        for (let i = d + 1; i <= stack.length; i++) win.history.pushState({ ...state, [LAYER_KEY]: i }, "");
      } else if (d > stack.length) {
        if (base()[ROUTE_MARK]) win.history.replaceState({ ...base(), [LAYER_KEY]: stack.length }, "");
        else {
          moving = true;
          win.history.go(stack.length - d);
        }
      }
    } catch {
      moving = false; // the history is not writable here: the layers still close with their own buttons
    }
  };
  return {
    open(layer: Layer): () => void {
      const above = stack.findIndex((x) => (x.level ?? 0) > (layer.level ?? 0));
      stack.splice(above < 0 ? stack.length : above, 0, layer);
      plan();
      return () => {
        const i = stack.indexOf(layer);
        if (i >= 0) stack.splice(i, 1);
        plan();
      };
    },
    /** The browser moved: by our own `go` (nothing to close), or by the user's Back. */
    popped() {
      if (moving) moving = false;
      else for (const l of stack.slice(depthOf(win.history.state)).reverse()) l.close();
      plan();
    },
  };
}

let shared: ReturnType<typeof createBackLayers> | null = null;
function layers() {
  if (!shared) {
    const made = createBackLayers({ history: window.history, later: (job) => void window.setTimeout(job, 0) });
    window.addEventListener("popstate", () => made.popped());
    shared = made;
  }
  return shared;
}

/** While `on`, the Back button calls `close` instead of leaving. */
export function useBackLayer(on: boolean, close: () => void, level = 0): void {
  const run = useRef(close);
  run.current = close;
  useEffect(() => (on ? layers().open({ close: () => run.current(), level }) : undefined), [on, level]);
}
