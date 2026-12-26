// The modal dialog the Profiles screen uses: import, import progress, the
// update diff, the unsaved-changes question, and the new-profile flow. `sheet`
// makes it a bottom sheet (phone). Rendered into <body> (in a
// layer scoped to .s-profiles) so it covers the whole app, shell bar included.
// Focus moves in on open and goes back to the opener on close; Escape closes;
// Tab stays inside the dialog.
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/i18n/index";
import { useBackLayer } from "@/lib/back-layers";
import { useIsPhone } from "@/lib/use-phone";
import { attachPopupWindow, type PopupWindow } from "@/lib/popup-window";

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

export function Dialog({ title, width = 620, sheet = false, memo, cross, hue, onClose, onBack, children }: { title: ReactNode; width?: number; sheet?: boolean; /** The colour of the title strip (a CSS colour); default the theme accent. */ hue?: string; /** The name its place and size are remembered by, when the title changes (default: the title). */ memo?: string; /** A close cross at the end of the title. Default: shown when the dialog is a window (desktop); pass false when the title brings its own. */ cross?: boolean; onClose: () => void; /** A phone's Back inside a window with steps: one step back; default `onClose`. */ onBack?: () => void; children: ReactNode }) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);
  useBackLayer(useIsPhone(), onBack ?? onClose, 3);

  // on a desktop the dialog is a window: its title drags it, its edges resize it, a side or the top of the screen snaps it
  const t = useT();
  const [frame, setFrame] = useState<{ max: boolean } | null>(null);
  const win = useRef<PopupWindow | null>(null);
  // a window over another window has only its close button: it still moves and resizes by hand
  const [over, setOver] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    setOver(document.querySelectorAll(".pf-layer").length > 1);
    const name = memo ?? (el.querySelector(".pf-head")?.textContent ?? "").trim().slice(0, 60);
    const w = attachPopupWindow(el, name, setFrame);
    win.current = w;
    return w.detach;
  }, []);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    (box.current?.querySelector<HTMLElement>(FOCUSABLE) ?? box.current)?.focus();
    return () => {
      if (opener && document.contains(opener)) opener.focus();
    };
  }, []);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      close.current();
      return;
    }
    if (e.key !== "Tab" || !box.current) return;
    const items = Array.from(box.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div className={`s-profiles pf-layer${sheet ? " sheet" : ""}`}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className={`pf-dlg${sheet ? " sheet" : ""}`}
        style={{ width: sheet ? "100%" : `min(${width}px, 100%)`, ...(hue ? ({ "--hc": hue } as CSSProperties) : {}) }}
        ref={box}
        onKeyDown={onKey}
        tabIndex={-1}
      >
        <div className="pf-head" id={id}>
          {title}
          {frame && (!over || frame.max) && (
            <span className="pf-tools" data-popup-tools="">
              {!over && <button type="button" className="pf-tool" aria-label={t("shell.popup.reset")} title={t("shell.popup.reset")} onClick={() => win.current?.reset()}>
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v5h5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </button>}
              <button type="button" className="pf-tool" aria-pressed={frame.max} aria-label={t(frame.max ? "shell.popup.restore" : "shell.popup.max")} title={t(frame.max ? "shell.popup.restore" : "shell.popup.max")} onClick={() => win.current?.toggleMax()}>
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  {frame.max ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
                </svg>
              </button>
            </span>
          )}
          {(cross ?? !!frame) && (
            <button type="button" className="pf-x" aria-label={t("city.stage.close")} title={t("city.stage.close")} onClick={onClose}>
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            </button>
          )}
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
