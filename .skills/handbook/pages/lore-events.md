# Lore and world events

## What it does
Short authored facts: one world book for all and a book per character. Prompts read the entries that fit. Models may only suggest, the user
accepts. The runner rolls the user's event rules once a day.

## Owners
- `plugins/lore/plugin.js`: `cleanLoreEntry`, `loreRead`, `loreSelect`, `loreHit`, `loreLines`, `loreEventState`, the reader.
- `plugins/lore/plugin.js`: `loreFileSuggestions`, `loreInboxItems`, `acceptRoute`, `saveRoute`, suggestions.
- `plugins/lore/plugin.js`: `afterCandidates`, `afterRequest`, `fileAfter`, the line on an event that is over.
- `plugins/worldevents/plugin.js`: `dayOf`, `hash01`, `onTick`, the runner.
- `src/screens/lore/index.tsx`, `src/screens/lore/entry-dialog.tsx`, `src/screens/lore/rules-dialog.tsx`: the window.
- `src/screens/lore/link-field.tsx`: `LoreField`, lore from a place's form.

## Who reads what
| Reader | World book | Private world entries | A character's own book |
| --- | --- | --- | --- |
| Scenes | yes | yes | of those in the scene |
| Messenger | yes | yes | of that character |
| Forum, clubs, chatter | yes | no | no |
| Diary, journal, stories | no | no | no |

## Rules
- Order of choice: always, a running or fresh event, the place, the quarter, keywords. An entry that does not fit the ceiling is skipped.
- A planned event is never read. An event with witnesses is read only where a witness speaks.
- An unanswered suggestion is read by no prompt.

## If you change X, also touch Y
- An entry's field: `cleanLoreEntry` in all copies, the dialog, the preview's fake.
- A new keyword language: stems in `lore-shared`, the list in the profiles plugin, Settings > Lore.

## Not built
Conditions and chains of events, a witness chosen by who is at the place, events that change a place's hours.
