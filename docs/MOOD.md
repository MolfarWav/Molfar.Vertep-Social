# The mood of the day

Status: built (2026-12-23, local work on branch `city`). The last of the five approved ideas for more life and initiative. No model call.

## What makes it

The life plugin adds up what happened to a character (`spiritsOf`), with every scan of the people (5 minutes), into `life/spirits.json` {at, by: {<profile>: {level, v, why, hand?}}}. A thing loses half of its weight in 12 hours and is over after 36.

| Cause | Weight |
|---|---|
| Simply such a day (a seeded draw per character and local day) | -1.2 to 1.2 |
| Temper (`pessimist_optimist`) | up to 0.5 either way |
| A step toward the own aim | +1.2 / -1.5 |
| An aim reached / given up | +3 / -2.5 |
| A meeting with another character | the feeling it left, x0.9 |
| The user came as promised / did not come | +1.5 / -2 |
| The user kept / broke a word | +1 / -1.5 |
| A scene with the user | the feeling it left, -2 to 2 |
| The user's words in the chat, kind or sharp (`toneOf`) | up to 1.5 either way, all together |
| What others said to it on the forum (`toneOf`) and the likes under its posts | up to 1.5 either way, all together |
| What others said to it in clubs, chats between characters and under its journal posts | up to 1.5 either way, all together |
| A level reached / lost with someone | +0.8 / -1 |
| A win, a trouble or a rest in the diary, when none of the above tells the day | +1 / -1 / +0.4 |

The sum is low (-2 or less), down (-0.9 or less), even, good (0.9 or more) or high (2 or more). With nothing happening more than 65% of days are even and none is low or high: a real mood has a reason.

**The user's hand:** the Life tab holds a level until the local day is over (`PUT /life/diary/<profile>/state {spirits}`).

## What it does

| Who | What |
|---|---|
| Prompts | `growthMoodLine` in the `growth-shared` block: one sentence in the copy of the profile; in low spirits the profile's message length is a step shorter too |
| City | `placeAt`: in low spirits home weighs as much as all places together, a little down a third of it; a good day pulls to friends 1.4 times as strongly, a high one twice. Asked once per 3-hour band. An invitation, a meeting and an aim's step still come first. `mood` on a person in `GET /city` |
| Meetings | a pair is picked less on a bad day and more on a good one (`MOOD_PULL`); a friend in low spirits is a reason to come (why `cheer`) |
| Aims | the odds of a step move by up to 0.08 |
| Messenger | who writes first (`moodWeight`): good days more, bad days less, except to someone close |
| Diary | the day is told in that mood, so the mood word agrees |

`why` in the file is what everyone may hear: an aim, another character, or "after kind words on the forum" (nobody is named). What is between the character and the user is never named there, because the forum reads it; the Life tab shows every cause. A file older than 6 hours, and the switch `settings.life.spirits`, make all of it silent.

## Where to look

`plugins/life/plugin.js` ("the mood of the day"), `growthMood` in the `growth-shared` block, `spiritsNow` in the city plugin, the card in `tabs/LifeTab.tsx`, `test/spirits.test.ts`, `scripts/mood-check.mjs` (own API key). The file is in Start over's "diaries" part.

## Checked on real models (2026-12-23)

Two models in Ukrainian, one invented character, the same three messages on an ordinary, a low and a high day, one run each. Mean answer: 145, 103 and 162 characters on one, 108, 48 and 130 on the other. Both turned down a walk on the low day and gladly went on the high one, and both named the reason when asked how they were. Not checked: real characters, weeks of play, whether bad days pile up.

## Not built

- How often a character posts on the forum or talks in clubs does not follow the mood; how it writes there does.
- The mood does not pass from one character to another by itself, only through what a meeting left.
- Long low spells do not change the character (growth sees their causes, not the mood).
