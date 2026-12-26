# Presets: the instruction layer

## What it does
A preset is ordered text sections with pickers around the data blocks a plugin builds. Design: `docs/PRESETS.md`. State and open questions:
`docs/PRESETS-OPEN.md`. All shipped texts in one file: `docs/PRESET-TEXTS.md`.

| Slot | Used by | Default |
| --- | --- | --- |
| messenger | messenger, clubs, chatter | Soul |
| forum | forum, journal posts and comments, stories | Soul |
| scene | scenes | Narrator |

## Owners
- `plugins/presets/plugin.js`: `WIRED`, `viewOf`, `fromForeign`, `handleRoute`.
- `scripts/presets/engine.js`: `presetClean`, `presetVerify`, `presetRender`, `presetCompose`, `presetActive`.
- `scripts/presets/surface.js`: `innerBlock`, `temperamentLine`, `planRoom`.
- `scripts/build-presets.mjs`: writes every generated block and the text listing.
- `src/screens/settings/presets.tsx`, `src/screens/settings/presets-api.ts`: `PresetWindow`, `SectionEditor`, `locName`.

## Rules
- Locked lines (language, out-of-character rule, markers) are added by code after the preset, so no preset can drop them.
- A preset that does not verify is never used; Classic stands in.
- Classic is pinned to fixtures. Leave them alone unless the owner wants Classic to change.

## If you change X, also touch Y
- A stock text: `scripts/presets/stock/` or `scripts/presets/passages/`, then `node scripts/build-presets.mjs`.
- A new data block: the plugin, the list of known blocks, the stock presets, and Classic's fixture when its output changes.
- The settings screen: check it with `scripts/mock-compare.cjs` against its concept board (the boards are kept by the owner, outside this repository).

## Not built
Import on a phone; a prompt peek for clubs, chatter, journal and stories.
