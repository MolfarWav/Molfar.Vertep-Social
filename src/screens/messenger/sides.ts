// The two sides of the desktop Messenger (the contact list on the left, the card on the right) fold away and come back.
// What is open is kept in this browser; both open is the default.

export type Sides = { list: boolean; info: boolean };

export const SIDES_KEY = "social:msgr-sides";
export const SIDES_OPEN: Sides = { list: true, info: true };

/** What the browser kept; anything odd is "both open". */
export function parseSides(raw: string | null): Sides {
  try {
    const r = JSON.parse(raw ?? "null");
    return { list: r?.list !== false, info: r?.info !== false };
  } catch {
    return SIDES_OPEN;
  }
}

export function loadSides(): Sides {
  try {
    return parseSides(localStorage.getItem(SIDES_KEY));
  } catch {
    return SIDES_OPEN;
  }
}

export function saveSides(s: Sides): void {
  try {
    if (s.list && s.info) localStorage.removeItem(SIDES_KEY);
    else localStorage.setItem(SIDES_KEY, JSON.stringify(s));
  } catch {
    /* local storage is optional: the choice lasts until the page closes */
  }
}
