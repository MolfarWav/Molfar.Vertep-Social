# Presets: open items after step 6

State on 2026-12-20, branch `city`, local only. Spec: `docs/PRESETS.md`. Boards: `docs/concepts/presets.html`, `docs/concepts/m1.html`.
Steps 0 to 6 are committed. Next in the build order (section 14 of the spec): step 7.

## Done in step 6
- Clubs and chatter read the Messenger preset; journal posts, journal comments and stories read the Forum preset. Each Classic is pinned byte for
  byte to the old hand-written prompt (`test/fixtures/side-classic.json`; `.gitignore` does not hide it). Commit the fixture with the tests.
- Import of a Roleplay or SillyTavern preset: a copy of the surface's Classic with the file's texts switched off, marked where macros are unknown
  or an "if" is broken. Tried on four real Roleplay presets: with one made active, the Messenger prompt stayed the Classic one.

## Open after step 6
- Decided (owner, 2026-12-20): clubs, chatter, journal and stories keep **Soul** as the default, at several times more input tokens than before.
- A preset copy made before step 6 speaks of a private chat in a club. No migration.
- The Prompt peek does not show the four side surfaces; a phone has no import.
- Clubs, chatter, journal and stories were run against real models once (see below). Importing a preset was not tried with a model.

## Done in step 5
- Narrator: Scenes (the default of the scenes) and Classic: Scenes (the two old prompts, pinned byte for byte). The scenes read their slot; the
  Scenes row and its Prompt peek work in Settings > Presets.
- `narr`, `event`, the scene engine (idle, hold, no repeats, nothing in an explicit scene), lines a turn, prose length.
- Emotional text: eight tags, a whitelist parser on the page, CSS, stripped everywhere but the stage and History.
- `narr` on the stage: three places (above the line, at the top, in the bubble), chosen apart for a computer and a phone in Settings > Presets.
  Defaults: top on a computer, in the bubble on a phone (the owner confirmed the "Next" step on a phone).
- The design preview shows the shipped preset texts (`src/mock/preset-texts.ts`, generated).
- The owner confirmed the Pyrxpia / Sola permission (spec section 12). The scenes' emotional-text wording is the project's own and keeps the credit.
- `.gitignore` hid the new fixture (`scenes-*.json`); one line un-ignores `test/fixtures/scenes-classic.json`. Commit both together.

## Questions for the owner
- **Narrator as the default.** It mirrors "Soul is the default". Say if the scenes should start on Classic.
- **Where Soul is not worth its size.** The scenes, clubs, chatter, journal and stories were run once on three models
  (`PRESET_ONLY=town`; one run, two invented characters, a small sample). Input tokens a call, Classic then Soul or Narrator: scenes about
  1300 and 2400, clubs 500 and 2000, chatter 260 and 1850, journal 260 and 1800, stories 210 and 1700. In stories and journal posts the
  answers read the same in both arms. In clubs and chatter Soul wrote shorter, plainer lines on two models and longer ones on the third.
  The journal and stories share the Forum's slot, so trimming Soul for them means conditions on `mode` inside the preset. The owner: leave it as it is for now.
- **Narrator against Classic in scenes.** Narrator gave `narr` in 22 of 24 turns and fewer lines a turn (about 1.5 against 2), so in a scene
  of two one of them often only acts. One scene summary of 36 scene calls a side came back as broken JSON (Classic).
  Soul against Classic in the Messenger and the Forum (an earlier run): about four times the input tokens, a character's signature word
  repeated less, more questions. Asked in ((double brackets)), every answer said it is a program; asked without them, Soul never did.

## Not verified
- The real app (the engine): only tests with an in-memory file system, the design preview and the runs of `scripts/preset-check.mjs`.
- The accents on a phone, and the moving ones in motion (screenshots are still pictures).
- The design preview keeps the board's section list for each preset; it can be shorter than the shipped one.

## Notes for the next session
- Never edit a generated block by hand: change `scripts/presets/engine.js`, `scripts/presets/surface.js` or the files in `scripts/presets/stock/` and
  `scripts/presets/passages/`, then run `node scripts/build-presets.mjs`.
- Screenshots on this machine: `NODE_PATH=$(npm root -g)` and `CHROME=<path to chrome.exe>` for `scripts/shot.cjs` and `scripts/mock-compare.cjs`.
