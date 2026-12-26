// The stock pictures of the town (local work): a save that sets only pictures keeps a stock place as it was (its name and everything else),
// any other edit makes it the user's, and the plan for the town is found by stable marks, so a second press or a press after a failure
// makes nothing twice. The plan and its run are `src/screens/city/town-rules.ts`; the server's side is `plugins/city/plugin.js`.
import { expect, test } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const city = await import(path.join(root, "plugins/city/plugin.js"));
const rules = await import(path.join(root, "src/screens/city/town-rules.ts"));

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

function town() {
  const files = new Map<string, string>();
  const host: any = { fs: memFs(files) };
  const route = (method: string, p: string, body?: unknown) => city.handleRoute({ method, path: p, body }, host);
  const read = () => city.readTown(host.fs);
  const view = () => {
    const t = read();
    return { mapBackground: t.map?.background ?? "", districts: t.districts, places: t.places };
  };
  const place = (id: string) => read().places.find((p: any) => p.id === id);
  return { files, host, route, read, view, place };
}

const ASSET = (name: string) => `/v1/assets/${name}`;
const done = (r: { status: number; json: any }) => {
  if (r.status !== 200) throw new Error(`route answered ${r.status}: ${JSON.stringify(r.json)}`);
  return r.json;
};

test("a save that sets only pictures keeps a stock place: its name, its stock mark and the rest of it", () => {
  const w = town();
  const before = w.read().places.find((p: any) => p.id === "cafe");
  expect(before.by).toBe("stock");
  done(w.route("POST", "/city/place", { id: "cafe", background: ASSET("cafe") }));
  const after = w.place("cafe");
  expect(after.by).toBe("stock");
  expect(after.background).toBe(ASSET("cafe"));
  for (const k of ["name", "kind", "icon", "text", "district", "open", "tags", "seats", "actions", "picture"]) {
    expect(after[k]).toEqual(before[k]);
  }
  // the other two pictures can come in a later save, still without a change of mark
  done(w.route("POST", "/city/place", { id: "cafe", backgroundNight: ASSET("cafe-night") }));
  expect(w.place("cafe").by).toBe("stock");
  expect(w.place("cafe").background).toBe(ASSET("cafe"));
  expect(w.place("cafe").backgroundNight).toBe(ASSET("cafe-night"));
});

test("any other change of a stock place makes it the user's, with the pictures it had kept", () => {
  const w = town();
  done(w.route("POST", "/city/place", { id: "park", background: ASSET("park") }));
  const before = w.place("park");
  done(w.route("POST", "/city/place", { id: "park", seats: 9 }));
  expect(w.place("park").by).toBe("you");
  expect(w.place("park").seats).toBe(9);
  expect(w.place("park").background).toBe(ASSET("park"));
  expect(w.place("park").open).toEqual(before.open);
  // a name, a text or a picture that is not a background is a change too
  const w2 = town();
  done(w2.route("POST", "/city/place", { id: "library", name: "The library" }));
  expect(w2.place("library").by).toBe("you");
  const w3 = town();
  done(w3.route("POST", "/city/place", { id: "library", picture: ASSET("lib-small") }));
  expect(w3.place("library").by).toBe("you");
});

test("the map picture is set on the first map alone and keeps the town's other settings", () => {
  const w = town();
  done(w.route("POST", "/city/map", { background: ASSET("map") }));
  expect(w.read().map.background).toBe(ASSET("map"));
  expect(w.place("cafe").by).toBe("stock");
  expect(w.read().districts.find((d: any) => d.id === "centre").by).toBe("stock");
});

test("the plan for the stock town: the map, the stock places, the market and the whole fantasy quarter", () => {
  const w = town();
  const plan = rules.planTown(w.view());
  expect(plan.map).toBe(true);
  // the undermarket and the springs join the fantasy quarter once it is there
  expect(plan.fill.map((f: any) => f.id)).toEqual(rules.STOCK_PLACES.filter((x: string) => x !== "undermarket" && x !== "springs"));
  expect(plan.quarters.map((q: any) => q.id)).toEqual(["centre", "nature", "work", "homes"]);
  expect(plan.fill.find((f: any) => f.id === "shop").parts).toEqual(["day", "evening", "night"]);
  expect(plan.fill.find((f: any) => f.id === "riverside").parts).toEqual(["day", "evening", "night"]);
  expect(plan.makeQuarter).toBe(true);
  expect(plan.make).toEqual(["market", "elves", "tavern", "haunted", "shadow"]);
  expect(rules.townNeedsArt(w.view())).toBe(true);
});

