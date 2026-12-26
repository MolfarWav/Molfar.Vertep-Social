// The user's apartment (local work): one per persona, a district of kind "apartment" whose places are its rooms. Hidden from every other persona,
// never part of the town (no character is drawn into it, no map spot, outside the caps), kept by "restore the stock town", gone with its persona.
import { expect, test } from "bun:test";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const city = await import(path.join(root, "plugins/city/plugin.js"));
const scenes = await import(path.join(root, "plugins/scenes/plugin.js"));

const always = Array.from({ length: 8 }, () => Array.from({ length: 7 }, () => "online"));
const PERSONAS = [
  { id: "p1", name: "Ann", about: "" },
  { id: "p2", name: "Bob", about: "" },
];

function memFs(files: Map<string, string>) {
  return {
    read: (p: string) => {
      if (!files.has(p)) throw new Error("ENOENT");
      return files.get(p)!;
    },
    write: (p: string, c: string) => void files.set(p, c),
    remove: (p: string) => {
      for (const k of [...files.keys()]) if (k === p || k.startsWith(p + "/")) files.delete(k);
    },
    list: (d: string) => {
      const o = [...new Set([...files.keys()].filter((k) => k.startsWith(d + "/")).map((k) => k.slice(d.length + 1).split("/")[0]!))];
      if (!o.length) throw new Error("ENOENT");
      return o.sort();
    },
  } as any;
}

function world(active = "p1") {
  const files = new Map<string, string>();
  files.set("settings.json", JSON.stringify({ tzOffset: 0, models: { messenger: "prov/chat" } }));
  files.set("you.json", JSON.stringify({ active, personas: PERSONAS }));
  files.set("profiles/anna.json", JSON.stringify({ id: "anna", name: "Anna", hue: 100, about: "A weaver.", schedule: always }));
  const host: any = { fs: memFs(files) };
  const route = (method: string, p: string, body?: unknown) => city.handleRoute({ method, path: p, body }, host);
  const activate = (id: string) => files.set("you.json", JSON.stringify({ active: id, personas: PERSONAS }));
  return { files, host, route, activate };
}
const NOON = Date.UTC(2026, 10, 10, 12, 0, 0);
const view = (w: ReturnType<typeof world>) => city.cityView(w.host.fs, NOON);
const flatOf = (v: any) => v.districts.find((d: any) => d.kind === "apartment");

test("a persona makes its apartment once: four rooms, always open, nobody there", () => {
  const w = world();
  const r = w.route("POST", "/city/apartment", { name: "Ann's home", rooms: [{ name: "Big room", icon: "X" }, { name: "Kitchen" }, { name: "Bedroom" }, { name: "Bath" }] });
  expect(r.status).toBe(200);
  expect(r.json.made).toBe(true);
  const v = view(w);
  expect(v.apartment).toBe(r.json.id);
  const flat = flatOf(v);
  expect(flat.owner).toBe("u:p1");
  expect(flat.places.map((p: any) => p.name)).toEqual(["Big room", "Kitchen", "Bedroom", "Bath"]);
  for (const p of flat.places) {
    expect(p.open).toBe(true);
    expect(p.hours).toBeNull();
    expect(p.people).toEqual([]);
  }
  // the second call hands back the same flat
  const again = w.route("POST", "/city/apartment", { rooms: [{ name: "Other" }] });
  expect(again.json.id).toBe(r.json.id);
  expect(again.json.made).toBe(false);
  expect(flatOf(view(w)).places).toHaveLength(4);
});

test("with no rooms asked for it gets the four stock ones, and with no persona nothing is made", () => {
  const w = world();
  w.route("POST", "/city/apartment", {});
  expect(flatOf(view(w)).places.map((p: any) => p.name)).toEqual(["Living room", "Kitchen", "Bedroom", "Bathroom"]);
  const none = world();
  none.files.set("you.json", JSON.stringify({ active: "", personas: [] }));
  expect(none.route("POST", "/city/apartment", {}).status).toBe(409);
});

