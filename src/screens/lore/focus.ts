// The way into the Lore window on one character's own book (Molfar.Vertep#747: the Book of life tab of a profile opens it). The Lore
// window may be closed (it reads `takeLoreOf` when it mounts) or already open (it listens for the event).
export const LORE_OF_EVENT = "social:lore-of";
let pending = "";

/** Asks the Lore window to show the Character tab of profile `id`; the caller then opens the window (`go("lore")`). */
export function openLoreOf(id: string): void {
  pending = id;
  window.dispatchEvent(new CustomEvent(LORE_OF_EVENT, { detail: id }));
}

/** The character asked for, once; "" when none. */
export function takeLoreOf(): string {
  const id = pending;
  pending = "";
  return id;
}
