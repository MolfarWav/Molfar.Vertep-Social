# Town stories

## What it does
Now and then the town has a story: something odd happens to three characters who know each other. It lasts 6 or 7 days on which the app ran.
Traces lie at places of the City or are overheard there. From two found traces on the user may say what happened and choose whom to tell; the
ending follows from that. Built: step 1 of `docs/STORIES.md`, three ready stories (`kettle`, `light`, `boats`) in English and Ukrainian, with no model call.

## Owners
- `plugins/tales/plugin.js`: `STOCK`, `ASK_FROM`, the texts and their rules; `pickCast`, `beginTale`, who and which; `talkSpot`, `clueState`, `onTick`, the days; `talesView`, what the page is told.
- `plugins/city/plugin.js`: `taleNow`, puts the two of a talk at its place.
- `plugins/profiles/plugin.js`: `removeTales`, a deleted character.
- `src/screens/city/tale.tsx`: `TaleCard`, `TaleHere`, `TaleDialog`, `talePlaces`.
- `src/screens/city/tale-api.ts`: `loadTales`, `findClue`, `answerTale`, and the preview's fake, which runs the real plugin over files in memory.

## Rules
- Only the tales plugin writes `tales.json`. It keeps no text: a story is worded for the page in its language with the names of now.
- The view never sends the right answer, the truth, an ending or the text of a trace before its time. `test/tales.test.ts` pins it.
- The three know each other: a level of acquaintance or higher between a and b, and between b and c, and no feeling of -3 or less. Never strangers.
- A story is tied to stock places by id and kind (`needs`). A town without them has no such story.
- `day` goes up once per local day on which the app runs, so a story waits for the user. Three days of rest follow an end.
- A story comes by itself once. The button tells one again.
- Each persona knows only the traces it found.
- Nothing of a story reaches a prompt yet, so the characters do not speak of it.
- The switch is `settings.life.tales`; off, or Life off, the story stands still.

## Writing a story
- The parts: a keeps the secret, b is the one it is about, c sees something. Talks are only between b and c, or a and b.
- The first of `options` is the right one; the page gets them shuffled.
- The app knows no gender and cannot decline a name. Ukrainian: a name in the nominative, what a character does in the present. English: "they".
- At least two traces lie at places, the first on day 1, none on the last day.
- No deaths, no romance.

## If you change X, also touch Y
- The shape of `spots`: `taleNow` in the city plugin and `takenBy` in the meetings plugin read it.
- Another surface for traces (chat, forum, scene): the rules on what may leave the file are in `docs/STORIES.md`, "Who knows what".
- A new stock place in `needs`: `stockTown` in the city plugin.

## Traps
- A talk is never set for the present band: the city has already written who is where (`city/now.json`).
- A talk is open only while both really are at the place; an invitation of the user's takes one of them away. Then it is set again.
- `stories` is another plugin: the 24-hour stories of the characters.

## Preview
`?screen=city&tale=` `new` (default), `open` (day 4), `talk`, `ended`, `quiet`, `few`, `off`; `&story=1` opens the dialog.
