import { expect, test } from "bun:test";
import path from "node:path";
import { effectiveParts, RESET_PARTS } from "../src/screens/settings/reset-api";

// "Start over" (issue #366): the parts the profiles plugin can clear, and what each one leaves alone.
const profiles = await import(path.resolve(import.meta.dir, "../plugins/profiles/plugin.js"));

function makeHost(initial: Record<string, string>) {
  const files = new Map<string, string>(Object.entries(initial));
  // like the engine: removing a path removes a folder with everything in it
  const gone = (p: string) => [...files.keys()].filter((k) => k === p || k.startsWith(p + "/"));
  const host: any = {
    fs: {
      read: (p: string) => {
        if (!files.has(p)) throw new Error("ENOENT");
        return files.get(p)!;
      },
      write: (p: string, c: string) => void files.set(p, c),
      remove: (p: string) => {
        for (const k of gone(p)) files.delete(k);
      },
      list: (d: string) => {
        const out = [...new Set([...files.keys()].filter((k) => k.startsWith(d + "/")).map((k) => k.slice(d.length + 1).split("/")[0]!))];
        if (!out.length) throw new Error("ENOENT");
        return out.sort();
      },
    },
  };
  return { host, files };
}

const world = () => ({
  "forum/topics/t1.json": "{}",
  "forum/topics/t2.json": "{}",
  "forum/boards.json": "{}",
  "forum/events.json": "{}",
  "forum/life-used.json": "{}",
  "forum/gossip.json": "{}",
  "forum/log.json": "{}",
  "chats/rp-a.json": "{}",
  "chats/rp-b.json": "{}",
  "chatter/a--b.json": "{}",
  "clubs/cl-1.json": "{}",
  "clubs/state.json": "{}",
  "scenes/sc-1.json": "{}",
  "lore/entries.json": JSON.stringify({ entries: [{ id: "w1", book: "world", title: "Gate", text: "x" }, { id: "a1", book: "rp-a", title: "Hers", text: "x" }] }),
  "worldevents/rules.json": "{}",
  "worldevents/log.json": "{}",
  "firstlog.json": "{}",
  "life/diary/rp-a.json": "{}",
  "life/people/rp-a.json": "{}",
  "life/people-meta.json": "{}",
  "life/place.json": "{}",
  "stories/items.json": "{}",
  "you.json": JSON.stringify({ active: "p1", personas: [{ id: "p1", name: "Ann", hue: 10, about: "" }] }),
  "profiles/rp-a.json": JSON.stringify({ id: "rp-a", name: "Alla" }),
  "profiles/rp-b.json": JSON.stringify({ id: "rp-b", name: "Bohdan" }),
  "settings.json": "{}",
  "presets/state.json": "{}",
  "presets/stock/classic-messenger.json": "{}",
  "presets/u-abc12.json": "{}",
  "stickers/packs.json": '{"packs":[]}',
  ".cache/life/world.json": "{}",
  ".cache/recall/meta/rp-a.json": "{}",
  ".cache/recall/vec/rp-a.json": "{}",
});

const left = (files: Map<string, string>) => [...files.keys()].sort();
const POST = (host: any, parts: unknown) => profiles.handleRoute({ method: "POST", path: "/settings/reset", body: { parts } }, host);

test("counts say what each part holds", () => {
  const { host } = makeHost(world());
  const r = profiles.handleRoute({ method: "GET", path: "/settings/reset" }, host);
  expect(r.json.counts).toEqual({ forum: 2, chats: 2, diaries: 1, journal: 0, lore: 2, personas: 1, profiles: 2, settings: null });
});

test("clearing the forum leaves everything else, with no boards", () => {
  const { host, files } = makeHost(world());
  const r = POST(host, ["forum"]);
  expect(r.json).toEqual({ ok: true, cleared: ["forum"] });
  expect(left(files).filter((k) => k.startsWith("forum/"))).toEqual([]);
  expect(files.has("chats/rp-a.json")).toBe(true);
  expect(files.has("profiles/rp-a.json")).toBe(true);
  expect(files.has("settings.json")).toBe(true);
});

test("chats take the characters' talks, the clubs and the first-message log, not the diaries", () => {
  const { host, files } = makeHost(world());
  POST(host, ["chats"]);
  expect(files.has("chats/rp-a.json") || files.has("chatter/a--b.json") || files.has("clubs/cl-1.json") || files.has("clubs/state.json") || files.has("scenes/sc-1.json") || files.has("firstlog.json")).toBe(false);
  expect(files.has("life/diary/rp-a.json")).toBe(true);
  // the recall vectors are made from the chats: they go with them
  expect(left(files).filter((k) => k.startsWith(".cache/recall"))).toEqual([]);
  expect(files.has(".cache/life/world.json")).toBe(true);
});

