// The "..." button at the end of a contact or club row and the small menu it opens (ignore, remove, mute, delete).
// The menu is fixed to the screen at the button, so the list's own scroll never clips it. An item that cannot be undone
// asks first, inside the menu. Escape, a press outside or choosing an item closes it.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useT } from "@/i18n/index";

export interface MenuItem {
  key: string;
  label: string;
  /** Painted as a warning. */
  danger?: boolean;
  /** When set, a press asks this question first and does the thing only on its "confirm" button. */
  ask?: { text: string; confirm: string };
  run: () => void;
}

const WIDTH = 240;

export function RowMenu({ label, items, phone, onOpen }: { label: string; items: MenuItem[]; phone: boolean; onOpen?: (open: boolean) => void }) {
  const t = useT();
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ x: number; y: number; top: number; flipped: boolean } | null>(null);
  const [asking, setAsking] = useState<MenuItem | null>(null);

  const close = (back = true) => {
    setAt(null);
    setAsking(null);
    onOpen?.(false);
    if (back) btn.current?.focus();
  };
  const open = () => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    // under the button, flush right with it, kept inside the screen; the layout effect below flips it above when the screen ends
    setAt({ x: Math.max(8, Math.min(r.right - WIDTH, window.innerWidth - WIDTH - 8)), y: r.bottom + 4, top: r.top, flipped: false });
    onOpen?.(true);
  };
  useLayoutEffect(() => {
    if (!at || at.flipped || !menu.current) return;
    const h = menu.current.offsetHeight;
    if (at.y + h > window.innerHeight - 8) setAt({ ...at, y: Math.max(8, at.top - 4 - h), flipped: true });
  }, [at, asking]);

  useEffect(() => {
    if (!at) return;
    (menu.current?.querySelector<HTMLElement>("button") ?? menu.current)?.focus();
    const away = (e: PointerEvent) => {
      if (e.target instanceof Node && (menu.current?.contains(e.target) || btn.current?.contains(e.target))) return;
      close(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    };
    window.addEventListener("pointerdown", away, true);
    window.addEventListener("keydown", key, true);
    // a scroll or a resize would leave the menu hanging where the row was
    window.addEventListener("resize", () => close(false), { once: true });
    return () => {
      window.removeEventListener("pointerdown", away, true);
      window.removeEventListener("keydown", key, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);

  const choose = (it: MenuItem) => {
    if (it.ask) {
      setAsking(it);
      return;
    }
    close(false);
    it.run();
  };

  let body: ReactNode = null;
  if (at) {
    body = asking?.ask ? (
      <div className="rm-ask" role="alertdialog" aria-label={asking.ask.text}>
        <p>{asking.ask.text}</p>
        <div className="rm-ask-btns">
          <button
            type="button"
            className="btn danger"
            onClick={() => {
              const it = asking;
              close(false);
              it.run();
            }}
          >
            {asking.ask.confirm}
          </button>
          <button type="button" className="btn" onClick={() => setAsking(null)}>{t("messenger.menu.keep")}</button>
        </div>
      </div>
    ) : (
      items.map((it) => (
        <button key={it.key} type="button" role="menuitem" className={`rm-item${it.danger ? " danger" : ""}`} onClick={() => choose(it)}>
          {it.label}
        </button>
      ))
    );
  }

  return (
    <>
      <button ref={btn} type="button" className={`rm-btn${phone ? " p" : ""}`} aria-haspopup="menu" aria-expanded={at !== null} aria-label={label} title={label} onClick={() => (at ? close() : open())}>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="5" cy="12" r="1.8" fill="currentColor" />
          <circle cx="12" cy="12" r="1.8" fill="currentColor" />
          <circle cx="19" cy="12" r="1.8" fill="currentColor" />
        </svg>
      </button>
      {at && (
        <div ref={menu} className={`rm-menu${phone ? " p" : ""}`} role={asking ? undefined : "menu"} aria-label={label} tabIndex={-1} style={{ left: at.x, top: at.y, width: WIDTH }}>
          {body}
        </div>
      )}
    </>
  );
}
