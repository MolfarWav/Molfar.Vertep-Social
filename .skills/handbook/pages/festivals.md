# Festivals and the calendar

## What it does
Now and then the town has an evening for everybody: a fair, a concert, a birthday, or a party at the user's flat. It stands in the calendar days before.
Code decides who goes and with whom, and from 18:00 to 21:00 they are really there. The calendar also shows birthdays, the user's invitations and the
meetings of the characters. No model call of its own: a talk at a fair is a meeting (`meetings`), a visit of the user's is an ordinary scene.

## Owners
- `plugins/festivals/plugin.js`: `planTown`, `planBirthdays`, `makeRoom`, when; `drawPeople`, `pairUp`, `lookAgain`, who and with whom; `calendarView`, `newRoute`, `onTick`.
- `plugins/city/plugin.js`: `festivalsOf` (the shared reader), `festNow`, `festOn`, `placeAt` puts them there.
- `plugins/meetings/plugin.js`: `chanceMeeting`, the talks at an evening (why `fest`).
- `plugins/messenger/plugin.js`: `inviteSubject` asks the user along, `partyLine` is what a guest knows of the party.
- `plugins/life/plugin.js`: `festDay`, the diary day.
- `plugins/scenes/plugin.js`: `festFact`, one fact of a scene held at the place that evening.
- `plugins/profiles/plugin.js`: `isBirthday`, `removeFestivals`.
- `src/screens/city/calendar.tsx`: `CalendarChip`, `CalendarDialog`, `FestHere`, `Garland`, `festPlaces`.
- `src/screens/city/festival-api.ts`: `loadCalendar`, `addEvening`, `cancelEvening`, and the preview's fake, which runs the real plugin over files in memory.
- `src/screens/profiles/tabs/AboutTab.tsx`: `Birthday`.

## Rules
- Only the festivals plugin writes `festivals.json`. The birthday is `profile.birthday`, "MM-DD", set by hand only; no year, so no age comes from it.
- One evening has one event. The user's own takes the day, a birthday goes before a fair; the one that gives way moves on by a day or two, or is dropped.
- The town holds at most one fair or concert a week (Friday or Saturday), whatever became of it. A birthday that was called off does not come back that year.
- Who goes is drawn once, a day before, with a seed; a party's guests answer at once. In the last hours only a "yes" can turn into a "no".
- An hour promised to the user, a meeting, a story's talk or a step of an aim wins over an evening. New plans then leave the evening free (`takenBy`, `slotFor`).
- To a birthday only those who know the host are asked. A stranger to the persona declines a party, and so does one at -3 or less.
- Who comes together is a couple (both adults, never at the tone "none"), then family, then the best mutual level from acquaintance up. It writes no tie, level or feeling.
- Staying away costs nothing. An invitation to an evening (`event` on the item) ends as `unanswered`, never `missed`.
- A party is private: `city/now.json` says only `party`, `growthFestLine` leaves it out, the diary does not say whose home it was. Only the chat with that persona and a scene in that room tell of it.
- Switches: `settings.life.festivals`, and `settings.life.festivalsTown` for the evenings the town holds by itself.

## If you change X, also touch Y
- The `fest-shared` block: every copy (city, goals, growth, life, meetings, messenger, tales), pinned by `test/festivals.test.ts`.
- `growthFestLine`: it is in the `growth-shared` block, identical in every plugin that builds a prompt.
- A new kind: `KINDS`, `FITS`, `KIND_TAGS`, `BASE` in the plugin, the wording in `festivalsOf`, `growthFestLine` and `festFact`, `FEST_HUE` and the strings.

## Traps
- An evening cannot be made in its own hours: the city has already written who is where (`city/now.json`).
- `takenBy` in the meetings plugin gives the word "festival", not `true`: `true` calls off a meeting that is already made.
- `placeAt` lets an evening through whatever the hours, the seats and the status are; the draw has checked the status.

## Preview
`?screen=city&fest=` `ahead` (default), `on`, `party`, `none`, `off`; `&calendar=1` opens the dialog, `&calendar=new` its form.
