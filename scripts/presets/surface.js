// What a preset-reading surface does with a profile besides its data blocks (docs/PRESETS.md, sections 5 and 6): the inner life as text, the reply
// length under the size picker, the room a hidden plan needs. Identical in every plugin that reads presets; `scripts/build-presets.mjs` writes the
// copies from scripts/presets/surface.js, so the words the temperament key speaks of cannot drift between surfaces.
const INNER_TRAIT_WORDS = { dominance: ["yielding", "dominant"], confidence: ["unsure", "confident"], shyness: ["bold", "shy"], patience: ["impatient", "patient"], curiosity: ["incurious", "curious"] };
const INNER_SPECTRA_WORDS = {
  introvert_extrovert: ["introverted", "extroverted"],
  cautious_reckless: ["cautious", "reckless"],
  reserved_emotional: ["reserved", "emotional"],
  lawful_rebellious: ["law-abiding", "rebellious"],
  suspicious_trusting: ["suspicious", "trusting"],
  pessimist_optimist: ["pessimistic", "optimistic"],
};

/**
 * The temperament of a profile as one line of the words the preset's key uses ("shy, patient, rather reserved"), or "". A trait counts at 70 and over (the
 * second word) or 30 and under (the first); a spectrum outside 45 to 55, plainly at 25 or less and 75 or more, otherwise "rather ...". The same thresholds as
 * Roleplay's temperament line, so a card's Soul reads the same way.
 */
export function temperamentLine(p) {
  const n = isObj(p) && isObj(p.inner) ? p.inner : null;
  if (!n) return "";
  const words = [];
  for (const k of Object.keys(INNER_TRAIT_WORDS)) {
    const v = isObj(n.traits) ? n.traits[k] : undefined;
    if (typeof v !== "number") continue;
    if (v >= 70) words.push(INNER_TRAIT_WORDS[k][1]);
    else if (v <= 30) words.push(INNER_TRAIT_WORDS[k][0]);
  }
  for (const k of Object.keys(INNER_SPECTRA_WORDS)) {
    const v = isObj(n.spectra) ? n.spectra[k] : undefined;
    if (typeof v !== "number" || (v >= 45 && v <= 55)) continue;
    const w = INNER_SPECTRA_WORDS[k][v < 50 ? 0 : 1];
    words.push(v <= 25 || v >= 75 ? w : "rather " + w);
  }
  return words.join(", ");
}

/** "Who you are inside": the temperament line, what the character wants and fears, how it acts under strain and what it holds dear or what hurts. Empty without an inner life. */
export function innerBlock(p) {
  const n = isObj(p) && isObj(p.inner) ? p.inner : null;
  if (!n) return "";
  const lines = [];
  const t = temperamentLine(p);
  lines.push("Who you are inside" + (t ? " (temperament: " + t + ")" : "") + ":");
  const some = (a) => (Array.isArray(a) ? a.map((x) => str(x)).filter(Boolean) : []);
  if (some(n.wants).length) lines.push("You want: " + some(n.wants).slice(0, 5).join("; ") + ".");
  if (some(n.fears).length) lines.push("You fear: " + some(n.fears).slice(0, 5).join("; ") + ".");
  if (str(n.coping)) lines.push("Under strain you: " + cut(str(n.coping), 300));
  if (str(n.lived)) lines.push("What you have lived through, and what is still new to you: " + cut(str(n.lived), 400));
  if (str(n.self)) lines.push("How you see yourself: " + cut(str(n.self), 400));
  if (str(n.blind)) lines.push("What you do not see about yourself (it shows in what you do; you never say it and would not agree): " + cut(str(n.blind), 400));
  if (str(n.think)) lines.push("How you think: " + cut(str(n.think), 400));
  if (some(n.soft).length) lines.push("What matters to you: " + some(n.soft).slice(0, 6).join("; ") + ".");
  return lines.length > 1 ? lines.join("\n") : t ? lines[0].replace(/:$/, ".") : "";
}

/** Extra tokens a reply may need for a hidden plan, from the preset's picker named "plan" (Small, Big). */
export function planRoom(active) {
  const pick = isObj(active) && isObj(active.picks) && isObj(active.picks.plan) ? active.picks.plan.id : "";
  return pick === "big" ? 700 : pick === "small" ? 300 : 0;
}

/** The reply length that counts for a profile under the active preset: its own (0 short, 1 medium, 2 long) moved by the preset's size picker. */
export function lengthWith(p, active) {
  const v = isObj(p) && isObj(p.voice) ? p.voice : {};
  const own = [0, 1, 2].includes(v.length) ? v.length : 1;
  if (!isObj(active)) return own;
  return Math.max(0, Math.min(2, own + presetSizeShift(active.preset, active.picks)));
}
