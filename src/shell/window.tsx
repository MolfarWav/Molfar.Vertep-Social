// A place of the app as a window over the city map (concept board M1), after the desktop windows of the Roleplay app: the rail stays, the map
// stays under a light dim layer, and a place (Messenger, Forum, Crossings, Journal, Profiles, Your profile, Settings) opens in its own window
// with a title bar in its hue. Several windows can be open at once; none is modal. The title bar drags a window, its edges and corners resize
// it, a side of the screen takes it to that half, the top of the screen (or a double click on the title bar) fills the screen; the arrow keys
// on the title bar's buttons move it too. A window is remembered by its place. It never covers the rail. The minimise button tucks it into a
// dock at the bottom; its content stays alive there. Pressing a window brings it to the front. Desktop only: a phone shows a place as a page.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointer, type ReactNode } from "react";
import { useT } from "@/i18n/index";
import { SNAP_EDGE, WIN_MIN, adjustWindow, fitRect, fullRect, railWidth, readSaved, snapRect, type Rect, type Saved } from "@/lib/popup-window";
import { Gear, TabIcon } from "@/shell/icons";
import { InWindow } from "@/shell/in-window";
import type { Tab } from "@/shell/nav";

const HUE: Partial<Record<Tab, string>> = { messenger: "var(--hue-messenger)", forum: "var(--hue-forum)", profiles: "var(--hue-profiles)", journal: "var(--hue-own)", crossings: "var(--hue-crossings)", sites: "var(--hue-sites)", lore: "var(--hue-city)", you: "var(--accent)", settings: "var(--hue-more)" };
const EDGES = ["n", "s", "w", "e", "nw", "ne", "sw", "se"];
const BASE_Z = 10;
const savedKey = (tab: Tab) => `social:window.v1.${tab}`;
const titleKey = (tab: Tab) => (tab === "you" ? "shell.you" : `shell.${tab}`);
/** What a press on the title bar must leave alone: its buttons and whatever the screen put into its slot. */
const KEEP = 'button, input, textarea, a, select, [role="button"], [role="tab"], [role="switch"]';

