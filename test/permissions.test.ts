import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";

// What Social may do, pinned (Molfar.Vertep#388). The sandbox and the grants are engine code and are tested in the engine repo
// (test/security.test.ts, test/malicious-plugin.test.ts); what this repo owns is what it ASKS for. A plugin that gains a
// permission, a network host or a read on Roleplay data fails here, so the widening is a visible line in the review, not a side
// effect of another change. To widen on purpose: change the table below in the same commit and say why in its message.

const root = path.resolve(import.meta.dir, "..");
const read = (rel: string) => JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));

const PLUGINS: Record<string, { permissions: string[]; networkHosts?: string[] }> = {
  chatter: { permissions: ["routes", "fs", "llm", "schedule"] },
  city: { permissions: ["routes", "fs", "schedule"] },
  clubs: { permissions: ["routes", "fs", "llm", "schedule"] },
  forum: { permissions: ["routes", "fs", "llm", "schedule"] },
  journal: { permissions: ["routes", "fs", "llm", "schedule"] },
  life: {
    permissions: ["routes", "fs", "llm", "schedule", "network"],
    networkHosts: [
      "api.open-meteo.com",
      "en.wikipedia.org",
      "feeds.bbci.co.uk",
      "geocoding-api.open-meteo.com",
      "uk.wikipedia.org",
      "variety.com",
      "www.animenewsnetwork.com",
      "www.eurointegration.com.ua",
      "www.nasa.gov",
      "www.pcgamer.com",
      "www.pravda.com.ua",
      "www.reddit.com",
    ],
  },
  messenger: { permissions: ["routes", "fs", "llm", "schedule"] },
  profiles: { permissions: ["routes", "fs", "llm", "peer"] },
  stickers: { permissions: ["routes", "fs", "network"], networkHosts: ["raw.githubusercontent.com"] },
  stories: { permissions: ["routes", "fs", "llm", "schedule"] },
};

test("every plugin folder is in the table, and the table names no missing plugin", () => {
  const dirs = fs
    .readdirSync(path.join(root, "plugins"), { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(root, "plugins", d.name, "manifest.json")))
    .map((d) => d.name)
    .sort();
  expect(dirs).toEqual(Object.keys(PLUGINS).sort());
});

for (const [id, want] of Object.entries(PLUGINS)) {
  test(`${id}: asks for exactly its permissions and network hosts`, () => {
    const m = read(`plugins/${id}/manifest.json`);
    expect([...m.permissions].sort()).toEqual([...want.permissions].sort());
    expect([...(m.networkHosts ?? [])].sort()).toEqual([...(want.networkHosts ?? [])].sort());
    // a host list without the permission (or the other way round) would be a manifest that says one thing and does another
    expect(m.permissions.includes("network")).toBe((want.networkHosts ?? []).length > 0);
  });
}

test("the app reads only these Roleplay files", () => {
  const m = read("manifest.json");
  expect(m.reads.map((r: { app: string; paths: string[] }) => ({ app: r.app, paths: [...r.paths].sort() }))).toEqual([
    { app: "roleplay", paths: ["characters/*/card.json", "litopys/portraits.json", "meanwhile/feed.json", "personas/*.json"] },
  ]);
});
