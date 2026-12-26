// The city map: where a district's medallion stands on the picture of the city, and the picture itself. Both live in city/places.json
// (a district's `map`, the file's top-level `map.background`), come back in GET /city and survive the other edits of the town.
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

test("a district has no place on the map until it is given one; the position is rounded and clamped to the picture", () => {
  const w = world();
  expect(view(w).districts.every((d: any) => d.map === undefined)).toBe(true);
  expect(post(w, "/city/pos", { district: "centre", x: 43.26, y: 27.04 }).json.ok).toBe(true);
  expect(view(w).districts.find((d: any) => d.id === "centre").map).toEqual({ x: 43.3, y: 27 });
  post(w, "/city/pos", { district: "centre", x: -5, y: 140 });
  expect(view(w).districts.find((d: any) => d.id === "centre").map).toEqual({ x: 0, y: 100 });
});

test("Homes can be placed too, and its place comes back beside the other homes fields", () => {
  const w = world();
  expect(post(w, "/city/pos", { district: "homes", x: 30, y: 60 }).json.ok).toBe(true);
  expect(view(w).homesMap).toEqual({ x: 30, y: 60 });
});

test("null puts a district back to the page's own spread; a bad position and an unknown district are refused", () => {
  const w = world();
  post(w, "/city/pos", { district: "nature", x: 10, y: 10 });
  expect(post(w, "/city/pos", { district: "nature", x: null, y: null }).json.ok).toBe(true);
  expect(view(w).districts.find((d: any) => d.id === "nature").map).toBeUndefined();
  expect(post(w, "/city/pos", { district: "nature", x: "a", y: 3 }).status).toBe(400);
  expect(post(w, "/city/pos", { district: "nature", x: null, y: 3 }).status).toBe(400);
  expect(post(w, "/city/pos", { district: "nowhere", x: 1, y: 1 }).status).toBe(404);
});

test("moving a medallion never turns a stock district into one of yours, and renaming the district keeps its place", () => {
  const w = world();
  post(w, "/city/pos", { district: "centre", x: 50, y: 40 });
  expect(JSON.parse(w.files.get("city/places.json")!).districts.find((d: any) => d.id === "centre").by).toBe("stock");
  post(w, "/city/district", { id: "centre", name: "Old town" });
  expect(view(w).districts.find((d: any) => d.id === "centre").map).toEqual({ x: 50, y: 40 });
});

test("the map picture is an asset url; an empty one takes it away; it survives a district and a place edit", () => {
  const w = world();
  expect(view(w).mapBackground).toBe("");
  expect(post(w, "/city/map", { background: "https://example.com/x.png" }).status).toBe(400);
  expect(post(w, "/city/map", { background: "/v1/assets/abc123" }).json.ok).toBe(true);
  expect(view(w).mapBackground).toBe("/v1/assets/abc123");
  post(w, "/city/district", { name: "Hill", kind: "nature" });
  post(w, "/city/pos", { district: "centre", x: 1, y: 2 });
  expect(view(w).mapBackground).toBe("/v1/assets/abc123");
  expect(post(w, "/city/map", { background: "" }).json.ok).toBe(true);
  expect(view(w).mapBackground).toBe("");
});

test("restoring the stock town drops the positions with the districts but keeps the map picture", () => {
  const w = world();
  post(w, "/city/map", { background: "/v1/assets/abc123" });
  post(w, "/city/pos", { district: "centre", x: 50, y: 40 });
  expect(post(w, "/city/reset", {}).json.ok).toBe(true);
  const v = view(w);
  expect(v.mapBackground).toBe("/v1/assets/abc123");
  expect(v.districts.find((d: any) => d.id === "centre").map).toBeUndefined();
});

test("a places file with a broken position or picture reads as none", () => {
  const w = world();
  const town = JSON.parse(JSON.stringify(city.readTown(w.host.fs)));
  town.districts[0].map = { x: "a", y: 3 };
  town.map = { background: "javascript:alert(1)" };
  w.files.set("city/places.json", JSON.stringify(town));
  const v = view(w);
  expect(v.districts[0].map).toBeUndefined();
  expect(v.mapBackground).toBe("");
});
