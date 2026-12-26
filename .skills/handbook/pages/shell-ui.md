# The shell: rail, phone, windows, settings, languages

## What it does
On a desktop the City stays under everything and the other places open as windows. On a phone each place is a page with tabs below.

## Owners
- `src/shell/app-shell.tsx`, `src/shell/nav.tsx`, `src/shell/rail.tsx`: `useNav`, the frame and the rail.
- `src/shell/window.tsx`, `src/lib/popup-window.ts`: `adjustWindow`, windows and dialogs.
- `src/shell/phone-apps.ts`, `src/shell/phone-popup.tsx`: `PHONE_BAR`, the Phone and its apps.
- `src/screens/profiles/dialog.tsx`: `Dialog`, shared by all screens.
- `src/components/Ask.tsx`: `Ask`, the one question before a loss; `data-ask` on its opener.
- `src/styles/tokens.css`: colours, the scale of text (`--fs-*`) and corners (`--r-*`); `test/look.test.ts` holds the look.
- `src/lib/back-layers.ts`, `src/lib/route-history.ts`: `createBackLayers`, `useBackLayer`, what Back closes on a phone.
- `src/screens/profiles/leave-ask.tsx`: `useLeaveAsk`, the question before typed text is lost.
- `src/lib/broken-pictures.ts`: `useBrokenPictures`, a letter in place of a face that did not load.
- `src/lib/use-coins.ts`: `useCoins`, an amount with its word ("1 coin", "5 coins").
- `src/screens/settings/desktop.tsx`, `src/screens/settings/phone.tsx`, `src/screens/settings/tone.tsx`: `LOOK`, `BlockIcon`, tiles and folds; `src/screens/settings/groups.ts`: `SETTINGS_GROUPS`, the order for both sizes; `src/screens/settings/controls.tsx`: `Row` (`hint`, `info`), `DailyRow`, `Part`.
- `src/i18n/index.ts`: `resolveLang`, `langFromLocale`, `translate`, `loadStrings`, `followShellLanguage`.
- `src/i18n/languages.ts`: `LANGUAGES`, `LOADERS`, `pluralForm`.
- `scripts/i18n.ts`: `report`, `exportParts`, `merge`, translations in files of their own.
- `src/lib/api.ts`: calls to the plugins' routes.
- `scripts/local-install.mjs`: puts this copy into an installed Social.
- `scripts/shot.cjs`: screenshots of the preview.

## Rules
- Every CSS rule is scoped under the screen's `.s-<name>`; a `Dialog` carries its own scope class.
- An action is a button, not an underlined link. A phone target is at least 44 px.
- A screen's main buttons go into the title bar through `WinActions`.
- On a phone everything that lies on top keeps one history entry through `useBackLayer`; the shared `Dialog` does it itself. A new full-screen layer has to register, or Back leaves the app.
- A window with a text box closes through `useLeaveAsk`.
- A dimmed action says why in visible text, not only in a tooltip.
- A new string goes into the screen's `strings.ts` in English and Ukrainian. The other twelve languages are JSON files; a missing string shows English.

## If you change X, also touch Y
- A UI change: its guide page in `.skills/guide/pages/`.
- A new place of the app: `nav.tsx`, the rail or `phone-apps.ts`, a hue token, `SKILL.md` and `features` here.
- A language: its file, a line in `LANGUAGES` and in `LOADERS`, the table of languages in `startRoute` of the scenes plugin, the guide page `settings`.
- A new settings block: a name in `tone.tsx` first, then the desktop tile and the phone group.

## Not built
In every language but English and Ukrainian these stay English: names of preset sections, the Life
subjects, emoji names, examples of the profile interview.

## Traps
- The app frame has no network: everything goes through the engine's routes and asset uploads.
- The engine sends no event when the language changes; the app asks again when it comes back into view.
- The theme does not follow the shell.
- Never press Update on Social in the working Vertep while the local City build is installed.
