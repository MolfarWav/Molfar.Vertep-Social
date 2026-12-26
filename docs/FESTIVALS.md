# Festivals and the calendar: an evening for the whole town

## In one paragraph

Now and then the town has a shared evening: a fair, a concert, a birthday, or a party at your flat. It is on a calendar days before. Code decides who goes and with whom. That evening they are really there, the place looks different, and up to three short moments happen, at 18:00, 19:00 and 20:00. You can read a moment, join it as a scene, or stay away. Staying away costs nothing. Afterwards the people who were there remember it.

## Status

Built: the calendar, birthdays, fairs and concerts, and the party at your flat (the plugin `festivals`, `test/festivals.test.ts`; how it works now: the handbook page `festivals`). Not tried on a real model.

What was built differently from the draft below, and why:

- **No moments and no calls of its own.** People at one fair talk through the meetings plugin (`chanceMeeting`, why `fest`), with its cap of three calls a day. The calendar keeps the sentence of each talk. So there is no `moments`, `pending`, `feel`, "Join" or catching up; you walk in through the ordinary "Walk in".
- **Strangers** meet there only as anywhere else in the town: two who are at the same place may start talking. Nobody is introduced on purpose.
- **Guests answer a party at once**, not over the next day.
- **Another "no":** a character who hardly knows you declines the party. A birthday asks only those who know the host.
- **A public evening may bring you an invitation** in the messenger, not only a birthday. It is soft, as planned.
- **One sentence in every prompt after all** (`growthFestLine` in the `growth-shared` block): the birthday today, the evening ahead and the last one. Without it a character at a fair would not know it was there. A party is left out of it.
- **The mood of the day** rises a little after an evening out.

