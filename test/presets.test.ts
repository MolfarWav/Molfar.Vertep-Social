// Presets (docs/PRESETS.md, steps 1 to 2): the template engine, the shared block, the presets plugin's routes, the locked lines and the Messenger reading its slot.
import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const root = path.resolve(import.meta.dir, "..");
const presets = await import(path.join(root, "plugins/presets/plugin.js"));
const messenger = await import(path.join(root, "plugins/messenger/plugin.js"));

function memFs(files = new Map<string, string>()) {
  return {
    files,
    read: (p: string) => {
      if (!files.has(p)) throw new Error("ENOENT");
      return files.get(p)!;
    },
    write: (p: string, c: string) => void files.set(p, c),
    remove: (p: string) => void [...files.keys()].filter((k) => k === p || k.startsWith(p + "/")).forEach((k) => files.delete(k)),
    list: (d: string) => {
      const o = [...new Set([...files.keys()].filter((k) => k.startsWith(d + "/")).map((k) => k.slice(d.length + 1).split("/")[0]!))];
      if (!o.length) throw new Error("ENOENT");
      return o.sort();
    },
  } as any;
}
const route = (fsx: any, method: string, p: string, body?: unknown, query?: unknown) => presets.handleRoute({ method, path: p, body, query }, { fs: fsx });
const ctx = (vars: Record<string, unknown> = {}, picks: Record<string, unknown> = {}, blocks: Record<string, string> = {}) => ({ vars: { char: "Mavka", user: "Ann", ...vars }, picks, blocks });
const render = (text: string, c = ctx(), rand = () => 0) => presets.presetRender(text, c, rand);

test("the macros: names, picks, blocks, if / else if / else, random", () => {
  expect(render("Hi {{char}}, I am {{ user }}.")).toBe("Hi Mavka, I am Ann.");
  expect(render("{{block:card}}|{{block:none}}", ctx({}, {}, { card: "CARD" }))).toBe("CARD|");
  expect(render("{{var:size}}", ctx({}, { size: { id: "longer", value: "a bit longer", on: true } }))).toBe("a bit longer");
  expect(render("{{known}}", ctx({ known: "name" }))).toBe("name");
  const t = '{{#if known == "stranger"}}S{{else if known == "name"}}N{{else}}K{{/if}}';
  expect(render(t, ctx({ known: "stranger" }))).toBe("S");
  expect(render(t, ctx({ known: "name" }))).toBe("N");
  expect(render(t, ctx({ known: "knows" }))).toBe("K");
  expect(render("{{random::a::b::c}}", ctx(), () => 0)).toBe("a");
  expect(render("{{random::a::b::c}}", ctx(), () => 0.99)).toBe("c");
});

test("conditions: ==, !=, contains, &&, ||, truthiness, picks by id", () => {
  const c = ctx({ level: "close friends", first: true, adult: false, known: "knows" }, { plan: { id: "off", value: "", on: false }, size: { id: "longer", value: "x", on: true } });
  const yes = (cond: string) => render("{{#if " + cond + '}}Y{{else}}N{{/if}}', c) === "Y";
  expect(yes('known != "stranger"')).toBe(true);
  expect(yes('level contains "CLOSE"')).toBe(true);
  expect(yes("first")).toBe(true);
  expect(yes("adult")).toBe(false);
  expect(yes("var:plan")).toBe(false);
  expect(yes('var:size == "longer" && first')).toBe(true);
  expect(yes('var:size == "shorter" || adult || first')).toBe(true);
  expect(yes('var:size == "shorter" || adult')).toBe(false);
  expect(yes("nothing")).toBe(false);
});

