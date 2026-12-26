// Your profile's town side and the flat's stock pictures (local work): the rows of the Skills popup, which rooms get a stock picture, and
// that filing pictures on a room leaves the rest of it alone.
import { describe, expect, test } from "bun:test";
import path from "node:path";
import { ROOM_ICONS, bareRooms, stockRoomOf } from "../src/screens/city/stock-pictures";
import { skillRows } from "../src/screens/you/skills";

const root = path.resolve(import.meta.dir, "..");
const city = await import(path.join(root, "plugins/city/plugin.js"));

describe("the skills popup", () => {
  const places = [
    { id: "cafe", actions: [{ id: "shift", kind: "work", label: "Work a shift", minutes: 60, pay: 25, xp: { cooking: 1 } }, { id: "coffee", kind: "buy", label: "Have a coffee", minutes: 20, cost: 5 }] },
    { id: "office", actions: [{ id: "shift", kind: "work", label: "Work a shift", minutes: 60, pay: 30, xp: { business: 1 } }] },
  ] as any[];

  test("lists what the resident has and what a job trains, best first", () => {
    const rows = skillRows({ cooking: 7, business: 1 }, places);
    expect(rows.map((r) => r.id)).toEqual(["cooking", "craft", "business", "talk"]);
    expect(rows[0]).toMatchObject({ level: 1, next: 15, into: 2, span: 10 });
    expect(rows[0]!.jobs.map((j) => j.place.id)).toEqual(["cafe"]);
    expect(rows[2]!.jobs.map((j) => j.place.id)).toEqual(["office"]);
    expect(rows[3]).toMatchObject({ level: 0, next: 5, into: 0, span: 5, jobs: [] });
  });

  test("says what each level of a skill opens, lowest level first", () => {
    const harder = [
      { id: "shop", actions: [{ id: "boss", kind: "work", label: "Boss", minutes: 90, pay: 90, xp: { trade: 2 }, need: { trade: 3 } }] },
      { id: "cafe", actions: [{ id: "tasting", kind: "buy", label: "Tasting", minutes: 30, cost: 9, need: { trade: 1 } }] },
    ] as any[];
    const trade = skillRows({}, harder).find((r) => r.id === "trade");
    expect(trade!.unlocks.map((u) => [u.action.id, u.level])).toEqual([["tasting", 1], ["boss", 3]]);
    expect(trade!.jobs.map((j) => j.action.id)).toEqual(["boss"]);
  });

  test("the top level has no next and a full bar", () => {
    expect(skillRows({ cooking: 10000 }, [])[0]).toMatchObject({ level: 10, next: null, into: 1, span: 1 });
  });
});

describe("the flat's stock pictures", () => {
  test("a room is known by its mark, with or without the variation selector", () => {
    expect(stockRoomOf(ROOM_ICONS.living)).toBe("living");
    expect(stockRoomOf("\u{1F6CB}")).toBe("living");
    expect(stockRoomOf("\u{1F6C1}")).toBe("bathroom");
    expect(stockRoomOf("\u{1F3E0}")).toBeNull();
  });

  test("only the stock rooms with no picture at all are filled", () => {
    const rooms = [
      { id: "a", icon: ROOM_ICONS.kitchen },
      { id: "b", icon: ROOM_ICONS.bedroom, backgroundNight: "/v1/assets/mine" },
      { id: "c", icon: "\u{1F3E0}" },
    ];
    expect(bareRooms(rooms).map((r) => r.id)).toEqual(["a"]);
  });

  test("filing pictures on a room keeps its name, mark and text", () => {
    const files = new Map<string, string>();
    files.set("you.json", JSON.stringify({ active: "p1", personas: [{ id: "p1", name: "Ann", about: "" }] }));
    const fs = {
      read: (p: string) => {
        if (!files.has(p)) throw new Error("ENOENT");
        return files.get(p)!;
      },
      write: (p: string, c: string) => void files.set(p, c),
      remove: (p: string) => void files.delete(p),
      list: () => {
        throw new Error("ENOENT");
      },
    };
    const route = (body: unknown, p: string) => city.handleRoute({ method: "POST", path: p, body }, { fs } as any);
    route({ name: "Ann's home", rooms: [{ name: "Big room", text: "Warm.", icon: ROOM_ICONS.living }] }, "/city/apartment");
    const room = () => JSON.parse(files.get("city/places.json")!).places.find((x: any) => x.district === "apt-p1");
    route({ id: room().id, background: "/v1/assets/day", backgroundNight: "/v1/assets/night" }, "/city/place");
    expect(room()).toMatchObject({ name: "Big room", text: "Warm.", background: "/v1/assets/day", backgroundNight: "/v1/assets/night" });
    expect(stockRoomOf(room().icon)).toBe("living");
    expect(bareRooms([room()])).toEqual([]);
  });
});
