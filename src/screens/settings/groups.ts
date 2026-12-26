// The blocks of Settings in their groups: one list for the desktop's tiles and the phone's page, so the order is the same on both.
import type { Glyph } from "./tone";

export type SettingsGroup = "talk" | "life" | "write" | "app";

/** "Start over" is the last of all: nothing useful stands after the button that erases. */
export const SETTINGS_GROUPS: readonly { id: SettingsGroup; items: readonly Glyph[] }[] = [
  { id: "talk", items: ["messenger", "forum", "community", "members"] },
  { id: "life", items: ["life", "lore", "pictures"] },
  { id: "write", items: ["models", "presets"] },
  { id: "app", items: ["language", "notify", "access", "reset"] },
];
