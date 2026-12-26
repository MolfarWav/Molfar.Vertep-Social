// The forum front page's big cards: the Moderator's topics first, then the much talked about ones, then the newest; each topic once, with
// the first picture it carries; a board row carries the picture too.
import { expect, test } from "bun:test";
import path from "node:path";

const plugin = await import(path.resolve(import.meta.dir, "../plugins/forum/plugin.js"));

function host() {
  const files = new Map<string, string>();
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
      llm: { results: {}, request: () => undefined },
    },
  };
}

const NOW = Date.UTC(2026, 10, 12, 12, 0, 0);
const MIN = 60000;
const post = (id: string, by: string, at: number, extra: object = {}) => ({ id, by, name: by, hue: 150, at, text: "Hello " + id, ...extra });
const topic = (id: string, lastAt: number, posts: any[], extra: object = {}) => ({ id, board: "b1", title: "Topic " + id, by: posts[0].by, name: posts[0].name, hue: 150, createdAt: lastAt - 1000, lastAt, locked: false, unread: false, owe: 0, posts, ...extra });

function world() {
  const h = host();
  h.files.set("settings.json", JSON.stringify({ autonomous: true, tzOffset: 0 }));
  h.files.set("forum/boards.json", JSON.stringify({ categories: [{ id: "c1", name: "General", boards: [{ id: "b1", name: "Guest", desc: "Hello" }] }] }));
  const put = (t: any) => h.files.set(`forum/topics/${t.id}.json`, JSON.stringify(t));
  return { h, put };
}

test("the front page lists the Moderator's topics first, then the hot ones, then the newest, each once, with its picture", () => {
  const { h, put } = world();
  const recent = NOW - 5 * MIN;
  // the Moderator's event, older than the others
  put(topic("ev", NOW - 3 * 3600000, [post("e1", "_mod", NOW - 3 * 3600000, { image: { state: "ready", url: "/v1/assets/ev1" } })], { event: { kind: "contest", at: NOW - 3 * 3600000, invited: [] } }));
  // a much discussed topic: four posts today
  put(topic("hot", NOW - 60 * MIN, [post("h1", "a", NOW - 5 * 3600000), post("h2", "b", NOW - 4 * 3600000), post("h3", "a", NOW - 3 * 3600000), post("h4", "b", NOW - 60 * MIN)]));
  // the newest, quiet; its picture is a sticker, which does not count
  put(topic("new", recent, [post("n1", "c", recent, { image: { state: "ready", url: "/v1/assets/st1", sticker: "p/i" } })]));
  const was = Date.now;
  Date.now = () => NOW;
  try {
    const home = plugin.handleRoute({ method: "GET", path: "/forum/home" }, h.host).json;
    expect(home.featured.map((f: any) => [f.id, f.kind])).toEqual([["ev", "event"], ["hot", "hot"], ["new", "new"]]);
    expect(home.featured[0]).toMatchObject({ board: { id: "b1", name: "Guest" }, event: "contest", picture: "/v1/assets/ev1", replies: 0 });
    expect(home.featured[1]).toMatchObject({ replies: 3, picture: "" });
    expect(home.featured[2].picture).toBe("");
    // a board row carries the picture as well
    const board = plugin.handleRoute({ method: "GET", path: "/forum/board", query: { id: "b1" } }, h.host).json;
    expect(board.topics.find((t: any) => t.id === "ev").picture).toBe("/v1/assets/ev1");
  } finally {
    Date.now = was;
  }
});

test("a front page with no topics has no cards; an old Moderator topic is just another topic", () => {
  const { h, put } = world();
  const was = Date.now;
  Date.now = () => NOW;
  try {
    expect(plugin.handleRoute({ method: "GET", path: "/forum/home" }, h.host).json.featured).toEqual([]);
    put(topic("old", NOW - 20 * 86400000, [post("o1", "_mod", NOW - 20 * 86400000)]));
    expect(plugin.handleRoute({ method: "GET", path: "/forum/home" }, h.host).json.featured.map((f: any) => [f.id, f.kind])).toEqual([["old", "new"]]);
  } finally {
    Date.now = was;
  }
});

test("the front page shows the first topic big and at most six more as rows, in the engine's order", async () => {
  const { splitFeatured, FEATURED_MAX } = await import("@/screens/forum/Featured");
  const items = Array.from({ length: 9 }, (_, i) => ({ id: `t${i}` })) as never[];
  const { lead, rows } = splitFeatured(items);
  expect(lead).toBe(items[0]);
  expect(rows).toEqual(items.slice(1, FEATURED_MAX));
  expect(splitFeatured([])).toEqual({ lead: null, rows: [] });
});
