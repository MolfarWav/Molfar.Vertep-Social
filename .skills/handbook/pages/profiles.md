# Profiles, the editor, Your profile

## What it does
One file per character, made by an interview, by hand or from a Roleplay card. The editor is a scene: the picture in the middle and seven
medallions that open cards. The user's own personas are kept apart, in Your profile.

## Owners
- `plugins/profiles/plugin.js`: `cleanProfile`, `cleanArt`, `cleanInner`, `innerFromSoul`, `mergeSettings`; also the store of the settings.
- `src/screens/profiles/persist.ts`: load, save, delete; a draft is never sent.
- `src/screens/profiles/index.tsx`: `deskOpen`, `leave`; roster or editor.
- `src/screens/profiles/scene.tsx`: `ProfileScene`, `CARDS`, `summaryOf`.
- `src/screens/profiles/sections.tsx`: `SectionPage`, the sections inside a card.
- `src/screens/profiles/art.ts`: `ART_EXPRS`, `artUrl`, `wornForm`, `MOOD_HELP`, `OUTFIT_LOOK`.
- `src/screens/profiles/art-sort.ts`: uploads sorted by file name, then by a model.
- `src/screens/profiles/art-draw.tsx`, `src/screens/profiles/art-prompt.ts`: `ArtDrawDialog`, any type, wardrobe and expressions drawn by an image model from one shared description (`artPrompt`, `artTags`, `wearOf`, `firstChoice`).
- `src/screens/profiles/import-api.ts`, `src/screens/profiles/import.tsx`: the import screens.
- `src/screens/you/index.tsx`, `src/screens/you/resident.tsx`: personas, the resident's card and skills.

## Rules
- A Roleplay card is read only on import or "Update from Roleplay" and never reaches a prompt.
- `adult === true` opens romance, the explicit mood and the underwear wardrobe; code checks it in every plugin that uses it.
- A picture is an engine asset url; a file bundled with the page does not count.

## If you change X, also touch Y
- A profile field: `cleanProfile`, the form in `src/mock/profiles.ts`, the editor, Fill empty, and the prompts that should read it.
- An expression or a wardrobe: `art.ts`, the copies in messenger, clubs and scenes; `test/profile-outfits.test.ts`, `test/scenes-mood-outfit.test.ts`.
- A new section: an icon, a tone and a title string.

## Not built
Importing the art of a Roleplay card. Nothing outside the scenes and chat stages shows `art` kinds other than the portrait.
