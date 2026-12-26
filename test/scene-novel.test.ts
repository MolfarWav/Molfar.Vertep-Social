// A scene that plays like a visual novel: every line is read in turn, the people want something, nothing repeats, and the town is around them.
import { expect, test } from "bun:test";
import path from "node:path";
import { stepStage, turnSteps } from "../src/screens/city/scene-rules";
import type { SceneEntry, ScenePerson } from "../src/screens/city/scene-api";
import { NOW, town } from "./presets-scene-cases";

const root = path.resolve(import.meta.dir, "..");
const presets = await import(path.join(root, "plugins/presets/plugin.js"));
const scenes = await import(path.join(root, "plugins/scenes/plugin.js"));

const people: ScenePerson[] = [
  { id: "a", name: "Anna", hue: 10, picture: "" },
  { id: "b", name: "Boris", hue: 20, picture: "" },
];
const e = (id: string, by: string, say = ""): SceneEntry => ({ id, by, name: by, hue: 0, picture: "", at: 1, ...(say ? { say } : { do: "x" }), mine: by === "me" });

test("every line of a turn is a step, with the one who says it on the stage", () => {
  const log = [e("0", "narrator"), e("1", "a", "Hi"), e("2", "me", "Your name?"), e("3", "narrator"), e("4", "a", "Anna."), e("5", "b", "Boris."), e("6", "a", "Sit.")];
  expect(turnSteps(log, false).map((x) => x.id)).toEqual(["4", "5", "6"]);
  const steps = turnSteps(log, true);
  expect(steps.map((x) => x.id)).toEqual(["3", "4", "5", "6"]);
  const seen = steps.map((_, i) => stepStage(log, people, "", steps, i)).map((s) => [s.speaker?.id, s.line?.say]);
  // the narration keeps the figure of whoever speaks after it
  expect(seen).toEqual([["a", "Anna."], ["a", "Anna."], ["b", "Boris."], ["a", "Sit."]]);
  // a pressed person shows their newest line
  expect(stepStage(log, people, "b", steps, 0).line?.say).toBe("Boris.");
});

test("the turn before stays while the user's words have no answer; the opening is one step and the premise none", () => {
  const log = [e("0", "narrator"), e("1", "a", "Hi")];
  expect(turnSteps(log, true).map((x) => x.id)).toEqual(["1"]);
  const asked = [...log, e("2", "me", "Hello")];
  const steps = turnSteps(asked, true);
  expect(steps.map((x) => x.id)).toEqual(["1"]);
  expect(stepStage(asked, people, "", steps, 0).line?.answered).toBe(true);
  expect(turnSteps([], true)).toEqual([]);
});

const open = () => Array.from({ length: 8 }, () => Array(7).fill(1));
const shut = () => Array.from({ length: 8 }, () => Array(7).fill(0));
const BAND = scenes.bandNow ? scenes.bandNow(NOW, -120).id : "";

/** The case town with the Narrator active, an open pub, a shut bank, a flat, and Clara at the cafe now. */
function ready(extra: Record<string, unknown> = {}) {
  const f = town();
  const put = (p: string, v: unknown) => f.write(p, JSON.stringify(v));
  presets.onTick({}, { fs: f });
  put("city/places.json", {
    districts: [{ id: "old", name: "Old quarter", text: "Narrow lanes." }, { id: "new", name: "New quarter" }, { id: "apt", name: "Flat", kind: "apartment", owner: "u:p1" }],
    places: [
      { id: "cafe", name: "The cafe", text: "Coffee and a window table.", district: "old", open: open() },
      { id: "tower", name: "The tower", district: "new", open: open() },
      { id: "pub", name: "The pub", district: "old", open: open() },
      { id: "bank", name: "The bank", district: "old", open: shut() },
      { id: "room", name: "Kitchen", district: "apt", open: open() },
    ],
  });
  put("city/now.json", { id: BAND, at: NOW, where: { clara: "cafe", boris: "pub", anna: "cafe" } });
  put("meetings.json", { items: [{ id: "m", a: "boris", b: "clara", place: "cafe", name: "The cafe", slot: NOW - 20 * 3600000, state: "held", sum: "Boris spilled soup on Clara's map." }] });
  put("forum/topics/t1.json", { id: "t1", title: "Who took the bridge lantern?", createdAt: NOW - 3600000, lastAt: NOW - 1000, posts: [{ id: "p" }] });
  put("forum/topics/t2.json", { id: "t2", title: "Gone topic", createdAt: NOW - 3600000, lastAt: NOW - 500, posts: [{ id: "p", removed: true }] });
  const scene = {
    id: "sc-new", place: { id: "cafe", name: "The cafe" }, participants: ["anna"], persona: "p1", state: "active", started: NOW,
    scenario: { premise: "Rain.", goals: { anna: "wants company" }, question: "Will Anna ask Ann to stay?", beats: [], end: "" },
    log: [{ id: "n", by: "narrator", at: NOW, do: "Rain." }], note: { text: "", upto: 0 }, outcome: null, pending: 0, failedAt: 0, suggestEnd: false, ...extra,
  };
  put("scenes/sc-new.json", scene);
  return { fs: f, scene };
}
const ask = (f: any, scene: any) => scenes.turnRequest(f, scenes.readSettings(f), scene, NOW);
const all = (r: any) => r.systemPrompt + "\n" + r.messages[0].content;
const answer = (o: unknown) => ({ text: JSON.stringify(o) });

