// Presets on the forum (docs/PRESETS.md, step 4): Classic pinned to the prompt the forum wrote by hand, Soul: Forum, the Prompt peek, the requests.
import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { CASES } from "./presets-forum-cases";

const root = path.resolve(import.meta.dir, "..");
const presets = await import(path.join(root, "plugins/presets/plugin.js"));
const forum = await import(path.join(root, "plugins/forum/plugin.js"));
const fixture: Record<string, string> = JSON.parse(fs.readFileSync(path.join(root, "test/fixtures/forum-classic.json"), "utf8"));

function memFs(files = new Map<string, string>()) {
  return {
    files,
    read: (p: string) => {
      if (!files.has(p)) throw new Error("ENOENT");
      return files.get(p)!;
    },
    write: (p: string, c: string) => void files.set(p, c),
    remove: (p: string) => void files.delete(p),
    list: (d: string) => {
      const o = [...new Set([...files.keys()].filter((k) => k.startsWith(d + "/")).map((k) => k.slice(d.length + 1).split("/")[0]!))];
      if (!o.length) throw new Error("ENOENT");
      return o.sort();
    },
  } as any;
}

const soul = () => presets.PRESET_STOCK.find((p: any) => p.id === "soul-forum");
const active = (picks: Record<string, string> = {}) => ({ preset: soul(), picks: presets.presetPicks(soul(), picks) });
const mavka = { name: "Mavka", about: "A forest spirit.", interests: ["reeds"], habits: [], voice: { length: 1, emoji: 1 }, inner: { traits: { shyness: 90 }, wants: ["a quiet spring"] } };

test("Classic: Forum renders the prompt the forum wrote by hand, byte for byte", () => {
  expect(Object.keys(fixture)).toEqual(CASES.map((c) => c[0]));
  for (const [name, p, recent, opts] of CASES) expect([name, forum.systemPromptFor(p, recent, opts)]).toEqual([name, fixture[name]!]);
  const classic = presets.PRESET_STOCK.find((p: any) => p.id === "classic-forum");
  expect(forum.PRESET_CLASSIC).toEqual(classic);
  expect(forum.systemPromptFor(mavka, "R", { preset: { preset: classic, picks: {} } })).toBe(forum.systemPromptFor(mavka, "R"));
});

test("Soul: Forum: the person, the temperament, a new topic and a reply, nothing left unfilled", () => {
  const reply = forum.systemPromptFor(mavka, "", { preset: active(), mode: "reply" });
  expect(reply).toContain("I am Mavka.");
  expect(reply).toContain("right now I am writing on a forum");
  expect(reply).toContain("Who you are inside (temperament: shy)");
  expect(reply).toContain("- shy: answers shorter");
  expect(reply).toContain("I am answering in a topic that is already going");
  expect(reply).toContain("write only my next post.");
  expect(reply).not.toContain("{{");
  // the shared passages speak of the forum, not of a chat
  expect(reply).toContain("the forum is a part of my day");
  expect(reply).not.toContain("this chat");
  expect(reply).not.toContain("What I remember of this conversation");
  // the locked line follows the preset
  expect(reply.endsWith("instead of inventing facts.")).toBe(true);
  const topic = forum.systemPromptFor(mavka, "", { preset: active(), mode: "topic" });
  expect(topic).toContain("I am opening a new topic");
  expect(topic).toContain("write only the new topic, in the shape asked for.");
  const plain = forum.systemPromptFor({ ...mavka, inner: undefined }, "", { preset: active() });
  expect(plain).not.toContain("How my temperament shows");
});

test("an imported copy of a Soul preset has no unknown macro", () => {
  for (const id of ["soul-forum", "soul-messenger"]) {
    const f = memFs();
    const file = presets.handleRoute({ method: "GET", path: "/presets/export", query: { id } }, { fs: f }).json;
    expect(presets.handleRoute({ method: "POST", path: "/presets/import", body: { text: JSON.stringify(file.preset) } }, { fs: f }).json.unknown).toEqual([]);
  }
});

