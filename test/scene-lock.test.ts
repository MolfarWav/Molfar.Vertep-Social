// While a City scene goes, the shell keeps Profiles and the Journal shut; the Phone's apps and the rest open over the scene.
import { expect, test } from "bun:test";
import { sceneAllows, TABS } from "../src/shell/nav";

test("a scene shuts only Profiles and the Journal", () => {
  expect(TABS.filter((x) => !sceneAllows(x))).toEqual(["profiles", "journal"]);
});
