// Several maps: the first map keeps a name and a picture, more maps are made, renamed, given a picture and removed; a district belongs to one map;
// the kind "fantasy" is a district kind; a reset keeps the maps.
import { expect, test } from "bun:test";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const city = await import(path.join(root, "plugins/city/plugin.js"));

const noon = Date.UTC(2026, 10, 11, 12, 0, 0);
function world() {
  const files = new Map<string, string>();
  files.set("settings.json", JSON.stringify({ tzOffset: 0 }));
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
  } as any;
  return { files, host: { fs } as any };
}
const post = (w: ReturnType<typeof world>, p: string, body: object) => city.handleRoute({ method: "POST", path: p, body }, w.host);
const view = (w: ReturnType<typeof world>) => {
  const was = Date.now;
  Date.now = () => noon;
  try {
    return city.handleRoute({ method: "GET", path: "/city" }, w.host).json;
  } finally {
    Date.now = was;
  }
};
const mapsOf = (w: ReturnType<typeof world>) => view(w).maps;

test("a new town has one map, \"main\", with the stock quarters and scenes counted", () => {
  const w = world();
  const m = mapsOf(w);
  expect(m.length).toBe(1);
  expect(m[0].id).toBe("main");
  expect(m[0].quarters).toBe(4);
  expect(m[0].scenes).toBe(16);
});

test("a map is made, renamed, given a picture and listed; a name is needed", () => {
  const w = world();
  expect(post(w, "/city/maps", { name: "  " }).status).toBe(400);
  const r = post(w, "/city/maps", { name: "Outskirts", background: "/v1/assets/o1" });
  expect(r.json.ok).toBe(true);
  expect(mapsOf(w).map((m: any) => [m.id === "main" ? "main" : "x", m.name, m.background])).toEqual([["main", "", ""], ["x", "Outskirts", "/v1/assets/o1"]]);
  post(w, "/city/maps", { id: r.json.id, name: "The outskirts" });
  const m = mapsOf(w)[1];
  expect([m.name, m.background]).toEqual(["The outskirts", "/v1/assets/o1"]);
  post(w, "/city/maps", { id: r.json.id, name: "The outskirts", background: "" });
  expect(mapsOf(w)[1].background).toBe("");
  expect(post(w, "/city/maps", { id: "nope", name: "x" }).status).toBe(404);
  expect(post(w, "/city/maps", { name: "Bad", background: "https://x.test/a.png" }).status).toBe(400);
});

test("the first map has a name and a picture of its own, and /city/map sets the picture of the map it is told", () => {
  const w = world();
  post(w, "/city/maps", { id: "main", name: "Vertep", background: "/v1/assets/a1" });
  expect(mapsOf(w)[0]).toMatchObject({ id: "main", name: "Vertep", background: "/v1/assets/a1" });
  expect(view(w).mapBackground).toBe("/v1/assets/a1");
  const id = post(w, "/city/maps", { name: "Second" }).json.id;
  post(w, "/city/map", { background: "/v1/assets/b2", map: id });
  expect(mapsOf(w)[1].background).toBe("/v1/assets/b2");
  expect(mapsOf(w)[0].background).toBe("/v1/assets/a1");
  post(w, "/city/map", { background: "" });
  expect(view(w).mapBackground).toBe("");
  expect(mapsOf(w)[0].name).toBe("Vertep");
  expect(post(w, "/city/map", { background: "/v1/assets/z", map: "nope" }).status).toBe(404);
});

test("a district belongs to one map; moving it drops its place on the old picture; an unknown map means the first", () => {
  const w = world();
  const id = post(w, "/city/maps", { name: "Second" }).json.id;
  const d = post(w, "/city/district", { name: "Grove", kind: "fantasy", mapId: id }).json.id;
  post(w, "/city/pos", { district: d, x: 40, y: 50 });
  let dist = view(w).districts.find((x: any) => x.id === d);
  expect([dist.mapId, dist.kind, dist.map]).toEqual([id, "fantasy", { x: 40, y: 50 }]);
  expect(mapsOf(w)[1].quarters).toBe(1);
  expect(mapsOf(w)[0].quarters).toBe(4);
  post(w, "/city/district", { id: d, name: "Grove", mapId: "main" });
  dist = view(w).districts.find((x: any) => x.id === d);
  expect(dist.mapId).toBeUndefined();
  expect(dist.map).toBeUndefined();
  post(w, "/city/district", { id: d, name: "Grove", mapId: "nope" });
  expect(view(w).districts.find((x: any) => x.id === d).mapId).toBeUndefined();
});

test("a place count follows its district's map", () => {
  const w = world();
  const id = post(w, "/city/maps", { name: "Second" }).json.id;
  const d = post(w, "/city/district", { name: "Grove", kind: "custom", mapId: id }).json.id;
  post(w, "/city/place", { name: "Clearing", district: d });
  expect(mapsOf(w)[1].scenes).toBe(1);
  expect(mapsOf(w)[0].scenes).toBe(16);
});

test("removing a map sends its quarters back to the first one; the first map stays; a reset keeps the maps", () => {
  const w = world();
  const id = post(w, "/city/maps", { name: "Second", background: "/v1/assets/s" }).json.id;
  const d = post(w, "/city/district", { name: "Grove", kind: "fantasy", mapId: id }).json.id;
  post(w, "/city/pos", { district: d, x: 10, y: 10 });
  expect(post(w, "/city/maps/remove", { id: "main" }).status).toBe(409);
  expect(post(w, "/city/maps/remove", { id: "nope" }).status).toBe(404);
  post(w, "/city/reset", {});
  expect(mapsOf(w).length).toBe(2);
  const again = post(w, "/city/district", { name: "Grove", kind: "fantasy", mapId: id }).json.id;
  expect(post(w, "/city/maps/remove", { id }).json.ok).toBe(true);
  const dist = view(w).districts.find((x: any) => x.id === again);
  expect(dist.mapId).toBeUndefined();
  expect(mapsOf(w).length).toBe(1);
});

test("at most six maps", () => {
  const w = world();
  for (let i = 0; i < 5; i++) expect(post(w, "/city/maps", { name: "M" + i }).json.ok).toBe(true);
  expect(post(w, "/city/maps", { name: "One more" }).status).toBe(409);
  expect(mapsOf(w).length).toBe(6);
});
