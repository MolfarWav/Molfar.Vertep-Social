// A silent turn (the user is there and says nothing) and a watched scene (the user is not in it), with its what-if, which nobody remembers.
import { expect, test } from "bun:test";
import path from "node:path";
import { NOW, town } from "./presets-scene-cases";

const root = path.resolve(import.meta.dir, "..");
const load = (n: string) => import(path.join(root, `plugins/${n}/plugin.js`));
const [presets, scenes, life, messenger, goals, growth, profiles] = await Promise.all(["presets", "scenes", "life", "messenger", "goals", "growth", "profiles"].map(load));

const SCRIPT = { premise: "Anna and Boris argue over the last table.", opening: { who: "anna", say: "It is mine." }, goals: { anna: "the table", boris: "the table" }, beats: ["The table is taken"], end: "They share it.", question: "Who gives way?" };
const TURN = { lines: [{ who: "boris", say: "I was first." }, { who: "anna", say: "You were not." }] };
const SUM = { summary: "Anna and Boris shared a table after an argument.", facts: ["Boris owes Anna a coffee"], mood: { anna: "amused by Boris" }, feel: { anna: 2 }, trace: "Two people argued over a table." };

function play() {
  const f = town();
  presets.onTick({}, { fs: f });
  const sent: any[] = [];
  const route = (p: string, body: unknown, stash?: unknown, scene?: unknown) =>
    scenes.handleRoute({ method: "POST", path: "/scenes/" + p, body, stash }, { fs: f, llm: { request: (_k: string, r: any) => sent.push(r), results: { scene } } });
  const ask = (p: string, body: any, answer: unknown) => {
    const first = route(p, body);
    return first.__llmPending ? { status: 200, ...route(p, body, first.stash, { text: typeof answer === "string" ? answer : JSON.stringify(answer) }) } : first;
  };
  const start = (o: object = {}) => ask("start", { place: "cafe", participants: ["anna", "boris"], ...o }, SCRIPT);
  const prompt = () => sent.at(-1).systemPrompt + "\n" + sent.at(-1).messages[0].content;
  const list = (dir: string): string[] => { try { return f.list(dir); } catch { return []; } };
  return { f, sent, ask, start, prompt, list };
}

test("a silent turn: the user is there, hears it and has nothing to write; a failed one is asked again as silent", () => {
  const w = play();
  const id = w.start().json.scene.id;
  const s = w.ask("turn", { id, hush: true }, { ...TURN, end: true, go: "tower" }).json.scene;
  expect([s.hush, s.away, s.turns, s.suggestEnd, s.at]).toEqual([true, false, 0, false, undefined]);
  expect(s.log.slice(2).every((e: any) => e.hush && !e.off)).toBe(true);
  expect(w.prompt()).toContain("Ann is here, sees and hears everything, and says nothing this turn");
  expect(w.prompt()).toContain("Ann is here and stays silent");
  for (const no of ["stepped away", "leave Ann something to answer", "\"go\""]) expect([no, w.prompt().includes(no)]).toEqual([no, false]);
  // the next prompt says once that nothing was said, and nothing in it is unheard
  const bad = w.ask("turn", { id, hush: true }, "rambling").json;
  expect([bad.ok, bad.scene.failed, bad.scene.hush]).toEqual([false, true, true]);
  expect(w.prompt().split("(Ann says nothing and listens.)")).toHaveLength(2);
  const again = w.ask("turn", { id }, TURN).json.scene;
  expect([again.hush, again.log.length]).toEqual([true, 6]);
  const spoke = w.ask("turn", { id, say: "Enough." }, TURN).json.scene;
  expect(spoke.hush).toBeUndefined();
  expect(w.prompt()).not.toContain("did not hear");
  // one character may be left to go on alone; one who is away cannot be silent
  const one = play();
  const solo = one.start({ participants: ["anna"] }).json.scene.id;
  expect(one.ask("turn", { id: solo, hush: true }, { lines: [{ who: "anna", say: "Quiet today." }] }).status).toBe(200);
  expect(one.prompt()).toContain("The character goes on alone");
  w.ask("turn", { id, away: true }, TURN);
  expect(w.ask("turn", { id, hush: true }, TURN).status).toBe(400);
});

test("a watched scene: nothing about the user in the prompts, a wish for one turn, six lines, an end the model may suggest", () => {
  const w = play();
  expect(w.start({ participants: ["anna"], watch: true }).status).toBe(400);
  const s = w.start({ watch: true }).json.scene;
  expect([s.watch, s.away, !!s.log[1].off]).toEqual([true, true, true]);
  expect(w.prompt()).toContain("Ann, the user, is not in this scene");
  for (const no of ["About Ann", "told them", "by name", "have not met Ann", "What they remember from chatting", "A scene they played"]) expect([no, w.prompt().includes(no)]).toEqual([no, false]);
  const long = { lines: Array.from({ length: 8 }, (_, i) => ({ who: i % 2 ? "anna" : "boris", say: "Line " + i })), end: true };
  const next = w.ask("turn", { id: s.id, away: true, say: "ignored", hint: "The <b>lights</b> go out" }, long).json.scene;
  expect([next.turns, next.suggestEnd, next.log.length]).toEqual([0, true, 8]);
  expect(w.prompt()).toContain("<wish>The lights go out</wish>");
  expect(w.prompt()).toContain("Three to six lines");
  expect(w.prompt()).not.toContain("was away)");
  w.ask("turn", { id: s.id, away: true }, "rambling");
  expect(w.prompt()).not.toContain("<wish>");
  // a wish survives a failure and is asked for again
  w.ask("turn", { id: s.id, away: true, hint: "Rain" }, "rambling");
  w.ask("turn", { id: s.id }, TURN);
  expect(w.prompt()).toContain("<wish>Rain</wish>");
  expect(w.ask("turn", { id: s.id, hush: true }, TURN).status).toBe(400);
});

