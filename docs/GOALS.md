# Goals: what a character is after

Status: built (2026-12-23, local work on branch `city`). The owner's order: more life and initiative of their own. This is the first of five approved ideas; the others are at the end.

## How it works

    wishes, fears, how they think -> one call: an aim and 3 to 5 steps -> code: when, where, how it goes
                                                                          -> the city puts them there
                                                                          -> the diary tells it -> chats, forum, stories
                                                                          -> growth: practice and change
                                                                          -> every prompt: one sentence

- **The aim** comes from the character as it is now (growth folded in): wants, fears, what matters, the numbers that stand out, how they think, interests, habits, the last diary days, the town's places, earlier aims and the ones the user refused. Small, concrete, finishable. At most 4 aims a day for the app, one at a time; a failure waits 6 hours.
- **Dropped by code:** an aim that names another character or a persona, or is explicit; fewer than two usable steps. A place that is not in the town, or a room of a flat, means at home.
- **When:** only the step that waits has a time: one of the first four free bands (the character online or away, the place open, never at night), 40 to 90 hours after the step before. A place that is shut whenever the character is free turns the step into one at home.
- **Where:** `placeAt` in the city plugin puts the character there before any draw, if there is a seat. `GET /city` says `doing` for a person at the place of its step.
- **How it goes** is a seeded draw once the three hours are over: 0.62, easy +0.15, hard -0.18, +0.07 a skill level, up to 0.1 either way for confidence, +0.12 on a second try, up to 0.08 either way for the mood of the day, +0.15 when the user ended a scene with the character since the last step; from 0.2 to 0.95. A second failure of a step ends the aim. In a simulation of 300 aims with four mixed steps and no skill, 62% were reached and the median was 15 days.
- **An app that was shut** settles one step, not a month of them.
- **Rest:** 3 days after an aim reached, 5 after one given up, 1 after one put aside.

## What the others read

| Who | What |
|---|---|
| City | `aimNow`: the place and the text of the step in the current band |
| Life | `aimDay`: a step since the last diary day becomes the shape of the day (kind `goal`); the model words it and may not change how it went. No extra call |
| Growth | source `goal`: each step at weight 1, the end of an aim at weight 2. The diary day of a step (`dg-` ids) is not a second occasion for practice |
| Prompts | `growthGoalLine` in the `growth-shared` block (nine copies): "Their own aim these weeks: ..." with the last try or, during the step, what they are at. In the copy of the profile only |

## How they think (`inner.lived`, `self`, `blind`, `think`)

The four texts of a Roleplay card's Cognition, 400 characters each, absent when empty. An import and "Update from Roleplay" read them (a section switched off in the card stays out; "Update all" notices when they change), "Fill empty" proposes them, growth may replace them, presets that show the inner life say them (Classic does not), and an aim starts from them. What a character does not see about itself is told to the model as something that shows in what it does and that it never says.

## Where to look

`plugins/goals/plugin.js` (its header has the format and the routes), `tabs/GoalsSection.tsx`, `goals-api.ts` (preview: `?screen=profiles&tab=life`, `&goal=none`), Settings > Life `life.goals`, `test/goals.test.ts`, `scripts/goals-check.mjs` (two aims for two invented people on a real model, own API key).

## Checked on real models (2026-12-23)

Three models in Ukrainian and one in English, one run each: all 16 aims were filed, each came from the character's own wishes, and the second one, asked after the first was given up, was another thing. Several aims ran into what the character does not see about itself. The diary and a reply to "what's new", on two models: both diaries told the failed step as a failure, both replies mentioned the aim unasked. Not checked: months of play, real characters, small local models.

## Not built

- An aim shared by two characters, or one the user takes part in as such (a scene helps, but the scene does not know the step yet).
- Coins: a step costs and earns nothing.