export function Window({
  tab,
  order,
  front,
  hidden,
  onFocus,
  onClose,
  onMinimise,
  children,
}: {
  tab: Tab;
  /** Its place in the stack: the front window has the highest. */
  order: number;
  front: boolean;
  hidden: boolean;
  onFocus: () => void;
  onClose: () => void;
  onMinimise: () => void;
  children: ReactNode;
}) {
  const t = useT();
  const box = useRef<HTMLElement>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [max, setMax] = useState(false);
  const title = t(titleKey(tab));
  // taken once: bringing a window to the front reorders the stack, and a window nobody moved must not jump
  const stagger = useRef(order % 5).current;
  const saved = useRef<Saved>(null as unknown as Saved);
  if (saved.current === null) {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(savedKey(tab));
    } catch {
      /* local storage is optional */
    }
    saved.current = readSaved(raw);
  }
  const drag = useRef<{ start: Rect; edge: string; x: number; y: number; id: number; moved: boolean } | null>(null);
  const ghost = useRef<HTMLDivElement | null>(null);

  const first = (): Rect => {
    const left = railWidth();
    const w = Math.min(1400, innerWidth - left - 72);
    const h = innerHeight - 56;
    return { w, h, x: left + (innerWidth - left - w) / 2 + (stagger - 1) * 24, y: (innerHeight - h) / 2 + (stagger - 1) * 16 };
  };
  const place = (r: Rect) => {
    const el = box.current;
    if (el) Object.assign(el.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px" });
  };
  const apply = () => {
    const s = saved.current;
    const left = railWidth();
    place(s.max ? fullRect(innerWidth, innerHeight, left) : fitRect(s.rect ?? first(), innerWidth, innerHeight, left, WIN_MIN));
    setMax(s.max);
  };
  const save = () => {
    const s = saved.current;
    try {
      if (s.rect || s.max) localStorage.setItem(savedKey(tab), JSON.stringify({ ...s.rect, max: s.max }));
      else localStorage.removeItem(savedKey(tab));
    } catch {
      /* still usable until it closes */
    }
  };
  const current = (): Rect => {
    const r = box.current!.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  };
  const preview = (r: Rect | null) => {
    if (!ghost.current) {
      ghost.current = document.createElement("div");
      ghost.current.className = "popup-ghost";
    }
    const g = ghost.current;
    if (!r) return g.remove();
    Object.assign(g.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px" });
    if (!g.isConnected) document.body.append(g);
  };
  const reset = () => {
    saved.current = { rect: null, max: false };
    save();
    apply();
  };
  const toggleMax = () => {
    const s = saved.current;
    if (!s.max && !s.rect) s.rect = current();
    s.max = !s.max;
    save();
    apply();
  };

  useLayoutEffect(() => {
    apply();
    window.addEventListener("resize", apply);
    return () => {
      window.removeEventListener("resize", apply);
      preview(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // focus moves into the window when it comes to the front
  useEffect(() => {
    if (front && !hidden) box.current?.focus({ preventScroll: true });
  }, [front, hidden]);

  const onTitle = (el: EventTarget | null) => el instanceof Element && !!el.closest(".win-head") && !el.closest(KEEP);
  const down = (e: ReactPointer<HTMLElement>) => {
    if (e.button !== 0 || !e.isPrimary || !(e.target instanceof Element)) return;
    const edge = e.target.getAttribute("data-win-edge");
    if (!edge && !onTitle(e.target)) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { start: current(), edge: edge ?? "move", x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
  };
  const move = (e: ReactPointer<HTMLElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    // a click or a double click on the title bar must not nudge the window
    if (!d.moved && Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
    d.moved = true;
    const s = saved.current;
    const left = railWidth();
    if (s.max) {
      // dragging a window that fills the screen puts it back under the pointer
      s.max = false;
      setMax(false);
      const w = s.rect?.w ?? Math.min(1180, innerWidth * 0.8);
      const h = s.rect?.h ?? innerHeight * 0.8;
      const share = (d.x - d.start.x) / d.start.w;
      d.start = { x: d.x - w * share, y: d.start.y, w, h };
    }
    s.rect = adjustWindow(d.start, d.edge, dx, dy, innerWidth, innerHeight, left);
    place(s.rect);
    if (d.edge === "move") {
      const to = e.clientY <= SNAP_EDGE ? "max" : snapRect(e.clientX, innerWidth, innerHeight, left);
      preview(to === "max" ? fullRect(innerWidth, innerHeight, left) : to);
    }
  };
  const up = (e: ReactPointer<HTMLElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const s = saved.current;
    const left = railWidth();
    if (d.moved && d.edge === "move" && e.type !== "pointercancel") {
      const to = e.clientY <= SNAP_EDGE ? "max" : snapRect(e.clientX, innerWidth, innerHeight, left);
      if (to === "max") {
        s.max = true;
        s.rect = d.start;
        apply();
      } else if (to) {
        s.rect = fitRect(to, innerWidth, innerHeight, left, WIN_MIN);
        apply();
      }
    }
    if (d.moved) save();
    drag.current = null;
    preview(null);
  };
  const double = (e: ReactPointer<HTMLElement> | React.MouseEvent<HTMLElement>) => {
    // the pointer capture of the drag retargets this event to the window, so look at what is under the pointer
    if (onTitle(document.elementFromPoint(e.clientX, e.clientY))) toggleMax();
  };
  const arrows = (e: KeyboardEvent<HTMLElement>) => {
    if (!e.key.startsWith("Arrow")) return;
    e.preventDefault();
    const dx = e.key === "ArrowLeft" ? -20 : e.key === "ArrowRight" ? 20 : 0;
    const dy = e.key === "ArrowUp" ? -20 : e.key === "ArrowDown" ? 20 : 0;
    const s = saved.current;
    s.max = false;
    s.rect = adjustWindow(current(), e.shiftKey ? "se" : "move", dx, dy, innerWidth, innerHeight, railWidth());
    place(s.rect);
    setMax(false);
    save();
  };
  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    // Esc inside the place belongs to the place (a field, a map selection); it closes the window from the title bar or the frame
    if ((e.target as HTMLElement).closest(".win-body")) return;
    e.stopPropagation();
    onClose();
  };

  return (
    <section
      ref={box}
      className="win"
      role="dialog"
      aria-label={title}
      tabIndex={-1}
      hidden={hidden}
      data-front={front || undefined}
      data-max={max || undefined}
      style={{ "--h": HUE[tab] ?? "var(--accent)", zIndex: BASE_Z + order } as CSSProperties}
      onKeyDown={onKey}
      onPointerDownCapture={(e) => {
        // the close and minimise buttons must not first pull their window to the front
        if (!(e.target as Element).closest("[data-win-keep]")) onFocus();
      }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onDoubleClick={double}
    >
      <header className="win-head">
        <span className="win-ico" aria-hidden="true">{tab === "settings" ? <Gear size={20} /> : <TabIcon tab={tab === "you" ? "profiles" : tab} size={20} />}</span>
        <h2>{title}</h2>
        <div className="win-slot" ref={setSlot} />
        <div className="win-tools" title={t("shell.win.move")} onKeyDown={arrows}>
          <button type="button" className="win-tool" aria-label={t("shell.popup.reset")} title={t("shell.popup.reset")} onClick={reset}>
            <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v5h5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <button type="button" className="win-tool" aria-pressed={max} aria-label={t(max ? "shell.popup.restore" : "shell.popup.max")} title={t(max ? "shell.popup.restore" : "shell.popup.max")} onClick={toggleMax}>
            <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
              <path d={max ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button type="button" className="win-tool" data-win-keep="" aria-label={t("shell.win.minimise")} title={t("shell.win.minimise")} onClick={onMinimise}>
            <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 18h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          </button>
        </div>
        <button type="button" className="win-x" data-win-keep="" aria-label={t("city.stage.close")} onClick={onClose}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>
      </header>
      <div className="win-body"><InWindow.Provider value={{ slot }}>{children}</InWindow.Provider></div>
      {EDGES.map((edge) => (
        <div key={edge} className={`win-edge e-${edge}`} data-win-edge={edge} aria-hidden="true" />
      ))}
    </section>
  );
}

/** The windows tucked away: a chip each (press to bring it back, the cross closes it), at the bottom middle. */
export function WindowDock({ items, onRestore, onClose }: { items: { tab: Tab; label: string }[]; onRestore: (tab: Tab) => void; onClose: (tab: Tab) => void }) {
  const t = useT();
  if (items.length === 0) return null;
  return (
    <div className="win-dock" role="toolbar" aria-label={t("shell.win.dock")}>
      {items.map((x) => (
        <span key={x.tab} className="win-chip" style={{ "--h": HUE[x.tab] ?? "var(--accent)" } as CSSProperties}>
          <button type="button" className="win-chip-b" title={t("shell.win.restore")} onClick={() => onRestore(x.tab)}>
            <span className="win-ico" aria-hidden="true">{x.tab === "settings" ? <Gear size={16} /> : <TabIcon tab={x.tab === "you" ? "profiles" : x.tab} size={16} />}</span>
            {x.label}
          </button>
          <button type="button" className="win-chip-x" aria-label={`${t("city.stage.close")}: ${x.label}`} onClick={() => onClose(x.tab)}>
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
          </button>
        </span>
      ))}
    </div>
  );
}
