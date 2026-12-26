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