Not built: the table from the shop, moments, stock pictures of a festival (a garland is drawn over the place's own evening picture; prompts for pictures are in `docs/CITY-PLACE-PROMPTS.md`), the topic of the Moderator, your own birthday, talks among the guests of a party.

## Decided by the owner / Proposed

**Decided by the owner**

- The idea: a shared evening for the whole town (a fair, a concert, a birthday, a party at your flat).
- Characters decide whether to go and with whom.
- The place looks different.
- Several short scenes happen in one evening. You may visit them or skip them without a penalty.
- A calendar shows what is ahead.
- A shared public event is an allowed reason for strangers to be in the same company.
- Standing rules: no deaths; no random meetings of strangers; romance only between adults and never above the community tone; nothing from a private chat becomes public; your relationships are never changed behind your back; a model never writes your words.

**Proposed (everything else in this document)**

- A new plugin `festivals`, the only writer of `festivals.json`.
- An evening is one 3-hour band, 18:00 to 21:00.
- At most one public evening a week, and never two events on one evening.
- A moment is one model call that writes a few lines, one sentence and the feelings.
- A birthday is a new optional field of a profile.
- A party is set up by you; code answers for the guests; food comes from the shop.

## Kinds of events

| Kind | Who makes it | Where | Who may come | Public |
|---|---|---|---|---|
| `fair` | code, or you | an open-air place (park, square, riverside) | anyone who wants | yes |
| `concert` | code, or you | a place of kind `club`, or one tagged music | anyone who wants | yes |
| `birthday` | the date in a profile | a place the character likes | people who know them (acquaintance or closer) | no |
| `party` | you | a room of your apartment | your guest list | no |

"Public" means it may be overheard in the City and told on the forum. A private event never is.

Code makes at most one fair or concert a week, on a Friday or Saturday, three days ahead. Fairs and concerts take turns. You can move it, cancel it, or add your own. A birthday wins over a fair on the same evening, and your party wins over both; the other one moves or is dropped.

## Data

One file, `festivals.json`. Only the `festivals` plugin writes it. The newest 40 events are kept.

```json
{
  "v": 1,
  "lookAt": 0,
  "pending": { "key": "fe:ev-abc:1", "at": 0 },
  "items": [
    {
      "id": "ev-abc",
      "kind": "fair",
      "by": "town",
      "title": "",
      "place": "square",
      "name": "Market square",
      "slot": 1798828200000,
      "host": "",
      "persona": "",
      "state": "ahead",
      "people": [
        { "id": "mavka", "answer": "yes", "why": "interest", "with": "yaryna" },
        { "id": "domovyk", "answer": "no", "why": "mood" }
      ],
      "table": null,
      "moments": [
        { "n": 0, "at": 1798828200000, "who": ["mavka", "yaryna"], "state": "written",
          "talk": [{ "by": "mavka", "text": "..." }], "sum": "...", "feel": { "mavka": { "yaryna": 1 } } }
      ]
    }
  ]
}
```

- `by`: `town`, `you` or `birthday`. `host`: the birthday character, or `u:<personaId>` for a party. `persona`: whose party it is.
- `title` is empty for stock events. The page names them in your language.
- `slot` is the start of a band, in ms, as in `meetings.json`.
- Event `state`: `ahead`, `on`, `held`, `off`. Moment `state`: `ahead`, `written`, `visited`, `skipped`.
- `answer`: `yes`, `no`, or `waiting` (only before the answer is drawn).

**Birthday field.** Profiles hold no birthday today: `cleanProfile` in `plugins/profiles/plugin.js` keeps a fixed list of fields and drops the rest. Add `birthday: "MM-DD"`, absent when empty, checked there. No year, so age never comes from it; `adult` stays a separate switch. The editor gets a day and a month in the About tab. A Roleplay import does not fill it. "Fill empty" does not invent it. A 29 February birthday is held on 28 February in other years. Your own birthday is left out of the first version.

## The calendar and the clock

The calendar is a view, not a file. `GET /calendar` in the `festivals` plugin reads and merges:

- events from `festivals.json`;
- birthdays from profiles;
- your open invitations from `invites.json`;
- meetings ahead from `meetings.json`, as two faces and a place, without the talk.

It shows 14 days.

Time comes from the `clock-shared` block and `settings.tzOffset`, copied into the new plugin.

| When | What the tick does |
|---|---|
| 3 days before | creates the event (town fair or concert, a birthday) |
| 24 hours before | draws who goes; the calendar shows faces |
| the band before | last check: drop people whose status or plans changed |
| 18:00, 19:00, 20:00 | writes the moment of that hour |
| 21:00 | closes the event: `held` |

**Reminders.** A dot on the calendar chip from 24 hours before. A birthday also comes as a message from that character, through the messenger (see below). No system notifications.

**The app was closed.** Nothing runs then.

- Back within a day after the evening: one call writes all the missing moments together. The calendar says "You missed it" with the sentences to read.
- Later than a day: the event is `held` with the faces only. No call, no feelings.
- Back during the evening: past moments are written together in one call, the next ones on time.
- No answer within 10 minutes counts as a try; after two tries the moment is dropped (as in meetings).

A missed evening never lowers a feeling.

## Who comes and with whom

All rules are code. Every draw is seeded by `event id + profile id`, stored once, and not drawn again.

**Can they go?** No if the life of the profile is off, if their status by schedule at that hour is `off`, `na` or `dnd`, or if they promised those hours to you (`invites.json`).

**Do they want to?** A base chance by kind, then weights:

- an interest matches the event or the place: up;
- mood `high` or `good`: up; `down` or `low`: down (`life/spirits.json`);
- `growthReach` of the profile (as `placeAt` and meetings use it);
- a close friend is going: up;
- someone they are at -3 or less with is the host: no.

The strongest reason is kept in `why` (`interest`, `friend`, `mood`, `busy`, `host`). The page shows it as a chip.

**With whom.** After the answers, code pairs goers: first a romantic tie (both adult, community tone not `none`), then family or a shared flat, then the best mutual level and feeling, from acquaintance up. The rest come alone. A pair only means "they arrived together". No tie or level is written.

**Moment groups.** Each moment takes 2 to 4 goers. Pairs stay together. Over the evening every goer gets into at least one moment if there is room (up to 12 places).

**Strangers.** The owner allows the event itself as a reason. It is handled like this:

1. Public events only. A birthday takes only people who know the host.
2. Code never puts two strangers alone. A third person who knows both is in the group, and the call is told that this person introduces them. If there is nobody like that, they need a shared interest or a trace (`tracesOf` in meetings, copied).
3. At most one new acquaintance per evening.
4. Nobody at -3 or less is put together on purpose.
5. A feeling moves by -1 to 1, not more. Levels rise only by the usual rules of Life.

## What happens in the evening

**The place looks different.** While an event is on, the City draws its stock festival picture instead of the place's own (on the card, the opened place and the scene backdrop). The place's data is not changed. The medallion of the quarter gets a lantern mark.

**Everyone is there.** `placeAt` in the city plugin gets one more input, the event of this band. It comes after an invitation and a meeting, before the schedule and the aim. It ignores seats and opening hours. An invitation to you still wins.

**A moment** is one model call: 4 to 8 lines, one sentence anyone at the event may hear, and feelings. The request holds the event, the place, who is in the group and who introduced whom, their public relations, their last public diary days and the sentences of earlier moments. It holds nothing from a chat with you and does not name your persona. Code adds a turn, as `turnOf` does for meetings, so not every evening ends in warmth. The answer is dropped if `overCeiling` fails, or it has fewer than three lines or one voice only. The model is told: ordinary size, no deaths, no disasters.

**What you overhear.** For a public event, the opened place shows the lines of the current moment (`listenView` in the city plugin reads `festivals.json`). Earlier moments show as one sentence each.

**Joining.** "Join" on a moment starts an ordinary scene with those people (at most 4) at that place. The page sends `festival` and the moment number to `POST /scenes/start`. The scenes plugin reads the event from `festivals.json` itself and adds one facts block: the evening, who else is here, what was just heard. Text from the page is not trusted for this. A moment not written yet becomes `visited`, and no call is made for it: your scene is that moment. While a scene holds a goer, their later moments wait.

**Cost.** One call per moment, three per evening at most. A scene you join costs what any scene costs.

## A party at your flat

It needs a persona with an apartment.

1. **Make it.** In the calendar: "Party". Pick a room, an evening (from the next band up to 14 days ahead) and up to 8 guests. No text is asked of you.
2. **Invitations.** Code answers for each guest, at different hours of the next day (or at once for a party tonight). The rules are those above, plus: strangers to your persona decline; a feeling of -3 or less declines. A card per guest shows yes or no with a reason chip. No model writes these answers, and none writes yours. You may take an invitation back.
3. **The table.** Optional. Buy groceries in the shop, then press "Set the table" (needs 1 to 3 baskets). This is a route of the city plugin, the only writer of the resident file: it takes the baskets from the bag and records `{event, dishes, level}`, where `level` is your `cooking` level. `festivals` only reads it. The level gives the party a short line for the calls ("a simple table", "a table people talk about") and a small chance of +1 feeling toward you at the end. A bare table is fine and costs nothing.
4. **The evening.** Guests are at your flat. Moments are among the guests; you are not a speaker in them. "Join" starts a scene in the room, up to 4 at a time. The other moments go on.
5. **After.** A feeling toward you moves only if you joined a scene (the usual scene rules) or set a table (+1 at most). Not coming to your own party changes nothing.

Sweets, flowers and other gifts are marked `later` in `SHOP` today and are not part of this.

Couples at a party follow the romance rule. A party scene is at a home, so the existing rules for romantic and explicit scenes apply as they are.

**Birthdays and you.** If the character knows you well (the level and limits of invitations), the messenger sends an invitation for that evening. It is an ordinary item of `invites.json` with `event: <id>`. It is soft: it can become `kept` or `unanswered`, never `missed`. No feeling is lowered and no sad follow-up is written. A visit counts +1, as `kept` does now.

## What stays afterwards

| Who | What |
|---|---|
| Calendar | the past event with faces and up to three sentences; your flat's party stays with its persona |
| Life | `festivalEvents`, like `meetingEvents`: talks and feelings between goers. Every profile still has one writer for people lists |
| Diary | the next day is shaped by the evening (`dayNews`). After a private event the diary never names you |
| Messenger | characters who were there remember it, by the diary; after a party, one private line "you were at their place" from `festivals.json`, like `sceneMemory` |
| Growth | a new source `fest` in `SOURCES`, with a cap |
| Forum | later step: before a public evening the Moderator opens a topic from a fixed template, without a model call |

No new sentence is added to the `growth-shared` block in the first version.

Lore is not written. No relationship of yours is set: no tie, no hand level, no romance.

## Screens

Little text, pictures first. No new window type.

**Desktop**

- A chip on the City map, next to the time of day, with the next event: a small picture, the day, a dot when it is soon. It opens the calendar.
- The calendar is the shared `Dialog`: a strip of 14 days, then big picture cards. A card has the event picture, the place, the hour and a row of faces. Buttons: "Go there", "Party", "Add an evening", "Cancel".
- An event opens to three moment tiles (hour, faces, one sentence), each with "Join" or "Read".
- The opened place (`Detail`) shows the festival picture, the moment being heard and "Join".

**Phone**

- A "Calendar" app in the Phone (`phone-apps.ts`), with a badge on the day of an event.
- The same cards in one column. The party form is a sheet: room, evening, guests as portraits.
- Touch targets 44 px, no hover-only controls.

**Stock pictures needed** (WebP, 1280 wide, no people in them, evening light; bundled and uploaded like `town-art`):

- fair: lanterns and stalls;
- concert: a small lit stage;
- birthday: a decorated table with a cake;
- party: a flat room with garlands and a set table;
- a small lantern mark for the map (drawn in code).

One picture per kind, not per place. A user can replace each. Prompts go to `docs/CITY-PLACE-PROMPTS.md`.

Strings in `en` and `uk`.

## Settings, limits and cost

Settings > Life: `life.festivals` (on by default), `life.festivalsTown` (code may make fairs and concerts; on). Both are carried by the profiles plugin.

Limits: one public evening a week; one event per evening; 12 moment places; 8 party guests; one party of yours ahead at a time; 3 moments; one pending call at a time; nothing is written between 23:00 and 09:00.

| Event | Calls of its own | Also |
|---|---|---|
| fair or concert | up to 3 (1 if caught up late) | your scenes |
| birthday | up to 2 (`18:00`, `19:00`) | one of the day's first messages, if it invites you |
| party | up to 3 | your scenes |
| planning, answers, pairs, table, calendar | 0 | |
| missed for more than a day | 0 | |

Keys are `fe:<event>:<n>`. The model is `settings.models.messenger`, as for meetings.

## Files and plugins touched

| File | Change |
|---|---|
| `plugins/festivals/` (new) | permissions routes, fs, llm, schedule; `festivals.json`; `GET /calendar`, `POST /festivals/new`, `/festivals/off`, `/festivals/answer`; tick |
| `plugins/city/plugin.js` | `placeAt` and `whereAll` take the event; a `takenBy`-like reader; `listenView`; `POST /city/party/table`; `cityView` mark |
| `plugins/meetings/plugin.js` | `takenBy` includes the event hours; `dueMeeting` gives way; `chanceMeeting` leaves goers out |
| `plugins/messenger/plugin.js` | `inviteSubject` and `settleInvites` (birthday, soft); party memory line |
| `plugins/scenes/plugin.js` | `startRoute` takes `festival`; one facts block in `compose` |
| `plugins/life/plugin.js` | `festivalEvents`, `dayNews`; the two settings are read |
| `plugins/goals/plugin.js` | `slotFor` leaves the event hours free |
| `plugins/growth/plugin.js` | source `fest` |
| `plugins/forum/plugin.js` | step 4 only: `SPECIAL_KINDS`, template topic |
| `plugins/profiles/plugin.js` | `birthday`, settings, `RESET_PARTS` (`diaries`), cleanup of a deleted character |
| `src/screens/city/`, `profiles/`, `shell/`, `settings/` | calendar, party form, pictures, birthday field, strings |
| `manifest.json` of the new plugin, `.skills/handbook/`, `.skills/guide/`, `AGENTS.md` | with each step |

**Things in the code to mind**

- `city/now.json` is written once per band. An event made during its own band would move nobody. A new event must start at a later band.
- `placeAt` returns home for a closed place, even with an invitation. The event needs its own branch.
- At home events, `where` gets the word `party`, not a room id. `cityNow` finds no such place and returns null, so forum, clubs, stories and journal never learn the room or the guests. `crossings` already treats an unknown place as nowhere; the City page must handle the word on a door.
- `chanceMeeting` can already join any two who stand at one place, whatever their level. A crowd at a fair would make this common, so goers are left out of it.
- `settleInvites` turns a "yes" without a visit into `missed`, and Life takes 2 from the feeling. The soft flag must stop this.
- The scenes' Classic preset is pinned byte for byte. The festival block appears only when there is a festival.

## Tests

`test/festivals.test.ts`:

- the same seed gives the same guests; a stored answer is not drawn again;
- status `off`, `na`, `dnd` and a promised hour keep someone away;
- two strangers are never alone; at most one new acquaintance; none at a birthday;
- no couple with a non-adult, none at tone `none`;
- a simulated month: no more than one public evening a week;
- a closed app: within a day, one call; later, none and no feeling moves;
- your party sends no event data to the forum and `cityNow` returns null;
- no request holds chat text or the persona's name;
- the table takes baskets once;
- Start over and a deleted character clean up.

Also: `placeAt` cases in the city tests; a soft invitation in `test/invites.test.ts`; `test/city-clock.test.ts` (add the plugin to its list), `test/permissions.test.ts`, `test/plugin-routes.test.ts`, `test/reset.test.ts`, the handbook check. A script `scripts/festivals-check.mjs` plays one invented evening on a real model (own API key, only with the owner's yes).

## Build order

1. **Calendar and birthdays.** The plugin, the field, the calendar view with invitations and meetings. No model call. Useful alone: you see what is ahead.
2. **The evening.** Fair, concert and birthday gatherings: who goes, everyone in one place, the festival picture. No model call. Useful alone: you can walk in on a crowd.
3. **Moments.** The calls, overhearing, "Join", Life and the diary, catching up, birthday invitations.
4. **Your party.** Guest list, the table, party moments and memory. Then, if wanted, the Moderator's topic.

## Questions for the owner

1. **How often should the town hold a fair or concert?** Recommended: once a week, Friday or Saturday, with a switch to turn it off.
2. **May the model write moments while you are not looking?** Recommended: yes, up to three calls an evening, as meetings already do. The other way is to write a moment only when you open it, which is cheaper but leaves nothing to remember.
3. **Should a table change anything?** Recommended: a line in the calls and at most +1 feeling. No penalty for a bare table.
4. **Should your own birthday be a town event?** Recommended: not yet. A party covers it, and characters would need to learn the date from somewhere you chose.
5. **May strangers be introduced at public events?** Recommended: yes, one new acquaintance per evening, only with someone there to introduce them or a shared interest.
