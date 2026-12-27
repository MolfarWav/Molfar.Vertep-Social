# Messenger

## What it does
A chat belongs to a character and a persona. The weekly schedule decides when a reply comes. Old messages are folded into a note, and
characters may write first when they have something to say.

## Owners
- `plugins/messenger/plugin.js`: `systemPromptFor`, `promptFor`, `lockedLines`, `contextOf`, `requestReply`, `fileReply`, `dueChats`, a reply from prompt to file.
- `plugins/messenger/plugin.js`: `planFirst`, `firstWeight`, `checkInSubject`, `dueSubject`, who writes first and why.
- `plugins/messenger/plugin.js`: `recallFor`, `recallKeyword`, `recallVector`, `recallTick`, older messages back in the prompt.
- `plugins/messenger/plugin.js`: `sceneMemory`, `loreFor`, `placeOf`, `takeMood`, `vibesOf`.
- `plugins/messenger/plugin.js`: `recentDays`, `chatHint`: the book of life and the last diary days (`block:recent`).
- `plugins/messenger/plugin.js`: `adoptLegacy`, `listChats`, `activePersonaId`, chats per persona.
- `src/screens/messenger/live.ts`, `src/screens/messenger/real.ts`: the page's data.
- `src/screens/messenger/parts.tsx`: `ContactGroups`, `ChatLog`, `Composer`.
- `src/screens/messenger/scene.tsx`, `src/screens/messenger/scene-rules.ts`: a chat as a scene; `exprFor`.
- `src/screens/messenger/memory.tsx`, `src/screens/messenger/my-status.tsx`, `src/screens/messenger/row-menu.tsx`: note, own status, ignore and remove.

## Flow of a reply
1. The user's message is filed. If the character is not around, the reply waits for the tick.
2. With recall on and vectors at hand, the first pass embeds the query.
3. The prompt: preset sections, data blocks (person, memory, place, lore, gossip, scenes), then the locked lines.
4. `fileReply` cuts the markers (mood, sticker, picture, invitation) and drops an answer that came too late.

## If you change X, also touch Y
- A marker the model may write: its hint, the code that cuts it, and the locked lines, so no preset can drop it.
- The chat file: Life counts it, the forum reads the note, growth and agreements read lines.
- A new block in the prompt: the preset's `{{block:...}}` list and the Classic fixture (`test/presets-classic.test.ts`).

## Traps
- `pending.asking` stops the tick from answering a chat a route is already answering.
- Background work must carry the persona in its key, or an answer lands in the wrong chat.
- An ignored contact answers 409; a removed one loses its chats, not its profile.

## Not built
Reply chips and a Words | Action switch in a chat's scene view. The forum, clubs and chatter do not read the user's own status.
