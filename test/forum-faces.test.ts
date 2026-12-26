// The forum's list rows (topic rows, last posts, search hits) carry a name and no picture: the plugin sends `faces`, pictures by name.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const src = readFileSync("plugins/forum/plugin.js", "utf8").replace(/\r\n/g, "\n");
const cut = (name: string): string => src.slice(src.indexOf(`function ${name}(`), src.indexOf("\n}\n", src.indexOf(`function ${name}(`)) + 2);

const facesOf = new Function("loadProfiles", "youPersonas", `${cut("facesOf")}\nreturn facesOf;`)(
  () => [],
  () => ({ personas: [{ name: "Ann", picture: "/v1/assets/ann" }] }),
) as (fsx: unknown, profiles: { name: string; picture: string }[]) => Record<string, string>;

describe("the forum's faces", () => {
  test("characters and personas with a picture are named; one without is not", () => {
    expect(facesOf(null, [{ name: "Mavka", picture: "/v1/assets/m" }, { name: "Lis", picture: "" }])).toEqual({ Mavka: "/v1/assets/m", Ann: "/v1/assets/ann" });
  });

  test("a name two of them share shows nobody's face", () => {
    expect(facesOf(null, [{ name: "Ann", picture: "/v1/assets/other" }, { name: "Lis", picture: "" }, { name: "Lis", picture: "/v1/assets/l" }])).toEqual({});
  });
});
