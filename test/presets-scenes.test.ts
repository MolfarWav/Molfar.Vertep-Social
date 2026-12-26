// Presets on the scenes (docs/PRESETS.md, step 5): Classic pinned to the two prompts the scenes wrote by hand, Narrator: Scenes, the new
// fields of a turn, the scene engine and the Prompt peek.
import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { CASES, NOW, capture, town } from "./presets-scene-cases";

const root = path.resolve(import.meta.dir, "..");
const presets = await import(path.join(root, "plugins/presets/plugin.js"));
const scenes = await import(path.join(root, "plugins/scenes/plugin.js"));
const fixture = JSON.parse(fs.readFileSync(path.join(root, "test/fixtures/scenes-classic.json"), "utf8"));
const MODES = ["script", "turn"] as const;

const stock = (id: string) => presets.PRESET_STOCK.find((p: any) => p.id === id);
const post = (f: any, route: string, body: unknown) => presets.handleRoute({ method: "POST", path: route, body }, { fs: f });
/** The town of the first case with the stock preset files written, so that Narrator: Scenes is the active preset, and its going scene stored. */
function ready(extra: Record<string, unknown> = {}) {
  const made = CASES[0]!.make("turn");
  presets.onTick({}, { fs: made.fs });
  const scene = { ...made.scene, ...extra };
  made.fs.write("scenes/" + scene.id + ".json", JSON.stringify(scene));
  return { fs: made.fs, scene };
}
const turn = (f: any, scene: any) => scenes.turnRequest(f, scenes.readSettings(f), scene, NOW);
const answer = (o: unknown) => ({ text: JSON.stringify(o) });

test("Classic: Scenes renders the two prompts the scenes wrote by hand, byte for byte", () => {
  expect(Object.keys(fixture)).toEqual(CASES.map((c) => c.name));
  for (const c of CASES) for (const mode of MODES) expect([c.name, mode, capture(scenes, c, mode)]).toEqual([c.name, mode, fixture[c.name][mode]]);
  expect(scenes.PRESET_CLASSIC).toEqual(stock("classic-scenes"));
  // the same when the user picks it over the default, with the stock files in place
  for (const c of CASES)
    for (const mode of MODES) {
      const chosen = {
        name: c.name,
        make: (m: "script" | "turn") => {
          const made = c.make(m);
          presets.onTick({}, { fs: made.fs });
          post(made.fs, "/presets/active", { kind: "scene", id: "classic-scenes" });
          return made;
        },
      };
      expect([c.name, mode, capture(scenes, chosen, mode)]).toEqual([c.name, mode, fixture[c.name][mode]]);
    }
});

test("Narrator: Scenes is the default: the people and the rules are there, nothing is left unfilled", () => {
  for (const c of CASES)
    for (const mode of MODES) {
      const narrator = {
        name: c.name,
        make: (m: "script" | "turn") => {
          const made = c.make(m);
          presets.onTick({}, { fs: made.fs });
          return made;
        },
      };
      const r = capture(scenes, narrator, mode);
      const all = r.systemPrompt + "\n" + r.messages[0].content;
      expect([c.name, mode, all.includes("{{")]).toEqual([c.name, mode, false]);
      expect(all).not.toBe(fixture[c.name][mode].systemPrompt + "\n" + fixture[c.name][mode].messages[0].content);
      expect(all.toLowerCase()).toContain("never write what");
      expect(all).toContain(mode === "turn" ? "\"lines\"" : "\"premise\"");
      for (const id of c.make(mode).scene.participants) expect(all).toContain("id " + id);
      expect(r.messages[0].content.endsWith(mode === "turn" ? "Write the characters' next lines now." : "Write the set-up of the scene now.")).toBe(true);
    }
});

