# Growth: characters change with time

Status: built (2026-12-22, local work on branch `city`), skills with levels included. The owner's order: every character must change little by little (skills, confidence and so on), otherwise it is not a life; and the new must be able to REPLACE the old (was unsure, became sure of herself), like growth in the Roleplay app.

## How it works

    what happened -> a review (one call, about once a week, after two full days already) -> checks in code -> a layer over the profile -> every prompt
                                                                             -> a timeline the user can read, edit and undo

The profile the user wrote is never edited. `growth/<profile>.json` holds the changes; `growthApply` folds the ones that are on, oldest first, into a copy of the profile. The old wording is taken out and the new one stands in its place, so a prompt never says both. Because the copy is an ordinary profile, every preset gets it, Classic too, with no change to a preset.

| What | How it changes |
|---|---|
| A trait or a spectrum | at once, up to 5 points a review and 15 in 30 days, either way; a value that was never set starts from 50 |
| The description (`about`), under strain (`coping`) | an exact piece of the text is replaced |
| How they think (`lived`, `self`, `blind`, `think`, see `docs/GOALS.md`) | an exact piece of the text is replaced |
| Habits, interests, wants, fears, what matters (`soft`) | a line is replaced, goes or appears; habits only while "the profile adds them by itself" (`habitsAuto`) is on, so that switch now does something |

**A replacement takes two reviews.** The first leaves a seed ("beginning to change", not used yet); a review at least 5 days later that names its id under `confirmed` makes it happen. A week that turns the same words another way starts the wait anew. Something new with one event behind it (one talk about roses) is a seed too. A seed nobody confirms is dropped after 60 days. The user can let it happen at once or say no. Something new that replaces nothing is added at once. The user's own replacement works at once.

Change goes both ways: a betrayal closes a person as kindness opens one.

## Skills

A skill grows by practice, not by the model's word. The review only names what was practised and in which events (`skills` in its JSON); code counts the events that are real, one point each, at most 3 a week (a review that comes early gives less, `share`).

| Points | Level | What a prompt says |
|---|---|---|
| under 2 | first try | nothing |
| 2 | learning | a beginner, still makes mistakes |
| 8 | able | manages on their own |
| 20 | good | good at it |
| 45 | master | a master of it |

- So "able" takes about three busy weeks and "master" about four months. A level never falls: nobody forgets a craft in this town.
- A new skill the description plainly says they have had for long may start at able, good or master (`already`). That is the model's reading.
- At most 8 skills a character and two new ones a review. A name of up to 40 characters, with no other character or persona in it and nothing explicit.
- **Work is practice.** The city writes a character's days at its workplace into `city/purses.json` (`work`, the newest 14 days with work); the review reads them as source `work`, at half weight, at most 5 of them, so work alone never makes a review due (2.5 of the 3 needed): something else must have happened too.
- **Skills pass on.** The people around a character are shown with what they can do (able and up), but only a lesson that happened gives a point.
- **In prompts:** `grownProfile` puts one sentence, "Skills: ...", with the best five into the description, within its first 500 characters or so, because prompts cut a long description. The words of the levels are English in every language.
- The user adds, renames, sets a level or removes a skill (`POST /growth/skill`). A removed one is not filed again under the same name.

## The review

