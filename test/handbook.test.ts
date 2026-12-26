import { expect, test } from "bun:test";
import { check, touched } from "../scripts/handbook.mjs";

test("the developer handbook matches the code", () => {
  const { bad, anchors } = check();
  expect(bad).toEqual([]);
  expect(anchors).toBeGreaterThan(200);
});

test("a touched file names its pages", () => {
  expect(touched(["plugins/crossings/plugin.js"])).toEqual(["crossings.md"]);
  expect(touched(["src/no-such-file.ts"])).toEqual([]);
});