test("the town reaches the scene: who is here, what was seen here, the forum, where to go", () => {
  const { fs: f, scene } = ready();
  const text = all(ask(f, scene));
  for (const need of ["The town around them now", "Tuesday", "Quarter: Old quarter (Narrow lanes.)", "Also at this place, not in the conversation: Clara", "Boris spilled soup on Clara's map", "Who took the bridge lantern?", "pub = The pub", "Will Anna ask Ann to stay?"]) expect([need, text.includes(need)]).toEqual([need, true]);
  for (const no of ["Gone topic", "bank = ", "room = ", "cafe = "]) expect([no, text.includes(no)]).toEqual([no, false]);
  // the same quarter comes first
  expect(text.indexOf("pub = ")).toBeLessThan(text.indexOf("tower = "));
  // a stale file of the town says nothing about who is here
  f.write("city/now.json", JSON.stringify({ id: "2020-01-01#1", where: { clara: "cafe" } }));
  expect(all(ask(f, scene))).not.toContain("Also at this place");
  // Classic and an explicit scene are left alone
  expect(all(ask(f, { ...scene, vibe: "explicit" }))).not.toContain("The town around them now");
  presets.handleRoute({ method: "POST", path: "/presets/active", body: { kind: "scene", id: "classic-scenes" } }, { fs: f });
  for (const no of ["The town around them now", "\"go\"", "open question"]) expect(all(ask(f, scene))).not.toContain(no);
});

test("a turn may take the scene to an open place of the town, and to no other", () => {
  const { fs: f, scene } = ready();
  const lines = [{ who: "Anna", say: "Come." }];
  // the bands differ between the clock of the test and the clock of the case: both have the same open grid
  scenes.fileTurn(f, scene.id, answer({ lines, go: "bank" }), NOW + 10);
  expect(scenes.readScene(f, scene.id).at).toBeUndefined();
  scenes.fileTurn(f, scene.id, answer({ lines, go: "pub" }), NOW + 20);
  const s = scenes.readScene(f, scene.id);
  expect([s.place.id, s.at]).toEqual(["cafe", { id: "pub", name: "The pub" }]);
  const text = all(ask(f, s));
  expect(text).toContain("Place: The pub");
  expect(text).toContain("Also at this place, not in the conversation: Boris");
  expect(scenes.handleRoute({ method: "GET", path: "/scenes/scene", query: { id: s.id } }, { fs: f }).json.scene.at.id).toBe("pub");
});

test("goals and lines keyed by a name are kept, and a goal is never missing", () => {
  const setup = (goals: unknown) => {
    const { fs: f, scene } = ready({ state: "setup", log: [] });
    const r = scenes.fileScenario(f, scene.id, answer({ premise: "Rain.", opening: { who: "Anna", say: "Sit?" }, goals, question: "Who gives way?", beats: [], end: "" }), NOW + 5);
    return [r.scene.scenario.goals.anna, scenes.readScene(f, scene.id).scenario.question];
  };
  expect(setup({ anna: "a" })).toEqual(["a", "Who gives way?"]);
  expect(setup({ Anna: "b" })[0]).toBe("b");
  expect(setup("c")[0]).toBe("c");
  expect(setup({})[0]).toContain("a quiet spring");
  // a passer-by given a line is nobody of the scene
  const { fs: f, scene } = ready();
  const out = scenes.fileTurn(f, scene.id, answer({ lines: [{ who: "Clara", say: "Boo" }, { who: "Anna", say: "Hm." }] }), NOW + 10);
  expect(out.scene.log.slice(1).map((x: any) => [x.by, x.say])).toEqual([["anna", "Hm."]]);
});

