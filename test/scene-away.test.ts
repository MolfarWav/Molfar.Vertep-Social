// The user steps away from a scene: the characters talk among themselves, one turn per press, and the user's persona did not hear it.
import { expect, test } from "bun:test";
import path from "node:path";
import { canRetry, canStepAway, narrOf, played, turnSteps } from "../src/screens/city/scene-rules";
import type { SceneEntry } from "../src/screens/city/scene-api";
import { NOW, town } from "./presets-scene-cases";

const root = path.resolve(import.meta.dir, "..");
const presets = await import(path.join(root, "plugins/presets/plugin.js"));
const scenes = await import(path.join(root, "plugins/scenes/plugin.js"));
const life = await import(path.join(root, "plugins/life/plugin.js"));

const ID = "sc-new";
function ready(participants = ["anna", "boris"]) {
  const f = town();
  presets.onTick({}, { fs: f });
  f.write("scenes/" + ID + ".json", JSON.stringify({
    id: ID, place: { id: "cafe", name: "The cafe" }, participants, persona: "p1", state: "active", started: NOW,
    scenario: { premise: "Rain.", goals: {}, beats: [], end: "" }, log: [{ id: "n", by: "narrator", at: NOW, do: "Rain." }],
    note: { text: "", upto: 0 }, outcome: null, pending: 0, failedAt: 0, suggestEnd: false,
  }));
  const sent: any[] = [];
  const route = (body: unknown, stash?: unknown, scene?: unknown) =>
    scenes.handleRoute({ method: "POST", path: "/scenes/turn", body, stash }, { fs: f, llm: { request: (_k: string, r: any) => sent.push(r), results: { scene } } });
  const turn = (body: any, answer: unknown) => {
    const first = route({ id: ID, ...body });
    return first.__llmPending ? route({ id: ID }, first.stash, answer) : first;
  };
  const prompt = () => sent.at(-1).systemPrompt + "\n" + sent.at(-1).messages[0].content;
  return { f, turn, prompt };
}
const says = (o: object) => ({ text: JSON.stringify({ lines: [{ who: "anna", say: "Alone at last." }, { who: "boris", say: "Quite." }], ...o }) });

test("stepping away: parting words, then turns of the characters alone; the user's words bring them back", () => {
  const w = ready();
  const gone = w.turn({ away: true, say: "I will get coffee." }, says({ end: true, go: "tower" })).json.scene;
  expect([gone.away, gone.suggestEnd, gone.turns, gone.at]).toEqual([true, false, 1, undefined]);
  expect(gone.log.slice(1).map((e: any) => [e.by, !!e.off])).toEqual([["me", false], ["anna", true], ["boris", true]]);
  expect(w.prompt()).toContain("Ann has stepped away and is not here now");
  expect(w.prompt()).toContain("among themselves, while Ann is away");
  expect(w.prompt()).toContain("Ann is not here now: two to four lines");
  for (const no of ["\"go\"", "leave Ann something to answer", "Set \"end\" to true"]) expect([no, w.prompt().includes(no)]).toEqual([no, false]);
  // a turn more without a word of the user's
  const more = w.turn({ away: true }, says({})).json.scene;
  expect([more.log.length, more.turns]).toEqual([6, 1]);
  expect(w.prompt()).toContain("(while Ann was away): \"Alone at last.\"");
  const back = w.turn({ say: "Coffee!" }, says({})).json.scene;
  expect(back.away).toBe(false);
  expect(back.log.at(-1).off).toBeUndefined();
  expect(w.prompt()).toContain("Ann did not hear or see them. Ann is back now.");
  expect(w.prompt()).not.toContain("has stepped away");
  const end = scenes.endRequest(w.f, scenes.readSettings(w.f), scenes.readScene(w.f, ID), NOW);
  expect(end.systemPrompt).toContain("does not know");
});

test("a failed turn is asked again without words and stays a turn without the user", () => {
  const w = ready();
  const bad = w.turn({ away: true }, { text: "rambling" }).json;
  expect([bad.ok, bad.scene.away, bad.scene.failed, canRetry(bad.scene)]).toEqual([false, true, true, true]);
  const again = w.turn({}, says({})).json.scene;
  expect([again.away, !!again.log.at(-1).off]).toEqual([true, true]);
});

test("with one character there is nobody to leave talking, and an ordinary scene hears nothing of it", () => {
  const w = ready(["anna"]);
  expect(w.turn({ away: true }, says({})).status).toBe(400);
  expect(canStepAway({ participants: [1] })).toBe(false);
  w.turn({ say: "Hi" }, says({}));
  for (const no of ["stepped away", "was away", "is away"]) expect([no, w.prompt().includes(no)]).toEqual([no, false]);
});

test("Classic is told too", () => {
  const w = ready();
  presets.handleRoute({ method: "POST", path: "/presets/active", body: { kind: "scene", id: "classic-scenes" } }, { fs: w.f });
  w.turn({ away: true }, says({}));
  expect(w.prompt()).toContain("Ann has stepped away and is not here now");
});

test("the page reads each turn without the user on its own", () => {
  const e = (id: string, by: string, off?: number): SceneEntry => ({ id, by, name: by, hue: 0, picture: "", at: 1, say: "x", mine: by === "me", ...(off ? { off } : {}) });
  const log = [e("0", "narrator"), e("1", "a"), e("2", "narrator", 5), e("3", "a", 5), e("4", "b", 5), e("5", "b", 6), e("6", "a", 6)];
  expect(turnSteps(log, true).map((x) => x.id)).toEqual(["5", "6"]);
  expect(turnSteps(log.slice(0, 5), true).map((x) => x.id)).toEqual(["2", "3", "4"]);
  expect(turnSteps(log.slice(0, 2), true).map((x) => x.id)).toEqual(["1"]);
  expect(narrOf(log)).toBeNull();
  expect(narrOf(log.slice(0, 5))?.id).toBe("2");
  expect([played({ turns: 0, log }), played({ turns: 0, log: log.slice(0, 2) })]).toEqual([true, false]);
});

test("Life counts such lines between the characters, not as said to the user", () => {
  const s = { participants: ["anna", "boris"], log: [{ by: "me", at: 10, say: "Back soon." }, { by: "boris", at: 11, say: "Fine.", off: 11 }, { by: "anna", at: 12, say: "Finally.", off: 11 }] };
  const ev = life.sceneEvents("anna", s, { key: "u:p1", name: "Ann" }, (x: string) => x, 0);
  expect(ev.filter((x: any) => x.key === "u:p1").reduce((n: number, x: any) => n + x.fromMe, 0)).toBe(0);
  expect(ev.some((x: any) => x.key === "c:boris" && x.fromMe === 1)).toBe(true);
});