test("a preset that leaves out the data and the rules still gets them", () => {
  const { fs: f, scene } = ready();
  const bare = { id: "bare", kind: "scene", name: "Bare", sections: [{ id: "only", name: "Only", text: "Be kind." }] };
  const id = post(f, "/presets/import", { text: JSON.stringify(bare) }).json.preset.id;
  expect(post(f, "/presets/active", { kind: "scene", id }).status).toBe(200);
  const r = turn(f, scene);
  expect(r.systemPrompt.startsWith("Be kind.")).toBe(true);
  expect(r.systemPrompt).toContain("never write what");
  // the preset's own data sections are gone, so the data follows in the message
  expect(r.systemPrompt).toContain("\"lines\"");
  for (const need of ["Place: The cafe", "The characters:", "Anna", "The scene so far:", "Write the characters' next lines now."]) expect(r.messages[0].content).toContain(need);
  // a preset with no pickers asks for no new field
  expect(r.systemPrompt).not.toContain("\"narr\"");
  expect(r.systemPrompt).not.toContain("\"event\"");
});

test("a turn files the narr first and remembers what happened", () => {
  const { fs: f, scene } = ready({ quiet: 2 });
  expect(turn(f, scene).systemPrompt).toContain("\"narr\"");
  const lines = [{ who: "anna", say: "<whisper>Listen.</whisper> <b>Now.</b>", do: "<heavy>leans in</heavy>" }];
  const out = scenes.fileTurn(f, scene.id, answer({ narr: "The lamp <trembling>flickers</trembling>.", lines, event: "the lamp flickers" }), NOW + 10);
  expect(out.error).toBeUndefined();
  const added = out.scene.log.slice(-2);
  expect(added[0]).toMatchObject({ by: "narrator", do: "The lamp <trembling>flickers</trembling>." });
  expect(added[1]).toMatchObject({ by: "anna", say: "<whisper>Listen.</whisper> Now.", do: "leans in" });
  const kept = scenes.readScene(f, scene.id);
  expect([kept.events, kept.quiet]).toEqual([["the lamp flickers"], 0]);
  expect(kept.log.at(-2).do).toBe(added[0].do);
  // nothing happened: the counter goes up; only the newest five events stay
  for (let i = 0; i < 6; i++) scenes.fileTurn(f, scene.id, answer({ lines, event: "thing " + i }), NOW + 20 + i);
  scenes.fileTurn(f, scene.id, answer({ lines, event: "" }), NOW + 40);
  const later = scenes.readScene(f, scene.id);
  expect(later.events).toEqual(["thing 1", "thing 2", "thing 3", "thing 4", "thing 5"]);
  expect(later.quiet).toBe(1);
});

test("a field nobody asked for is not filed", () => {
  const { fs: f, scene } = ready();
  post(f, "/presets/active", { kind: "scene", id: "classic-scenes" });
  const before = scenes.readScene(f, scene.id).log.length;
  const out = scenes.fileTurn(f, scene.id, answer({ narr: "Rain.", lines: [{ who: "anna", say: "<echo>Hi.</echo>" }], event: "rain" }), NOW + 10);
  expect(out.scene.log.length).toBe(before + 1);
  expect(out.scene.log.at(-1).say).toBe("Hi.");
  expect(scenes.readScene(f, scene.id).events).toEqual([]);
});

test("the scene engine wakes a still scene, lets an event settle and stays out of an explicit one", () => {
  const { fs: f, scene } = ready();
  const system = (extra: Record<string, unknown>) => turn(f, { ...scene, ...extra }).systemPrompt;
  expect(system({ quiet: 2 })).not.toContain("The scene is idling");
  expect(system({ quiet: 3 })).toContain("The scene is idling");
  expect(system({ quiet: 1, events: ["a knock"] })).toContain("let it settle");
  expect(system({ quiet: 1, events: ["a knock"] })).toContain("do not repeat the kind: a knock.");
  const explicit = system({ vibe: "explicit", quiet: 9, events: ["a knock"] });
  for (const no of ["The scene is idling", "do not repeat the kind", "\"event\""]) expect(explicit).not.toContain(no);
  post(f, "/presets/picks", { id: "narrator-scenes", picks: { drive: "off" } });
  for (const no of ["The scene is idling", "\"event\""]) expect(system({ quiet: 9 })).not.toContain(no);
});

