// Where a scene's narration is drawn: which entry is on the stage (`narrOf`) and the stored choice, apart for a computer and a phone.
import { expect, test } from "bun:test";
import path from "node:path";
import { DEFAULT_NARR_VIEW, NARR_MODES } from "../src/screens/city/narr-view";
import { narrOf } from "../src/screens/city/scene-rules";

const root = path.resolve(import.meta.dir, "..");
const presets = await import(path.join(root, "plugins/presets/plugin.js"));

const entry = (id: string, by: string) => ({ id, by, name: "", hue: 0, picture: "", at: 0, mine: by === "me", ...(by === "narrator" ? { do: id } : { say: id }) });
const shown = (...rows: [string, string][]) => narrOf(rows.map(([id, by]) => entry(id, by)))?.id ?? null;

test("the stage shows the narration of the latest turn only", () => {
  const premise: [string, string] = ["premise", "narrator"];
  const open: [string, string][] = [premise, ["hi", "anna"]];
  expect(shown()).toBeNull();
  // the premise has its own card
  expect(shown(...open)).toBeNull();
  const first: [string, string][] = [...open, ["u1", "me"], ["rain", "narrator"], ["a1", "anna"]];
  expect(shown(...first)).toBe("rain");
  // the user's words are not answered yet: the turn before stays
  expect(shown(...first, ["u2", "me"])).toBe("rain");
  expect(shown(...first, ["u2", "me"], ["u3", "me"])).toBe("rain");
  // a turn that brought none takes it off; a newer one replaces it
  expect(shown(...first, ["u2", "me"], ["a2", "anna"])).toBeNull();
  expect(shown(...first, ["u2", "me"], ["bell", "narrator"], ["a2", "anna"])).toBe("bell");
});

test("the choice is stored apart for a computer and a phone, and junk changes nothing", () => {
  expect([...NARR_MODES]).toEqual(presets.NARR_MODES);
  const files = new Map<string, string>();
  const fs = {
    read: (p: string) => {
      if (!files.has(p)) throw new Error("ENOENT");
      return files.get(p)!;
    },
    write: (p: string, c: string) => void files.set(p, c),
  };
  const call = (method: string, body?: unknown) => presets.handleRoute({ method, path: "/presets/view", body }, { fs }).json.narr;
  expect(call("GET")).toEqual(DEFAULT_NARR_VIEW);
  expect(call("POST", { phone: "above" })).toEqual({ desk: DEFAULT_NARR_VIEW.desk, phone: "above" });
  expect(call("POST", { desk: "step", phone: "sideways" })).toEqual({ desk: "step", phone: "above" });
  expect(call("GET")).toEqual({ desk: "step", phone: "above" });
});
