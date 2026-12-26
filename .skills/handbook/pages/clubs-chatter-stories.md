# Clubs, characters' own chats, stories

## What it does
Clubs are group chats of three or four characters where the user may write. Chatter is a talk between two characters that the user may only
read. A story is a line, with a picture if allowed, that lives 24 hours. All are off until switched on in Settings > Community.

## Owners
- `plugins/clubs/plugin.js`: `pickTurn`, `owedState`, `buildRequest`, `clubSystem`, `fileClubResult`, a message in a club.
- `plugins/clubs/plugin.js`: `modClub`, `interestGroups`, `topicGroups`, the Moderator's clubs.
- `plugins/clubs/plugin.js`: `roomRoute`, `presentAt`, `sweepRooms`, rooms at a place.
- `plugins/chatter/plugin.js`: `pickPair`, `autoPair`, `chatSystem`, `fileChatResult`.
- `plugins/stories/plugin.js`: `onTick`, `handleRoute`.
- `src/screens/messenger/clubs.tsx`, `src/screens/messenger/clubs-model.ts`, `src/screens/messenger/clubs-api.ts`: clubs on the page.
- `src/screens/messenger/community.tsx`: `StoriesBar`, `ChatterEntry`.

## Rules
- A reply owed to the user has its own daily cap, apart from the idle talk.
- A club has three or four members; a room may have two. At most three clubs, eight pairs.
- A talk needs both sides awake by their schedules.

## If you change X, also touch Y
- The prompt of a club or a chat: the Messenger's preset (`mode` "club" or "chatter") and `test/presets-side.test.ts`.
- A story: the journal mirrors live stories and files them when they expire.

## Traps
- The City no longer opens rooms: it opens scenes. The room code still works.
- A deleted character leaves its clubs; under three members a club is switched off, not deleted.
