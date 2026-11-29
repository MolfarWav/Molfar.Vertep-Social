import { expect, test } from "bun:test";
import path from "node:path";

// Roleplay's off-screen news in Social (MolfarWav/Molfar.Vertep#449 M4): the profiles plugin (the only one that may read Roleplay)
// copies the items of Roleplay's meanwhile/feed.json that concern a profile set to hear them into rp-news/feed.json; the forum may
// then start a topic about one item, told as the character's own news, once.
const profiles = await import(path.resolve(import.meta.dir, "../plugins/profiles/plugin.js"));
const forum = await import(path.resolve(import.meta.dir, "../plugins/forum/plugin.js"));

function makeHost(rp: Record<string, unknown> | null) {
  const files = new Map<string, string>();
  const host: any = {
    fs: {
      read: (p: string) => {
        if (!files.has(p)) throw new Error("ENOENT");
        return files.get(p)!;
      },
      write: (p: string, c: string) => void files.set(p, c),
      remove: (p: string) => void files.delete(p),
      list: (d: string) => {
        const out = [...files.keys()].filter((k) => k.startsWith(d + "/")).map((k) => k.slice(d.length + 1));
        if (!out.length) throw new Error("ENOENT");
        return out.sort();
      },
    },
    llm: { results: {}, request: () => {} },
  };
  if (rp) {
    host.peer = {
      apps: () => [{ app: "roleplay", paths: ["meanwhile/feed.json"] }],
      read: (app: string, rel: string) => {
        if (app !== "roleplay") throw new Error("peer read refused");
        if (!(rel in rp)) throw new Error("peer read: not found");
        return JSON.stringify(rp[rel]);
      },
      list: () => [],
    };
  }
  return { host, files };
}

const profile = (id: string, more: Record<string, unknown> = {}) => ({ id, name: id, source: "roleplay", from: { kind: "card", id: "card-" + id }, ...more });
const item = (id: string, more: Record<string, unknown> = {}) => ({ id, chatId: "c1", ref: "m1", kind: "event", at: 5, text: "Ilsa sold her ferry to the Guild.", people: ["Ilsa"], cardIds: ["card-ilsa"], visibility: "local", ...more });

test("an item reaches only a profile made from one of its cards that hears news", () => {
  const ps = [profile("ilsa", { rpNews: true }), profile("bram"), profile("cora", { rpNews: true })];
  expect(profiles.newsFor([item("c1-m1"), item("c1-m2", { cardIds: ["card-cora"], kind: "rumour" })], ps)).toEqual([
    { id: "c1-m1", kind: "event", text: "Ilsa sold her ferry to the Guild.", at: 5, profiles: ["ilsa"] },
    { id: "c1-m2", kind: "rumour", text: "Ilsa sold her ferry to the Guild.", at: 5, profiles: ["cora"] },
  ]);
  expect(profiles.newsFor([item("c1-m1")], [profile("ilsa")])).toEqual([]);
});

test("never a secret, and a soul of a narrator card only by its own name", () => {
  const soul = profile("ilsa", { rpNews: true, from: { kind: "card", id: "card-ilsa", key: "Mara" } });
  expect(profiles.newsFor([item("c1-m1", { visibility: "secret" })], [profile("ilsa", { rpNews: true })])).toEqual([]);
  expect(profiles.newsFor([item("c1-m1")], [soul])).toEqual([]);
  expect(profiles.newsFor([item("c1-m1", { people: ["Mara"] })], [soul]).length).toBe(1);
});

test("the switch is kept only on a profile made from a Roleplay card", () => {
  expect(profiles.cleanProfile({ name: "Ilsa", source: "roleplay", from: { kind: "card", id: "card-ilsa" }, rpNews: true }, "ilsa", 1, null).rpNews).toBe(true);
  expect(profiles.cleanProfile({ name: "Own", rpNews: true }, "own", 1, null).rpNews).toBeUndefined();
});

test("the route copies the news, and is closed without access to Roleplay", () => {
  const { host, files } = makeHost({ "meanwhile/feed.json": { v: 1, items: [item("c1-m1")] } });
  files.set("profiles/ilsa.json", JSON.stringify(profile("ilsa", { rpNews: true })));
  const out = profiles.handleRoute({ method: "POST", path: "/profiles/roleplay/news" }, host);
  expect(out.json).toEqual({ ok: true, state: "ready", items: 1 });
  expect(JSON.parse(files.get("rp-news/feed.json")!).items[0]).toMatchObject({ id: "c1-m1", profiles: ["ilsa"] });
  expect(profiles.handleRoute({ method: "POST", path: "/profiles/roleplay/news" }, makeHost(null).host).json).toEqual({ ok: false, state: "closed" });
  // no feed yet (Meanwhile never ran): an empty list, not an error
  const empty = makeHost({});
  expect(profiles.handleRoute({ method: "POST", path: "/profiles/roleplay/news" }, empty.host).json).toEqual({ ok: true, state: "ready", items: 0 });
});

test("the forum tells the character's own news once, a rumour as gossip", () => {
  const { host, files } = makeHost(null);
  files.set("rp-news/feed.json", JSON.stringify({ items: [{ id: "c1-m1", kind: "event", text: "Ilsa sold her ferry.", at: 5, profiles: ["ilsa"] }, { id: "c1-r1", kind: "rumour", text: "They say Bram cheats.", at: 9, profiles: ["ilsa"] }] }));
  const ilsa = { id: "ilsa", interests: [], rpNews: true };
  const first = forum.pickSubject(ilsa, { fsx: host.fs, now: 10 }, () => 0);
  expect(first.ref).toBe("rp-c1-r1");
  expect(first.text).toContain("A rumour you heard lately: They say Bram cheats.");
  // a roll over the share leaves it for later
  expect(forum.pickSubject(ilsa, { fsx: host.fs, now: 10 }, () => 0.99).ref ?? "").not.toContain("rp-");
  // without the switch: nothing of it
  expect(forum.pickSubject({ ...ilsa, rpNews: false }, { fsx: host.fs, now: 10 }, () => 0).ref ?? "").not.toContain("rp-");
  // told once: the forum's life-used list holds it
  files.set("forum/life-used.json", JSON.stringify({ ilsa: ["rp-c1-r1"] }));
  expect(forum.pickSubject(ilsa, { fsx: host.fs, now: 10 }, () => 0).ref).toBe("rp-c1-m1");
});
