// The Messenger's Classic preset renders exactly the prompt the hand-written `systemPromptFor` made before prompts moved into presets
// (docs/PRESETS.md, section 4.5). The fixture was captured from that function, once, before the change; the inputs are in presets-cases.ts.
import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { CASES } from "./presets-cases";

const root = path.resolve(import.meta.dir, "..");
const messenger = await import(path.join(root, "plugins/messenger/plugin.js"));
const presets = await import(path.join(root, "plugins/presets/plugin.js"));
const expected: Record<string, string> = JSON.parse(fs.readFileSync(path.join(root, "test/fixtures/messenger-classic.json"), "utf8"));

test("the fixture has every case", () => {
  expect(Object.keys(expected).sort()).toEqual(CASES.map((c) => c[0]).sort());
});

for (const [name, p, you, recent, opts] of CASES) {
  test(`Classic renders today's prompt: ${name}`, () => {
    expect(messenger.systemPromptFor(p, you, recent, opts)).toBe(expected[name]);
  });
}

test("the built-in Classic and the stock Classic of the presets plugin are the same preset", () => {
  const stock = presets.PRESET_STOCK.find((x: { id: string }) => x.id === "classic-messenger");
  expect(messenger.PRESET_CLASSIC).toEqual(stock);
});

