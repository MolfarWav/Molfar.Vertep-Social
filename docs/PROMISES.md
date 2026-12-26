# Agreements: promises and what is ahead

Status: built (2026-12-23, local work on branch `city`). The third of the owner's five ideas for more life and initiative (`docs/GOALS.md`, `docs/INVITES.md`).

## Why not the facts

The facts ledger has the kinds "plan" and "promise", but a fold writes them only when old messages leave the window. "I have an exam tomorrow" would be written down days after the exam, and with no date.

## How it works

    a conversation is quiet for 20 minutes -> one short call reads its new messages
      -> new: whose word, what, which day, (a place) / settled: kept, broken, off
      -> code keeps the time -> a line in every prompt of that chat
                             -> when the time comes: a first message
                             -> a place and an hour: the character is there, as with an accepted invitation
    a scene that ended -> the same two lists come with its summary, no call of their own

- **What is written down:** a promise of either side, something both agreed to do, an event ahead in the user's life that a friend would ask about. Not wishes, jokes or "talk later". At most three from one conversation. Said twice is one; a new day moves it.
- **The cost:** one call per conversation that went quiet with something new from the user, at most 15 a day, 5 minutes apart, on the character's own model. The instructions are about 600 tokens, the messages come on top. A failure waits an hour. The first start with the feature looks back one day, not through old chats.
- **The day:** the model gets the calendar of the next nine days and answers with a date; code turns it into the user's time. A date it cannot read, or one long past, drops the agreement: no day is better than a wrong one. A day with no hour counts from 18:00.
- **First messages** (`dueSubject`): the character's own word at its time (with no day named, 20 hours later), a promise of the user's an hour after, an event of the user's two hours after ("how did it go"). Once each, within two days, and not when the two have talked since (a word of the character's own is still owed). They count toward the day's limit and keep the quiet hours, "do not disturb" and the schedule, but do not wait for the day's draw and may follow an unanswered first message.
- **Kept or not:** the reading call says so when the conversation makes it clear. The character's own word is kept a day after it wrote about it. What nobody mentions is forgotten three days after its time (two weeks with no day), with no penalty.
- **Meeting:** a place of the town and an hour make an invitation that is already accepted (`agreed: true` in `invites.json`); a new hour replaces the standing one. A shut place or an unknown one leaves an ordinary agreement.

## Data

`promises.json` {items: [{id, profile, persona, who them|me|both, kind promise|plan, text, due?, hour?, soft?, state open|kept|broken|off|past, at, msg?, asked?, done?, hand?}] (200), seen: {chat: {upto, failAt?}}, scenes: [ids read], day, n, asked}. Only the messenger writes it. It goes with the chat (clear), the contact (remove), the persona, the character and the "chats" part of Start over. A scene keeps its lists in `outcome.promises`.

## What the others read

| Who | What |
|---|---|
| Messenger | `promiseBlock` in replies and first messages, at most six lines |
| Scenes | the same lines (the `promise-shared` block, two copies), only in a scene for two; the end request gets the open ones to settle |
| Life | `wordsSince`: the feeling moves by +1 for a word of the user's that was kept, -1 for one broken. An event, a button and silence move nothing |

The forum, the clubs, the chatter and the diary do not read it: it is private to the two.

## Where to look

`plugins/messenger/plugin.js` ("agreements"), `src/screens/messenger/agreements.tsx` (a note under the message that closed the conversation; the list in the Memory dialog with Done, Not needed, Delete), `POST /messenger/promise`, Settings > Messenger `messengerPromises` (on by default, needs the chat memory), `test/promises.test.ts`, `scripts/promises-check.mjs` (own API key). Preview: `?screen=messenger&view=chat&agreed=1`, `&dialog=memory`.

## Checked on real models (2026-12-23)

Three models in Ukrainian and English, one run each, seven invented conversations: all 42 were read as expected (an event, a promise of each side, a meeting, small talk, a refusal, an event that is over), and all 18 first messages were about the right thing. When the promised thing is a fact, such as a book title, the character makes it up. Not checked on a real model: the end of a scene, long conversations. Not checked at all: real characters, small local models, weeks of play.

## Left

- An agreement cannot be added or reworded by hand.
- "In an hour" is read only after 20 quiet minutes, and the message about it may come later than named.
