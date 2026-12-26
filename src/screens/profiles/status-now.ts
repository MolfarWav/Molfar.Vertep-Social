// The status a character has right now by its weekly schedule (the grid of the "Status schedule" tab: 8 bands of 3 hours, Monday first).
// A roster card shows it; the plugin adds a small random shift and a pause while a reply is due, so this is "by the schedule", not a promise.
import type { Status } from "@/mock/status";

const STATUSES: readonly Status[] = ["online", "away", "dnd", "na", "off"];

/** The schedule's cell for a moment in the user's local time, or null when the grid is not a full 8 x 7 week. */
export function statusNow(schedule: readonly (readonly string[])[] | undefined, at: Date = new Date()): Status | null {
  if (!schedule || schedule.length !== 8) return null;
  const band = Math.floor(at.getHours() / 3);
  const day = (at.getDay() + 6) % 7;
  const cell = schedule[band]?.[day];
  return STATUSES.includes(cell as Status) ? (cell as Status) : null;
}