test("a stock place or a place with any picture is left alone by the plan", () => {
  const w = town();
  done(w.route("POST", "/city/place", { id: "cafe", backgroundEvening: ASSET("mine") }));
  done(w.route("POST", "/city/map", { background: ASSET("my-map") }));
  const plan = rules.planTown(w.view());
  expect(plan.map).toBe(false);
  expect(plan.fill.map((f: any) => f.id)).toEqual(rules.STOCK_PLACES.filter((x: string) => !["cafe", "undermarket", "springs"].includes(x)));
});

test("the button waits for something to fill: the map or one of the stock places", () => {
  const w = town();
  const t = w.view();
  const full = { ...t, mapBackground: ASSET("m"), districts: t.districts.map((d: any) => ({ ...d, background: ASSET(d.id) })), places: t.places.map((p: any) => (rules.STOCK_PLACES.includes(p.id) ? { ...p, background: ASSET(p.id) } : p)) };
  expect(rules.townNeedsArt(full)).toBe(false);
  expect(rules.townNeedsArt({ ...full, mapBackground: "" })).toBe(true);
  expect(rules.townNeedsArt({ ...full, places: full.places.map((p: any) => (p.id === "park" ? { ...p, background: "" } : p)) })).toBe(true);
});

const opsOn = (w: ReturnType<typeof town>, fail?: { icon: string; once: boolean }) => {
  let quarter: string | null = null;
  let failed = false;
  return {
    upload: async (art: string, part: string) => ASSET(`${art}-${part === "day" ? 1 : part}`),
    setMap: async (url: string) => void done(w.route("POST", "/city/map", { background: url })),
    fill: async (id: string, pictures: any) => void done(w.route("POST", "/city/place", { id, ...pictures, stockArt: true })),
    fillQuarter: async (id: string, url: string) => void done(w.route("POST", "/city/district", { id, background: url, stockArt: true })),
    makeQuarter: async (url: string) => {
      quarter = done(w.route("POST", "/city/district", { name: "Fantasy quarter", kind: "fantasy", text: "Elves and orcs.", background: url, stockArt: true })).id;
      return quarter!;
    },
    makePlace: async (art: string, district: string, pictures: any) => {
      const spec = rules.TOWN_SPEC[art];
      if (fail && fail.icon === spec.icon && !(fail.once && failed)) {
        failed = true;
        throw new Error("the server said no");
      }
      done(w.route("POST", "/city/place", { name: art, district, kind: spec.kind, icon: spec.icon, text: "A place.", tags: spec.tags.join(", "), seats: spec.seats, hours: spec.hours, picture: "", ...pictures, stockArt: true }));
    },
    quarterId: () => quarter ?? w.view().districts.find((d: any) => d.kind === "fantasy")?.id ?? null,
  };
};

test("a press makes what is missing: the stock places get their picture, the market and the quarter are made once", async () => {
  const w = town();
  const plan = rules.planTown(w.view());
  await rules.runTownPlan(plan, opsOn(w));
  expect(w.read().map.background).toBe(ASSET("map-1"));
  for (const id of ["cafe", "library", "park"]) {
    expect(w.place(id).background).toBe(ASSET(`${id}-1`));
    expect(w.place(id).by).toBe("stock");
  }
  const t = w.read();
  const quarters = t.districts.filter((d: any) => d.kind === "fantasy");
  expect(quarters).toHaveLength(1);
  expect(quarters[0].by).toBe("you");
  const inQuarter = t.places.filter((p: any) => p.district === quarters[0].id);
  expect(inQuarter.map((p: any) => p.icon).sort()).toEqual(["\u{1F319}", "\u{1F333}", "\u{1F37B}", "\u{1F47B}"].sort());
  const market = t.places.filter((p: any) => p.icon === "\u{1F9FA}");
  expect(market).toHaveLength(1);
  expect(market[0].district).toBe("centre");
  expect(market[0].background).toBe(ASSET("market-1"));
  // and the plan is empty now, so a second press does nothing at all
  expect(rules.planIsEmpty(rules.planTown(w.view()))).toBe(true);
  expect(rules.townNeedsArt(w.view())).toBe(false);
  const refuses = { upload: async () => { throw new Error("no calls"); }, setMap: async () => { throw new Error("no calls"); }, fill: async () => { throw new Error("no calls"); }, fillQuarter: async () => { throw new Error("no calls"); }, makeQuarter: async () => { throw new Error("no calls"); }, makePlace: async () => { throw new Error("no calls"); }, quarterId: () => null };
  await rules.runTownPlan(rules.planTown(w.view()), refuses as any);
  expect(w.read().places.filter((p: any) => p.icon === "\u{1F9FA}")).toHaveLength(1);
});

