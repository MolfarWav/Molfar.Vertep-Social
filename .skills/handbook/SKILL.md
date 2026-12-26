---
name: handbook
description: Use BEFORE changing or debugging Social's code, or to answer whether a feature exists and how it works inside - which plugin owns it, its files and routes, when a model is called, what else must change with it, what is not built. For usage questions of a user load the skill "guide" instead.
---

# Social: developer handbook

One page per system. Read the page of the system you are about to touch, then only the code it names.
In the engine's agent: `skill_load { name: "handbook", scope: "app:social", file: "pages/<page>.md" }`.

| You want | Read |
| --- | --- |
| Does Social have this? Is it built, partly built or missing? | `features` |
| Every plugin with its permissions, tick, routes, shared blocks and tests (generated) | `map` |
| Who writes which data file, what Start over clears | `data` |
| When a model is called, request keys, limits, which model | `model-calls` |
| Code that is copied between plugins and must stay identical | `shared-blocks` |
| Profiles, the editor, art and wardrobes, the import from Roleplay, Your profile | `profiles` |
| Chats, replies, memory note, recall, contacts, first messages | `messenger` |
| Boards, topics, the tick, gossip, polls, the Moderator, notices | `forum` |
| Diaries, the world feed, known people, levels, ties, follows, the map and the family tree | `life-people` |
| How a character changes: growth, skills, goals, the mood of the day | `growth-goals-mood` |
| Characters meeting, invitations to the user, agreements | `meetings-invites-agreements` |
| The town, maps, quarters, places, homes, the apartment, who is where | `city` |
| Coins, shifts, travel, skills of the user, the online shop | `residents-shop` |
| A place of the user's own: staff, regulars, the till, growth | `venue` |
| Roleplay scenes at a place | `scenes` |
| Town stories: a small mystery with traces in the City and an ending | `tales` |
| Festivals, birthdays, a party at the flat, the calendar | `festivals` |
| Group chats, characters' own chats, stories | `clubs-chatter-stories` |
| Journals, comments, who may read a post | `journal` |
| Lorebooks, suggestions, world events | `lore-events` |
| The instruction layer of prompts | `presets` |
| Pictures in messages, stickers, emoji | `pictures-stickers-emoji` |
| Crossings (one card a day) | `crossings` |
| Rail, phone, windows, settings, languages, preview, local install | `shell-ui` |

## Rules
- A page is a map, not proof: before a change, read the function it names.
- A change that touches a file named in a page updates that page in the same change. `node scripts/handbook.mjs --touched <path>...` lists the pages.
- `pages/map.md` is generated: `node scripts/handbook.mjs`. `--check` compares it and checks every anchor under "Owners"; `test/handbook.test.ts` runs the same check.
- A new plugin or place of the app gets a page (or a section), a row in the table above and a row in `features`.
- Why something is the way it is: `docs/DECISIONS.md`, `docs/CITY-UI-DECISIONS.md` and the design notes a page links.
- An "Owners" line is a path in backticks, then the identifiers to find in it.
