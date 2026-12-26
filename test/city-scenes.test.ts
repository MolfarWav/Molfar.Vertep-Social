// City scenes: a place has a picture by day, in the evening and at night, and a district has a line of text. Both are kept by the plugin,
// come back in GET /city, are cleaned (asset urls only) and survive an edit that does not mention them.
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
const placeOf = (w: ReturnType<typeof world>, id: string) => view(w).districts.flatMap((d: any) => d.places).find((p: any) => p.id === id);

test("a scene keeps its pictures by day, in the evening and at night, and a later edit that leaves them out keeps them", () => {
  const w = world();
  const r = post(w, "/city/place", { name: "Bookshop", district: "centre", background: "/v1/assets/day1", backgroundEvening: "/v1/assets/eve1", backgroundNight: "/v1/assets/night1" });
  expect(r.json.ok).toBe(true);
  const p = placeOf(w, r.json.id);
  expect([p.background, p.backgroundEvening, p.backgroundNight]).toEqual(["/v1/assets/day1", "/v1/assets/eve1", "/v1/assets/night1"]);
  post(w, "/city/place", { id: r.json.id, name: "Bookshop by the bridge" });
  const q = placeOf(w, r.json.id);
  expect([q.background, q.backgroundEvening, q.backgroundNight]).toEqual(["/v1/assets/day1", "/v1/assets/eve1", "/v1/assets/night1"]);
});

test("an empty string takes a picture away; anything that is not an app picture is dropped", () => {
  const w = world();
  const id = post(w, "/city/place", { name: "Cafe", district: "centre", background: "/v1/assets/d", backgroundEvening: "/v1/assets/e", backgroundNight: "https://x.test/n.png" }).json.id;
  expect(placeOf(w, id).backgroundNight).toBeUndefined();
  post(w, "/city/place", { id, backgroundEvening: "" });
  const p = placeOf(w, id);
  expect(p.backgroundEvening).toBeUndefined();
  expect(p.background).toBe("/v1/assets/d");
});

test("a stock place has no pictures at all", () => {
  const w = world();
  const p = placeOf(w, "cafe");
  expect(p.background).toBeUndefined();
  expect(p.backgroundEvening).toBeUndefined();
  expect(p.backgroundNight).toBeUndefined();
});

test("a district may have a line of text; it is cut to 160 characters, survives a rename and is taken away by an empty one", () => {
  const w = world();
  const id = post(w, "/city/district", { name: "Old town", kind: "custom", text: "Narrow streets and small shops." }).json.id;
  const d = () => view(w).districts.find((x: any) => x.id === id);
  expect(d().text).toBe("Narrow streets and small shops.");
  post(w, "/city/district", { id, name: "Old quarter" });
  expect(d().text).toBe("Narrow streets and small shops.");
  post(w, "/city/district", { id, text: "x".repeat(300) });
  expect(d().text.length).toBe(160);
  post(w, "/city/district", { id, text: "" });
  expect(d().text).toBeUndefined();
});
