// The Phone on the desktop rail: one icon that opens a phone picture with the talking places and the sites as apps (concept board B1, merged into the M1 look).
// An app with a `tab` opens that place's own window (nothing in the place changes); an app without one is a dimmed stub ("coming later").
// On a phone the same Phone is one of the bottom tabs (`PHONE_BAR`). Pure, so the rules are tested (test/phone-apps.test.ts).
import type { Tab } from "@/shell/nav";

export type PhoneAppId = "messenger" | "forum" | "crossings" | "sites" | "delivery" | "calendar" | "bank" | "work";

export interface PhoneApp {
  id: PhoneAppId;
  /** The place it opens; null is a stub with no page yet. */
  tab: Tab | null;
  /** A second way into a place that has an app of its own (Fast delivery opens the shop in Sites, Calendar the calendar of the City, My place the user's own cafe, bar or workshop there): it carries no badge and names itself. */
  shortcut?: boolean;
}

/** The bottom tabs of a phone: the rail's first places and More. "phone" is no place, it opens the Phone. */
export const PHONE_BAR: (Tab | "phone")[] = ["city", "phone", "journal", "profiles", "more"];

/** In the order of the home screen, left to right and top to bottom. */
export const PHONE_APPS: PhoneApp[] = [
  { id: "messenger", tab: "messenger" },
  { id: "forum", tab: "forum" },
  { id: "crossings", tab: "crossings" },
  { id: "sites", tab: "sites" },
  { id: "delivery", tab: "sites", shortcut: true },
  { id: "calendar", tab: "city", shortcut: true },
  { id: "work", tab: "city", shortcut: true },
  { id: "bank", tab: null },
];

/** The places that live in the phone (they are not separate items of the rail). */
export const PHONE_TABS: Tab[] = PHONE_APPS.flatMap((a) => (a.tab && !a.shortcut ? [a.tab] : []));

export const inPhone = (tab: Tab): boolean => PHONE_TABS.includes(tab);

/** The number on the phone icon: the unread counts of the apps added up (a stub has none). */
export function phoneBadge(badgeOf: (t: Tab) => number): number {
  return PHONE_TABS.reduce((n, t) => n + Math.max(0, badgeOf(t)), 0);
}
