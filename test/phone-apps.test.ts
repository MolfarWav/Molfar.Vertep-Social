import { describe, expect, test } from "bun:test";
import { PHONE_APPS, PHONE_BAR, PHONE_TABS, inPhone, phoneBadge } from "../src/shell/phone-apps";
import { RAIL_GROUPS } from "../src/shell/rail";

describe("the phone's apps", () => {
  test("Messenger, Forum, Crossings and Sites are apps with their own windows; Bank is a stub", () => {
    expect(PHONE_TABS).toEqual(["messenger", "forum", "crossings", "sites"]);
    expect(PHONE_APPS.filter((a) => a.tab === null).map((a) => a.id)).toEqual(["bank"]);
    expect(PHONE_APPS.find((a) => a.id === "work")).toEqual({ id: "work", tab: "city", shortcut: true });
  });

  test("Fast delivery is a second way into the shop of Sites, with no number of its own", () => {
    expect(PHONE_APPS.find((a) => a.id === "delivery")).toEqual({ id: "delivery", tab: "sites", shortcut: true });
    expect(phoneBadge((t) => (t === "sites" ? 1 : 0))).toBe(1);
  });

  test("a phone's bottom tabs hold the Phone instead of its places", () => {
    expect(PHONE_BAR).toEqual(["city", "phone", "journal", "profiles", "more"]);
    for (const t of PHONE_TABS) expect(PHONE_BAR as string[]).not.toContain(t);
  });

  test("an app has one id and one place", () => {
    expect(new Set(PHONE_APPS.map((a) => a.id)).size).toBe(PHONE_APPS.length);
    expect(new Set(PHONE_TABS).size).toBe(PHONE_TABS.length);
  });

  test("a place of the phone is no longer a rail item of its own", () => {
    const railed = RAIL_GROUPS.flat();
    for (const t of PHONE_TABS) expect(railed as string[]).not.toContain(t);
    expect(railed as string[]).toContain("phone");
  });

  test("the phone is lit for its places only", () => {
    expect(inPhone("forum")).toBe(true);
    expect(inPhone("journal")).toBe(false);
    expect(inPhone("city")).toBe(false);
  });

  test("the phone icon adds up the unread counts of its apps", () => {
    const counts: Record<string, number> = { messenger: 2, forum: 3, journal: 9, crossings: 0 };
    expect(phoneBadge((t) => counts[t] ?? 0)).toBe(5);
    expect(phoneBadge(() => 0)).toBe(0);
    expect(phoneBadge(() => -4)).toBe(0);
  });
});