test("diaries take people and stories, not the weather place", () => {
  const { host, files } = makeHost(world());
  POST(host, ["diaries"]);
  expect(files.has("life/diary/rp-a.json") || files.has("life/people/rp-a.json") || files.has("life/people-meta.json") || files.has("stories/items.json")).toBe(false);
  expect(files.has("life/place.json")).toBe(true);
});

test("clearing the characters takes their chats and diaries too", () => {
  const { host, files } = makeHost(world());
  const r = POST(host, ["profiles"]);
  expect(r.json.cleared).toEqual(["chats", "diaries", "journal", "profiles"]);
  expect(left(files).filter((k) => /^(profiles|chats|chatter|clubs|scenes|life\/diary|life\/people|stories)/.test(k))).toEqual([]);
  expect(files.has("forum/topics/t1.json")).toBe(true);
  expect(files.has("you.json")).toBe(true);
});

test("personas and settings go on their own; stickers and the news feed never", () => {
  const { host, files } = makeHost(world());
  files.set("city/venues.json", JSON.stringify({ v: 1, active: "p1", items: { p1: {} } }));
  POST(host, ["personas", "settings"]);
  expect(files.has("city/venues.json")).toBe(false);
  expect(files.has("you.json") || files.has("settings.json") || files.has("life/place.json")).toBe(false);
  // the presets (the user's own, the choices, the shipped copies) are settings
  expect(left(files).filter((k) => k.startsWith("presets"))).toEqual([]);
  expect(files.has("profiles/rp-a.json")).toBe(true);
  const all = makeHost(world());
  POST(all.host, [...RESET_PARTS]);
  expect(left(all.files)).toEqual([".cache/life/world.json", "stickers/packs.json"]);
});

test("nothing chosen or unknown parts clear nothing", () => {
  const { host, files } = makeHost(world());
  const before = left(files);
  expect(POST(host, []).status).toBe(400);
  expect(POST(host, ["everything", "../x", "constructor"]).status).toBe(400);
  expect(profiles.handleRoute({ method: "POST", path: "/settings/reset", body: null }, host).status).toBe(400);
  expect(left(files)).toEqual(before);
});

test("the screen and the plugin agree on what goes with the profiles", () => {
  expect(profiles.resetParts(["profiles"])).toEqual(effectiveParts(new Set(["profiles"] as const)));
  expect(profiles.resetParts(["settings", "forum"])).toEqual(effectiveParts(new Set(["settings", "forum"] as const)));
  expect(Object.keys(profiles.RESET_PARTS)).toEqual(RESET_PARTS);
});

test("journals go on their own, with the copy of the stories, and count the journals, not the mirror", () => {
  const { host, files } = makeHost(world());
  files.set("journal/rp-a.json", JSON.stringify({ posts: [] }));
  files.set("journal/you.json", JSON.stringify({ posts: [] }));
  files.set("journal/mirror.json", JSON.stringify({ stories: {}, done: [] }));
  files.set("journal/state.json", JSON.stringify({ day: "2026-11-10", counts: {} }));
  expect(profiles.handleRoute({ method: "GET", path: "/settings/reset" }, host).json.counts.journal).toBe(2);
  expect(POST(host, ["journal"]).json).toEqual({ ok: true, cleared: ["journal"] });
  expect(left(files).filter((k) => k.startsWith("journal/"))).toEqual([]);
  expect(files.has("stories/items.json")).toBe(true);
});

test("lore goes on its own; clearing the characters takes their books and keeps the world book", () => {
  const own = makeHost(world());
  expect(POST(own.host, ["lore"]).json.cleared).toEqual(["lore"]);
  expect([...own.files.keys()].some((k) => k.startsWith("lore") || k.startsWith("worldevents"))).toBe(false);
  expect(own.files.has("profiles/rp-a.json")).toBe(true);

  const chars = makeHost(world());
  POST(chars.host, ["profiles"]);
  const left = JSON.parse(chars.files.get("lore/entries.json")!).entries.map((e: { id: string }) => e.id);
  expect(left).toEqual(["w1"]);

  // asked together, the whole folder goes
  const both = makeHost(world());
  POST(both.host, ["profiles", "lore"]);
  expect(both.files.has("lore/entries.json")).toBe(false);
});

test("deleting one character takes that character's book only", () => {
  const { host, files } = makeHost(world());
  files.set("lore/entries.json", JSON.stringify({ entries: [{ id: "w1", book: "world", title: "Gate", text: "x" }, { id: "a1", book: "rp-a", title: "Hers", text: "x" }, { id: "b1", book: "rp-b", title: "His", text: "x" }] }));
  const r = profiles.handleRoute({ method: "DELETE", path: "/profiles/rp-a" }, host);
  expect(r.status).toBe(200);
  expect(JSON.parse(files.get("lore/entries.json")!).entries.map((e: { id: string }) => e.id)).toEqual(["w1", "b1"]);
});
