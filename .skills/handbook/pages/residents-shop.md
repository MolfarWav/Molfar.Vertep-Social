# The user as a resident: coins, shifts, travel, the shop

## What it does
A persona has a wallet, a place on the map, skills and a bag. Characters have purses. No model reads any of it. Shop design:
`docs/CITY-SHOP.md`.

## Owners
- `plugins/city/plugin.js`: `actRoute`, `actStopRoute`, `settle`, `residentPath`, `writeResident`, `youView`, a shift or a purchase at a place.
- `plugins/city/plugin.js`: `levelOf`, `payFor`, `priceFor`, `talkFromScenes`, `SKILL_ALIAS`, skills.
- `plugins/city/plugin.js`: `goRoute`, `travelFor`, `TRAVEL`, moving about.
- `plugins/city/plugin.js`: `payBands`, `readPurses`, characters' coins.
- `plugins/city/plugin.js`: `SHOP`, `shopView`, `buyRoute`, `useRoute`, the shop's rules.
- `src/screens/city/wallet-rules.ts`, `src/screens/city/wallet.tsx`: `blockedBy`, `WalletChip`, `PlaceActions`.
- `src/screens/sites/index.tsx`, `src/screens/sites/api.ts`, `src/screens/sites/art.ts`: the shop's screen.
- `src/screens/you/skills.ts`: `SKILLS`, the skills popup.

## Rules
- Three shifts a local day, coins checked before a purchase, a shift needs the resident to be at the place.
- `settle` runs on every read and in the tick, so a shift that ended while the app was shut pays once.
- An action may need a skill level; characters never take such an action.
- The user's own place has one action, `counter`: a common shift that also opens the place (page `venue`). Its seats never stand in the user's way.

## If you change X, also touch Y
- Pay, price or level: the page's copy in `wallet-rules.ts`; `test/city-wallet-levels.test.ts` compares them.
- A shop item: `SHOP`, `art.ts` and its picture, strings, `test/city-shop.test.ts`.

## Not built
Going back home, characters travelling, selling the items marked `later`. Bank on the phone is a stub; My place is `venue`.
