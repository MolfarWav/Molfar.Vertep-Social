// "Draw with a model" for every type and expression of the character art (Discord report: only the avatar-portrait's calm face could be drawn).
import { expect, test } from "bun:test";
import fs from "node:fs";
import { ART_EXPRS, ART_KINDS, OUTFIT_LOOK, withArt } from "../src/screens/profiles/art";
import { EXPR_FACE, EXPR_TAGS, EXPR_WORD, KIND_ASPECT, KIND_FRAME, artPrompt, artTags, firstChoice, lookForTags, lookPrompt, wearOf } from "../src/screens/profiles/art-prompt";

const A = "/v1/assets/a1";
const B = "/v1/assets/b2";

test("every expression and every type has its words", () => {
  for (const e of ART_EXPRS) {
    expect(EXPR_FACE[e]).toBeTruthy();
    expect(EXPR_TAGS[e]).toBeTruthy();
  }
  for (const k of ART_KINDS) {
    expect(KIND_FRAME[k]).toBeTruthy();
    expect(KIND_ASPECT[k]).toBeTruthy();
  }
  expect(KIND_ASPECT.portrait).toBe("square");
  expect(KIND_ASPECT.full).toBe("tall");
});

test("the face leads the prompt and is said again; the description in between is the same for the whole set", () => {
  const look = lookPrompt({ name: "Mavka", about: "A forest spirit with green hair and a wreath of ferns", interests: ["herbs", "songs"] });
  expect(look).toBe("Mavka. A forest spirit with green hair and a wreath of ferns. Interests: herbs, songs.");
  const calm = artPrompt({ look, kind: "bust", expr: "neutral" });
  const sad = artPrompt({ look, kind: "bust", expr: "sad" });
  // the expression comes first, before the description could drown it
  expect(sad.startsWith(`Facial expression: ${EXPR_FACE.sad}.`)).toBe(true);
  expect(sad).toContain("One person, clearly sad and crying.");
  expect(sad).toContain(`The character: ${look}`);
  expect(calm).toContain(`The character: ${look}`);
  expect(sad).toContain(KIND_FRAME.bust);
  // a face other than the calm one keeps the calm face out (the engine's negative prompt line)
  expect(sad.endsWith("\n(Avoid: neutral expression, expressionless, blank face)")).toBe(true);
  expect(calm).not.toContain("(Avoid:");
  // two faces differ only in their face words
  const strip = (s: string, e: keyof typeof EXPR_FACE) => s.split("\n")[0]!.replace(EXPR_FACE[e], "F").replace(EXPR_WORD[e], "W");
  expect(strip(calm, "neutral")).toBe(strip(sad, "sad"));
  expect(artPrompt({ look, kind: "full", expr: "sad" })).toContain(KIND_FRAME.full);
});

test("a wardrobe adds its clothes; underwear only for an adult", () => {
  const form = { art: { outfits: { swim: { note: "red one-piece" }, x1: { name: "Armour", note: "steel plates" } } } };
  expect(wearOf(form, "")).toBe("");
  expect(wearOf(form, "formal")).toBe(OUTFIT_LOOK.formal);
  expect(wearOf(form, "swim")).toBe(`${OUTFIT_LOOK.swim}; red one-piece`);
  expect(wearOf(form, "x1")).toBe("Armour: steel plates");
  expect(wearOf({ adult: false }, "underwear")).toBe("");
  expect(wearOf({ adult: true }, "underwear")).toBe(OUTFIT_LOOK.underwear);
  expect(artPrompt({ look: "Mavka.", kind: "portrait", expr: "smile", wear: "Armour: steel plates" })).toContain("Clothes: Armour: steel plates.");
});

test("a tags model gets the same tags for the whole set, then framing and face", () => {
  expect(lookForTags("Mavka", "a swimsuit")).toBe("Mavka. Clothes: a swimsuit.");
  const a = artTags({ lookTags: "1girl, green hair", kind: "full", expr: "laugh" });
  expect(a).toBe(`solo, ${EXPR_TAGS.laugh}, full body, standing, looking at viewer, simple background, white background, 1girl, green hair\n(Avoid: neutral expression, expressionless, blank face)`);
  expect(artTags({ lookTags: "1girl", kind: "portrait", expr: "neutral" })).not.toContain("(Avoid:");
});

test("a run starts with the empty faces of the set, or the one asked for", () => {
  const form = { picture: A, art: { bust: { neutral: B, smile: B } } };
  expect(firstChoice(form, "bust", "")).toEqual(ART_EXPRS.filter((e) => e !== "neutral" && e !== "smile"));
  // the avatar-portrait's calm face is the profile picture
  expect(firstChoice(form, "portrait", "")).not.toContain("neutral");
  expect(firstChoice(form, "full", "")).toEqual(ART_EXPRS);
  expect(firstChoice(form, "bust", "", "sad")).toEqual(["sad"]);
  const full = { picture: A, art: { bust: Object.fromEntries(ART_EXPRS.map((e) => [e, B])) } };
  expect(firstChoice(full, "bust", "")).toEqual(["neutral"]);
});

test("drawn pictures fold into the set one after another, in any wardrobe", () => {
  let cur: { picture?: string; art?: Parameters<typeof withArt>[0]["art"] } = { picture: A };
  for (const e of ["neutral", "smile", "sad"] as const) cur = { ...cur, ...withArt(cur, "full", e, B, "x1") };
  expect(Object.keys(cur.art?.outfits?.x1?.full ?? {})).toEqual(["neutral", "smile", "sad"]);
  expect(cur.picture).toBe(A);
});

test("the art card offers drawing for every type, not only the avatar-portrait", () => {
  const scene = fs.readFileSync("src/screens/profiles/scene.tsx", "utf8");
  expect(scene).not.toContain('artView === "portrait" && <button type="button" className="btn" onClick={onDraw}>');
  expect(scene).toContain("setDrawFor({ kind: artView, outfit })");
});
