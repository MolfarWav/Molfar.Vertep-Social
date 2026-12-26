import { expect, test } from "bun:test";
import path from "node:path";
import { exprFor } from "../src/screens/messenger/scene-rules";
import { ART_EXPRS, OUTFIT_LOOK, STOCK_OUTFITS, artHave, artUrl, customFree, kindInUse, normArt, outfitAllowed, planSorted, stageUrl, withArt, withOutfitInfo, withWorn, withoutOutfit, wornForm, wornId } from "../src/screens/profiles/art";

const profiles = await import(path.resolve(import.meta.dir, "../plugins/profiles/plugin.js"));
const messenger = await import(path.resolve(import.meta.dir, "../plugins/messenger/plugin.js"));
const clubs = await import(path.resolve(import.meta.dir, "../plugins/clubs/plugin.js"));
const scenes = await import(path.resolve(import.meta.dir, "../plugins/scenes/plugin.js"));

const A = "/v1/assets/a1";
const B = "/v1/assets/b2";
const C = "/v1/assets/c3";
const D = "/v1/assets/d4";

test("twelve expressions, the first eight in their old order", () => {
  expect(ART_EXPRS).toHaveLength(12);
  expect(new Set(ART_EXPRS).size).toBe(12);
  expect(ART_EXPRS.slice(0, 8)).toEqual(["neutral", "smile", "shy", "sad", "angry", "surprised", "laugh", "sleepy"]);
  expect(ART_EXPRS.slice(8)).toEqual(["smirk", "love", "scared", "disgust"]);
});

test("the new moods are read from their emoji, and the loving ones are no longer plain smiles", () => {
  expect(exprFor("ну-ну 😏")).toBe("smirk");
  expect(exprFor("я без тями від тебе 😍")).toBe("love");
  expect(exprFor("тільки не це 😨")).toBe("scared");
  expect(exprFor("фу, гидота 🤢")).toBe("disgust");
  expect(exprFor("гарного дня 🙂")).toBe("smile");
  expect(exprFor("😡 але потім 😍")).toBe("angry");
});

test("a picture is set in a wardrobe of its own and the everyday set stays", () => {
  const form = { picture: A, art: { bust: { smile: B } } };
  const set = withArt(form, "bust", "smile", C, "swim");
  expect(set.art).toEqual({ bust: { smile: B }, outfits: { swim: { bust: { smile: C } } } });
  const both = { picture: A, art: set.art };
  expect(artUrl(both, "bust", "smile")).toBe(B);
  expect(artUrl(both, "bust", "smile", "swim")).toBe(C);
  expect(artHave(both, "bust", "swim")).toEqual(["smile"]);
  // an outfit has its own avatar-portrait neutral; the everyday one is `picture`
  const n = withArt(both, "portrait", "neutral", D, "swim");
  expect(artUrl({ picture: A, art: n.art }, "portrait", "neutral", "swim")).toBe(D);
  expect(artUrl({ picture: A, art: n.art }, "portrait", "neutral")).toBe(A);
  // taking the last picture out takes the wardrobe away again
  expect(withArt(both, "bust", "smile", "", "swim").art).toEqual({ bust: { smile: B } });
});

test("a wardrobe is kept for a picture or a note; a custom one for a name; an empty one is dropped", () => {
  const art = normArt({ outfits: { formal: { note: "  a suit  " }, home: {}, x1: { name: "Armour" }, x2: { note: "  " }, bogus: { bust: { smile: A } } } });
  expect(art).toEqual({ outfits: { formal: { note: "a suit" }, x1: { name: "Armour" } } });
  // a stock wardrobe has no name of its own; a custom name is cut at 30
  expect(normArt({ outfits: { swim: { name: "x", note: "n" }, x3: { name: "y".repeat(40), note: "z" } } })?.outfits).toEqual({ swim: { note: "n" }, x3: { name: "y".repeat(30), note: "z" } });
});

