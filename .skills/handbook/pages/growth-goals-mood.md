# Growth, goals, the mood of the day

## What it does
Growth looks at a character's recent weeks and proposes small changes. Goals gives a character an aim with steps. The mood of the day is
worked out by rules. Design notes: `docs/GROWTH.md`, `docs/GOALS.md`, `docs/MOOD.md`.

## Owners
- `plugins/growth/plugin.js`: `eventsOf`, `circleOf`, `reviewRequest`, `fileReview`, `fileSkills`, `SOURCES`.
- `plugins/growth/plugin.js`: `growthApply`, `grownProfile`, `growthReach`, `growthGoalLine`, `growthMeetLine`, `growthMoodLine`, the shared block.
- `plugins/goals/plugin.js`: `planRequest`, `filePlan`, `moveOn`, `slotFor`, `chanceOf`.
- `plugins/life/plugin.js`: `spiritsOf`, `writeSpirits`, `spiritsLevel`, `spiritsWhy`.
- `src/screens/profiles/tabs/GrowthSection.tsx`, `src/screens/profiles/tabs/GrowthSkills.tsx`, `src/screens/profiles/tabs/GoalsSection.tsx`: the user's side.

## Rules
- The profile file is never edited: changes are folded into a copy. Every `readProfile` that feeds a prompt goes through `grownProfile`.
- A replaced wording is a seed first and needs a second review; an addition or a number works at once.
- Code decides when a goal's step happens and how it goes; the model only words the aim.
- `why` of a change is for the user only. `why` of a mood is public, so it never names what is between the character and the user.

## If you change X, also touch Y
- A new kind of happening: add it to `SOURCES` with a cap.
- A new sentence made by `grownProfile`: keep it out of anything shown to the user.
- A rule that picks who acts: multiply by `growthReach` and read interests after `growthApply` (`test/loop.test.ts`).

## Traps
- `spirits` is not `diary.mood` (one word by the model) and not the face of a message (`MOOD_HELP`).
- An aim or a change that names another character or a persona is dropped in code, because the forum reads it.
