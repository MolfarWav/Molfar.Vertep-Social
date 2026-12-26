import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { neighbour } from "../src/screens/profiles/search";

describe("the roster's neighbours (the editor's previous and next arrows)", () => {
  const ids = ["a", "b", "c"];

  test("steps to the one before and after, and stops at the ends", () => {
    expect(neighbour(ids, "b", -1)).toBe("a");
    expect(neighbour(ids, "b", 1)).toBe("c");
    expect(neighbour(ids, "a", -1)).toBeNull();
    expect(neighbour(ids, "c", 1)).toBeNull();
  });

  test("a profile that is filtered out steps from the nearest end, and an empty list has none", () => {
    expect(neighbour(ids, "x", 1)).toBe("a");
    expect(neighbour(ids, "x", -1)).toBe("c");
    expect(neighbour([], "a", 1)).toBeNull();
  });
});

describe("the profile editor's wording", () => {
  // a character may be any gender (or none): the labels say "they" or "the character", never "she"
  test("the English strings never say she or her", () => {
    const src = readFileSync(new URL("../src/screens/profiles/strings.ts", import.meta.url), "utf8");
    const en = src.slice(0, src.indexOf("  uk: {"));
    expect(en.match(/\b(she|her|hers|herself)\b/gi)).toBeNull();
  });
});

describe("the status a card shows", () => {
  const week = (cell: string) => Array.from({ length: 8 }, () => Array.from({ length: 7 }, () => cell));

  test("reads the cell of the user's local day and 3-hour band, Monday first", async () => {
    const { statusNow } = await import("../src/screens/profiles/status-now");
    const grid = week("off");
    grid[3][0] = "online"; // Monday 09:00 to 12:00
    grid[7][6] = "dnd"; // Sunday 21:00 to 24:00
    expect(statusNow(grid, new Date(2026, 11, 14, 10, 30))).toBe("online"); // Monday 14 December 2026
    expect(statusNow(grid, new Date(2026, 11, 20, 23, 59))).toBe("dnd"); // Sunday 20 December 2026
    expect(statusNow(grid, new Date(2026, 11, 15, 10, 30))).toBe("off"); // Tuesday
  });

  test("gives nothing for a missing, short or odd grid", async () => {
    const { statusNow } = await import("../src/screens/profiles/status-now");
    expect(statusNow(undefined)).toBeNull();
    expect(statusNow([["online"]])).toBeNull();
    expect(statusNow(week("sleeping"))).toBeNull();
  });
});

test("the import search keeps a narrator with its members and a member with its narrator", async () => {
  const { shownImports } = await import("../src/screens/profiles/search");
  const all = [{ id: "n", name: "Ashley" }, { id: "t", name: "Tyler", parent: "n" }, { id: "m", name: "Maya", parent: "n" }, { id: "a", name: "Akane", card: "Akane" }];
  const ids = (q: string) => shownImports(all, q).map((e) => e.id);
  expect(ids("")).toEqual(["n", "t", "m", "a"]);
  expect(ids(" tyl ")).toEqual(["n", "t"]);
  expect(ids("ashley")).toEqual(["n", "t", "m"]);
  expect(ids("aka")).toEqual(["a"]);
  expect(ids("zzz")).toEqual([]);
});
