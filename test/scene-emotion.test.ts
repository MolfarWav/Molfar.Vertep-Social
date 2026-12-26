// The accents of a scene's text (docs/PRESETS.md, section 8.4): the page's parser and the plugin's cleaning keep to the same eight tags.
import { expect, test } from "bun:test";
import path from "node:path";
import { EMOTION_TAGS, parseEmotion, stripEmotion } from "../src/screens/city/emotion";

const root = path.resolve(import.meta.dir, "..");
const scenes = await import(path.join(root, "plugins/scenes/plugin.js"));

test("the page and the plugin keep the same list of tags", () => {
  expect([...EMOTION_TAGS]).toEqual(scenes.EMOTION_TAGS);
});

test("the parser makes nodes of the eight tags only and never loses words", () => {
  expect(parseEmotion("a <whisper>b <heavy>c</heavy></whisper> d")).toEqual(["a ", { tag: "whisper", children: ["b ", { tag: "heavy", children: ["c"] }] }, " d"]);
  // a tag nobody listed is dropped with its attributes, its words stay
  expect(parseEmotion('<img src=x onerror=alert(1)><script>boom()</script><b style="x">ok</b>')).toEqual(["boom()", "ok"]);
  expect(stripEmotion("<ECHO>again</Echo>")).toBe("again");
  // left open, closed without a pair, crossed
  expect(parseEmotion("<shake>open")).toEqual(["open"]);
  expect(parseEmotion("shut</shake> here")).toEqual(["shut", " here"]);
  expect(parseEmotion("<bite>a <echo>b</bite> c")).toEqual([{ tag: "bite", children: ["a ", "b"] }, " c"]);
  expect(stripEmotion("a < b and <3")).toBe("a < b and <3");
});

test("the plugin keeps pairs, drops everything else and never tears a tag", () => {
  expect(scenes.emoClean("<whisper>hush</whisper> <b>loud</b>", 400)).toBe("<whisper>hush</whisper> loud");
  expect(scenes.emoClean("<shake>open", 400)).toBe("open");
  expect(scenes.emoClean("shut</shake>", 400)).toBe("shut");
  expect(scenes.emoClean("<bite></bite>", 400)).toBe("");
  const cut = scenes.emoClean("<heavy>" + "word ".repeat(100) + "</heavy>", 40);
  expect(cut.length).toBeLessThan(90);
  expect(cut).not.toMatch(/<(?!\/?heavy>)/);
  expect(scenes.stripEmotion("<steady>a</steady> <i>b</i>")).toBe("a <i>b</i>");
});