test("a new scene goes on from their history: how they stand, the chat's last lines, the last scene, the promise to use it", () => {
  const { fs: f, scene } = ready({ state: "setup", log: [] });
  const old = JSON.parse(f.read("scenes/sc-old.json"));
  old.outcome.mood = { anna: "a little hurt" };
  old.scenario.question = "Will she show him the map?";
  f.write("scenes/sc-old.json", JSON.stringify(old));
  const chat = JSON.parse(f.read("chats/anna.p1.json"));
  chat.summary.upto = NOW - 5000;
  chat.messages = [{ id: "1", who: "me", at: NOW - 9000, text: "folded away" }, { id: "2", who: "me", at: NOW - 900, text: "I found your scarf" }, { id: "3", who: "them", at: NOW - 800, text: "Keep it till Friday" }];
  f.write("chats/anna.p1.json", JSON.stringify(chat));
  const script = (s: any) => all(scenes.scenarioRequest(f, scenes.readSettings(f), s, NOW));
  const text = script(scene);
  for (const need of ["You are friends", "They spoke about the harbour", "Ann: \"I found your scarf\"", "Anna: \"Keep it till Friday\"", "spoke of maps", "left feeling: a little hurt", "its open question was: Will she show him the map?", "goes on from what is between these people"]) expect([need, text.includes(need)]).toEqual([need, true]);
  expect(text).not.toContain("folded away");
  // with others listening the private chat stays private
  expect(script({ ...scene, participants: ["anna", "boris"] })).not.toContain("I found your scarf");
});

test("the model is told what is used up: faces, gestures, descriptions, a character who only answers", () => {
  const log: any[] = [{ id: "n", by: "narrator", at: 1, do: "Rain." }];
  const nameOf = () => "Anna";
  const turn = (i: number, say: string, mood: string) => log.push({ id: "m" + i, by: "me", at: 1, say: "?" }, { id: "n" + i, by: "narrator", at: 1, do: "A lamp flickers " + i }, { id: "a" + i, by: "anna", at: 1, say, do: "looks down " + i, mood }, { id: "b" + i, by: "anna", at: 1, say, do: "", mood: "shy" });
  expect(scenes.freshNote({ log, participants: ["anna"] }, nameOf)).toBe("");
  for (let i = 0; i < 3; i++) turn(i, "I see.", "sad");
  const note = scenes.freshNote({ log, participants: ["anna"] }, nameOf);
  for (const need of ["only sad and shy", "looks down 2", "only been answering", "A lamp flickers 2"]) expect([need, note.includes(need)]).toEqual([need, true]);
  turn(3, "And you?", "smirk");
  const later = scenes.freshNote({ log, participants: ["anna"] }, nameOf);
  expect(later).not.toContain("only been answering");
  expect(later).not.toContain("face has been only");
});

test("what a bystander saw stays with the place, never from a home or an explicit scene", () => {
  const end = (extra: Record<string, unknown>) => {
    const { fs: f, scene } = ready(extra);
    scenes.fileEnd(f, scene.id, answer({ summary: "They spoke.", facts: [], mood: { Anna: "warm" }, feel: { Anna: 1 }, trace: "Two women shared an umbrella." }), NOW + 100);
    return { f, scene, o: scenes.readScene(f, scene.id).outcome };
  };
  const { f, scene, o } = end({});
  expect([o.trace, o.mood.anna, o.feel.anna]).toEqual(["Two women shared an umbrella.", "warm", 1]);
  expect(all(scenes.turnRequest(f, scenes.readSettings(f), { ...scene, id: "sc-next" }, NOW + 200))).toContain("Two women shared an umbrella");
  expect(end({ vibe: "explicit" }).o.trace).toBeUndefined();
  expect(end({ place: { id: "home:me", name: "Home" } }).o.trace).toBeUndefined();
});

test("the same words sent again after a failure are one turn; the opening is in the language of the app", () => {
  const { fs: f, scene } = ready({ failedAt: NOW, log: [{ id: "n", by: "narrator", at: NOW, do: "Rain." }, { id: "u", by: "me", at: NOW, say: "Hi" }] });
  const sent: any[] = [];
  const host = { fs: f, llm: { request: (_: string, r: any) => sent.push(r) } };
  scenes.handleRoute({ method: "POST", path: "/scenes/turn", body: { id: scene.id, say: "Hi" } }, host);
  expect(scenes.readScene(f, scene.id).log.length).toBe(2);
  f.remove("scenes/sc-new.json");
  const start = (body: object) => scenes.handleRoute({ method: "POST", path: "/scenes/start", body: { place: "cafe", participants: ["anna"], ...body } }, host);
  start({ lang: "uk" });
  expect(all(sent.at(-1))).toContain("write every text of this set-up in Ukrainian");
  expect(all(sent.at(-1))).toContain("\"question\"");
});
