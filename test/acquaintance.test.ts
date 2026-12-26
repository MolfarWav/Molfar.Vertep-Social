// How characters get to know each other by themselves: group chats, their own chats and journals count as talks (life), a pair starts a chat of
// its own (chatter), a forum topic becomes a club (clubs), a stranger comments under a public journal post (journal).
import { expect, test } from "bun:test";
import * as chatter from "../plugins/chatter/plugin.js";
import * as clubs from "../plugins/clubs/plugin.js";
import * as journal from "../plugins/journal/plugin.js";
import * as life from "../plugins/life/plugin.js";

const NOW = Date.UTC(2026, 0, 6, 12);
const HOUR = 3600000;
const names: Record<string, string> = { ann: "Ann", bo: "Bo", cy: "Cy" };
const nameOf = (id: string) => names[id] ?? "";
function mem(seed: Record<string, unknown>) {
  const files = new Map(Object.entries(seed).map(([k, v]) => [k, JSON.stringify(v)]));
  const fsx = {
    read: (p: string) => {
      if (!files.has(p)) throw new Error("ENOENT");
      return files.get(p)!;
    },
    write: (p: string, c: string) => void files.set(p, c),
    remove: (p: string) => void files.delete(p),
    list: (d: string) => [...files.keys()].filter((k) => k.startsWith(d + "/") && !k.slice(d.length + 1).includes("/")).map((k) => k.slice(d.length + 1)),
  };
  return { files, fsx, get: (p: string) => JSON.parse(files.get(p)!) };
}
const profile = (name: string) => ({ name, about: "x", schedule: Array.from({ length: 8 }, () => Array(7).fill("online")), interests: [], voice: {} });
const people = Object.fromEntries(Object.entries(names).map(([id, n]) => [`profiles/${id}.json`, profile(n)]));

test("life: a line right after another's is a talk between the two; the user's lines only break the chain, old lines are not counted twice", () => {
  const town = {
    clubs: [{ members: ["ann", "bo", "cy"], messages: [{ by: "ann", at: 5, text: "old" }, { by: "bo", at: 11, text: "a" }, { by: "ann", at: 12, text: "b" }, { by: "me", at: 13, text: "c" }, { by: "ann", at: 14, text: "d" }, { by: "cy", at: 15, text: "e" }] }],
    pairs: [{ a: "ann", b: "bo", messages: [{ by: "ann", at: 20, text: "hi" }] }],
    posts: [{ owner: "cy", comments: [{ by: "ann", at: 30, text: "nice" }, { by: "cy", at: 31, text: "thanks" }] }],
  };
  const e = life.communityEvents("ann", town, nameOf, 10).map((x: any) => [x.key, x.at, x.fromMe, x.toMe, x.said]);
  expect(e).toEqual([["c:bo", 11, 0, 1, ""], ["c:bo", 12, 1, 0, ""], ["c:cy", 15, 0, 1, ""], ["c:bo", 20, 1, 0, ""], ["c:cy", 30, 1, 0, ""], ["c:cy", 31, 0, 1, ""]]);
  // somebody else's journal is nobody's business here
  expect(life.communityEvents("bo", { clubs: [], pairs: [], posts: town.posts }, nameOf, 10)).toEqual([]);
});

test("chatter: two who have spoken start a chat of their own, one pair a day; one the user removed or turned off stays so", () => {
  const met = (key: string, toMe: number, feel = 0) => ({ people: [{ key, name: "x", toMe, fromMe: 0, feel }] });
  const s = { on: true, perDay: 4, tz: 0 };
  const w = mem({ ...people, "life/people/ann.json": met("c:bo", 2), "life/people/cy.json": met("c:bo", 0) });
  expect(chatter.autoPair(w.fsx, { ...s, on: false }, NOW, () => 0)).toBe("");
  expect(chatter.autoPair(w.fsx, s, NOW, () => 0)).toBe("ann__bo");
  expect(w.get("chatter/ann__bo.json").on).toBe(true);
  chatter.handleRoute({ method: "POST", path: "/chatter/remove", body: { key: "ann__bo" } }, { fs: w.fsx });
  // seen, but never spoken to: no pair; the removed one does not return
  expect(chatter.autoPair(w.fsx, s, NOW + 25 * HOUR, () => 0)).toBe("");
  w.fsx.write("life/people/cy.json", JSON.stringify(met("c:bo", 3)));
  expect(chatter.autoPair(w.fsx, s, NOW + HOUR, () => 0)).toBe("");
  expect(chatter.autoPair(w.fsx, s, NOW + 25 * HOUR, () => 0)).toBe("bo__cy");
  const cold = mem({ ...people, "life/people/ann.json": met("c:bo", 9, -5) });
  expect(chatter.autoPair(cold.fsx, s, NOW, () => 0)).toBe("");
});

test("clubs: a forum topic that brought three together becomes the Moderator's club", () => {
  const topic = (ids: string[]) => ({ "forum/topics/t.json": { title: "Old wells of the town", lastAt: NOW - HOUR, posts: [{ by: "ann", at: NOW - HOUR, text: "x", react: { "+": ids } }] } });
  const s = { on: true, mod: true, tz: 0 };
  expect(clubs.modClub(mem({ ...people, ...topic(["bo", "me"]) }).fsx, s, NOW, () => 0)).toBeNull();
  const made = clubs.modClub(mem({ ...people, ...topic(["bo", "cy"]) }).fsx, s, NOW, () => 0);
  expect(made).toMatchObject({ interest: "Old wells of the town", by: "mod" });
  expect(made.members.sort()).toEqual(["ann", "bo", "cy"]);
  // a long title is cut between words
  const long = topic(["bo", "cy"]);
  long["forum/topics/t.json"].title = "A documentary about the care home by the northern sea";
  expect(clubs.modClub(mem({ ...people, ...long }).fsx, s, NOW, () => 0).name).toBe("A documentary about the care home club");
});

test("journal: a stranger may speak up under a post for everyone, not under one for friends, and not someone at odds", () => {
  const pick = (visible: string, feel?: number) => {
    const w = mem({ "journal/ann.json": { posts: [{ id: "p1", at: NOW - HOUR, title: "", text: "Snow.", visible, by: "model" }] }, ...(feel === undefined ? {} : { "life/people/bo.json": { people: [{ key: "c:ann", name: "Ann", lvl: "slight", feel }] } }) });
    const who = (id: string) => ({ id, name: names[id], lifeOn: true, schedule: profile("x").schedule });
    return journal.pickCommenter({ fsx: w.fsx, settings: { comments: true, commentsPerDay: 2, lifeOn: true, tz: 0 }, state: { ccounts: {}, cfailedAt: {}, cpending: {} }, profiles: [who("ann"), who("bo")], now: NOW }, () => 0);
  };
  expect(pick("all")).toMatchObject({ owner: "ann", owed: false, profile: { id: "bo" } });
  expect(pick("friends")).toBeNull();
  expect(pick("all", -5)).toBeNull();
});
