# Town stories: a storyline the town lives through

## In one paragraph

Now and then the town has a story of its own. It lasts 5 to 10 days and involves 3 to 5 characters: a thing goes missing, somebody keeps a secret, two want one place. The user finds traces at places, in overheard talk, on the forum, in chats and in scenes. The user may step in or walk past, and the ending differs. Code holds the truth: who knows what, which clue proves what, how it ends. A model writes the plot once. No model is asked to remember the secret.

## Status

Step 1 of the build order is built (2026-12-25): the plugin `tales`, three ready stories, traces and talks in the City, the endings, the archive. Steps 2 to 4 are a draft. How it works now: `.skills/handbook/pages/tales.md`.

Where step 1 differs from the draft below:

- **No text is stored.** `tales.json` keeps which ready story it is (`stock`), who plays a, b and c, the day, the hours of the talks and what each persona found. The texts are put together for the page in its language, so a story switches language with the app. A story written by a model (step 2) will have to store its text.
- **Always three characters**, 6 or 7 days, and no stages: a trace and a public line have a day.
- **No calendar limit.** A story waits as long as the app is closed; the 14 days of silence are not built.
- **The answer and whom to tell are one act**, and the story ends with it. The endings are five and the same for every ready story: `quiet` (told a), `open` (told b), `kept` (told nobody), `wrong`, `walked`.
- **One route for the page**, `GET /tales`, besides `see`, `answer`, `start` and `drop`; there is no `/tales/here`.
- **Each ready story comes by itself once.** The user may start the next one at once or tell an old one again.
- The kettle story has other traces than the sample, and the third story is "Paper boats" instead of the table at the fair.

## Decided by the owner, and proposed

Decided by the owner:

- The idea: 5 to 10 real days, 3 to 5 characters; traces on the forum, in overheard talk, in chats and in scenes.
- The user may step in or walk past, and the ending differs.
- The hidden truth is structured data kept by code.
- A generated plot is checked by code, gets one retry, then a hand-written plot is used.
- A quiet day costs no model call.
- No deaths. Strangers never meet at random. Romance only between adults and never above the community tone. Nothing from a private chat becomes public. The user's relationships never change behind their back. A model never writes the user's words. A Roleplay card is never read.

Proposed (everything below), mainly:

- A new plugin `tales`, the only writer of `tales.json`. The name `stories` is taken by the 24-hour stories, and so are the route `/stories` and the key `st:`.
- One story at a time, then at least 3 days of rest.
- The answer to the riddle goes into no prompt before the end. A fact goes into a prompt only when code releases it.
- A discovery is a card written in the plot and shown by the page. Model text is never evidence.
- The user acts with buttons only. Code never reads the user's text to move a story.
- No romance in stories in the first version.

## What a story is

`tales.json`: `{v: 1, items: [Tale] (the newest 20), nextAt, pending: {id, at, tries} | null}`.

```json
{
  "id": "ta-x1", "state": "running", "by": "model", "kind": "missing", "lang": "en",
  "title": "The missing kettle", "hook": "The cafe kettle is gone.",
  "cast": ["nora", "tim", "vera"], "days": 7, "started": 0,
  "stage": 1, "day": 1, "lastDay": "2026-12-25",
  "facts": [{ "id": "f1", "text": "Tim took the kettle to have its handle mended." }],
  "knows": { "tim": ["f1"] },
  "question": { "text": "Where is the kettle?", "options": [{ "id": "o1", "label": "Tim has it" }], "right": "o1" },
  "clues": [{ "id": "c1", "proves": ["f1"], "from": "tim", "stage": 1, "surface": "place",
              "place": "workshop", "slot": 0, "key": true,
              "card": "A kettle handle lies on the bench, freshly soldered.", "lines": [] }],
  "stages": [{ "n": 1, "public": "The cafe has been without its kettle since morning.", "give": [] }],
  "endings": [{ "id": "e1", "when": ["solved"], "text": "...", "public": "...", "between": [], "you": null }],
  "done": null,
  "user": { "p1": { "seen": [], "told": [], "answer": "", "at": 0 } }
}
```

States: `writing`, `running`, `ended`, `dropped`. `by` is `model` or `stock`. `kind` is `missing`, `secret` or `rivals`. `user` is keyed by persona, so each persona knows only what it found.

