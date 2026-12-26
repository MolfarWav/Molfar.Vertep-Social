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
  crossings: { permissions: ["routes", "fs"] },
  // festivals (local work): the evenings of the town and the calendar; dates and guests are worked out by code. Writes only festivals.json. No model call, no network.
  festivals: { permissions: ["routes", "fs", "schedule"] },
  forum: { permissions: ["routes", "fs", "llm", "schedule"] },
  // growth (local work): how characters change with time; reads what the other plugins stored, one model call per character about once a week, writes only growth/. No network.
  growth: { permissions: ["routes", "fs", "llm", "schedule"] },
  // goals (local work): what a character goes for on its own; one model call per aim, code moves the steps, writes only goals/. No network.
  goals: { permissions: ["routes", "fs", "llm", "schedule"] },
  // meetings (local work): two characters meet in the City; one model call per meeting, writes only meetings.json. No network.
  meetings: { permissions: ["routes", "fs", "llm", "schedule"] },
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
  // lore (local work): the authored world and each character's own life; the user writes it, scenes and the Messenger read it. One model call of its own (the line "what happened" for an event that is over, a proposal the user decides on), so llm and schedule. No network.
  lore: { permissions: ["routes", "fs", "llm", "schedule"] },
  messenger: { permissions: ["routes", "fs", "llm", "schedule"] },
  // presets (local work): the preset files (stock, the user's own, the choices) and the routes that edit them; no model call. The schedule only writes the stock files, which the surface plugins read themselves.
  presets: { permissions: ["routes", "fs", "schedule"] },
  profiles: { permissions: ["routes", "fs", "llm", "peer"] },
  scenes: { permissions: ["routes", "fs", "llm", "schedule"] },
  stickers: { permissions: ["routes", "fs", "network"], networkHosts: ["raw.githubusercontent.com"] },
  stories: { permissions: ["routes", "fs", "llm", "schedule"] },
  // tales (local work): the stories of the town, ready texts played by code; writes only tales.json. No model call, no network.
  tales: { permissions: ["routes", "fs", "schedule"] },
  // worldevents (local work): the runner that starts the events the user's rules describe and writes the log the Lore plugin reads. A seeded roll, no model call, no network.
  worldevents: { permissions: ["routes", "fs", "schedule"] },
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
