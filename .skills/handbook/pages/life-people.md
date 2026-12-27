# Life: diaries, the world feed, known people

## What it does
A short diary per character per day, one shared feed of outside news, and a list of whom each character knows, with a level, a feeling
and ties. It is the only plugin that talks to the open internet besides the sticker catalog.

## Owners
- `plugins/life/plugin.js`: `shapeOf`, `requestDay`, `fileDayResult`, the diary.
- `plugins/life/plugin.js`: `buildWorld`, `topicHit`, `fileWorld`, `SOURCES`, `TOPICS`, the feed.
- `plugins/life/plugin.js`: `scanPeople`, `mergeEvents`, `toneOf`, `settle`, `fadePeople`, `PACE`, people counted by rules.
- `plugins/life/plugin.js`: `chatEvents`, `topicEvents`, `communityEvents`, `sceneEvents`, `meetingEvents`, the sources of a meeting.
- `plugins/life/plugin.js`: `setRelation`, `romanceFor`, `TIE_TYPES`, `followNow`, the user's hand and the hard rules.
- `plugins/life/plugin.js`: `graphView`, `reputationView`, `spiritsOf`, `writeSpirits`.
- `src/screens/profiles/tabs/RelationsTab.tsx`, `src/screens/profiles/tabs/RelationEditor.tsx`: editing.
- `src/screens/profiles/map-model.ts`, `src/screens/profiles/family-model.ts`: the relationship map (`filterEdges`, `strongest`) and the family tree.

## The book of life (Molfar.Vertep#747)
- `plugins/life/plugin.js`: `bookDue`, `dueWeek`, `bookUser`, `parseChapter`, `fileChapter`, `keepLoose`, `bookRoute`; the readers in `book-shared` (`bookPick`, `bookBlock`).
- `src/screens/profiles/tabs/BookTab.tsx`, `src/screens/profiles/book-api.ts`: the third tab of the Life card; `src/screens/lore/focus.ts` opens the Lore window on the character.
- `life/book/<id>.json` {chapters, through, loose, failedAt}. From Monday 06:00, one chapter a tick for the oldest finished week after `through` that has diary lines (key `bk:<id>:<monday>`). Sources: the diary, the lines that left it (`loose`), the character's own public journal posts. Never scenes or chats: the forum reads the book.
- Chapters have no cap; the reader takes the pinned, the two newest, older ones that share words with the talk, the rest, within `life.bookChat`, `bookForum`, `bookDiary` (characters). The book goes first in `recentDays` (the `block:recent` of every preset), so no preset needed a change.
- A chapter carries `thought`: the character's own view of its week, first person; it goes only with the full chapter. `bookView` adds `tokens` per chapter and `reads` per surface (`bookTokens`, the engine's estimate).
- A chapter the user wrote or edited is never replaced; a deleted one is not written again by itself ("Write the week now" can).

## Rules
- People are keyed `c:<profile>`, `u:<persona>` or `n:<name>`; the name is only shown.
- Seven levels; the top one is never automatic. Family and work ties mirror to the other side, romantic ones never do.
- Romance needs `adult === true` on the character, and on the other character unless it is the user's persona.

## If you change X, also touch Y
- A field of a person: `cleanPerson`, `newPerson`, the readers in `relation-shared`, `peopleView`.
- A network host: the manifest's `networkHosts`, `SOURCES` and `test/permissions.test.ts`.
- A new place where characters talk: an events function here and `readTalk`.

## Traps
- Scenes and clubs are counted without their words. Keep it so.
- A diary entry is stored text: anything put into its prompt can settle there as a fact.
- A diary write that trims old entries must go through `writeDiary` or call `keepLoose`, or the lines are lost before their chapter.