| Field | Limit |
|---|---|
| `title` / `hook` / a stage's `public` | 60 / 160 / 160 characters |
| `cast` | 3 to 5 profile ids |
| `days` / `stages` | 5 to 10 / 3 to 5 |
| `facts` | 3 to 6, 200 characters |
| `question.options` | 3, labels of 60 |
| `clues` | 4 to 8; `card` 220; `lines` 0 or 2 to 4, 200 each |
| `endings` | 2 to 4; `text` 400, `public` 200 |

Surfaces are `place`, `overheard`, `forum`, `chat`, `scene`. `give` is `[{to, fact}]`: who learns what at that stage. `between` is `[{a, b, d: -1 | 1}]` among the cast. `you` is `null` or `{who, d: 1 | -1}`.

## How a plot is made and validated

**Who is in it** (code, no call). Take characters with life on. Build a group of 3 to 5 in which everyone is connected: each has a level of acquaintance or higher with someone in the group, or a trace (`tracesOf` in the meetings plugin). Pairs that only share an interest do not count. Draw with a seed and lean to those not in the last story. No such group means no story.

**The call.** Key `tl:<id>`. Input: each character as it is now (`grownProfile` of the profile: about, interests), how the pairs stand (`relationLine`), up to 8 public places with their ids, the kind, the number of days. No chats, no lore, no persona, no Roleplay card. The answer is one JSON object in the language of the descriptions.

**Checks** (`checkPlot`, pure, exported for tests):

1. The JSON parses and every field is inside its limits. Ids are unique and every reference exists.
2. The cast is exactly the one code chose. No clue, fact or ending names another profile or any persona.
3. Every clue's `place` is a town place from the request: not an apartment room, not a workplace.
4. Every fact has a clue that proves it. Every clue proves a fact.
5. The facts behind the right answer are covered by `key` clues. Each such fact has a clue on `place` or `overheard` (these need no model).
6. A clue with `from` a character uses only facts that character knows by its stage.
7. No `key` clue is in the last stage. Stage 1 has at least one `place` clue.
8. `overheard` clues have 2 to 4 lines by two cast members who know each other (level 1 or higher). Other clues have none.
9. No option label and no answer text appears in `title`, `hook`, a stage's `public`, or a `card` before the last key clue.
10. The last ending has `when: []`. At least two endings have different `public` texts.
11. `overCeiling` is false for every text. A stem list in English and Ukrainian rejects death and killing. It is a net, not a proof.

A failed check gets one retry that names the failed rule. A second failure uses a stock plot.

**Stock plots** are written by hand inside the plugin, three of them (the samples below), in English and Ukrainian. Cyrillic in the cast's `about` picks Ukrainian. Roles (A, B, C) and place slots are filled by code. They pass `checkPlot`, pinned by a test.

## Stages and the clock

The `tales` tick runs every minute. The clock is the `clock-shared` block.

1. File a `tl:` answer if there is one.
2. If nothing runs, `nextAt` has passed and the switch is on: pick a cast and ask.
3. If a story runs and the local day differs from `lastDay`: `day` goes up by one. The stage follows from `day` and `days`. Apply `give`. Give each new `overheard` clue a `slot`: a band at least one ahead, when both speakers are awake and the place is open (the logic of `spotFor` in meetings), with no invitation or meeting for either.
4. After the last day, pick the ending.

**Missed days.** `day` counts local days on which the app ran. A closed app moves the story by one day when it opens, not by the whole gap. After 14 days of silence the story ends quietly with its default ending.

A missed `overheard` slot is set again the next day. A cast member deleted or with life off drops the story if fewer than 3 remain or a `key` clue was theirs.

## Who knows what, and how a clue reaches each surface

Three things may leave the file:

- **Public line:** the stage's `public`. Anyone may hear it.
- **Cover line**, for a cast member who knows a secret fact: "You are keeping something back about <title>. Do not say what. Do not invent who did it or why."
- **Release line**, only while a `chat` or `scene` clue of this character is open: "You may now let this out, in your own words, if it comes up: <fact>."

A new block `tale-shared` holds `taleLines(fsx, id, open)`, where `open` is true on private surfaces. It is kept apart from `growth-shared`, because `grownProfile` also feeds the forum. A test keeps the copies identical. The result is at most 600 characters (about 150 tokens) and empty with no story, so Classic prompts stay byte for byte.

