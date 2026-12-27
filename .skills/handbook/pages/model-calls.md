# When a model is called

A call from a tick carries a key; the answer comes back in a later tick and is filed by that key. A call from a route takes passes: the
route returns `__llmPending` with a `stash`, and is called again with the answer.

| Key | Plugin | What |
| --- | --- | --- |
| `rep:` `fm:` `sum:` | messenger | a due reply, a first message, folding old messages into the note |
| `rec:` `rq:` | messenger | embeddings for recall: the chat's messages, the query |
| `pr:` | messenger | reading a quiet chat for agreements |
| `ev:` `mc:` `mx:` `cr:` | forum | the Moderator: an event, a comment, a closing, the chronicle |
| `ch:` | chatter | one message between two characters |
| `cl:` | clubs | one message in a club or room |
| `st:` | stories | caption and picture prompt |
| `jp:` `jc:` | journal | a post, a comment |
| `pn:` | life | impressions of people (the diary has its own daily call) |
| `bk:` | life | a chapter of the book of life: one finished week, one per tick after the diaries |
| `gr:` | growth | the weekly review |
| `go:` | goals | wording an aim |
| `mt:` | meetings | what two characters said |
| `sf:` | scenes | folding a long scene; script, turn and end are route calls |
| `la:` | lore | one line on an event that is over |

No model call at all: city, crossings, worldevents, presets, stickers.

## Which model
A profile's own `model`, else `settings.models.<task>`, else the messenger's or forum's model. Tasks with a row of their own in
Settings > Models include `scene`, `lore`, `look` (sorting art) and `image`.

## Owners
- `src/screens/profiles/model-api.ts`: the page's calls for the interview and Fill empty (fakes in the preview).
- `src/screens/settings/model-pick.tsx`: `ModelPick`, the model selector.

## Traps
- A tick must mark a request as pending before it goes out, or the next tick asks again (`pending.asking` in the messenger).
- The output limit of a call is a ceiling for models that think before answering, not a wanted length (`test/model-limits.test.ts`).
- Text from outside, and other people's text, is quoted as data and stripped of angle brackets.
- Paid checks on a real model are the `scripts/*-check.mjs` files. They need an API key and the owner's word.
