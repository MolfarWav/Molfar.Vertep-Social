# Data files: one writer each

Everything lives in the app's data folder. A plugin writes only its own files and reads the others'. Exceptions are named.

| Path | Writer | Read by |
| --- | --- | --- |
| `profiles/<id>.json` | profiles | all; prompts read it through `grownProfile` |
| `you.json` (personas, the active one) | profiles | messenger, forum, city, scenes, crossings, clubs, journal, life |
| `settings.json` | profiles | all |
| `rp-news/feed.json` | profiles | plugins that tell Roleplay news |
| `chats/<profile>[.<persona>].json`, `contacts.json`, `mystatus.json`, `firstlog.json` | messenger | life (counts), forum (the note), scenes, growth |
| `invites.json`, `promises.json` | messenger | city, scenes, life |
| `.cache/recall/` | messenger | messenger |
| `forum/` | forum | life, growth, chronicle, chat gossip |
| `life/diary/`, `life/people/`, `life/spirits.json`, `life/place.json` | life | nearly every prompt |
| `life/book/` (the book of life, no cap on chapters) | life | messenger and forum (`recentDays`), the diary |
| `.cache/life/world.json` | life | messenger, forum |
| `growth/` | growth | every `grownProfile` |
| `goals/` | goals | city, life, growth, `growthGoalLine` |
| `meetings.json` | meetings | city, life, growth, `growthMeetLine` |
| `city/venues.json` (the personas' own places) | city | life (`shiftsSince`), messenger (`venueLine`), scenes (`venueFact`), every prompt (`growthVenueLine`) |
| `festivals.json` | festivals | city (`festNow`), meetings, tales, goals, life, growth, messenger, scenes (`festFact`), every prompt (`growthFestLine`) |
| `tales.json` | tales | city (`taleNow`), meetings (`takenBy`) |
| `city/places.json`, `homes.json`, `now.json`, `purses.json`, `residents/` | city | `cityNow` readers, scenes, crossings, growth |
| `.cache/city/clock.json` | city | city |
| `scenes/<id>.json` | scenes | messenger (memory), life (counts), growth, goals, meetings, city (talk skill) |
| `whatif/<id>.json` | scenes | nobody else, on purpose: it never happened |
| `lore/entries.json`, `lore/decisions.json` | lore | `lore-shared` readers |
| `lore/inbox/<source>.json` | the source: scenes, messenger, lore | lore |
| `worldevents/` | worldevents | `lore-shared` readers |
| `clubs/`, `chatter/`, `stories/`, `journal/` | the plugin of that name | life, city (listen), growth |
| `presets/` | presets | the surface plugins |
| `crossings/state.json` | crossings | nobody else |
| `stickers/packs.json` | stickers | messenger, forum |

## Owners
- `plugins/profiles/plugin.js`: `RESET_PARTS`, `resetParts`, `resetData`, `resetCounts`, Start over.
- `src/screens/settings/reset-api.ts`: the page's copy of the part list.

## If you change X, also touch Y
- A new file: add it to a part of `RESET_PARTS`, or it survives Start over; `test/reset.test.ts` pins both lists.
- A deleted character: the profiles plugin cleans up after it (chats, diary, clubs, growth, goals, meetings, lore book). A new per-character file needs the same.

## Traps
- `.cache/` is left out of sync and backups: put derived or per-device data there, never the only copy of something.
- `stickers/` and the news feed survive Start over on purpose.
- Files in `presets/stock/` are rewritten by the plugin: an edit there is lost.