test("accents stay in the newest four lines of a turn and nowhere else off the stage", () => {
  const log = Array.from({ length: 8 }, (_, i) => ({ id: "e" + i, by: i % 2 ? "me" : "anna", at: NOW - 100 + i, say: "<echo>line" + i + "</echo>" }));
  const { fs: f, scene } = ready({ log });
  const settings = scenes.readSettings(f);
  // the narrator preset keeps the scene so far in the system prompt
  const asked = turn(f, scene);
  const history = asked.systemPrompt + "\n" + asked.messages[0].content;
  for (let i = 0; i < 8; i++) expect([i, history.includes("<echo>line" + i + "</echo>")]).toEqual([i, i >= 4]);
  for (const r of [scenes.endRequest(f, settings, scene, NOW), scenes.foldRequest(f, settings, scene, 6)]) {
    expect(r.messages[0].content).toContain("line0");
    expect(r.messages[0].content).not.toContain("<echo>");
  }
});

test("the scenes' Prompt peek is a dry render of the next turn", () => {
  const { fs: f, scene } = ready();
  const before = JSON.stringify([...f.files.entries()]);
  const peek = (q: Record<string, string> = {}) => scenes.handleRoute({ method: "GET", path: "/scenes/prompt-peek", query: { scene: scene.id, ...q } }, { fs: f, llm: { request: () => { throw new Error("no model call"); } } });
  const r = peek().json;
  expect(r.preset.id).toBe("narrator-scenes");
  expect(r.profile).toEqual({ id: scene.id, name: "The cafe" });
  expect(r.text).toContain("The scene so far:");
  expect(r.tokens).toBeGreaterThan(400);
  expect(r.parts.some((p: any) => p.id === "engine" && p.shown)).toBe(true);
  expect(peek({ preset: "classic-scenes" }).json.preset.id).toBe("classic-scenes");
  expect(peek({ scene: "nothing" }).status).toBe(404);
  expect(JSON.stringify([...f.files.entries()])).toBe(before);
});

test("an imported copy of a scenes preset has no unknown macro", () => {
  for (const id of ["narrator-scenes", "classic-scenes"]) {
    const f = town();
    const file = presets.handleRoute({ method: "GET", path: "/presets/export", query: { id } }, { fs: f }).json;
    expect([id, post(f, "/presets/import", { text: JSON.stringify(file.preset) }).json.unknown]).toEqual([id, []]);
  }
});

test("every section, picker and choice of the scenes presets has its Ukrainian name", () => {
  for (const id of ["narrator-scenes", "classic-scenes"]) {
    const p = stock(id);
    const uk = p.loc.uk;
    for (const s of p.sections) {
      expect([id, s.id, !!uk["s:" + s.id]]).toEqual([id, s.id, true]);
      if (s.short) expect([id, s.id, !!uk["f:" + s.id]]).toEqual([id, s.id, true]);
    }
    for (const v of p.variables) {
      expect([v.id, !!uk["v:" + v.id], !!uk["g:" + v.group]]).toEqual([v.id, true, true]);
      for (const c of v.choices || []) expect([v.id, c.id, !!uk[`c:${v.id}.${c.id}`]]).toEqual([v.id, c.id, true]);
    }
    expect(uk.d).toBeTruthy();
  }
});

test("the scenes carry the same preset engine as the presets plugin", () => {
  const engine = (file: string) => /\/\/ <preset-shared>[\s\S]*?\/\/ <\/preset-shared>/.exec(fs.readFileSync(path.join(root, file), "utf8").replaceAll("\r\n", "\n"))?.[0];
  expect(engine("plugins/scenes/plugin.js")).toBeTruthy();
  expect(engine("plugins/scenes/plugin.js")).toBe(engine("plugins/presets/plugin.js"));
});
