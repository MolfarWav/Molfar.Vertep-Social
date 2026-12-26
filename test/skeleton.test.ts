import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { dictionary } from "@/i18n/index";

const root = path.resolve(import.meta.dir, "..");

test("app manifest is a Social app", () => {
  const m = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  expect(m.kind).toBe("app");
  expect(m.name).toBe("Social");
  expect(m.repository).toContain("Molfar.Vertep-Social");
});

test("manifest engine names the app contract, not the engine release", () => {
  // The engine checks this range against its app contract (1.0.x), never
  // against its own release number. ">=1.12.0" would block every update of
  // the app and show a warning in the Updates dialog.
  const m = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  expect(m.engine).toBe(">=1.0.0");
});

test("the page never imports a plugin's file: the engine hides plugins/ from the builder, so it would not build", () => {
  const bad = /(?:from|import)\s*\(?\s*["'`][^"'`]*plugins\/[^"'`]*["'`]/;
  const files = (fs.readdirSync(path.join(root, "src"), { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f));
  expect(files.filter((f) => bad.test(fs.readFileSync(path.join(root, "src", f), "utf8")))).toEqual([]);
});

test("each plugin has a manifest and answers only its own paths", async () => {
  for (const id of ["profiles", "messenger", "forum", "stickers", "clubs"]) {
    const m = JSON.parse(fs.readFileSync(path.join(root, "plugins", id, "manifest.json"), "utf8"));
    expect(m.permissions).toContain("routes");
    const mod = await import(path.join(root, "plugins", id, "plugin.js"));
    expect(mod.handleRoute({ path: "/other", method: "GET" }, {})).toBeNull();
  }
});

test("English and Ukrainian strings have the same keys", () => {
  const en = Object.keys(dictionary.en).sort();
  const uk = Object.keys(dictionary.uk).sort();
  expect(uk).toEqual(en);
});

test("no model names or personal paths in repo text files", () => {
  const bad = /claude-(opus|sonnet|haiku|fable)|\bC:\\Users\\/i;
  const walk = (d: string): string[] =>
    fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
      if (e.name === "node_modules" || e.name === "dist" || e.name === ".git") return [];
      const p = path.join(d, e.name);
      return e.isDirectory() ? walk(p) : [p];
    });
  for (const f of walk(root)) {
    if (!/\.(ts|tsx|js|css|md|json|html|yml)$/.test(f) || f.endsWith("bun.lock") || f.endsWith("skeleton.test.ts")) continue;
    expect(bad.test(fs.readFileSync(f, "utf8")), f).toBe(false);
  }
});