test("the wardrobe worn shows on the stage; one that is empty or not allowed is not worn", () => {
  const base = { picture: A, art: { use: "bust" as const, bust: { neutral: B }, outfits: { swim: { bust: { neutral: C }, portrait: { neutral: D } } }, worn: "swim" } };
  expect(wornId(base)).toBe("swim");
  expect(stageUrl(base)).toBe(C);
  expect(wornForm(base).picture).toBe(D); // the outfit's avatar-portrait
  expect(kindInUse(base)).toBe("bust");
  const off = { ...base, art: { ...base.art, worn: "" } };
  expect(wornId(off)).toBe("");
  expect(stageUrl(off)).toBe(B);
  // a worn id with no pictures falls back to everyday (normArt would drop it, a hand-made form may not)
  expect(wornId({ picture: A, art: { bust: { neutral: B }, outfits: { home: { note: "x" } }, worn: "home" } })).toBe("");
  // underwear is for adults only
  const under = { picture: A, art: { bust: { neutral: B }, outfits: { underwear: { bust: { neutral: C } } }, worn: "underwear" } };
  expect(outfitAllowed({}, "underwear")).toBe(false);
  expect(outfitAllowed({ adult: true }, "underwear")).toBe(true);
  expect(outfitAllowed({}, "swim")).toBe(true);
  expect(stageUrl(under)).toBe(B);
  expect(stageUrl({ ...under, adult: true })).toBe(C);
});

test("putting on, taking off, naming and removing a wardrobe", () => {
  let form = { picture: "", art: withArt({ picture: "", art: undefined }, "bust", "neutral", B, "home").art };
  form = { ...form, ...withWorn(form, "home") };
  expect(form.art?.worn).toBe("home");
  form = { ...form, ...withWorn(form, "") };
  expect(form.art?.worn).toBeUndefined();
  // a wardrobe with no picture cannot be worn
  expect(withWorn({ picture: "", art: undefined }, "swim").art).toBeUndefined();
  form = { ...form, ...withOutfitInfo(form, "x1", { name: "Armour", note: "for fights" }) };
  expect(form.art?.outfits?.x1).toEqual({ name: "Armour", note: "for fights" });
  expect(customFree(form)).toBe("x2");
  form = { ...form, ...withWorn({ ...form, art: { ...form.art, outfits: { ...form.art!.outfits, x1: { ...form.art!.outfits!.x1, bust: { neutral: C } } } } }, "x1") };
  form = { ...form, ...withoutOutfit(form, "home") };
  expect(Object.keys(form.art?.outfits ?? {})).toEqual(["x1"]);
  expect(planSorted({ picture: "", art: { outfits: { swim: { bust: { neutral: A, smile: B } } } } }, ["1.png", "2.png"], [null, null], "bust", "swim").map((s) => s?.expr)).toEqual(["shy", "sad"]);
  expect(STOCK_OUTFITS).toEqual(["formal", "home", "underwear", "swim"]);
});

test("the plugin keeps wardrobes with the same rules: urls, known ids, adults only for underwear, worn needs pictures", () => {
  const raw = {
    name: "A",
    art: {
      bust: { smirk: A, bogus: B },
      outfits: {
        swim: { bust: { love: B }, portrait: { neutral: C }, note: "  beach  " },
        underwear: { bust: { neutral: D } },
        x1: { name: "n".repeat(50), note: "z", full: { scared: A, sad: "https://x.test/a.png" } },
        formal: {},
        evil: { bust: { neutral: A } },
      },
      worn: "swim",
    },
  };
  const kid = profiles.cleanProfile(raw, "a", 1, null);
  expect(kid.art.bust).toEqual({ smirk: A });
  expect(Object.keys(kid.art.outfits)).toEqual(["swim", "x1"]); // no underwear without the adult flag, nothing unknown or empty
  expect(kid.art.outfits.swim).toEqual({ bust: { love: B }, portrait: { neutral: C }, note: "beach" });
  expect(kid.art.outfits.x1).toEqual({ full: { scared: A }, name: "n".repeat(30), note: "z" });
  expect(kid.art.worn).toBe("swim");
  const adult = profiles.cleanProfile({ ...raw, adult: true }, "a", 1, null);
  expect(adult.art.outfits.underwear).toEqual({ bust: { neutral: D } });
  expect(profiles.cleanProfile({ ...raw, art: { ...raw.art, worn: "x2" } }, "a", 1, null).art.worn).toBeUndefined();
  expect(profiles.cleanProfile({ name: "A", art: { outfits: { home: { note: "x" } }, worn: "home" } }, "a", 1, null).art).toEqual({ outfits: { home: { note: "x" } } });
});

