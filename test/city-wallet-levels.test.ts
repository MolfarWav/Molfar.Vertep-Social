// Skill levels: experience becomes levels, levels add to a work action's pay. The plugin and the page keep one copy of each rule each; this pins them together.
import { expect, test } from "bun:test";
import path from "node:path";
import { levelOf as pageLevel, payFor as pagePay } from "@/screens/city/wallet-rules";

const city = await import(path.resolve(import.meta.dir, "../plugins/city/plugin.js"));

test("level n needs 5n(n+1)/2 experience, at most 10", () => {
  const at = [0, 4, 5, 14, 15, 29, 30, 49, 50, 274, 275, 100000];
  expect(at.map((x) => city.levelOf(x))).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 9, 10, 10]);
  expect([0, 5, 275].map(city.nextLevelAt)).toEqual([5, 15, null]);
});

test("the page and the plugin agree on levels and pay for many experience values", () => {
  const a = { id: "shift", kind: "work", label: "x", minutes: 60, pay: 30, xp: { cooking: 1, trade: 1 } } as const;
  for (let xp = 0; xp <= 400; xp += 3) {
    expect(pageLevel(xp)).toBe(city.levelOf(xp));
    const skills = { cooking: xp, trade: Math.floor(xp / 2) };
    expect(pagePay(a as any, skills)).toBe(city.payFor({ skills }, a));
  }
});

test("pay grows 10% a level, at most doubles, and a skill the action does not train does not count", () => {
  const a = { kind: "work", pay: 30, xp: { cooking: 1 } };
  expect(city.payFor({ skills: {} }, a)).toBe(30);
  expect(city.payFor({ skills: { cooking: 5 } }, a)).toBe(33);
  expect(city.payFor({ skills: { cooking: 30 } }, a)).toBe(39);
  expect(city.payFor({ skills: { cooking: 275 } }, a)).toBe(60);
  expect(city.payFor({ skills: { trade: 275 } }, a)).toBe(30);
  expect(city.payFor({ skills: { cooking: 275, trade: 275 } }, { ...a, xp: { cooking: 1, trade: 1 } })).toBe(60);
});

test("a shift raises the skill, a new level is logged once, and the next shift pays the bonus", () => {
  const files = new Map<string, string>([
    ["settings.json", JSON.stringify({ tzOffset: 0 })],
    ["you.json", JSON.stringify({ active: "p1", personas: [{ id: "p1", name: "Ann", hue: 10, about: "" }] })],
    ["city/residents/u-p1.json", JSON.stringify({ v: 1, wallet: 0, at: "shop", skills: { trade: 4 } })],
  ]);
  const fsx: any = { read: (p: string) => { if (!files.has(p)) throw new Error("ENOENT"); return files.get(p)!; }, write: (p: string, c: string) => void files.set(p, c), remove: (p: string) => void files.delete(p), list: () => { throw new Error("ENOENT"); } };
  const host = { fs: fsx };
  const D = Date.UTC(2026, 11, 16, 10, 0, 0);
  const at = <T,>(t: number, fn: () => T): T => { const n = Date.now; Date.now = () => t; try { return fn(); } finally { Date.now = n; } };
  const act = (t: number) => at(t, () => city.handleRoute({ method: "POST", path: "/city/act", body: { place: "shop", action: "shift" } }, host));
  expect(act(D).json.you.busy.pay).toBe(30);
  const done = at(D + 61 * 60000, () => city.handleRoute({ method: "GET", path: "/city/you" }, host).json.you);
  expect(done.skills.business).toBe(5);
  expect(done.levels.business).toEqual({ level: 1, next: 15 });
  expect(done.log.filter((l: any) => l.kind === "level")).toHaveLength(1);
  expect(done.log.map((l: any) => l.kind)).toEqual(["level", "work"]);
  expect(done.log.find((l: any) => l.kind === "level")).toMatchObject({ skill: "business", level: 1 });
  expect(act(D + 90 * 60000).json.you.busy.pay).toBe(33);
});