test("another persona has its own apartment and sees nothing of the first", () => {
  const w = world();
  const a = w.route("POST", "/city/apartment", { name: "Ann's" });
  w.activate("p2");
  const v = view(w);
  expect(v.apartment).toBe("");
  expect(flatOf(v)).toBeUndefined();
  const b = w.route("POST", "/city/apartment", { name: "Bob's" });
  expect(b.json.id).not.toBe(a.json.id);
  expect(flatOf(view(w)).name).toBe("Bob's");
  // Bob cannot put a room into Ann's flat, change it or remove a room of it
  expect(w.route("POST", "/city/place", { name: "Sneak", district: a.json.id }).status).toBe(404);
  expect(w.route("POST", "/city/district", { id: a.json.id, name: "Mine now" }).status).toBe(404);
  w.activate("p1");
  const ann = flatOf(view(w));
  expect(ann.name).toBe("Ann's");
  w.activate("p2");
  expect(w.route("POST", "/city/place/remove", { id: ann.places[0].id }).status).toBe(404);
});

test("a room is added like any scene, takes no hours, and the flat is capped at twelve rooms", () => {
  const w = world();
  const { json } = w.route("POST", "/city/apartment", {});
  const made = w.route("POST", "/city/place", { name: "Study", district: json.id, text: "A desk", hours: { from: 1, to: 2, days: [0] }, seats: 3, background: "/v1/assets/abc" });
  expect(made.status).toBe(200);
  const raw = JSON.parse(w.files.get("city/places.json")!);
  const room = raw.places.find((p: any) => p.id === made.json.id);
  expect(room.district).toBe(json.id);
  expect(room.open.flat().every((x: number) => x === 0)).toBe(true);
  expect(room.background).toBe("/v1/assets/abc");
  // the view still says always open
  expect(flatOf(view(w)).places.find((p: any) => p.id === made.json.id).open).toBe(true);
  for (let i = 0; i < 7; i++) expect(w.route("POST", "/city/place", { name: "Room " + i, district: json.id }).status).toBe(200);
  expect(flatOf(view(w)).places).toHaveLength(12);
  expect(w.route("POST", "/city/place", { name: "One too many", district: json.id }).status).toBe(409);
  // a room stays in its flat whatever the form says
  const moved = w.route("POST", "/city/place", { id: made.json.id, name: "Study", district: "centre" });
  expect(moved.status).toBe(200);
  expect(JSON.parse(w.files.get("city/places.json")!).places.find((p: any) => p.id === made.json.id).district).toBe(json.id);
  // a room can be removed
  expect(w.route("POST", "/city/place/remove", { id: made.json.id }).status).toBe(200);
});

test("nobody travels to a room of the flat", () => {
  const w = world();
  w.route("POST", "/city/apartment", {});
  const room = flatOf(view(w)).places[0];
  expect(w.route("POST", "/city/go", { place: room.id }).status).toBe(400);
  expect(w.route("POST", "/city/go", { place: room.id, mode: "teleport" }).status).toBe(400);
});

test("the flat's name, line and picture change; the district form cannot make or remove a flat", () => {
  const w = world();
  const { json } = w.route("POST", "/city/apartment", { name: "Home" });
  const r = w.route("POST", "/city/district", { id: json.id, name: "Ann's nest", text: "Quiet", background: "/v1/assets/hall", kind: "work", mapId: "x" });
  expect(r.status).toBe(200);
  const flat = flatOf(view(w));
  expect(flat.name).toBe("Ann's nest");
  expect(flat.text).toBe("Quiet");
  expect(flat.background).toBe("/v1/assets/hall");
  expect(flat.kind).toBe("apartment");
  expect(flat.mapId).toBeUndefined();
  const fake = w.route("POST", "/city/district", { name: "Sneaky", kind: "apartment" });
  expect(JSON.parse(w.files.get("city/places.json")!).districts.find((d: any) => d.id === fake.json.id).kind).toBe("custom");
  expect(w.route("POST", "/city/district/remove", { id: json.id }).status).toBe(409);
});

test("the flat is not part of the town: no map spot, no count, nobody drawn into it, restore keeps it", () => {
  const w = world();
  const { json } = w.route("POST", "/city/apartment", {});
  const v = view(w);
  expect(v.maps[0].quarters).toBe(city.readTown(w.host.fs).districts.filter((d: any) => d.kind !== "apartment" && d.kind !== "homes").length + 1);
  expect(v.maps[0].scenes).toBe(city.readTown(w.host.fs).places.filter((p: any) => p.district !== json.id).length);
  // no hour of the week is open in a room, so the draw never picks it
  const town = city.readTown(w.host.fs);
  for (const p of town.places.filter((x: any) => x.district === json.id)) expect(p.open.flat().every((x: number) => x === 0)).toBe(true);
  expect(w.route("POST", "/city/pos", { district: json.id, x: 10, y: 10 }).status).toBeLessThan(500);
  expect(city.readTown(w.host.fs).districts.find((d: any) => d.id === json.id).map).toBeUndefined();
  w.route("POST", "/city/reset", {});
  const after = flatOf(view(w));
  expect(after.id).toBe(json.id);
  expect(after.places).toHaveLength(4);
});

