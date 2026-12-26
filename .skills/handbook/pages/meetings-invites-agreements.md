# Meetings, invitations, agreements

## What it does
Two characters meet in the City on their own (meetings). A character invites the user to a place (invitations). What was promised in a
chat or a scene is remembered (agreements). Design notes: `docs/MEETINGS.md`, `docs/INVITES.md`, `docs/PROMISES.md`.

## Owners
- `plugins/meetings/plugin.js`: `tracesOf`, `planMeeting`, `chanceMeeting`, `reasonFor`, `spotFor`, `turnOf`, `dueMeeting`, `talkRequest`, `fileTalk`.
- `plugins/messenger/plugin.js`: `inviteSubject`, `settleInvites`, `takeInvite`, `answerInvite`, `inviteOf`, invitations.
- `plugins/messenger/plugin.js`: `promisePlan`, `requestPromises`, `filePromises`, `settlePromises`, `agreeToMeet`, `promisesOf`, agreements.
- `src/screens/messenger/invite-card.tsx`, `src/screens/messenger/agreements.tsx`: in the chat.
- `src/screens/profiles/tabs/MeetingsSection.tsx`, `src/screens/profiles/meetings-api.ts`: in the editor.

## Rules
- Strangers meet only through a trace of each other, or when they stand at the same place now. Never at random: the owner's rule.
- Code decides who, where, when and how it goes; the model writes the words.
- The user's invitations and scenes go before a meeting between characters.
- Nothing from a private chat goes into a meeting's request, and nothing public reads `promises.json`.

## If you change X, also touch Y
- The shape of an invitation: the `invite-shared` copies in messenger, city and scenes.
- Where someone should be at a given hour: `placeAt` in the city plugin decides between a meeting, a talk of a town story, an aim and the draw. `takenBy` keeps their hours apart.

## Traps
- An invitation is kept only by a scene there in those hours with a line of the user's.
- An app that was shut tells of a meeting later, up to a day.
