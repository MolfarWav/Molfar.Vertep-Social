# Code copied between plugins

A plugin runs alone in a sandbox and cannot import another file. Shared code is therefore copied between `// <name>` and `// </name>`
markers, and a test keeps the copies identical. `map` lists the holders of each block. Change every copy, in one commit.

| Block | What it gives | Pinned by |
| --- | --- | --- |
| `clock-shared` | the local day, the 3-hour band, the status of a schedule | `test/city-clock.test.ts` |
| `city-shared` | `cityNow`: where a character is | `test/city-readers.test.ts` |
| `growth-shared` | `grownProfile` and the lines on skills, aim, meeting, mood | `test/growth.test.ts` |
| `relation-shared` | levels, ties, the tone between characters | `test/relations.test.ts` |
| `ceiling-shared` | `overCeiling`: drops plainly explicit text | `test/community-life.test.ts` |
| `public-facts-shared` | facts the user told openly | `test/public-facts.test.ts` |
| `chat-life-shared` | one rumour for a chat | `test/chat-life.test.ts` |
| `lore-shared`, `lore-inbox-shared` | picking entries; filing suggestions | `test/lore.test.ts`, `test/lore-community.test.ts` |
| `book-shared` | the book of life: chapters, the budgets, `bookPick`, `bookBlock` (life, messenger, forum) | `test/book.test.ts` |
| `invite-shared` | `inviteOf` | `test/invites.test.ts` |
| `promise-shared` | agreements as text | `test/promises.test.ts` |
| `images-shared`, `stickers-shared` | markers in a model's answer | `test/pictures.test.ts`, `test/stickers-characters.test.ts` |
| `preset-shared`, `preset-surface`, `preset-stock`, `preset-classic` | generated: `node scripts/build-presets.mjs` | `test/presets.test.ts` |

## Traps
- Never edit a `preset-*` block by hand: the sources are in `scripts/presets/`.
- The sandbox has no Unicode property escapes in regular expressions: write letter ranges.
- Some single functions are pinned copies without markers (`artOf`, `relationLine`, `activePersonaId`): a failing test names them.
- `handleRoute` returns null for a path that is not its own; the engine asks the plugins one after another. Its `manifest.json` names the same paths in `routes`, and the engine (1.31.0 and later) runs it only for those (`test/plugin-routes.test.ts`).