test("the flat is outside the town's caps", () => {
  const w = world();
  w.route("POST", "/city/apartment", {});
  const raw = JSON.parse(w.files.get("city/places.json")!);
  // fill the town to its cap of districts and places
  const flat = raw.districts.find((d: any) => d.kind === "apartment");
  raw.districts = [...raw.districts.filter((d: any) => d.kind !== "apartment")];
  for (let i = raw.districts.length; i < 12; i++) raw.districts.push({ id: "x" + i, name: "X" + i, kind: "custom", order: 50 + i, by: "you" });
  raw.districts.push(flat);
  w.files.set("city/places.json", JSON.stringify(raw));
  const town = city.readTown(w.host.fs);
  expect(town.districts.filter((d: any) => d.kind !== "apartment" && d.kind !== "homes").length + town.districts.filter((d: any) => d.kind === "homes").length).toBeGreaterThanOrEqual(12);
  expect(town.districts.some((d: any) => d.kind === "apartment")).toBe(true);
  expect(w.route("POST", "/city/district", { name: "One more" }).status).toBe(409);
  expect(w.route("POST", "/city/apartment", {}).json.made).toBe(false);
});

test("the tick removes the flat of a persona that is gone, and only on a readable list", () => {
  const w = world();
  w.route("POST", "/city/apartment", {});
  w.activate("p2");
  w.route("POST", "/city/apartment", {});
  expect(city.readTown(w.host.fs).districts.filter((d: any) => d.kind === "apartment")).toHaveLength(2);
  // an unreadable list changes nothing
  w.files.delete("you.json");
  city.onTick({}, w.host);
  expect(city.readTown(w.host.fs).districts.filter((d: any) => d.kind === "apartment")).toHaveLength(2);
  // Ann is deleted: her flat and its rooms go, Bob's stays
  w.files.set("you.json", JSON.stringify({ active: "p2", personas: [PERSONAS[1]] }));
  city.onTick({}, w.host);
  const town = city.readTown(w.host.fs);
  expect(town.districts.filter((d: any) => d.kind === "apartment").map((d: any) => d.owner)).toEqual(["u:p2"]);
  expect(town.places.filter((p: any) => p.district.startsWith("apt-"))).toHaveLength(4);
});

// ---------- the scenes plugin ----------

function sceneWorld(active: string) {
  const w = world(active);
  const made = w.route("POST", "/city/apartment", {});
  const flat = flatOf(view(w));
  w.activate(active);
  const requests: any[] = [];
  const host: any = { fs: w.host.fs, llm: { results: {}, request: (_k: string, req: any) => void requests.push(req) } };
  const route = (body: unknown) => scenes.handleRoute({ method: "POST", path: "/scenes/start", body }, host);
  return { w, flat, host, requests, route, id: made.json.id as string };
}

test("a scene in a room of the flat is a scene at the user's home, for its own persona only", () => {
  const s = sceneWorld("p1");
  const room = s.flat.places[0];
  const r = s.route({ place: room.id, participants: ["anna"] });
  expect(r.__llmPending).toBe(true);
  const stored = JSON.parse(s.w.files.get(`scenes/${r.stash.id}.json`)!);
  expect(stored.place.home).toBe(true);
  expect(JSON.stringify(s.requests[0])).toContain("in the flat where Ann lives");
  expect(scenes.intimateHome({ vibe: "explicit", place: { id: room.id, home: true } })).toBe(true);
  expect(scenes.intimateHome({ vibe: "explicit", place: { id: "cafe" } })).toBe(false);
  expect(scenes.intimateHome({ vibe: "calm", place: { id: room.id, home: true } })).toBe(false);
  // Bob, with another persona active, finds no such place
  s.w.activate("p2");
  expect(s.route({ place: room.id, participants: ["anna"] }).status).toBe(404);
});