| Surface | Reader | Where the text goes | What it gets |
|---|---|---|---|
| City, place clue | `GET /tales/here?place=` | the opened place (`Detail`) | a card; no prompt |
| City, overheard | `listenView`, reading `tales.json` | lines with `via: "tale"` | the clue's authored lines; no prompt |
| City, who is where | a new `taleNow` passed into `placeAt` | the `invite` chain in `whereAll`, after invitation and meeting | only a place |
| Messenger | `requestReply`, `requestFirst` | joined into `opts.place` | public, cover, release |
| Scenes | `castBlock` | a line in that character's block | public, cover, release |
| Forum | `withSubject` / `pickSubject` | the subject of a new topic | the clue's `card` only, never a fact |
| Forum, clubs, chatter replies | the `met` / relation text | one line | public only |

**Forum.** A `forum` clue becomes the subject of its author's next new topic, inside the normal post budget, so it costs no extra call. The key `an:<author>:<board>:<ref>` carries `tl-<tale>-<clue>`. `fileResult` today passes any other `ref` to `markLifeUsed`, so it needs a branch that stores `topic.tale`. `readTopic` keeps only known fields, so it must keep this one. The page shows a chip on the topic. Pressing it shows the clue card. If no topic was opened by the end of its stage, the same card moves to a place.

**Chat and scene.** While a release is open, the page shows a small chip "Something here". Pressing it shows the card (`POST /tales/act`). This works whatever the model wrote.

**Scenes have one call for all characters.** A release written in one block is visible to the model playing the others. So only released facts are ever written, and the answer is never written.

**Characters between themselves.** `give` changes `knows`, decided by the plot and applied by code. What models say on the forum or in clubs never changes it.

## What the user can do, and how endings are chosen

All actions are buttons. `POST /tales/act {tale, act, clue?, to?, option?}`. No model call.

| Act | What it does |
|---|---|
| `see` | adds a clue to the persona's `seen`, only if it is open now on that surface |
| `tell` | shows a found clue to a cast member; from the next reply their line says the user showed it to them |
| `answer` | picks one of three options, once, when 2 clues are seen |

The user can always walk past. The buttons write no words for the user.

**Endings** are tried in order; the first whose conditions all hold wins. Conditions are a closed list: `solved`, `wrong`, `told:<id>`, `seen:<n>`, `walked` (nothing seen). The last ending has none. The winning ending is stored in `done`.

## What stays after the end

- **City:** an ending card and an archive: title, cast, the clues found, the truth.
- **Characters:** `public` is what they remember. Life reads ended stories (`taleEvents`, beside `meetingEvents`): the `between` moves change `feel` between cast members.
- **The user:** `you` moves one character's feeling toward the persona by one step, only when the user's own `tell` or `answer` led to that ending. The button says so before the press ("Nora will remember this"). Levels and ties are never touched.
- **Forum:** topics stay. The chronicle may take `public` as a fact.
- **Growth:** a source `tale`, with `public` only.

## Screens

Little text, pictures first. No new window.

**Desktop.** On the City map, one card in the corner: the cast's portraits, the title, day dots. It opens the shared `Dialog`: portraits in a row, clue cards with the place picture, empty slots for the rest, "Tell" on a card, and the question as three large buttons. A place with something to find has a small glass mark. The chips on a topic, a chat and a scene are the same mark. Ended stories sit behind "Past stories".

**Phone.** The card sits above the quarter strip. The dialog is a sheet. Cards are one per row, targets at least 44 px, no hover.

The profile editor gets nothing.

## Settings, limits and cost

Settings > Life > **Town stories** (`settings.life.tales`, carried by the profiles plugin). Off, or Life off: no new story, the running one pauses, no lines in prompts.

