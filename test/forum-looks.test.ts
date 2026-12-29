// Category looks (#356): a category may wear one of FORUM_LOOKS on its screens, on top of the app theme.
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
  put(h, "forum/boards.json", { categories: [{ id: "c1", name: "General", boards: [{ id: "b1", name: "Guest", desc: "Hello" }] }, { id: "c2", name: "Tales", look: "bogus", boards: [{ id: "b2", name: "Fireside", desc: "" }] }] });
  put(h, "settings.json", { tzOffset: 0 });
  topic(h, "t1", "b1", 1000);
  return h;
}

test("readBoards keeps a known look and drops an unknown one", () => {
  const h = seed();
  const b = plugin.readBoards(h.host.fs);
  expect(b.categories[0].look).toBeUndefined();
  expect(b.categories[1].look).toBeUndefined();
  put(h, "forum/boards.json", { categories: [{ id: "c1", name: "General", look: "night", boards: [{ id: "b1", name: "Guest" }] }] });
  expect(plugin.readBoards(h.host.fs).categories[0].look).toBe("night");
});

test("POST /forum/category-look sets and clears the look, and the home, board and topic carry it", () => {
  const h = seed();
  expect(route(h, "POST", "/forum/category-look", { category: "c1", look: "grove" }).json).toEqual({ ok: true, category: "c1", look: "grove" });
  expect(route(h, "GET", "/forum/home").json.categories.map((c: any) => c.look)).toEqual(["grove", undefined]);
  expect(route(h, "GET", "/forum/board", undefined, { id: "b1" }).json.board.look).toBe("grove");
  expect(route(h, "GET", "/forum/topic", undefined, { id: "t1" }).json.topic.board.look).toBe("grove");
  expect(route(h, "GET", "/forum/board", undefined, { id: "b2" }).json.board.look).toBeUndefined();
  // a board added later keeps the category's look
  route(h, "POST", "/forum/boards", { categories: [{ name: "General", boards: [{ name: "News" }] }] });
  expect(plugin.readBoards(h.host.fs).categories[0].look).toBe("grove");
  expect(route(h, "POST", "/forum/category-look", { category: "c1", look: "" }).json.look).toBe("");
  expect(JSON.parse(h.files.get("forum/boards.json")).categories[0].look).toBeUndefined();
});

test("POST /forum/category-look refuses an unknown category or look", () => {
  const h = seed();
  expect(route(h, "POST", "/forum/category-look", { category: "nope", look: "night" }).status).toBe(404);
  expect(route(h, "POST", "/forum/category-look", { category: "c1", look: "neon" }).status).toBe(400);
  expect(plugin.readBoards(h.host.fs).categories[0].look).toBeUndefined();
});
