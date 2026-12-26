// The one "are you sure?" of the app: a line in the place of the button that asked, in the colour of a loss. It names what goes, the red
// button does it, the other one keeps everything. Focus starts on "Keep", so a stray Enter loses nothing; Escape keeps too, and only closes
// the question, not the window around it. The button that opens it carries `data-ask`: focus returns there when nothing was done.
// Not for unsaved text (src/screens/profiles/leave-ask.tsx) or a scene's way out (three choices).
import { useEffect, useRef, type ReactNode } from "react";
import { useT } from "@/i18n/index";

export function Ask({ text, yes, busy = false, problem, onYes, onNo }: { text: string; /** The red button: a verb, "Delete". */ yes: string; busy?: boolean; /** Why the last try failed. */ problem?: ReactNode; onYes: () => void; onNo: () => void }) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    keep.current?.focus();
    // what holds the question: after "Keep" its opener is back there
    const host = box.current?.parentElement;
    return () => {
      setTimeout(() => {
        const at = document.activeElement;
        if (host?.isConnected && (!at || at === document.body)) host.querySelector<HTMLElement>("[data-ask]")?.focus();
      });
    };
  }, []);
  return (
    <div
      ref={box}
      className="ask"
      role="alertdialog"
      aria-label={text}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();
        if (!busy) onNo();
      }}
    >
      <span className="ask-t">{text}{problem && <b role="alert">{problem}</b>}</span>
      <span className="ask-b">
        <button type="button" className="btn ask-yes" disabled={busy} aria-busy={busy || undefined} onClick={onYes}>{yes}</button>
        <button ref={keep} type="button" className="btn" disabled={busy} onClick={onNo}>{t("shell.keep")}</button>
      </span>
    </div>
  );
}