test("verify rejects an unclosed {{#if}}, a stray {{/if}} or {{else}}, a bad condition; lists unknown macros", () => {
  expect(presets.presetVerify("{{#if first}}a").ok).toBe(false);
  expect(presets.presetVerify("{{#if first}}a").errors[0]).toContain("not closed");
  expect(presets.presetVerify("a{{/if}}").ok).toBe(false);
  expect(presets.presetVerify("a{{else}}b").ok).toBe(false);
  expect(presets.presetVerify("{{#if first}}a{{else}}b{{else}}c{{/if}}").ok).toBe(false);
  expect(presets.presetVerify("{{#if }}a{{/if}}").ok).toBe(false);
  expect(presets.presetVerify('{{#if first ==}}a{{/if}}').ok).toBe(false);
  expect(presets.presetVerify('{{#if "x}}a{{/if}}').ok).toBe(false);
  expect(presets.presetVerify("{{#if first}}a{{else if known == \"x\"}}b{{else}}c{{/if}} {{char}} {{var:a}}").ok).toBe(true);
  expect(presets.presetVerify("{{what is this}} {{typo}}", ["known"]).unknown).toEqual(["what is this", "typo"]);
  expect(presets.presetVerify("{{block:card}}", ["block:card"]).unknown).toEqual([]);
});

test("a preset with an unclosed {{#if}} never reaches a prompt: the Messenger falls back to Classic", () => {
  const f = memFs();
  const bad = { ...presets.PRESET_STOCK.find((p: any) => p.id === "classic-messenger"), id: "u-bad01", stock: false, sections: [{ id: "x", name: "x", text: "{{#if first}}oops" }] };
  f.write("presets/u-bad01.json", JSON.stringify(bad));
  f.write("presets/state.json", JSON.stringify({ active: { messenger: "u-bad01" }, picks: {} }));
  expect(presets.presetActive(f, "messenger", messenger.PRESET_CLASSIC).preset.id).toBe("classic-messenger");
});

test("a preset file is cut to the format: ids, kinds, limits, the data sections are locked", () => {
  const p = presets.presetClean({ id: "u-abc12", kind: "messenger", name: "N".repeat(200), sections: [{ id: "a", text: "x", data: true, on: false }, { id: "a", text: "dup" }, { id: "bad id", text: "x" }, { id: "b", text: "y".repeat(9000) }], variables: [{ id: "v", type: "choice", choices: [{ id: "one", label: "One" }, { id: "two" }], default: "nope" }, { id: "c", type: "choice", choices: [] }] }, false);
  expect(p.name.length).toBe(60);
  expect(p.sections.map((s: any) => s.id)).toEqual(["a", "b"]);
  expect(p.sections[0]).toMatchObject({ data: true, locked: true, on: false });
  expect(p.sections[1].text.length).toBe(6000);
  expect(p.variables).toHaveLength(1);
  expect(p.variables[0].default).toBe("one");
  expect(presets.presetClean({ id: "Bad Id", kind: "messenger" })).toBe(null);
  expect(presets.presetClean({ id: "u-x", kind: "elsewhere" })).toBe(null);
});

test("pickers: a stored value counts only when valid; the size picker moves the length one step", () => {
  const preset = presets.presetClean({ id: "u-size1", kind: "messenger", variables: [{ id: "size", type: "choice", effect: "size", default: "as_set", choices: [{ id: "shorter", step: -1 }, { id: "as_set" }, { id: "longer", step: 1 }] }, { id: "plan", type: "toggle" }, { id: "notes", type: "text" }], sections: [] });
  expect(presets.presetPicks(preset, { size: "longer", plan: "on", notes: "hello" })).toMatchObject({ size: { id: "longer" }, plan: { id: "on", on: true }, notes: { value: "hello", on: true } });
  expect(presets.presetPicks(preset, { size: "huge", plan: 7 }).size.id).toBe("as_set");
  const lenOf = (voice: number, pick: string) => messenger.lengthWith({ voice: { length: voice } }, { preset, picks: presets.presetPicks(preset, { size: pick }) });
  expect(lenOf(1, "longer")).toBe(2);
  expect(lenOf(2, "longer")).toBe(2);
  expect(lenOf(0, "shorter")).toBe(0);
  expect(lenOf(1, "shorter")).toBe(0);
  expect(lenOf(1, "as_set")).toBe(1);
});