test("a watched scene is remembered by those who were in it, as something the user does not know; it is nobody's company", () => {
  const w = play();
  w.f.remove("scenes/sc-old.json");
  const id = w.start({ watch: true }).json.scene.id;
  w.ask("turn", { id, away: true }, TURN);
  const end = w.ask("end", { id }, SUM).json.scene;
  expect(end.outcome.summary).toContain("shared a table");
  expect(w.prompt()).toContain("Ann, the user, was not there");
  for (const no of ["\"feel\"", "\"promises\""]) expect([no, w.prompt().includes(no)]).toEqual([no, false]);
  const file = JSON.parse(w.f.read("scenes/" + id + ".json"));
  expect([file.persona, file.watch]).toEqual(["", true]);
  const anna = JSON.parse(w.f.read("profiles/anna.json"));
  const mem = messenger.sceneMemory(w.f, anna, "p1", Date.now());
  expect(mem.met).toBe(false);
  expect(mem.text).toContain("while Ann was not there");
  expect(mem.text).toContain("with Boris: Anna and Boris shared a table");
  expect(mem.text).not.toContain("have been through scenes together");
  const ev = life.sceneEvents("anna", file, null, (x: string) => x, 0);
  expect(ev.length).toBeGreaterThan(0);
  expect(ev.every((e: any) => e.key === "c:boris")).toBe(true);
  // the next scene of the two with the user knows it, and that the user does not
  w.start();
  expect(w.prompt()).toContain("A time they spent with Boris");
  expect(w.prompt()).toContain("Ann was not there and does not know of it");
  expect(w.prompt()).not.toContain("A scene they played with Ann");
});

test("stepping in: the first words make it a scene of the user's", () => {
  const w = play();
  const id = w.start({ watch: true }).json.scene.id;
  const s = w.ask("turn", { id, say: "Is there room for one more?" }, TURN).json.scene;
  expect([s.watch, s.away, s.turns]).toEqual([undefined, false, 1]);
  expect(w.prompt()).toContain("Ann has just come in");
  expect(w.prompt()).toContain("(while Ann was away): \"It is mine.\"");
  w.ask("turn", { id, say: "Thanks." }, TURN);
  expect(w.prompt()).not.toContain("just come in");
  w.ask("end", { id }, SUM);
  const file = JSON.parse(w.f.read("scenes/" + id + ".json"));
  expect([file.persona, file.watch]).toEqual(["p1", undefined]);
});

test("a what-if lies where no other plugin looks, has no summary, and goes with Start over", () => {
  const w = play();
  w.f.remove("scenes/sc-old.json");
  const s = w.start({ watch: true, whatif: true, script: "Boris is a famous singer." }).json.scene;
  expect([s.whatif, s.id.startsWith("wi-")]).toEqual([true, true]);
  expect(w.prompt()).toContain("This is a what-if the user imagines");
  w.ask("turn", { id: s.id, away: true }, TURN);
  expect(w.prompt()).toContain("This is a what-if the user imagines");
  expect(w.list("scenes")).toEqual([]);
  expect(w.list("whatif")).toEqual([s.id + ".json"]);
  expect(w.ask("end", { id: s.id }, SUM).status).toBe(400);
  const listed = scenes.handleRoute({ method: "GET", path: "/scenes", query: { place: "cafe" } }, { fs: w.f }).json.scenes;
  expect(listed.map((x: any) => [x.id, x.whatif])).toEqual([[s.id, true]]);
  expect(profiles.RESET_PARTS.chats).toContain("whatif");
  scenes.handleRoute({ method: "POST", path: "/scenes/remove", body: { id: s.id } }, { fs: w.f });
  expect(w.list("whatif")).toEqual([]);
  // an ordinary scene is never a what-if
  expect(w.start({ whatif: true }).json.scene.whatif).toBeUndefined();
});

test("Growth names only the ones who were there, and Goals do not count a watched scene as the user's help", () => {
  const src = (n: string) => Bun.file(path.join(root, `plugins/${n}/plugin.js`)).text();
  return Promise.all([src("growth"), src("goals")]).then(([a, b]) => {
    expect(a).toContain("s.watch === true ? \"\" : persona(s.persona)");
    expect(b).toContain("s.watch === true || s.state !== \"ended\"");
    expect([typeof growth.onTick, typeof goals.onTick]).toEqual(["function", "function"]);
  });
});
