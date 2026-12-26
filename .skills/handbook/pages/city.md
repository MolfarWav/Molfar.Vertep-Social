# City: maps, quarters, places, homes

## What it does
A town by rules, without a model. Once per 3-hour band the plugin decides where everyone is. The page is a map with medallions; a quarter
opens as cards of places. Prompts for the pictures: `docs/CITY-PLACE-PROMPTS.md`.

## Owners
- `plugins/city/plugin.js`: `stockTown`, `quarterPlaces`, `offerPlaces`, `readTown`, `cleanPlace`, the town's records.
- `plugins/city/plugin.js`: `placeAt`, `whereAll`, `whereNow`, `workplaceOf`, `aimNow`, `meetingNow`, `taleNow`, `festNow`, `waitingAt`, `spiritsNow`, who is where.
- `plugins/city/plugin.js`: `assignHomes`, `homeGroups`, flats.
- `plugins/city/plugin.js`: `placeRoute`, `districtRoute`, `mapsRoute`, `apartmentRoute`, `sweepApartments`, `listenView`, `cityView`.
- `plugins/city/plugin.js`: `writeClock`, `readClock`, the clock file and the gap after the app was shut.
- `src/screens/city/index.tsx`: `City`, `Detail`.
- `src/screens/city/stage.tsx`, `src/screens/city/stage-rules.ts`: `CityStage`, `dayPart`, `placeDistricts`, `sceneBackground`.
- `src/screens/city/editors.tsx`: `PlaceForm`, `DistrictForm`, `MapForm`.
- `src/screens/city/town-rules.ts`, `src/screens/city/town-pictures.ts`: `planTown`, stock pictures put on a town.
- `src/screens/city/apartment-card.tsx`, `src/screens/city/stock-pictures.ts`: the user's flat.

## Rules
- At most 6 maps, 12 quarters, 60 places; an apartment has at most 12 rooms and is outside those caps.
- A stock record the user changes becomes `by: "you"`, and the page stops translating its name. Setting only pictures keeps it stock.
- Pictures fall back from night to evening to day.
- An apartment belongs to a persona and exists only while that persona is active.

## If you change X, also touch Y
- `city/now.json` or `city/places.json`: the `city-shared` copies, scenes (`placeOf`), crossings.
- A stock place: its strings in every language, a picture prompt, `STOCK_PLACES`, `test/city-new-places.test.ts`.
- A place field: `cleanPlace`, `placeRoute`, `cityView`, `src/screens/city/api.ts`, the form.

## Traps
- A removed stock place never comes back by itself: `offered` remembers it.
- Stock pictures go on bare stock places without a press (`autoFill`, the effect in the City screen). `pictured` on a place remembers the parts it once had, so a picture the user took off stays off; `was` in `POST /city/place` makes the plugin skip a place that changed meanwhile.
- A room's `open` grid is all zeros, so no character is drawn there, while the view says it is open.
- The hash table `UNMARKED` knows old stock pictures by their file's hash: a changed picture file needs a look at it.

## Not built
Hot spots in the apartment (`docs/CITY-ISSUES.md`).