test("the locked lines follow every preset, however it is written", () => {
  const empty = presets.presetClean({ id: "u-empty1", kind: "messenger", sections: [{ id: "x", text: "Just be nice." }] }, false);
  const text: string = messenger.systemPromptFor({ name: "A", voice: {} }, null, "", { preset: { preset: empty, picks: {} }, images: true, mood: true, stickers: "STICKERS" });
  expect(text.startsWith("Just be nice.\n")).toBe(true);
  expect(text).toContain(messenger.OOC_HINT);
  expect(text).toContain("instead of inventing facts");
  expect(text).toContain(messenger.IMAGE_HINT);
  expect(text).toContain("[[mood:");
  expect(text.endsWith("STICKERS")).toBe(true);
  // a preset that says nothing at all still gets them
  const none = presets.presetClean({ id: "u-none01", kind: "messenger", sections: [] }, false);
  expect(messenger.systemPromptFor({ name: "A" }, null, "", { preset: { preset: none, picks: {} } })).toContain(messenger.OOC_HINT);
});

test("a section can be switched off, or hold back by its condition; a data section cannot be switched off", () => {
  const p = presets.presetClean({ id: "u-cond01", kind: "messenger", sections: [{ id: "a", text: "A" }, { id: "b", text: "B", on: false }, { id: "c", text: "C", when: 'known == "stranger"' }, { id: "d", text: "{{block:self}}", data: true, on: false }] }, false);
  const out = messenger.promptFor({ name: "Mavka", about: "Quiet." }, { name: "Ann", about: "" }, "", { preset: { preset: p, picks: {} } });
  expect(out.parts.map((x: any) => [x.id, x.shown])).toEqual([["a", true], ["b", false], ["c", false], ["d", true]]);
  expect(out.text.startsWith("A\nWho you are: Quiet.\n")).toBe(true);
});