| When | Model calls |
|---|---|
| A new story | 1, at most 2 with the retry |
| Stock plot after two failures, a day, a clue, an ending | 0 |
| A forum clue | 0 extra (it is one of the forum's own posts) |
| Per day, whole app | at most 2 |

While a story runs, a prompt of a cast member grows by up to about 150 tokens. The call asks for at least 4000 output tokens (`roomy`) and uses `settings.models.tales`, else the messenger's model. A request with no answer in 10 minutes counts as a try.

## Files and plugins touched

- **New:** `plugins/tales/` (manifest: routes, fs, llm, schedule; priority 49). Routes `GET /tales`, `GET /tales/here`, `POST /tales/act`.
- **City:** `taleNow`, `whereAll`, `listenView`.
- **Messenger, scenes, forum, clubs, chatter:** the `tale-shared` block at the readers above.
- **Life, growth, forum chronicle:** read ended stories.
- **Profiles:** the setting; `removeTales` on a deleted character; persona deletion drops its `user` entry (as `removeMeetings` writes another's file); `tales.json` in the "diaries" part of `RESET_PARTS`, mirrored in `reset-api.ts`.
- **Page:** `src/screens/city/tale.tsx`, `tale-api.ts` (with a preview fake, `?screen=city&tale=running|ended`), `strings.ts` (en and uk), chips in the forum, messenger and scene screens.
- **Docs:** a handbook page, `map.md`, the guide page for City.

## Tests

- `test/tales.test.ts`: every check of `checkPlot` with a bad plot; retry then stock; stock plots pass; a simulated 10 days with a restart and a gap; endings for each path; `see` refused for a closed clue.
- **Leak test:** in a whole simulated story, capture every request of every plugin. The answer never appears before the end; a fact appears only in its release window and never in forum, clubs or chatter.
- A cast is never made of strangers with no trace.
- Updated pins: `permissions`, `reset`, `city-clock`, `growth` (the new copy), `model-limits`, `plugin-routes`, `presets-*` unchanged with no story.
- `scripts/tales-check.mjs` on a real model, only with the owner's word.

## Build order

1. **Stock stories in the City.** Plugin, three stock plots, stages, place clues, overheard, buttons, endings, archive. No model call. Already a whole game.
2. **New plots.** The call, `checkPlot`, retry, fallback. Endless stories.
3. **The other surfaces.** `tale-shared`, chat and scene releases, forum topics. The story is now everywhere.
4. **Aftermath.** Feelings, growth, chronicle, notices.

## Three sample stories

**The missing kettle** (kind `missing`; Nora runs the cafe, Tim tinkers, Vera talks).
Secret: Tim took the cafe kettle to mend its handle and wants to return it as a surprise.
Clues: a soldered handle at the workshop; overheard, Vera saw Tim with a big bag; a forum topic by Nora, "Who was last in the kitchen?"; in chat Tim lets out that he is "nearly done with something".
Ending A (solved, told Tim): the user helps him keep the surprise; Tim brings the kettle back and the cafe cheers. Tim feels warmer.
Ending B (walked past): Nora buys a new kettle the morning Tim returns the old one. Both are a little hurt.

**The night light in the library** (kind `secret`; A, B, C).
Secret: A stays late to learn to read music, ashamed to be a beginner.
Clues: a music primer behind a shelf; overheard, B heard humming after closing; a forum topic by C about a ghost in the library; in a scene A is oddly quick to change the subject.
Ending A (solved, told only A): A plays one tune for the user and then for the others, when ready.
Ending B (told C): the talk spreads, A is stung and then finds that nobody laughs. B stands by A; A cools toward C.

**One table at the fair** (kind `rivals`; A and B want it, C decides).
Secret: B does not want the table for selling; it was B's late-summer spot with a friend who moved away.
Clues: two names on the sign-up sheet at the square, one crossed out and rewritten; overheard, C says both asked twice; an old postcard at the station; a forum topic by A listing reasons.
Ending A (solved, told A): A offers to share the table; both sell there.
Ending B (walked past): C draws lots, A wins, B sets up on the grass. They are cool for a while.

## Questions for the owner

1. **On by default?** Recommended: yes. It is one or two calls per story, like goals and meetings.
2. **Should a closed app pause the story?** Recommended: yes, one day per day the app runs, so the user misses nothing. The other choice is calendar time.
3. **May the user's own choice move a character's feeling toward them?** Recommended: yes, one step, said on the button.
4. **Romance in stories?** Recommended: not in the first version. Code cannot reliably check a free text for it.
5. **May private chats carry clues?** Recommended: yes. The card is written by the plot, and nothing from the chat becomes public.

Step 1 was built on the recommended answers; the owner saw them and did not object.