test("a failure in the middle leaves what was done, and the next press makes only the rest", async () => {
  const w = town();
  await expect(rules.runTownPlan(rules.planTown(w.view()), opsOn(w, { icon: "\u{1F37B}", once: true }))).rejects.toThrow("the server said no");
  // the quarter, the market and the first two of its places are there; the tavern is not
  const mid = rules.planTown(w.view());
  expect(mid.makeQuarter).toBe(false);
  expect(mid.make).toEqual(["tavern", "haunted", "shadow"]);
  await rules.runTownPlan(mid, opsOn(w));
  const t = w.read();
  expect(t.districts.filter((d: any) => d.kind === "fantasy")).toHaveLength(1);
  const quarterId = t.districts.find((d: any) => d.kind === "fantasy").id;
  expect(t.places.filter((p: any) => p.district === quarterId)).toHaveLength(4);
  expect(t.places.filter((p: any) => p.icon === "\u{1F9FA}")).toHaveLength(1);
  expect(rules.planIsEmpty(rules.planTown(w.view()))).toBe(true);
});

test("a picture the user set is never replaced by a press", async () => {
  const w = town();
  done(w.route("POST", "/city/place", { id: "cafe", background: ASSET("my-cafe") }));
  await rules.runTownPlan(rules.planTown(w.view()), opsOn(w));
  expect(w.place("cafe").background).toBe(ASSET("my-cafe"));
  expect(w.place("cafe").by).toBe("stock");
});

test("every picture of the plan is bundled, and every bundled picture is in the plan", () => {
  const arts = ["map", ...rules.QUARTER_PICTURES, ...rules.STOCK_PLACES, "market", ...rules.QUARTER_ARTS];
  const want = arts.flatMap((a: string) => rules.townParts(a).map((p: string) => `${rules.townArtFile(a, p)}.webp`)).sort();
  expect(readdirSync(path.join(root, "src/screens/city/town-art")).sort()).toEqual(want);
});

test("a stock set grows when a new part is drawn; a day picture of the user's own never gets a stock evening", async () => {
  const w = town();
  await rules.runTownPlan(rules.planTown(w.view()), opsOn(w));
  expect(w.place("shop")).toMatchObject({ by: "stock", stockArt: true, background: ASSET("shop-1"), backgroundEvening: ASSET("shop-evening"), backgroundNight: ASSET("shop-night") });
  // as if the evening had been drawn later
  done(w.route("POST", "/city/place", { id: "shop", backgroundEvening: "" }));
  expect(rules.townNeedsArt(w.view())).toBe(true);
  expect(rules.planTown(w.view()).fill).toEqual([{ art: "shop", id: "shop", parts: ["evening"] }]);
  // an edit that leaves the day picture keeps the mark, a new day picture drops it
  done(w.route("POST", "/city/place", { id: "shop", name: "Lipa's", background: ASSET("shop-1") }));
  expect(w.place("shop").stockArt).toBe(true);
  done(w.route("POST", "/city/place", { id: "shop", background: ASSET("mine") }));
  expect(w.place("shop").stockArt).toBeUndefined();
  expect(rules.planIsEmpty(rules.planTown(w.view()))).toBe(true);
});

test("a quarter gets its picture and stays a stock one; the user's edit or picture takes it over", async () => {
  const w = town();
  await rules.runTownPlan(rules.planTown(w.view()), opsOn(w));
  const q = (id: string) => w.read().districts.find((d: any) => d.id === id);
  for (const id of ["centre", "nature", "work", "homes"]) expect(q(id)).toMatchObject({ by: "stock", stockArt: true, background: ASSET(`quarter-${id}-1`) });
  expect(w.read().districts.find((d: any) => d.kind === "fantasy")).toMatchObject({ stockArt: true, background: ASSET("quarter-fantasy-1") });
  done(w.route("POST", "/city/district", { id: "work", name: "Works", background: ASSET("quarter-work-1") }));
  expect(q("work")).toMatchObject({ by: "you", stockArt: true });
  done(w.route("POST", "/city/district", { id: "work", background: ASSET("mine") }));
  expect(q("work").stockArt).toBeUndefined();
  expect(rules.planIsEmpty(rules.planTown(w.view()))).toBe(true);
});