test("the shared engine is the same in every plugin, and the generated blocks are current", () => {
  const block = (f: string, n: string) => new RegExp(`// <${n}>[\\s\\S]*?// </${n}>`).exec(fs.readFileSync(path.join(root, f), "utf8").replaceAll("\r\n", "\n"))?.[0];
  const a = block("plugins/presets/plugin.js", "preset-shared");
  expect(a).toBeTruthy();
  expect(block("plugins/messenger/plugin.js", "preset-shared")).toBe(a);
  expect(a).not.toMatch(/\\p\{/);
  // the build script says nothing is out of date
  expect(() => execFileSync("node", [path.join(root, "scripts/build-presets.mjs"), "--check"], { stdio: "pipe" })).not.toThrow();
});

test("every stock preset verifies", () => {
  for (const p of presets.PRESET_STOCK) expect(presets.presetProblems(p)).toEqual([]);
});

test("GET /presets lists the stock presets, writes them for the surfaces, and says what is active and wired", () => {
  const f = memFs();
  const r = route(f, "GET", "/presets").json;
  expect(r.presets.map((p: any) => p.id)).toContain("classic-messenger");
  expect(r.presets.every((p: any) => p.stock && p.sections.every((s: any) => typeof s.tokens === "number"))).toBe(true);
  // nothing chosen yet: a surface with a Soul preset uses it
  expect(r.active.messenger).toBe("soul-messenger");
  expect(r.wired).toEqual(["messenger", "forum", "scene"]);
  expect(r.active.scene).toBe("narrator-scenes");
  expect(JSON.parse(f.files.get("presets/stock/classic-messenger.json")).id).toBe("classic-messenger");
  // the Messenger finds what the page says is active
  expect(presets.presetActive(f, "messenger", messenger.PRESET_CLASSIC).preset.id).toBe("soul-messenger");
});

test("the tick writes the stock files, so the Messenger has its Soul before Settings is opened", () => {
  const f = memFs();
  expect(messenger.presetActive(f, "messenger", messenger.PRESET_CLASSIC).preset.id).toBe("classic-messenger");
  presets.onTick({}, { fs: f });
  expect(messenger.presetActive(f, "messenger", messenger.PRESET_CLASSIC).preset.id).toBe("soul-messenger");
});

test("duplicate, edit, switch, picks, export, import, reset and remove", () => {
  const f = memFs();
  const copy = route(f, "POST", "/presets/save", { from: "classic-messenger" }).json.preset;
  expect(copy.id.startsWith("u-")).toBe(true);
  expect(copy.stock).toBe(false);
  expect(copy.base).toBe("classic-messenger");
  expect(copy.name).toBe("Classic: Messenger, my copy");
  // a stock preset is not edited
  expect(route(f, "POST", "/presets/save", { id: "classic-messenger", preset: copy }).status).toBe(400);
  // an unclosed {{#if}} is refused with the reason
  const broken = { ...copy, sections: [{ id: "x", name: "x", text: "{{#if first}}oops" }] };
  const refused = route(f, "POST", "/presets/save", { id: copy.id, preset: broken });
  expect(refused.status).toBe(400);
  expect(refused.json.error).toContain("not closed");
  // a good edit is kept; the copy keeps its kind and base
  const edited = route(f, "POST", "/presets/save", { id: copy.id, preset: { ...copy, kind: "forum", name: "Mine", sections: [{ id: "x", name: "X", text: "Be {{char}}." }] } }).json.preset;
  expect(edited).toMatchObject({ name: "Mine", kind: "messenger", base: "classic-messenger" });
  // switching the surface to it, and back
  expect(route(f, "POST", "/presets/active", { kind: "messenger", id: copy.id }).json.ok).toBe(true);
  expect(route(f, "POST", "/presets/active", { kind: "forum", id: copy.id }).status).toBe(404);
  expect(route(f, "GET", "/presets").json.active.messenger).toBe(copy.id);
  expect(messenger.systemPromptFor({ name: "Mavka" }, null, "", { preset: presets.presetActive(f, "messenger", messenger.PRESET_CLASSIC) }).startsWith("Be Mavka.\n")).toBe(true);
  // reset to stock restores the sections of a copy
  const back = route(f, "POST", "/presets/reset", { id: copy.id }).json.preset;
  expect(back.sections.map((s: any) => s.id)).toEqual(presets.PRESET_STOCK.find((p: any) => p.id === "classic-messenger").sections.map((s: any) => s.id));
  expect(back.name).toBe("Mine");
  // export, then import as a new preset of your own
  const file = route(f, "GET", "/presets/export", undefined, { id: "classic-messenger" }).json;
  expect(file.preset.stock).toBe(false);
  const imported = route(f, "POST", "/presets/import", { text: JSON.stringify({ ...file.preset, sections: [...file.preset.sections, { id: "odd", text: "{{mystery macro}}" }] }) }).json;
  expect(imported.preset.id).not.toBe("classic-messenger");
  expect(imported.preset.stock).toBe(false);
  expect(imported.unknown).toEqual(["mystery macro"]);
  expect(route(f, "POST", "/presets/import", { text: "not json" }).status).toBe(400);
  expect(route(f, "POST", "/presets/import", { text: JSON.stringify({ id: "x" }) }).status).toBe(400);
  expect(route(f, "POST", "/presets/import", { text: JSON.stringify({ ...file.preset, sections: [{ id: "a", text: "{{#if x}}" }] }) }).status).toBe(400);
  // removing the active copy sends the surface back to its default
  expect(route(f, "POST", "/presets/remove", { id: copy.id }).json.ok).toBe(true);
  expect(route(f, "GET", "/presets").json.active.messenger).toBe("soul-messenger");
  // Classic stays one choice away
  expect(route(f, "POST", "/presets/active", { kind: "messenger", id: "classic-messenger" }).json.ok).toBe(true);
  expect(route(f, "GET", "/presets").json.active.messenger).toBe("classic-messenger");
  expect(route(f, "POST", "/presets/remove", { id: "classic-messenger" }).status).toBe(404);
});

test("the Messenger's Prompt peek is a dry render with a size and the parts", () => {
  const f = memFs();
  f.write("profiles/mavka.json", JSON.stringify({ id: "mavka", name: "Mavka", about: "A forest spirit.", voice: { length: 1 } }));
  f.write("you.json", JSON.stringify({ active: "p1", personas: [{ id: "p1", name: "Ann", about: "A baker." }] }));
  const peek = (q: Record<string, string>) => messenger.handleRoute({ method: "GET", path: "/messenger/prompt-peek", query: { profile: "mavka", ...q } }, { fs: f, llm: { request: () => { throw new Error("no model call"); } } });
  const knows = peek({ known: "knows" }).json;
  expect(knows.preset.id).toBe("classic-messenger");
  expect(knows.text).toContain("chatting in a messenger with Ann");
  expect(knows.text).toContain("About the person you are writing to");
  expect(knows.tokens).toBeGreaterThan(50);
  expect(knows.parts.find((x: any) => x.id === "self").shown).toBe(true);
  expect(knows.locked.lines).toBe(2);
  const stranger = peek({ known: "stranger" }).json;
  expect(stranger.text).toContain("someone you do not know yet");
  expect(stranger.text).not.toContain("Ann");
  expect(peek({ known: "name" }).json.text).not.toContain("A baker.");
  expect(peek({ profile: "nobody" }).status).toBe(404);
  expect(f.files.has("chats/mavka.p1.json")).toBe(false);
});

test("a section keeps its chip and place, a preset its Ukrainian names, and the peek can show a preset that is not the active one", () => {
  const p = presets.presetClean({ id: "u-loc001", kind: "messenger", loc: { uk: { "s:a": "Розділ", "bad key": "x", d: "Опис" } }, sections: [{ id: "a", name: "A", short: "the a", where: "tail", text: "x" }, { id: "b", text: "y", where: "elsewhere" }] }, false);
  expect(p.sections[0].short).toBe("the a");
  expect(p.sections[0].where).toBe("tail");
  expect(p.sections[1].where).toBe("head");
  expect(p.loc.uk).toEqual({ "s:a": "Розділ", d: "Опис" });
  const f = memFs();
  f.write("profiles/mavka.json", JSON.stringify({ id: "mavka", name: "Mavka", about: "A forest spirit." }));
  f.write("you.json", JSON.stringify({ active: "p1", personas: [{ id: "p1", name: "Ann" }] }));
  f.write("presets/u-loc001.json", JSON.stringify({ ...p, sections: [{ id: "a", name: "A", short: "the a", where: "tail", text: "Mine alone." }] }));
  const peek = messenger.handleRoute({ method: "GET", path: "/messenger/prompt-peek", query: { profile: "mavka", known: "knows", preset: "u-loc001" } }, { fs: f, llm: { request: () => { throw new Error("no model call"); } } }).json;
  expect(peek.preset.id).toBe("u-loc001");
  expect(peek.text).toContain("Mine alone.");
  expect(peek.parts[0]).toMatchObject({ id: "a", short: "the a", where: "tail" });
  const classic = messenger.handleRoute({ method: "GET", path: "/messenger/prompt-peek", query: { profile: "mavka", known: "knows", preset: "gone" } }, { fs: f, llm: { request: () => { throw new Error("no model call"); } } }).json;
  expect(classic.preset.id).toBe("classic-messenger");
});

test("a preset of another app is copied for one surface: texts switched off and marked, the prompt stays the Classic one", () => {
  const f = memFs();
  const text = JSON.stringify({
    name: "Elsewhere",
    prompts: [
      { identifier: "a", name: "Main", content: "You are {{char}}. {{setvar::tone::soft}}" },
      { identifier: "b", name: "Broken", content: "{{#if x}}never closed" },
      { identifier: "h", name: "History", marker: true },
    ],
  });
  expect(route(f, "POST", "/presets/import", { text }).status).toBe(400);
  expect(route(f, "POST", "/presets/import", { text: JSON.stringify({ name: "E", prompts: [{ identifier: "h", marker: true }] }), kind: "forum" }).status).toBe(400);

  const r = route(f, "POST", "/presets/import", { text, kind: "messenger" }).json;
  expect([r.foreign, r.copied, r.left, r.preset.kind, r.preset.stock]).toEqual([true, 2, 0, "messenger", false]);
  const copied = r.preset.sections.filter((s: any) => s.id.startsWith("rp"));
  expect(copied.map((s: any) => [s.name, s.on, !!s.broken, s.unknown ?? []])).toEqual([
    ["Main", false, false, ["setvar"]],
    ["Broken", false, true, []],
  ]);
  expect(r.unknown).toContain("setvar");

  route(f, "POST", "/presets/active", { kind: "messenger", id: r.preset.id });
  const mine = messenger.presetActive(f, "messenger", messenger.PRESET_CLASSIC);
  expect(mine.preset.id).toBe(r.preset.id);
  const p = { name: "Mavka", voice: {} };
  expect(messenger.systemPromptFor(p, "Ann", "", { preset: mine })).toBe(messenger.systemPromptFor(p, "Ann", ""));
});
