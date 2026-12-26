// Sub-forums: a board may sit inside another board of its category (one level). The home lists the top level with the sub-forums counted in,
// the board route names the parent and the sub-forums, deleting a parent moves its sub-forums up.
import { expect, test } from "bun:test";
import path from "node:path";

const plugin = await import(path.resolve(import.meta.dir, "../plugins/forum/plugin.js"));

function host(files = new Map<string, string>()) {
  return {
    files,
    host: {
      fs: {
        read: (p: string) => {
          if (!files.has(p)) throw new Error("ENOENT");
          return files.get(p)!;
        },
        write: (p: string, c: string) => void files.set(p, c),
        remove: (p: string) => void files.delete(p),
        list: (d: string) => {
          const out = [...files.keys()].filter((k) => k.startsWith(d + "/") && !k.slice(d.length + 1).includes("/")).map((k) => k.slice(d.length + 1));
          if (!out.length) throw new Error("ENOENT");
          return out.sort();
        },
      },
    },
  } as any;
}
const put = (h: any, p: string, v: unknown) => void h.files.set(p, JSON.stringify(v));
const route = (h: any, method: string, p: string, body?: unknown, query?: object) => plugin.handleRoute({ method, path: p, body, query }, h.host);
const topic = (h: any, id: string, board: string, at: number, extra: object = {}) =>
  put(h, `forum/topics/${id}.json`, { id, board, title: "Topic " + id, by: "me", name: "Me", hue: 1, createdAt: at, lastAt: at, locked: false, unread: false, owe: 0, posts: [{ id: "p" + id, by: "me", name: "Me", hue: 1, at, text: "Hello " + id }], ...extra });

function seed() {
  const h = host();
  put(h, "forum/boards.json", { categories: [{ id: "c1", name: "General", boards: [{ id: "b1", name: "Guest", desc: "Hello" }, { id: "b2", name: "Rules", desc: "", parent: "b1" }, { id: "b3", name: "Votes", desc: "", parent: "b1" }, { id: "b4", name: "Tales", desc: "" }] }] });
  put(h, "settings.json", { tzOffset: 0 });
  return h;
}

test("readBoards keeps a parent that is a top-level board of the same category and drops the rest", () => {
  const h = host();
  put(h, "forum/boards.json", {
    categories: [
      { id: "c1", name: "A", boards: [{ id: "a1", name: "One" }, { id: "a2", name: "Two", parent: "a1" }, { id: "a3", name: "Three", parent: "a2" }, { id: "a4", name: "Four", parent: "a4" }, { id: "a5", name: "Five", parent: "x1" }] },
      { id: "c2", name: "B", boards: [{ id: "x1", name: "Other", parent: "a1" }] },
    ],
  });
  const b = plugin.readBoards(h.host.fs).categories;
  expect(b[0].boards.map((x: any) => [x.id, x.parent ?? null])).toEqual([["a1", null], ["a2", "a1"], ["a3", null], ["a4", null], ["a5", null]]);
  expect(b[1].boards[0].parent).toBeUndefined();
});

test("the home lists the top level, counts the sub-forums in and names them", () => {
  const h = seed();
  topic(h, "t1", "b1", 1000);
  topic(h, "t2", "b2", 3000, { unread: true });
  topic(h, "t3", "b3", 2000);
  const home = route(h, "GET", "/forum/home").json;
  const boards = home.categories[0].boards;
  expect(boards.map((b: any) => b.id)).toEqual(["b1", "b4"]);
  const guest = boards[0];
  expect([guest.topics, guest.posts, guest.unread]).toEqual([3, 3, true]);
  expect(guest.last.topicId).toBe("t2");
  expect(guest.subs.map((s: any) => [s.id, s.name, s.topics, s.unread])).toEqual([["b2", "Rules", 1, true], ["b3", "Votes", 1, false]]);
  expect(boards[1].subs).toBeUndefined();
  expect(home.strip.boards).toBe(4);
});

test("a board route names the parent of a sub-forum and the sub-forums of a board", () => {
  const h = seed();
  topic(h, "t2", "b2", 3000);
  const parent = route(h, "GET", "/forum/board", undefined, { id: "b1" }).json.board;
  expect(parent.parent).toBeUndefined();
  expect(parent.subs.map((s: any) => [s.id, s.topics])).toEqual([["b2", 1], ["b3", 0]]);
  const sub = route(h, "GET", "/forum/board", undefined, { id: "b2" }).json;
  expect(sub.board.parent).toEqual({ id: "b1", name: "Guest" });
  expect(sub.board.subs).toBeUndefined();
  expect(sub.topics.map((t: any) => t.id)).toEqual(["t2"]);
});

test("adding a board with a parent: only a top-level board of that category counts", () => {
  const h = seed();
  route(h, "POST", "/forum/boards", { categories: [{ name: "General", boards: [{ name: "Fresh", parent: "b1" }, { name: "Deep", parent: "b2" }, { name: "Lost", parent: "nope" }] }] });
  const boards = plugin.readBoards(h.host.fs).categories[0].boards;
  const by = Object.fromEntries(boards.map((b: any) => [b.name, b.parent ?? null]));
  expect(by.Fresh).toBe("b1");
  expect(by.Deep).toBeNull();
  expect(by.Lost).toBeNull();
});

test("deleting a board with sub-forums moves them up; deleting a sub-forum leaves its parent", () => {
  const h = seed();
  topic(h, "t2", "b2", 3000);
  const r = route(h, "POST", "/forum/delete-board", { board: "b1" });
  expect(r.json.ok).toBe(true);
  const boards = plugin.readBoards(h.host.fs).categories[0].boards;
  expect(boards.map((b: any) => [b.id, b.parent ?? null])).toEqual([["b2", null], ["b3", null], ["b4", null]]);
  expect(h.files.has("forum/topics/t2.json")).toBe(true);
  const h2 = seed();
  route(h2, "POST", "/forum/delete-board", { board: "b2" });
  expect(plugin.readBoards(h2.host.fs).categories[0].boards.map((b: any) => [b.id, b.parent ?? null])).toEqual([["b1", null], ["b3", "b1"], ["b4", null]]);
});
