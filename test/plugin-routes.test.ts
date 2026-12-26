// The engine asks every plugin of the app in turn and takes the first answer that is not null.
// A plugin that answers a path of another one, even with a 404, hides that other plugin.
import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dir, "..", "plugins");
const host = { fs: { exists: () => false, read: () => "", list: () => [], write() {}, remove() {} }, llm: { results: {}, request() {} } };
const plugins = readdirSync(root).filter((id) => JSON.parse(readFileSync(path.join(root, id, "manifest.json"), "utf8")).permissions.includes("routes"));
/** The first part of every path a plugin owns; the default is its own name. */
const OWNS: Record<string, string[]> = { profiles: ["profiles", "you", "settings"], festivals: ["calendar", "festivals"] };
const ownsOf = (id: string): string[] => OWNS[id] ?? [id];

// The engine (1.31.0 and later) runs a plugin only for the paths its manifest names, so a path left out there is a 404.
test("every manifest names the paths its plugin owns", () => {
  for (const id of plugins) {
    const { routes } = JSON.parse(readFileSync(path.join(root, id, "manifest.json"), "utf8"));
    expect(routes, id).toEqual(ownsOf(id).map((p) => `/${p}`));
  }
});

for (const id of plugins) {
  test(`${id} leaves the paths of the other plugins alone`, async () => {
    const plugin = await import(path.join(root, id, "plugin.js"));
    const foreign = ["nobody", ...plugins.filter((x) => x !== id).flatMap(ownsOf)].flatMap((p) => [`/${p}`, `/${p}/x`]);
    for (const p of foreign) for (const method of ["GET", "POST", "PUT", "DELETE"]) {
      expect(plugin.handleRoute({ method, path: p, query: {}, body: {} }, host) ?? null, `${method} ${p}`).toBeNull();
    }
  });
}

// The list above is written by hand; these two read the code. The calendar was a 404 in 0.24.0 because the list left it out too.
const routesOf = (id: string): string[] => JSON.parse(readFileSync(path.join(root, id, "manifest.json"), "utf8")).routes ?? [];
const covers = (routes: string[], p: string) => routes.some((r) => p === r || p.startsWith(`${r}/`));

test("a manifest names every path its plugin compares a request with", () => {
  const missed = new Set<string>();
  for (const id of plugins) {
    const code = readFileSync(path.join(root, id, "plugin.js"), "utf8");
    for (const m of code.matchAll(/\b(?:path|req\.path|p)\s*(?:===|!==)\s*"(\/[a-z][\w/-]*)"|\b(?:path|req\.path|p)\.startsWith\("(\/[a-z][\w/-]*)"\)/g)) {
      const p = (m[1] ?? m[2]).replace(/\/$/, "");
      if (!covers(routesOf(id), p)) missed.add(`${id}: ${p}`);
    }
  }
  expect([...missed]).toEqual([]);
});

test("every path the page asks for belongs to a plugin", () => {
  const all = plugins.flatMap(routesOf);
  const src = path.join(root, "..", "src");
  const missed = new Set<string>();
  for (const f of readdirSync(src, { recursive: true }) as string[]) {
    if (!/\.tsx?$/.test(f)) continue;
    for (const m of readFileSync(path.join(src, f), "utf8").matchAll(/"(?:GET|POST|PUT|PATCH|DELETE)",\s*["`](\/[a-z][\w-]*)/g)) if (!covers(all, m[1])) missed.add(`${f}: ${m[1]}`);
  }
  expect([...missed]).toEqual([]);
});
