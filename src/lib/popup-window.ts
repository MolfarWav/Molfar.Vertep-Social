// A popup (the shared Dialog) on a desktop behaves like a window: its title strip drags it, its edges resize it,
// pulling it to the left or right side of the screen gives it that half, pulling it to the top (or a double click on
// the strip) maximises it, and it opens where it was left. The rail on the left is never covered: `left` is its width.
// Pure geometry first (tested in test/popup-window.test.ts), then the pointer handling for one popup element.

export type Rect = { x: number; y: number; w: number; h: number };

export const MIN_W = 320;
export const MIN_H = 200;
export type Min = { w: number; h: number };
/** The smallest a popup may be, and the smallest a place's window may be (src/shell/window.tsx). */
export const POPUP_MIN: Min = { w: MIN_W, h: MIN_H };
export const WIN_MIN: Min = { w: 560, h: 360 };
/** How near an edge the pointer has to be to snap. */
export const SNAP_EDGE = 24;
/** The strip at the top of a popup that drags it. */
const GRIP = 52;
/** The width of the border that resizes. */
const EDGE = 7;
/** Narrower popups are confirmations and pickers: they move, but keep their size and are not remembered. */
export const RESIZABLE = 420;
/** Room kept around a window, and the part of a dragged window that always stays on screen. */
const GAP = 8;
const KEEP = 80;

const INTERACTIVE = 'button, input, textarea, a, select, label, [role="button"], [role="tab"], [role="slider"], [role="switch"], [contenteditable="true"]';

const clamp = (n: number, low: number, high: number) => Math.min(Math.max(n, low), Math.max(low, high));

/** A rectangle inside the work area (the screen minus the rail), at least the minimum size when the area allows it. */
export function fitRect(r: Rect, width: number, height: number, left = 0, min: Min = POPUP_MIN): Rect {
  const w = clamp(r.w, Math.min(min.w, width - left - GAP * 2), width - left - GAP * 2);
  const h = clamp(r.h, Math.min(min.h, height - GAP * 2), height - GAP * 2);
  return { w, h, x: clamp(r.x, left + GAP, width - w - GAP), y: clamp(r.y, GAP, height - h - GAP) };
}

/** The whole work area: what a maximised popup takes. */
export const fullRect = (width: number, height: number, left = 0): Rect => ({ x: left + GAP, y: GAP, w: width - left - GAP * 2, h: height - GAP * 2 });

/** The half of the work area the pointer is pulling to, or null in the middle. */
export function snapRect(px: number, width: number, height: number, left = 0): Rect | null {
  const half = (width - left) / 2;
  if (px <= left + SNAP_EDGE) return { x: left + GAP, y: GAP, w: half - GAP * 1.5, h: height - GAP * 2 };
  if (px >= width - SNAP_EDGE) return { x: left + half + GAP / 2, y: GAP, w: half - GAP * 1.5, h: height - GAP * 2 };
  return null;
}

/** The new place of a popup after a drag: `edge` is "" for a move, or the sides being pulled ("e", "sw"...). */
export function dragBox(start: Rect, edge: string, dx: number, dy: number, width: number, height: number, left = 0, min: Min = POPUP_MIN): Rect {
  if (!edge) {
    // a strip of the popup stays on screen, so it can always be taken back
    return { ...start, x: clamp(start.x + dx, left, width - KEEP), y: clamp(start.y + dy, 0, height - GRIP) };
  }
  const box = { ...start };
  if (edge.includes("e")) box.w = clamp(start.w + dx, min.w, width - start.x);
  if (edge.includes("s")) box.h = clamp(start.h + dy, min.h, height - start.y);
  if (edge.includes("w")) {
    box.x = clamp(start.x + dx, left, start.x + start.w - min.w);
    box.w = start.w + start.x - box.x;
  }
  if (edge.includes("n")) {
    box.y = clamp(start.y + dy, 0, start.y + start.h - min.h);
    box.h = start.h + start.y - box.y;
  }
  return box;
}