test("the stage reads the worn wardrobe through artOf, in the messenger, the clubs and the scenes alike", () => {
  const p = { art: { use: "bust", bust: { neutral: A }, outfits: { swim: { bust: { neutral: B, smirk: C } }, underwear: { bust: { neutral: D } } }, worn: "swim" } };
  expect(messenger.artOf(p)).toEqual({ bust: { neutral: B, smirk: C }, outfit: "swim", use: "bust" });
  expect(messenger.artOf({ art: { ...p.art, worn: "" } })).toEqual({ bust: { neutral: A }, use: "bust" });
  // underwear only for an adult
  expect(messenger.artOf({ art: { ...p.art, worn: "underwear" } })).toEqual({ bust: { neutral: A }, use: "bust" });
  expect(messenger.artOf({ adult: true, art: { ...p.art, worn: "underwear" } })).toEqual({ bust: { neutral: D }, outfit: "underwear", use: "bust" });
  // a worn wardrobe with no usable picture leaves the everyday set
  expect(messenger.artOf({ art: { bust: { neutral: A }, outfits: { swim: { bust: { neutral: "https://x.test/a.png" } } }, worn: "swim" } })).toEqual({ bust: { neutral: A } });
  for (const x of [p, { adult: true, art: { ...p.art, worn: "underwear" } }, { art: { bust: { disgust: A } } }, {}]) {
    expect(clubs.artOf(x)).toEqual(messenger.artOf(x));
    expect(scenes.artOf(x)).toEqual(messenger.artOf(x));
  }
});

test("the model is told what is worn, in fixed words for the stock wardrobes", () => {
  expect(messenger.OUTFIT_LOOK).toEqual(OUTFIT_LOOK);
  expect(scenes.OUTFIT_LOOK).toEqual(OUTFIT_LOOK);
  expect(Object.keys(OUTFIT_LOOK)).toEqual([...STOCK_OUTFITS]);
  expect(new Set(Object.values(OUTFIT_LOOK)).size).toBe(4);
  expect(messenger.wearLine({})).toBe("");
  expect(messenger.wearLine({ art: { outfits: { swim: { bust: { neutral: A } } }, worn: "" } })).toBe("");
  expect(messenger.wearLine({ art: { outfits: { swim: { bust: { neutral: A } } }, worn: "swim" } })).toContain(OUTFIT_LOOK.swim);
  expect(messenger.wearLine({ art: { outfits: { formal: { note: "the grey suit" } }, worn: "formal" } })).toContain(`${OUTFIT_LOOK.formal} (the grey suit)`);
  expect(messenger.wearLine({ art: { outfits: { x1: { name: "Armour", note: "for fights <b>and</b> the road" } }, worn: "x1" } })).toContain("Armour: for fights b and /b the road");
  expect(messenger.wearLine({ art: { outfits: { x1: { bust: { neutral: A } } }, worn: "x1" } })).toBe("");
  expect(messenger.wearLine({ art: { outfits: { underwear: { note: "x" } }, worn: "underwear" } })).toBe("");
  expect(messenger.wearLine({ adult: true, art: { outfits: { underwear: { note: "x" } }, worn: "underwear" } })).toContain(OUTFIT_LOOK.underwear);
  for (const x of [{}, { art: { outfits: { swim: { note: "n" } }, worn: "swim" } }, { art: { outfits: { x2: { name: "Cloak", note: "rain" } }, worn: "x2" } }]) expect(scenes.wearLine(x)).toBe(messenger.wearLine(x));
});
