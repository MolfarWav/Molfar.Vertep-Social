// The page's side of the wallet: why a button is dimmed, and how an action is worded. The plugin enforces the same rules (test/city-wallet.test.ts).
import { expect, test } from "bun:test";
import { blockedBy, coinsText, missingSkill, walkCost } from "@/screens/city/wallet-rules";
import type { CityAction } from "@/screens/city/api";

const shift: CityAction = { id: "shift", kind: "work", label: "Work a shift", minutes: 60, pay: 30 };
const coffee: CityAction = { id: "coffee", kind: "buy", label: "Have a coffee", minutes: 20, cost: 5 };
const place = { id: "shop", open: true, seats: 2, people: [] as unknown[] } as any;
const you = (o: Partial<{ wallet: number; busy: unknown; shiftsLeft: number; at: string; skills: Record<string, number> }> = {}) => ({ wallet: 100, busy: null, shiftsLeft: 3, at: "shop", ...o }) as any;

test("a button is free when the place is open with a seat, and the resident is free", () => {
  expect(blockedBy(place, shift, you())).toBe("");
  expect(blockedBy(place, coffee, you())).toBe("");
});

test("the reasons come in the plugin's order: busy, away, closed, full, shifts, coins", () => {
  const busy = { until: 1 };
  expect(blockedBy(place, shift, you({ busy, at: "" }))).toBe("busy");
  expect(blockedBy({ ...place, open: false }, shift, you({ at: "park" }))).toBe("away");
  expect(blockedBy(place, shift, you({ at: "" }))).toBe("away");
  expect(blockedBy({ ...place, open: false }, shift, you({ busy }))).toBe("busy");
  expect(blockedBy({ ...place, open: false }, shift, you())).toBe("closed");
  expect(blockedBy({ ...place, people: [1, 2] }, shift, you({ shiftsLeft: 0 }))).toBe("full");
  expect(blockedBy(place, shift, you({ shiftsLeft: 0 }))).toBe("shifts");
  expect(blockedBy(place, coffee, you({ shiftsLeft: 0 }))).toBe("");
  expect(blockedBy(place, coffee, you({ wallet: 4 }))).toBe("coins");
  expect(blockedBy(place, coffee, you({ wallet: 5 }))).toBe("");
});

test("coins read as plus for work and minus for a buy", () => {
  expect(coinsText(shift)).toBe("+30");
  expect(coinsText(coffee)).toBe("-5");
});

test("a walk is free inside one quarter and costs the plugin's coins and minutes between quarters", () => {
  const costs = { walkCost: 2, walkMinutes: 15, teleportCost: 10 };
  expect(walkCost("centre", "centre", costs)).toEqual({ coins: 0, minutes: 0 });
  expect(walkCost("homes", "centre", costs)).toEqual({ coins: 2, minutes: 15 });
});

test("a missing skill level is said first, whatever else is in the way", () => {
  const boss: CityAction = { id: "boss", kind: "work", label: "Boss", minutes: 90, pay: 90, need: { trade: 2 } };
  expect(blockedBy(place, boss, you({ at: "" }))).toBe("skill");
  expect(blockedBy(place, boss, you({ skills: { trade: 14 } }))).toBe("skill");
  expect(blockedBy(place, boss, you({ skills: { trade: 15 } }))).toBe("");
  expect(missingSkill(boss, { trade: 5 })).toEqual({ id: "trade", level: 2 });
  expect(missingSkill(shift, {})).toBeNull();
});
