// The rules of a scene on the City screen: the stage, the retry, the cast of a new scene.
import { expect, test } from "bun:test";
import { canRetry, canSay, defaultCast, premiseOf, sceneStage, toggleCast } from "../src/screens/city/scene-rules";
import type { SceneEntry, ScenePerson } from "../src/screens/city/scene-api";

const people: ScenePerson[] = [
  { id: "a", name: "Anna", hue: 10, picture: "" },
  { id: "b", name: "Boris", hue: 20, picture: "" },
  { id: "c", name: "Clara", hue: 30, picture: "" },
];
const e = (id: string, by: string, say = "", doing = ""): SceneEntry => ({ id, by, name: by, hue: 0, picture: "", at: 1, ...(say ? { say } : {}), ...(doing ? { do: doing } : {}), mine: by === "me" });

test("the stage shows whoever spoke last, the others stand by, the user's answer marks the line as answered", () => {
  const log = [e("1", "narrator", "", "A rainy noon."), e("2", "a", "Hello"), e("3", "b", "Hi there"), e("4", "me", "Hi")];
  const s = sceneStage(log, people, "");
  expect(s.speaker?.id).toBe("b");
  expect(s.line?.say).toBe("Hi there");
  expect(s.line?.answered).toBe(true);
  expect(s.others.map((p) => p.id)).toEqual(["a", "c"]);
});

test("a pressed person takes the stage with their own newest line; one who has not spoken has none", () => {
  const log = [e("1", "a", "Hello"), e("2", "b", "Hi"), e("3", "a", "Again")];
  expect(sceneStage(log, people, "b").line?.say).toBe("Hi");
  expect(sceneStage(log, people, "b").line?.answered).toBe(false);
  expect(sceneStage(log, people, "c").line).toBeNull();
  expect(sceneStage(log, people, "ghost").speaker?.id).toBe("a");
});

test("with nothing said the first person stands on the stage; with nobody there is no stage", () => {
  expect(sceneStage([e("1", "narrator", "", "x")], people, "").speaker?.id).toBe("a");
  expect(sceneStage([], [], "").speaker).toBeNull();
});

test("the premise is the stored one, else the narrator's first entry", () => {
  expect(premiseOf([], "Given")).toBe("Given");
  expect(premiseOf([e("1", "narrator", "", "From the log")], "")).toBe("From the log");
  expect(premiseOf([], "")).toBe("");
});

test("the user may speak only in an active scene that is not being written; a retry needs a failed turn that ended on the user's line", () => {
  const log = [e("1", "a", "Hello"), e("2", "me", "Hi")];
  expect(canSay({ state: "active", pending: false, log })).toBe(true);
  expect(canSay({ state: "active", pending: true, log })).toBe(false);
  expect(canSay({ state: "ended", pending: false, log })).toBe(false);
  expect(canRetry({ state: "active", pending: false, failed: true, log })).toBe(true);
  expect(canRetry({ state: "active", pending: false, failed: true, log: [...log, e("3", "a", "Hey")] })).toBe(false);
  expect(canRetry({ state: "active", pending: false, failed: false, log })).toBe(false);
});

test("a new scene starts with the people present, at most four, and a person can be taken out or put back", () => {
  const five = ["1", "2", "3", "4", "5"].map((id) => ({ id }));
  expect(defaultCast(five)).toEqual(["1", "2", "3", "4"]);
  expect(toggleCast(["1", "2"], "2")).toEqual(["1"]);
  expect(toggleCast(["1", "2"], "3")).toEqual(["1", "2", "3"]);
  expect(toggleCast(["1", "2", "3", "4"], "5")).toEqual(["1", "2", "3", "4"]);
});
