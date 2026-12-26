import { describe, expect, it } from "bun:test";
import fs from "node:fs";
import path from "node:path";

// #556: a model that thinks spends a small output limit before its first word and answers nothing. Every model call of every
// plugin goes through the same floor; this reads the sources, so a new call site cannot forget it.
const root = path.join(import.meta.dir, "..", "plugins");
const plugins = fs
  .readdirSync(root)
  .map((name) => ({ name, file: path.join(root, name, "plugin.js") }))
  .filter((p) => fs.existsSync(p.file))
  .map((p) => ({ ...p, source: fs.readFileSync(p.file, "utf8").split("\r\n").join("\n") }))
  .filter((p) => p.source.includes("llm.request("));

const BLOCK = /\/\/ The least output any model call asks for[\s\S]*?const roomy = [^\n]*\n/;

describe("the output limit of Social's model calls", () => {
  it("finds the plugins that call a model", () => {
    expect(plugins.map((p) => p.name).sort()).toEqual(["chatter", "clubs", "forum", "goals", "growth", "journal", "life", "lore", "meetings", "messenger", "profiles", "scenes", "stories"]);
  });
  it("gives every call the floor", () => {
    for (const p of plugins) {
      const limits = p.source.match(/max_tokens:[^,}\n]*/g) ?? [];
      expect([p.name, limits.length > 0]).toEqual([p.name, true]);
      expect([p.name, limits.filter((l) => !l.startsWith("max_tokens: roomy("))]).toEqual([p.name, []]);
    }
  });
  it("is one block, the same in every plugin, with room a thinking model needs", () => {
    const blocks = plugins.map((p) => BLOCK.exec(p.source)?.[0] ?? p.name + ": no block");
    expect(new Set(blocks).size).toBe(1);
    expect(blocks[0]).toContain("const OUTPUT_FLOOR = 4000;");
  });
});