test("every section, picker and choice of Soul: Forum has its Ukrainian name", () => {
  for (const id of ["soul-forum", "classic-forum"]) {
    const p = presets.PRESET_STOCK.find((x: any) => x.id === id);
    const uk = p.loc.uk;
    for (const s of p.sections) {
      expect([id, s.id, !!uk["s:" + s.id]]).toEqual([id, s.id, true]);
      if (s.short) expect([id, s.id, !!uk["f:" + s.id]]).toEqual([id, s.id, true]);
    }
    for (const v of p.variables) {
      expect([v.id, !!uk["v:" + v.id], !!uk["g:" + v.group]]).toEqual([v.id, true, true]);
      for (const c of v.choices || []) expect(uk[`c:${v.id}.${c.id}`]).toBeTruthy();
    }
    expect(uk.d).toBeTruthy();
  }
});

function world() {
  const f = memFs();
  f.write("profiles/mavka.json", JSON.stringify({ id: "mavka", ...mavka, voice: { length: 2, emoji: 1 } }));
  f.write("you.json", JSON.stringify({ active: "p1", personas: [{ id: "p1", name: "Ann", about: "A baker." }] }));
  presets.onTick({}, { fs: f });
  return f;
}

test("the forum's Prompt peek is a dry render of an answer to the user", () => {
  const f = world();
  const before = [...f.files.keys()].sort();
  const peek = (q: Record<string, string> = {}) => forum.handleRoute({ method: "GET", path: "/forum/prompt-peek", query: { profile: "mavka", ...q } }, { fs: f, llm: { request: () => { throw new Error("no model call"); } } });
  const r = peek().json;
  expect(r.preset.id).toBe("soul-forum");
  expect(r.text).toContain("The human user writes on this forum as Ann.");
  expect(r.text).toContain("A baker.");
  expect(r.tokens).toBeGreaterThan(800);
  expect(r.parts.find((x: any) => x.id === "temper").shown).toBe(true);
  expect(r.locked.lines).toBe(1);
  expect(peek({ known: "name" }).json.text).not.toContain("A baker.");
  expect(peek({ known: "stranger" }).json.text).not.toContain("Ann");
  expect(peek({ preset: "classic-forum" }).json.preset.id).toBe("classic-forum");
  expect(peek({ profile: "nobody" }).status).toBe(404);
  expect([...f.files.keys()].sort()).toEqual(before);
});

test("a forum request takes the active preset: its mode, its length and room for a plan", () => {
  const f = world();
  f.write("forum/boards.json", JSON.stringify({ categories: [{ id: "c", name: "Town", boards: [{ id: "general", name: "General", desc: "" }] }] }));
  presets.handleRoute({ method: "POST", path: "/presets/picks", body: { id: "soul-forum", picks: { size: "shorter", plan: "big" } } }, { fs: f });
  const asked: any[] = [];
  const host = { fs: f, llm: { request: (_key: string, req: any) => void asked.push(req) } };
  const sent = forum.handleRoute({ method: "POST", path: "/forum/force", body: { author: "mavka", board: "general" } }, host);
  expect([sent.status, asked.length]).toEqual([sent.status, 1]);
  expect(asked[0].systemPrompt).toContain("I am opening a new topic");
  expect(asked[0].systemPrompt).toContain("Medium: two to four sentences.");
  expect(asked[0].systemPrompt).toContain("hidden <plan> block");
});

test("a hidden plan never reaches a post or a topic", () => {
  expect(forum.cleanReply("<plan>I am tired. Short.</plan>Morning, all.", "Mavka")).toBe("Morning, all.");
  expect(forum.cleanReply("<plan>never closed", "Mavka")).toBe("");
  expect(forum.parseJsonReply('<plan>maybe {a} title</plan>{"title": "Reeds", "text": "Hi"}')).toEqual({ title: "Reeds", text: "Hi" });
});

test("the surface helpers are the same in the messenger and the forum", () => {
  const block = (f: string) => /\/\/ <preset-surface>[\s\S]*?\/\/ <\/preset-surface>/.exec(fs.readFileSync(path.join(root, f), "utf8").replaceAll("\r\n", "\n"))?.[0];
  const shared = /\/\/ <preset-shared>[\s\S]*?\/\/ <\/preset-shared>/;
  const engine = (f: string) => shared.exec(fs.readFileSync(path.join(root, f), "utf8").replaceAll("\r\n", "\n"))?.[0];
  expect(block("plugins/messenger/plugin.js")).toBeTruthy();
  expect(block("plugins/forum/plugin.js")).toBe(block("plugins/messenger/plugin.js"));
  expect(engine("plugins/forum/plugin.js")).toBe(engine("plugins/presets/plugin.js"));
});