/** A place's window after a drag or an arrow key: "move" or the sides pulled; it stays wholly inside the work area and above the minimum. */
export function adjustWindow(start: Rect, edge: string, dx: number, dy: number, width: number, height: number, left = 0): Rect {
  const r = fitRect(start, width, height, left, WIN_MIN);
  if (edge === "move") return fitRect({ ...r, x: r.x + dx, y: r.y + dy }, width, height, left, WIN_MIN);
  return fitRect(dragBox(r, edge, dx, dy, width, height, left, WIN_MIN), width, height, left, WIN_MIN);
}

export type Saved = { rect: Rect | null; max: boolean };

/** What the browser kept for a popup; anything odd is no place at all. */
export function readSaved(raw: string | null): Saved {
  try {
    const r = JSON.parse(raw ?? "null");
    const rect = r && [r.x, r.y, r.w, r.h].every(Number.isFinite) ? { x: r.x, y: r.y, w: r.w, h: r.h } : null;
    return { rect, max: r?.max === true };
  } catch {
    return { rect: null, max: false };
  }
}

export const savedKey = (name: string) => `social:popup.v1.${name}`;

/** The rail's width in pixels (`--rail-w` on the root element: 88 on a desktop, 0 on a phone). */
export function railWidth(): number {
  const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--rail-w"));
  return Number.isFinite(v) ? v : 0;
}

export interface PopupWindow {
  detach: () => void;
  reset: () => void;
  toggleMax: () => void;
}

/**
 * Makes `popup` (a fixed-size box in a flex layer) draggable and resizable. `name` keeps its place between visits (empty =
 * not kept). `onFrame` says whether the popup is big enough for window buttons, and whether it is maximised.
 */
