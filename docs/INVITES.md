# Invitations: a character asks you to come

Status: built (2026-12-23, local work on branch `city`). The second of the owner's five ideas for more life and initiative (`docs/GOALS.md` was the first).

## How it works

    planFirst (the messenger's first messages) -> a reason "come and meet me there" -> the model words one message
      -> a card under it: place, day, hours, "I'll come" / "I can't"  (or an answer in words)
      -> the city really puts the character there for those three hours
      -> a scene there = kept; a yes with no visit = missed; silence = unanswered
      -> the feeling, the next message, the diary and the next scene know

- **No call of its own.** An invitation is one of the day's first messages: their limit, gap, quiet hours and your "do not disturb" hold.
- **Who asks:** acquaintance or closer, the feeling above -3, not a "stranger" profile, Life on, a persona exists. 15% of the times it could.
- **How often:** one open at a time and one in 20 hours for a persona; the same character waits 4 days, 6 after a no.
- **Where and when:** a step of its own aim that is 1.5 to 48 hours away comes first ("why" on the card's data and in the prompt). Otherwise a free band by its schedule from 09:00 on, at an open place that is no workplace and no room of a flat, the ones that suit its interests more often.
- **It keeps its word:** `placeAt` puts it there before the schedule, the aim and the seats, as long as the place is open. A no lets it go. `GET /city` says `waits` for the active persona.
- **The answer:** `POST /messenger/invite {id, invite, answer}` (the buttons, no model call), or in words: while an invitation stands the reply prompt asks for a hidden mark `[[invite: yes]]` / `[[invite: no]]`, always cut from the text. It can be changed until the hours are over.
- **Kept** needs a scene at that place, with that character and persona, begun in those hours and with a line of yours. Standing there as a resident is not enough: the resident may have been left there since yesterday.
- **An app that was shut** in those hours counts as not coming.

## Data

`invites.json` {items: [{id, profile, persona, place, name, stock?, slot (ms, the start of a 3-hour band), why?, state, at, msg, done?}]}, the newest 60. States: draft (the message is being written, gone after an hour), asked, yes, no, kept, missed, unanswered. Only the messenger writes it; `settleInvites` runs in its tick and on every answer that carries a chat. It goes with the chat (clear), the contact (ignore or remove), the persona, the character and the "chats" part of Start over.

## What the others read

| Who | What |
|---|---|
| Messenger | `inviteLines`: one line for three days on how it stands or ended. `missedSubject`: whoever waited in vain writes about it once, unless you have talked since |
| City, scenes | `inviteOf` in the `invite-shared` block (three copies). A scene in those hours is told they have been waiting; a later one, that you did not come |
| Life | `invitesSince`: the feeling moves by +1 when kept, by -2 when missed, not at all for a no or for silence. `waitedDay`: a diary day of waiting, never naming you, because the forum reads the diary |

## Where to look

`plugins/messenger/plugin.js` ("invitations"), `src/screens/messenger/invite-card.tsx`, `useNav().openPlace` ("Go there"), Settings > Messenger `messengerInvites` (on by default), `test/invites.test.ts`, `scripts/invites-check.mjs` (own API key). Preview: `?screen=messenger&invite=asked|now|yes|no|kept|missed|unanswered`.

## Checked on real models (2026-12-23)

Three models in Ukrainian and English, one run each, an invented character: all six invitations named the place and the hours. The answer in words was understood 11 times of 12 (one yes was left without its mark; the buttons do not depend on the model), a message about something else never set a mark, and no mark was left in a text. The day after a broken promise one model of three brought it up in reply to "how are you". Not checked: real characters, small local models, weeks of play.

## Left

- Another day or hour, agreed on in words, moves the meeting only once the conversation has been quiet for 20 minutes (`docs/PROMISES.md`).
- An aim planned after an invitation may fall on the same hours; the invitation wins and the step is still counted.