- Evidence, read only, from every corner of the town (`eventsOf`): diary days; ended scenes (count double); private chats with the user, talks between characters and group chats the character spoke in (by day, 4 lines at least); the forum by day, what it wrote and what others said to it; comments under its journal posts; rumours about it; levels of relationships won and lost; days at the workplace; steps toward its own aim and how the aim ended (`docs/GOALS.md`); its news from Roleplay when `rpNews` is on. At most 36 events since the last review (30 days for the first), with a cap per source (`SOURCES`), so one loud chat cannot crowd out the rest.
- **The people around it** (`circleOf`): up to four characters it is close to, warm toward or at odds with, as they are now, with their interests and habits. A friend's passion may rub off, a foe may push the other way; the events must show it.
- **Many sides.** The review is told which sides have moved in the last two months and asked to look for one that stood still; two changes in one review are never about the same part; it may write that something holds only in one place or with some people.
- Fewer than three events: no call, a quiet week changes nobody. A lot of events (weight 6, `PLENTY`) make a review due after two days instead of a week; such a review may make one new change instead of two. The page says when the next one comes.
- One character at a time, at most 6 calls a day for the app, a failure waits 6 hours.
- At most two changes. Each names real event ids: two, or one whole scene. A trait's step carries its sign; a bare number too big for a step is read as the new value (models do answer so).
- Dropped: old wording that is not in the profile, or that has digits in it (ages, dates); a whole description at once; for a character that is not marked adult, text over the ceiling; new wording that names another character or a persona.
- Told never to touch: name, age, body, past, family, love and ties, voice. This is the prompt's rule; code enforces only the parts listed above.
- What the user undid, deleted or refused goes into the next request as a "no" (the last 20).
- **Privacy.** `why` is for the user only. The new wording is read on the forum and in clubs, so code drops one that names anybody. That it gives away no secret without a name is only a prompt rule. The names in `from` (the chips on the timeline) are for the user too.

## The loop

What happens changes a character, and the changed character acts differently, which makes new things happen. Every link is read only from the side of the reader (`test/loop.test.ts`):

| What happens | Goes into |
|---|---|
| Words of others on the forum, in clubs, chats and journals | feelings and levels (`life/people`), the mood of the day, the review here; public ones also shape about every second diary day (`socialDay`, never the user's words) |
| Meetings, aims, scenes with the user, work | the same, and the diary for the first two (a scene never: the diary is public) |
| The diary | subjects on the forum and in the Messenger, stories, journal posts, the review here |

| What the character is now | Shows in |
|---|---|
| Wording, traits, skills, aim, meetings, mood (`grownProfile`) | every prompt: Messenger, scenes, forum, clubs, chatter, stories, journal, diary, aims, meetings |
| How open it is (`growthReach`: confidence, shyness, curiosity, extroversion, emotion, trust; 0.5 to 1.8) | how often it writes on the forum, leaves home and goes to friends, starts a meeting, comments on a stranger's post |
| Interests | where it goes in the City, whom it meets and why, subjects on the forum |
| Feelings and levels | whom it answers, likes, meets, chats with; the line on how they stand in every talk, journal comments too |

## Where to look

`plugins/growth/plugin.js` (its header has the file format and the routes), the block `// <growth-shared>` (copies in the messenger, scenes, forum, clubs, chatter, stories, journal, life, goals, meetings and city plugins), `src/screens/profiles/tabs/GrowthSection.tsx` and `growth-api.ts`, Settings > Life `life.growth`, `test/growth.test.ts`, `scripts/growth-check.mjs` (four invented weeks on a real model, own API key).

## Not built

- Pay by skill: a character still earns the plain shift at any level (skill names are free text, the city's jobs name fixed skills), and jobs that ask for a level stay the user's.
- Two names for one ability are two skills ("old books" and "ledgers"): code matches the id or the exact name only.
- "Lately", one sentence on where the character is now.
- "Update from Roleplay" that rewrites the description: a change whose old wording is gone is added next to the rest and says so on the timeline.

## Checked on real models (2026-12-22)

`scripts/growth-check.mjs`, an invented character through four weeks, in Ukrainian on three different models (one run each after the last change). On all three the description lost "unsure of herself, lowers her eyes" and got a new sentence in the same place, traits rose for three weeks and fell after the betrayal, and events from talks, the club, the forum and the rumour were used. An interest in gardens, taken from a friend, appeared on two of the three. The runs found and fixed: new values given instead of steps, seeds nobody confirmed, a reversed week finishing what the last one began. Not checked: months of play, real characters, how a changed character then sounds in a chat.

Skills, the same weeks with days at a library added, one run on each of the same three models after the last change: on all three the work became a skill that went from learning to able in three weeks (3, 6, 9 points). Gardening, taught by a friend, became a skill on one of them. The run before it showed one model leaving the work days out, so the prompt now says that days at work are practice. Not checked: how a skill shows in a chat.
