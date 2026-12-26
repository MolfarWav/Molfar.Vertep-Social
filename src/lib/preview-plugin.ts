// The design preview runs some plugins in the page (the calendar, the town stories, a place of the user's own). Their code is asked from the
// preview's server while it runs, never imported by name: the engine hides `plugins/` from an app's builder, so a written-out import is a
// build error for everyone who installs the app (`test/skeleton.test.ts` keeps it out). `preview-city.ts` and `scripts/shot.cjs` serve it.

export function previewPlugin(id: "city" | "festivals" | "tales"): Promise<any> {
  const at = `/plugins/${id}/plugin.js`;
  return import(at);
}
