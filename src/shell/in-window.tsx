// Whether a screen is drawn inside the desktop window (src/shell/window.tsx). The window's title bar carries the place's name and has a
// slot for the screen's main actions, so a screen leaves out its own page heading there (and keeps it on a phone, where the screen is
// the whole page) and may put its buttons into the bar with <WinActions>.
import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";

export const InWindow = createContext<{ slot: HTMLElement | null } | null>(null);

export function useInWindow(): boolean {
  return useContext(InWindow) !== null;
}

/**
 * Buttons for the window's title bar; outside a window (a phone) it renders nothing, so the caller shows them in the page itself.
 * `scope` is the screen's own root class(es): the screen's CSS is scoped under it, and the bar is outside the screen.
 */
export function WinActions({ scope, children }: { scope: string; children: ReactNode }) {
  const w = useContext(InWindow);
  return w?.slot ? createPortal(<div className={`${scope} win-acts`}>{children}</div>, w.slot) : null;
}