export function attachPopupWindow(popup: HTMLElement, name: string, onFrame: (frame: { max: boolean } | null) => void = () => {}): PopupWindow {
  const original = popup.getAttribute("style");
  const wide = () => window.innerWidth >= 768;
  const active = () => wide() && !popup.classList.contains("sheet");
  const big = active() && popup.offsetWidth >= RESIZABLE;
  const key = big && name ? savedKey(name) : "";
  let stored: string | null = null;
  try { stored = key ? localStorage.getItem(key) : null; } catch { /* local storage is optional */ }
  const saved: Saved = readSaved(stored);
  let drag: { box: Rect; edge: string; x: number; y: number; id: number; moved: boolean } | null = null;
  let placed = false;

  function place(b: Rect) {
    placed = true;
    popup.dataset.placed = "";
    Object.assign(popup.style, { position: "fixed", left: b.x + "px", top: b.y + "px", width: b.w + "px", height: b.h + "px", maxWidth: "none", maxHeight: "none", margin: "0px" });
  }
  const frame = () => onFrame(big ? { max: saved.max } : null);
  function restore() {
    if (!placed) return;
    placed = false;
    delete popup.dataset.placed;
    if (original === null) popup.removeAttribute("style");
    else popup.setAttribute("style", original);
  }
  /** Puts the popup where it was left; without a place of its own it stays as it was designed. */
  function apply() {
    frame();
    if (!active() || (!saved.max && !saved.rect)) return restore();
    const left = railWidth();
    place(saved.max ? fullRect(innerWidth, innerHeight, left) : fitRect(saved.rect!, innerWidth, innerHeight, left));
  }
  function save() {
    if (!key) return;
    try {
      if (saved.rect || saved.max) localStorage.setItem(key, JSON.stringify({ ...saved.rect, max: saved.max }));
      else localStorage.removeItem(key);
    } catch { /* still usable until close */ }
  }
  function toggleMax() {
    if (!saved.max && !saved.rect) {
      const r = popup.getBoundingClientRect();
      saved.rect = { x: r.left, y: r.top, w: r.width, h: r.height };
    }
    saved.max = !saved.max;
    save();
    apply();
  }
  function reset() {
    saved.rect = null;
    saved.max = false;
    save();
    apply();
  }

  /** What a press here would do: resize from those sides, move (""), or nothing (null). */
  function zone(e: MouseEvent): string | null {
    if (!(e.target instanceof Element) || !popup.contains(e.target)) return null;
    const r = popup.getBoundingClientRect();
    if (big) {
      // a popup that scrolls as a whole keeps its scrollbar: only the very edge beside it resizes
      const right = popup.offsetWidth - popup.clientWidth > 2 ? 3 : EDGE;
      const edge = (e.clientY - r.top <= EDGE ? "n" : r.bottom - e.clientY <= EDGE ? "s" : "") + (e.clientX - r.left <= EDGE ? "w" : r.right - e.clientX <= right ? "e" : "");
      if (edge) return edge;
    }
    return e.clientY - r.top <= GRIP && !e.target.closest(INTERACTIVE) ? "" : null;
  }

  // the outline that shows where a snap would put the popup
  const ghost = document.createElement("div");
  ghost.className = "popup-ghost";
  const preview = (r: Rect | null) => {
    if (!r) return ghost.remove();
    Object.assign(ghost.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px" });
    if (!ghost.isConnected) document.body.append(ghost);
  };
  const target = (e: PointerEvent): Rect | "max" | null => (!big ? null : e.clientY <= SNAP_EDGE ? "max" : snapRect(e.clientX, innerWidth, innerHeight, railWidth()));

  function move(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
    drag.moved = true;
    const left = railWidth();
    if (saved.max) {
      // dragging a maximised popup restores it under the pointer
      saved.max = false;
      frame();
      const w = saved.rect?.w ?? Math.min(1000, innerWidth * 0.7);
      const h = saved.rect?.h ?? innerHeight * 0.8;
      const share = (drag.x - drag.box.x) / drag.box.w;
      drag.box = { x: drag.x - w * share, y: drag.box.y, w, h };
    }
    saved.rect = dragBox(drag.box, drag.edge, dx, dy, innerWidth, innerHeight, left);
    place(saved.rect);
    if (!drag.edge) {
      const to = target(e);
      preview(to === "max" ? fullRect(innerWidth, innerHeight, left) : to);
    }
  }
  function up(e: PointerEvent) {
    if (drag?.id !== e.pointerId) return;
    if (drag.moved) {
      const to = drag.edge || e.type === "pointercancel" ? null : target(e);
      if (to === "max") {
        saved.max = true;
        saved.rect = drag.box;
        apply();
      } else if (to) {
        saved.rect = fitRect(to, innerWidth, innerHeight, railWidth());
        apply();
      }
      save();
    }
    drag = null;
    preview(null);
    unlisten();
  }
  function unlisten() {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
  }
  function down(e: PointerEvent) {
    if (!active() || e.button !== 0 || !e.isPrimary) return;
    const edge = zone(e);
    if (edge === null) return;
    e.preventDefault();
    const r = popup.getBoundingClientRect();
    drag = { box: { x: r.left, y: r.top, w: r.width, h: r.height }, edge, x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
    // listen on the window: a fast drag leaves the popup between two events
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }
  function hover(e: PointerEvent) {
    if (drag) return;
    const edge = active() ? zone(e) : null;
    popup.style.cursor = edge === null ? "" : edge ? edge + "-resize" : "move";
  }
  function double(e: MouseEvent) {
    if (big && active() && zone(e) === "") toggleMax();
  }

  if (big) popup.dataset.popupWindow = "";
  apply();
  window.addEventListener("resize", apply);
  popup.addEventListener("pointerdown", down);
  popup.addEventListener("pointermove", hover);
  popup.addEventListener("dblclick", double);
  return {
    reset,
    toggleMax,
    detach: () => {
      preview(null);
      unlisten();
      delete popup.dataset.popupWindow;
      window.removeEventListener("resize", apply);
      popup.removeEventListener("pointerdown", down);
      popup.removeEventListener("pointermove", hover);
      popup.removeEventListener("dblclick", double);
    },
  };
}
