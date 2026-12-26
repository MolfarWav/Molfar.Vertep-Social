// Where the narration of a scene ("narr") is drawn on the stage, chosen apart for a computer and for a phone (Settings > Presets).
// The presets plugin keeps the choice in `presets/view.json`; the design preview keeps it in the page (`?narr=above|top|step` sets both).
import { PREVIEW, call } from "@/lib/api";

/** above: a block over the speaker's line. top: a caption under the top bar. step: in the speaker's box first, the line after a press. */
export const NARR_MODES = ["above", "top", "step"] as const;
export type NarrMode = (typeof NARR_MODES)[number];
export interface NarrView {
  desk: NarrMode;
  phone: NarrMode;
}
export const DEFAULT_NARR_VIEW: NarrView = { desk: "top", phone: "step" };

const mode = (v: unknown, dflt: NarrMode): NarrMode => (NARR_MODES.includes(v as NarrMode) ? (v as NarrMode) : dflt);

let fake: NarrView | null = null;
function preview(): NarrView {
  if (!fake) {
    const q = new URLSearchParams(window.location.search).get("narr");
    fake = { desk: mode(q, DEFAULT_NARR_VIEW.desk), phone: mode(q, DEFAULT_NARR_VIEW.phone) };
  }
  return fake;
}

export async function loadNarrView(): Promise<NarrView> {
  if (PREVIEW) return preview();
  return (await call<{ narr: NarrView }>("GET", "/presets/view")).narr;
}

/** Changes one of the two or both, and answers with what is stored now. */
export async function saveNarrView(change: Partial<NarrView>): Promise<NarrView> {
  if (PREVIEW) {
    fake = { ...preview(), ...change };
    return fake;
  }
  return (await call<{ narr: NarrView }>("POST", "/presets/view", change)).narr;
}