test("a stock day picture put on before the mark is known by the hash in its address", () => {
  for (const [art, sha] of Object.entries(rules.UNMARKED)) {
    const file = readFileSync(path.join(root, "src/screens/city/town-art", `${rules.townArtFile(art)}.webp`));
    expect(new Bun.CryptoHasher("sha256").update(file).digest("hex")).toBe(sha as string);
  }
  const old = { background: `/v1/assets/${rules.UNMARKED.cafe}` };
  expect(rules.partsFor("cafe", old)).toEqual(["evening", "night"]);
  expect(rules.partsFor("shop", { background: ASSET("mine") })).toEqual([]);
});

test("a town with no picture at all is fresh; one picture anywhere on it and it is not", async () => {
  const { townIsFresh } = await import("../src/screens/city/town-rules");
  const cafe = { id: "cafe", district: "centre", icon: "" };
  expect(townIsFresh({ mapBackground: "", districts: [], places: [cafe] })).toBe(true);
  expect(townIsFresh({ mapBackground: "/v1/assets/a", districts: [], places: [cafe] })).toBe(false);
  expect(townIsFresh({ mapBackground: "", districts: [], places: [{ ...cafe, background: "/v1/assets/b" }] })).toBe(false);
});

const autoRun = async (w: ReturnType<typeof town>) => {
  const v = w.view();
  for (const f of rules.autoFill(v)) {
    const pictures = Object.fromEntries(f.parts.map((p: "day" | "evening" | "night") => [rules.PART_KEY[p], ASSET(`${f.art}-${p}`)]));
    done(w.route("POST", "/city/place", { id: f.id, ...pictures, stockArt: true, was: v.places.find((p: any) => p.id === f.id)!.background ?? "" }));
  }
};

test("new stock pictures go on the bare stock places by themselves, and nothing else is touched", async () => {
  const w = town();
  done(w.route("POST", "/city/map", { background: ASSET("my-map") }));
  done(w.route("POST", "/city/place", { id: "cafe", background: ASSET("my-cafe") }));
  done(w.route("POST", "/city/place", { id: "park", name: "My park" }));
  done(w.route("POST", "/city/place", { id: "library", background: `/v1/assets/${rules.UNMARKED.library}` }));
  const quarters = w.read().districts;
  await autoRun(w);
  expect(w.place("shop")).toMatchObject({ by: "stock", stockArt: true, background: ASSET("shop-day"), backgroundEvening: ASSET("shop-evening"), backgroundNight: ASSET("shop-night") });
  expect(w.place("library")).toMatchObject({ background: `/v1/assets/${rules.UNMARKED.library}`, backgroundNight: ASSET("library-night") });
  expect(w.place("cafe").background).toBe(ASSET("my-cafe"));
  expect(w.place("cafe").backgroundNight).toBeUndefined();
  expect(w.place("park").background).toBeUndefined();
  expect(w.read().districts).toEqual(quarters);
  expect(rules.autoFill(w.view())).toEqual([]);
});

test("the undermarket and the springs get theirs when they join a quarter that is there", async () => {
  const w = town();
  await rules.runTownPlan(rules.planTown(w.view()), opsOn(w));
  expect(city.offerPlaces(w.host.fs)).toBe(true);
  expect(rules.autoFill(w.view()).map((f: any) => f.id)).toEqual(["undermarket", "springs"]);
  await autoRun(w);
  expect(w.place("springs").background).toBe(ASSET("springs-day"));
});

test("a picture the user took off stays off by itself, the button may bring it back", async () => {
  const w = town();
  await autoRun(w);
  done(w.route("POST", "/city/place", { id: "shop", backgroundNight: "" }));
  done(w.route("POST", "/city/place", { id: "cinema", background: "", backgroundEvening: "", backgroundNight: "" }));
  expect(w.place("cinema").by).toBe("stock");
  expect(rules.autoFill(w.view())).toEqual([]);
  expect(rules.planTown(w.view()).fill.map((f: any) => f.id)).toEqual(["shop", "cinema"]);
  // the page reads `pictured` from the view of the town
  const seen = done(w.route("GET", "/city")).districts.flatMap((d: any) => d.places).find((p: any) => p.id === "cinema");
  expect(seen.pictured).toEqual(["day", "evening", "night"]);
});

test("a place the user changed while the pictures were on their way is left as it is", () => {
  const w = town();
  done(w.route("POST", "/city/place", { id: "shop", background: ASSET("mine") }));
  expect(done(w.route("POST", "/city/place", { id: "shop", background: ASSET("shop-day"), stockArt: true, was: "" })).skipped).toBe(true);
  expect(w.place("shop").background).toBe(ASSET("mine"));
  expect(w.place("shop").stockArt).toBeUndefined();
});
