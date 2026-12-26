# Scenes: roleplay at a place

## What it does
The user walks into a place with one to four characters. A model writes a script, then one call answers each turn for everyone. The end
leaves a summary, facts and feelings. With two or more characters the user may step away and let them talk (`scene.away`): one turn between them per press.
Or stay silent (`scene.hush`: there, hearing, no words). A scene may be only watched (`scene.watch`: two to four characters of the whole town, the user
not in it, a hint for a turn, their first words step in), as something that really happens or as a what-if.

## Owners
- `plugins/scenes/plugin.js`: `startRoute`, `scenarioRequest`, `castBlock`, `placeOf`, the set-up.
- `plugins/scenes/plugin.js`: `sceneRequest`, `compose`, `sceneFeatures`, `townAround`, `freshNote`, `spotOf`, a turn.
- `plugins/scenes/plugin.js`: `fileEnd`, `loreOf`, `stripEmotion`, `emoClean`, `EMOTION_TAGS`.
- `plugins/scenes/plugin.js`: `wardrobeOptions`, `intimateHome`, `vibesFor`, `VIBES`, clothes and mood.
- `src/screens/city/walk-in.tsx`, `src/screens/city/home-dialog.tsx`: `WalkInDialog`, `HomeDialog`.
- `src/screens/city/place-scene.tsx`, `src/screens/city/use-scene.ts`: `PlaceScene`, the stage.
- `src/screens/city/scene-rules.ts`: `canStepAway`, `canHush`, `played`, `turnSteps`, `stepStage`, `sceneStage`, `narrOf`, `defaultCast`.
- `plugins/scenes/plugin.js`: `sharedScenes`, `logText`, `unheardLine`, `allIds`, silent, unheard and watched turns.
- `src/screens/city/scene-api.ts`: the calls and the preview's fake.
- `src/screens/city/emotion.ts`, `src/screens/city/emo-text.tsx`: accents in a line.

## Rules
- The user's words are never written by the model.
- Only the people who were there remember a scene. The Messenger reads its outcome; forum, clubs and chatter never read `scenes/`.
- With several characters only openly told facts are shown, and `overCeiling` applies.
- Romantic and explicit moods need one adult character; underwear also needs a home and the explicit mood.

- Lines said while the user was away carry `off` (one stamp per turn, which also tells the turns apart on the page). The user's persona did not hear them: `unheardLine` says so in the turn, the fold and the summary, and Life's `sceneEvents` does not count them as said to the user. While away there is no `go` and no `end`.
- Lines of a silent turn carry `hush` the same way; they were heard, and the prompt says once per turn that the user said nothing.
- A watched scene has persona "" and `watch: true`; its lines carry `off`, and `castBlock` leaves out all a character knows of the user. Stepping in drops `watch` and sets the persona. A reader of `scenes/` must check `watch`: it is no company of the user's (`helpedBy` in goals, `sceneMemory` and `cameTo` in the messenger, `eventsOf` in growth).
- A what-if (id `wi-...`) lies in `whatif/`, which no other plugin reads. It is never ended with a summary, only removed.

## If you change X, also touch Y
- A key of the turn's JSON: the preset's form of the answer, the parser, the page (`turnSteps`), the fixture of Classic.
- A mood or a face: the tables in scenes, messenger and `scene-rules.ts`; `test/scenes-mood-outfit.test.ts`.
- Where a scene can happen: `placeOf` here, the walk-in dialog, invitations.

## Traps
- `place` is where a scene began; `scene.at` is where it is now.
- While a scene goes on, Profiles and the Journal stay shut (`test/scene-lock.test.ts`).
- A failed script deletes the scene; a failed summary may be skipped and the scene continued.

## Not built
Answer chips with skill odds and locks, "Auto", "Go to the quarter".
