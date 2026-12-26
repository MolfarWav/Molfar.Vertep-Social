// Stock places that came after a town was written (local work): they join it once, a removed one never comes back, and the fantasy ones wait for
// the ready quarter. The rules are `offerPlaces` in plugins/city/plugin.js.
import { expect, test } from "bun:test";
import path from "node:path";
import { strings } from "../src/screens/city/strings";

const city = await import(path.join(path.resolve(import.meta.dir, ".."), "plugins/city/plugin.js"));
const FIRST = ["cafe", "library", "shop", "cinema", "park", "riverside", "office", "workshop"];
const LATER = ["square", "arcade", "academy", "rooftop", "sports", "glasshouse", "tower", "station"];

function make(town?: any) {
  const files = new Map<string, string>();
  if (town !== undefined) files.set("city/places.json", typeof town === "string" ? town : JSON.stringify(town));
  const fs: any = {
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
  const post = (p: string, body: unknown) => city.handleRoute({ method: "POST", path: p, body }, { fs });
  return { files, fs, post, ids: () => city.readTown(fs).places.map((p: any) => p.id), raw: () => files.get("city/places.json")! };
}
/** A town as it was written before the later places existed. */
const oldTown = () => {
  const { offered: _o, ...t } = city.stockTown();
  return { ...t, places: t.places.filter((p: any) => FIRST.includes(p.id)) };
};
const quarter = (icon = "\u{1F333}") => {
  const t: any = oldTown();
  t.districts.push({ id: "d-f", name: "Fantasy quarter", kind: "fantasy", order: 5, by: "you" });
  t.places.push({ ...t.places[4], id: "p-grove", district: "d-f", name: "The grove", icon, by: "you" });
  return t;
};

test("an older town gets the later places once, and what the user changed stays", () => {
  const t = oldTown();
  t.places = t.places.map((p: any) => (p.id === "cafe" ? { ...p, name: "Mine", by: "you" } : p));
  const w = make(t);
  city.onTick({}, { fs: w.fs });
  expect(w.ids()).toEqual([...FIRST, ...LATER]);
  expect(city.readTown(w.fs).places.find((p: any) => p.id === "cafe").name).toBe("Mine");
  const once = w.raw();
  expect(city.offerPlaces(w.fs)).toBe(false);
  expect(w.raw()).toBe(once);
});

test("a stock place the user removed never comes back, an old one or a new one", () => {
  const t = oldTown();
  t.places = t.places.filter((p: any) => p.id !== "cinema");
  const w = make(t);
  city.offerPlaces(w.fs);
  expect(w.ids()).not.toContain("cinema");
  expect(w.post("/city/place/remove", { id: "rooftop" }).status).toBe(200);
  expect(city.offerPlaces(w.fs)).toBe(false);
  expect(w.ids()).not.toContain("rooftop");
});

test("the fantasy places wait for the ready quarter and leave a quarter of the user's own alone", () => {
  const w = make(oldTown());
  city.offerPlaces(w.fs);
  expect(w.ids()).not.toContain("springs");
  const own = make(quarter("\u{1F409}"));
  city.offerPlaces(own.fs);
  expect(own.ids()).not.toContain("springs");
  const ready = make(quarter());
  city.offerPlaces(ready.fs);
  const got = city.readTown(ready.fs).places.filter((p: any) => ["undermarket", "springs"].includes(p.id));
  expect(got.map((p: any) => [p.id, p.district, p.by])).toEqual([["undermarket", "d-f", "stock"], ["springs", "d-f", "stock"]]);
  // the stock town again: the quarter goes, and a new one gets its places again
  ready.post("/city/reset", {});
  expect(ready.ids()).toEqual([...FIRST, ...LATER]);
});

test("a missing district is waited for, a full town takes no more, and a damaged file is not written over", () => {
  const t = oldTown();
  t.districts = t.districts.filter((d: any) => d.id !== "work");
  t.places = t.places.filter((p: any) => p.district !== "work");
  const w = make(t);
  city.offerPlaces(w.fs);
  expect(w.ids()).not.toContain("tower");
  expect(w.ids()).toContain("square");
  const full = oldTown();
  for (let i = 0; i < 51; i++) full.places.push({ ...full.places[0], id: "p" + i, by: "you" });
  const f = make(full);
  city.offerPlaces(f.fs);
  expect(f.ids().length).toBe(60);
  const bad = make("{nope");
  expect(city.offerPlaces(bad.fs)).toBe(false);
  expect(bad.raw()).toBe("{nope");
});

test("every stock place and its actions have a name in both languages", () => {
  const w = make(quarter());
  city.offerPlaces(w.fs);
  for (const p of city.readTown(w.fs).places.filter((x: any) => x.by === "stock")) {
    for (const lang of ["en", "uk"] as const) {
      const s = (strings as any)[lang];
      expect(s[`city.place.${p.id}`], p.id).toBeTruthy();
      expect(s[`city.place.${p.id}.text`], p.id).toBeTruthy();
      for (const a of p.actions ?? []) expect(s[`city.action.${a.id}`], a.id).toBeTruthy();
    }
    expect((strings as any).en[`city.place.${p.id}`]).toBe(p.name);
    expect((strings as any).en[`city.place.${p.id}.text`]).toBe(p.text);
  }
});
