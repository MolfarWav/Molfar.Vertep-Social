import { expect, test } from "bun:test";
import { exprFor, lineFor } from "../src/screens/messenger/scene-rules";
import type { LogItem } from "../src/mock/messenger";

test("the expression follows the mood emoji, else calm", () => {
  expect(exprFor("Привіт.")).toBe("neutral");
  expect(exprFor("Я так рада тебе бачити 😊")).toBe("smile");
  expect(exprFor("ой, ніяково 😳")).toBe("shy");
  expect(exprFor("Ну це вже занадто 😡")).toBe("angry");
  expect(exprFor("ха-ха 😂")).toBe("laugh");
  expect(exprFor("о, справді? 😮")).toBe("surprised");
  expect(exprFor("мені сумно 😢")).toBe("sad");
  expect(exprFor("Добраніч 😴")).toBe("sleepy");
  expect(exprFor("гарного дня 🙂")).toBe("smile");
  expect(exprFor("😡 але потім 🙂")).toBe("angry");
});

const msg = (who: string, text: string, time = "10:00"): LogItem => ({ kind: "msg", who, time, text });

test("the line is the character's newest message; answered once the user wrote after it", () => {
  expect(lineFor([], "mavka")).toBeNull();
  expect(lineFor([msg("me", "hi")], "mavka")).toBeNull();
  const items = [msg("mavka", "one"), msg("me", "hello"), msg("mavka", "two", "10:05")];
  expect(lineFor(items, "mavka")).toEqual({ text: "two", time: "10:05", answered: false });
  expect(lineFor([...items, msg("me", "and")], "mavka")?.answered).toBe(true);
  expect(lineFor([{ kind: "break", at: 1 }, msg("mavka", "x")], "mavka")?.text).toBe("x");
});

const messenger = await import(new URL("../plugins/messenger/plugin.js", import.meta.url).href);

test("the messenger passes on only engine asset urls of known kinds and expressions", () => {
  const art = messenger.artOf({ art: { use: "full", bust: { smile: "/v1/assets/a1", sad: "https://x.test/a.png", bogus: "/v1/assets/b2" }, portrait: { shy: "/v1/assets/c3" }, full: { neutral: "javascript:1" }, extra: { smile: "/v1/assets/d4" } } });
  expect(art).toEqual({ use: "full", bust: { smile: "/v1/assets/a1" }, portrait: { shy: "/v1/assets/c3" } });
  expect(messenger.artOf({})).toBeUndefined();
  expect(messenger.artOf({ art: { bust: {} } })).toBeUndefined();
});

import { roomStage } from "../src/screens/messenger/scene-rules";

const mem = (id: string) => ({ id, name: id });
const rm = (id: string, by: string, mine = false) => ({ id, by, text: id, mine });

test("a room's stage holds the member who spoke last; the others are the cast", () => {
  const members = [mem("a"), mem("b"), mem("c")];
  expect(roomStage([], members)).toEqual({ speaker: mem("a"), others: [mem("b"), mem("c")], line: null });
  const msgs = [rm("1", "a"), rm("2", "me", true), rm("3", "b"), rm("4", "me", true)];
  const s = roomStage(msgs, members);
  expect(s.speaker).toEqual(mem("b"));
  expect(s.line).toEqual({ text: "3", answered: true });
  expect(s.others.map((m) => m.id)).toEqual(["a", "c"]);
  expect(roomStage([rm("1", "a"), rm("2", "b")], members).line).toEqual({ text: "2", answered: false });
});

test("a picked member takes the stage with their own last line; a stranger id is ignored", () => {
  const members = [mem("a"), mem("b")];
  const msgs = [rm("1", "a"), rm("2", "b")];
  expect(roomStage(msgs, members, "a").speaker).toEqual(mem("a"));
  expect(roomStage(msgs, members, "a").line?.text).toBe("1");
  expect(roomStage(msgs, members, "zzz").speaker).toEqual(mem("b"));
  expect(roomStage(msgs, members, "b").line?.answered).toBe(false);
  const quiet = roomStage([rm("1", "a")], members, "b");
  expect(quiet.speaker).toEqual(mem("b"));
  expect(quiet.line).toBeNull();
  expect(roomStage([], [] as { id: string }[])).toEqual({ speaker: null, others: [], line: null });
});

const clubsPlugin = await import(new URL("../plugins/clubs/plugin.js", import.meta.url).href);

test("the clubs plugin's artOf is the messenger's artOf", () => {
  const raw = { art: { use: "full", bust: { smile: "/v1/assets/a1", sad: "https://x.test/a.png" }, portrait: { shy: "/v1/assets/c3" }, full: { neutral: "javascript:1" } } };
  expect(clubsPlugin.artOf(raw)).toEqual(messenger.artOf(raw));
  expect(clubsPlugin.artOf({})).toBeUndefined();
});
