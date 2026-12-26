// Settings: the groups of blocks (one list for a desktop and a phone) and the state lines of the parts inside a block.
import { expect, test } from "bun:test";
import { dictionary } from "@/i18n/index";
import { countOn } from "@/screens/settings/fold-summary";
import { SETTINGS_GROUPS } from "@/screens/settings/groups";
import { LOOK } from "@/screens/settings/tone";

test("every block of the settings stands in one group, once, and has its names in the dictionary", () => {
  const all = SETTINGS_GROUPS.flatMap((g) => g.items);
  expect([...all].sort()).toEqual(Object.keys(LOOK).sort() as never);
  expect(new Set(all).size).toBe(all.length);
  for (const g of SETTINGS_GROUPS) expect(dictionary.en[`settings.groups.${g.id}` as never]).toBeTruthy();
  for (const b of all) for (const k of [`settings.section.${b}`, `settings.tile.${b}`]) expect([k, !!dictionary.en[k as never]]).toEqual([k, true]);
});

test("nothing stands after the block that erases", () => {
  expect(SETTINGS_GROUPS.at(-1)?.items.at(-1)).toBe("reset");
});

test("a part says how much of it is on, and 'Off' when nothing is", () => {
  const t = ((k: string, v?: object) => (v ? `${k} ${JSON.stringify(v)}` : k)) as never;
  expect(countOn(t, [true, false, true])).toBe('settings.fold.count {"on":2,"all":3}');
  expect(countOn(t, [false, false])).toBe("settings.fold.off");
});
