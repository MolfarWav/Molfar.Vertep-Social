# What Social has, and what it does not

Built = in the code of this branch. "Not built" lists only what the design notes name; a feature in neither column was never planned here.

| Feature | State | Page |
| --- | --- | --- |
| Profiles: interview, import from Roleplay, Fill empty, art, wardrobes | built | `profiles` |
| Art of a Roleplay card imported with it | not built: needs an engine change (an app frame reads only its own assets) | `profiles` |
| Messenger: chats per character and persona, note, recall, ignore, remove, moods | built | `messenger` |
| A chat shown as a scene | built; reply chips not built | `messenger` |
| Own status respected by first messages | built; forum, clubs and chatter do not read it | `messenger` |
| Forum: boards, sub-forums, search, moderation, reactions, polls, reposts, gossip, chronicle, notices | built | `forum` |
| A board tied to a quarter or a scene; preview of a post | not built | `forum` |
| Diaries, world feed, known people, levels, ties, milestones, follows | built | `life-people` |
| Book of life: a chapter a week from the diary, kept without a cap, the character's lore beside it | built; months that fold the weeks not built | `life-people` |
| Promises between characters, older meetings recalled | not built: Molfar.Vertep#747 | `meetings-invites-agreements` |
| Relationship map, family tree, reputation | built | `life-people` |
| Growth, skills of characters, goals, mood of the day | built | `growth-goals-mood` |
| Meetings between characters, invitations, agreements | built | `meetings-invites-agreements` |
| City: several maps, quarters, places, homes, apartment, three pictures a place | built | `city` |
| Hot spots in the apartment | not built | `city` |
| Coins, shifts, travel, teleport, skills, characters' purses | built | `residents-shop` |
| Travel home, characters travelling | not built | `residents-shop` |
| Online shop with delivery | built; some items are shown and not sold (`later`) | `residents-shop` |
| Scenes with 1 to 4 characters, script, summary, moving to another place | built | `scenes` |
| Characters of a scene talk while the user is away ("Step away") | built; never on its own | `scenes` |
| "Stay silent" in a scene; a scene the user only watches, real or a what-if | built; not checked on a real model | `scenes` |
| Town stories: three ready ones, traces and endings in the City | built, no model call | `tales` |
| Town stories written by a model; traces in chats, scenes and on the forum; what a story leaves behind | not built: steps 2 to 4 of `docs/STORIES.md` | `tales` |
| Festivals: fairs, concerts, birthdays, a party at the flat; the calendar | built, no model call of its own | `festivals` |
| Festivals: moments written by a model, a set table, festival pictures, a topic by the Moderator | not built: `docs/FESTIVALS.md` | `festivals` |
| A place of the user's own: a cafe, a bar or a workshop with staff, regulars, a till, gossip and three steps of growth | built, no model call | `venue` |
| Its own stock pictures | not built: prompts in `docs/CITY-PLACE-PROMPTS.md` | `venue` |
| Answer chips with skill odds, "Auto" in a scene | not built | `scenes` |
| Combat | not built | none |
| Clubs, rooms, characters' own chats, stories | built | `clubs-chatter-stories` |
| Journal: own and characters' posts, comments, follows, visibility | built | `journal` |
| Lore: world book, a book per character, suggestions, events with rules | built | `lore-events` |
| Conditions and chains of events, a witness chosen by who is there | not built | `lore-events` |
| Presets for Messenger, Forum, Scenes; import of Roleplay and SillyTavern files | built; import only on a desktop | `presets` |
| Pictures by characters, stickers, custom emoji, pack catalog | built; pictures are drawn only while Social is open | `pictures-stickers-emoji` |
| Crossings: a card a day, list, suggest a meeting | built; characters do not write first from a crossing | `crossings` |
| Phone apps Bank and Work | dimmed stubs | `shell-ui` |
| Languages of the UI: the shell's 14 | built; some names stay English outside en and uk | `shell-ui` |
| Rail, Phone, windows, three themes | built; the theme does not follow the shell (no such call yet) | `shell-ui` |
