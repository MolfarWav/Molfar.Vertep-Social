// The Walk in dialog's pure rule: what goes to the plugin (a premise of the user's own replaces the wish; both are trimmed and cut).
import { expect, test } from "bun:test";
import { SCRIPT_MAX, WISH_MAX, walkInBody } from "../src/screens/city/walk-in";

test("the script is written for the user unless they write their own; a wish only rides with a written script", () => {
  expect(walkInBody({ mode: "write", wish: "  a rainy evening ", script: "ignored" })).toEqual({ wish: "a rainy evening", script: "" });
  expect(walkInBody({ mode: "own", wish: "ignored", script: "  We wait out a storm.  " })).toEqual({ wish: "", script: "We wait out a storm." });
  expect(walkInBody({ mode: "write", wish: "", script: "" })).toEqual({ wish: "", script: "" });
  expect(walkInBody({ mode: "write", wish: "w".repeat(WISH_MAX + 50), script: "" }).wish.length).toBe(WISH_MAX);
  expect(walkInBody({ mode: "own", wish: "", script: "s".repeat(SCRIPT_MAX + 50) }).script.length).toBe(SCRIPT_MAX);
});
