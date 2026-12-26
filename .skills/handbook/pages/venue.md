# A place of the user's own

## What it does
The persona opens a cafe, a bar or a workshop for 300 coins, asks characters to work there and stands behind the counter. Guests come, some become regulars,
a jar fills with a few coins, and somebody at the counter may tell a piece of public gossip. Three steps make it better. All of it is rules: no model call.
Design and numbers: `docs/BUSINESS.md`.

## Owners
- `plugins/city/plugin.js`: `VENUE`, `VENUE_KINDS`, the numbers; `venueRoute`, `venueView`, the routes and what the page gets.
- `plugins/city/plugin.js`: `readVenues`, `cleanVenue`, `syncVenues`, the file, and the place of the active persona in the town.
- `plugins/city/plugin.js`: `hireAnswer`, `bandsFor`, `comeNow`, staff; `venueFor`, `placeAt`, who may turn up and how likely.
- `plugins/city/plugin.js`: `settleVenue`, `venueBand`, a band when it is over; `gossipAt`, what is told; `venueSteps`, growth.
- `plugins/life/plugin.js`: `shiftsSince`, `shiftEvents`, hours worked together as a small talk.
- `plugins/messenger/plugin.js`: `venueLine`. `plugins/scenes/plugin.js`: `venueFact`. What a prompt is told.
- `src/screens/city/venue.tsx`: `VenueHere`, `VenueOpenDialog`, `VenueDialog`, `KeyIcon`.
- `src/screens/city/venue-api.ts`: the calls and the preview's fake, which runs the real plugin; `src/screens/city/venue-rules.ts`: `VENUE_KINDS`, `OPEN_COST`.
- `src/shell/nav.tsx`: `openVenue`, the Phone's "My place".

## Rules
- Only the city plugin writes `city/venues.json`: {active, items: {<persona>: ...}}. `active` is the persona whose place stands in the town now.
- The place itself is a record in `city/places.json` with `owner: "u:<persona>"`. With another persona active the record waits in `record`, and the town does not know the place: no guests, no takings.
- Its kind, hours, seats and one action (`counter`) come from the code on every read, whatever the file says. The form changes the name, the line, the pictures, the quarter and the mark.
- `/city/place/remove` refuses it; only "Close the place for good" removes it. `/city/reset` keeps it. It is outside the cap of 60 places.
- A stranger to the persona is never drawn there, unless they know one of the staff or a regular. In a bar only `adult === true`, as staff and as guests.
- Staff in their hours are there without a draw. An invitation, a meeting, an evening of the town, a story, a scene and their own job win.
- A band is settled after it has ended. What the app was closed for brings money only: no visit, no regular, no gossip, no shared hours. The till stops at 200.
- Nobody quits. A worker whose feeling fell to -3 gets the mark `word`; only the user lets somebody go.
- Gossip is public: a rumour the teller told or heard (`forum/gossip.json`) or the sentence of a meeting they were at. One a band, three a day, never twice. It writes nothing outside the file.
- The place moves no feeling. Whose it is, only the chat with that persona and a scene there say; `growthVenueLine` (the forum reads it) names the job, not the owner.

## If you change X, also touch Y
- A number of `VENUE` or `VENUE_KINDS` the page shows: `venue-rules.ts`; `test/city-venue.test.ts` compares them.
- A new kind: `VENUE_KINDS` in both, the check of kinds in `growthVenueLine`, `venueLine` and `venueFact`, a stock picture (`art`), the strings `city.venue.kind.*`, `name.*`, `special.*`.
- `growthVenueLine` is in the `growth-shared` block, identical in every plugin that builds a prompt.

## Traps
- `payBand` skips the place: its staff are paid by `settleVenue`, or they would be paid twice.
- `readVenues` cleans on every read; a new field needs a line in `cleanVenue` or it is lost at the next write.
- The hours given to somebody for now begin at once (`comeNow` edits `city/now.json`), or the place would stand empty until the next band.

## Preview
`?screen=city&venue=` `on`, `bar`, `quiet` (nobody hired), `staff` (the dialog open), `new` (the opening dialog); `&district=centre&place=p-mine&at=p-mine&coins=640`.

## Not built
Pictures of its own for the three kinds (it starts with the ones of the stock cafe, rooftop bar and workshop), an unread mark on the Phone's app.
