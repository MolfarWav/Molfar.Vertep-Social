import { expect, test } from "bun:test";
import path from "node:path";
import { ART_EXPRS, artCount, artHave, artUrl, kindInUse, nextFree, normArt, exprFromName, kindFromName, planSorted, stageUrl, MOOD_HELP, withArt, withUse } from "../src/screens/profiles/art";
import { dayPart, onlinePercent } from "../src/screens/profiles/scene";

const profiles = await import(path.resolve(import.meta.dir, "../plugins/profiles/plugin.js"));
const A = "/v1/assets/a1";
const B = "/v1/assets/b2";
const C = "/v1/assets/c3";

test("the avatar-portrait's neutral picture is the profile picture", () => {
  const form = { picture: A, art: undefined };
  expect(artUrl(form, "portrait", "neutral")).toBe(A);
  expect(artUrl(form, "portrait", "smile")).toBe("");
  expect(withArt(form, "portrait", "neutral", B)).toEqual({ picture: B });
  expect(withArt(form, "portrait", "neutral", "")).toEqual({ picture: "" });
});

test("a picture is set and removed in its type and expression, and an empty art is no art", () => {
  const form = { picture: "", art: undefined };
  const set = withArt(form, "bust", "smile", B);
  expect(set.art).toEqual({ bust: { smile: B } });
  const back = withArt({ picture: "", art: set.art }, "bust", "smile", "");
  expect(back.art).toBeUndefined();
  expect(normArt({ bust: {}, portrait: { neutral: A } })).toBeUndefined();
});

test("the type in use falls back to the first type that has a picture, then to the portrait", () => {
  expect(kindInUse({ picture: "", art: undefined })).toBe("portrait");
  expect(kindInUse({ picture: "", art: { full: { neutral: C } } })).toBe("full");
  expect(kindInUse({ picture: A, art: { use: "full" } })).toBe("portrait"); // the chosen type has nothing yet
  expect(kindInUse({ picture: A, art: { use: "full", full: { neutral: C } } })).toBe("full");
});

test("the stage shows the wanted expression, else the neutral, else the first picture", () => {
  const form = { picture: "", art: { use: "bust" as const, bust: { smile: B, shy: C } } };
  expect(stageUrl(form, "smile")).toBe(B);
  expect(stageUrl(form, "sad")).toBe(B); // no neutral: the first picture of the set
  expect(stageUrl({ picture: A, art: undefined })).toBe(A);
  expect(stageUrl({ picture: "", art: undefined })).toBe("");
});

test("counting and the next free slot", () => {
  const form = { picture: A, art: { portrait: { smile: B } } };
  expect(artCount(form, "portrait")).toBe(2);
  expect(artHave(form, "portrait")).toEqual(["neutral", "smile"]);
  expect(nextFree(form, "portrait")).toBe("shy");
  expect(withUse(form, "full").art?.use).toBe("full");
});

test("the day parts and the online share", () => {
  expect([4, 5, 10, 11, 16, 17, 21, 22, 0].map(dayPart)).toEqual(["night", "morning", "morning", "day", "day", "evening", "evening", "night", "night"]);
  const row = (n: number) => Array.from({ length: 24 }, (_, i) => (i < n ? "online" : "off"));
  expect(onlinePercent([row(12), row(12)] as never)).toBe(50);
  expect(onlinePercent([] as never)).toBe(0);
});

test("the plugin keeps only engine asset urls, known types and known expressions", () => {
  const p = profiles.cleanProfile(
    {
      name: "A",
      art: {
        use: "full",
        bust: { smile: A, neutral: "https://x.test/a.png", bogus: B },
        portrait: { neutral: B, shy: C },
        full: { sad: "javascript:alert(1)" },
        extra: { smile: A },
      },
    },
    "a",
    1,
    null,
  );
  expect(p.art).toEqual({ use: "full", bust: { smile: A }, portrait: { shy: C } });
  expect(profiles.cleanProfile({ name: "A" }, "a", 1, null).art).toBeUndefined();
  expect(profiles.cleanProfile({ name: "A", art: { bust: {} } }, "a", 1, null).art).toBeUndefined();
});

test("file names say the expression and the type, Roleplay's labels included", () => {
  expect(exprFromName("Mavka_joy.png")).toEqual({ expr: "smile", own: false });
  expect(exprFromName("bust-smile.webp")).toEqual({ expr: "smile", own: true });
  expect(exprFromName("sadness.png")?.expr).toBe("sad");
  expect(exprFromName("IMG_2041.png")).toBeNull();
  expect(kindFromName("mavka_full_fear.png")).toBe("full");
  expect(kindFromName("avatar.png")).toBe("portrait");
  expect(kindFromName("joy.png")).toBeNull();
});

test("a sorted upload: the name first, then what the model saw, then the type in view; nothing is replaced", () => {
  const form = { picture: A, art: undefined };
  const plan = planSorted(
    form,
    ["joy.png", "smile.png", "a.png", "b.png", "neutral.png"],
    [{ view: "bust", mood: "laugh" }, { view: "bust", mood: "" }, { view: "full", mood: "sad" }, null, { view: "portrait", mood: "neutral" }],
    "bust",
  );
  // "smile" is the expression's own word, so it wins the slot over "joy"; the portrait's calm face is already the profile picture
  expect(plan).toEqual([null, { kind: "bust", expr: "smile" }, { kind: "full", expr: "sad" }, { kind: "bust", expr: "neutral" }, null]);
});

test("the plugin asks the model about the pictures and keeps only known words", () => {
  expect(profiles.LOOK_MOODS).toEqual(MOOD_HELP);
  const asked: any[] = [];
  const fs = { read: () => { throw new Error("no file"); }, exists: () => false, list: () => [] };
  const host = { fs, llm: { results: {} as Record<string, unknown>, request: (_key: string, req: unknown) => asked.push(req) } };
  const req = { path: "/profiles/look", method: "POST", body: { pictures: [{ data: "aGk=", mimeType: "image/jpeg" }] } };
  expect(profiles.handleRoute(req, host).__llmPending).toBe(true);
  expect(asked[0].images).toEqual([{ data: "aGk=", mimeType: "image/jpeg" }]);
  expect(asked[0].model).toBeUndefined(); // the engine then uses its model for pictures
  host.llm.results.look = { text: '{"pictures":[{"view":"Bust","mood":"joyful"}]}' };
  expect(profiles.handleRoute(req, host).json.items).toEqual([{ view: "bust", mood: "" }]);
  expect(profiles.handleRoute({ ...req, body: { pictures: [] } }, host).status).toBe(400);
});


test("replacing or removing the everyday avatar also drops a neutral kept in the art, which would hide the change", async () => {
  const { artUrl, withArt } = await import("../src/screens/profiles/art");
  const form = { picture: "/v1/assets/a", art: { portrait: { neutral: "/v1/assets/old", smile: "/v1/assets/s" } } };
  for (const url of ["/v1/assets/new", ""]) {
    const next = { ...form, ...withArt(form, "portrait", "neutral", url) };
    expect(artUrl(next, "portrait", "neutral")).toBe(url);
    expect(artUrl(next, "portrait", "smile")).toBe("/v1/assets/s");
  }
});
