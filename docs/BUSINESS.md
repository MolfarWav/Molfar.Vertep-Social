# A place of your own

## In one paragraph

The user opens a cafe, a bar or a workshop in the town. They ask characters they know to work there. Characters come as guests, and some become regulars. Behind the counter the user hears what the town is saying. The place earns a few coins a day, enough to grow it in a few visible steps. It is a place to be with people, not a business to manage. All money rules are plain code. No new model call.

## Status

Built on 2026-12-25 (local work, branch `city`), all four steps of "Build order". No model call. Not tried on a real engine or in play.
The five questions at the end were answered with the recommendation, and the owner was told so. How it works now: the handbook page `venue`.

**Built otherwise than written below**

- One file, `city/venues.json`, for all personas, not a file each. It also keeps the record of a place that is paused (`record`) and which one stands in the town (`active`). There is no `log`.
- The place has one action, `counter`, and does not count toward the 60 places.
- With few characters a step asks for fewer regulars: never more than the characters who can become one.
- Somebody hired, or given the present hours, comes at once and not with the next band.
- The evening of the place is 18:00 to 21:00.
- How strongly a guest is drawn there on a band: 0.1 for one who knows the persona or the staff, 0.2 for a friend or a warm feeling, 0.3 for a regular. In a simulated month the first regular came on day 5 to 14, and the till brought 5 to 17 coins a day with one worker and two bands.
- The place starts with the pictures of the stock cafe, rooftop bar or workshop. Prompts for pictures of its own are in `docs/CITY-PLACE-PROMPTS.md`.
- The Messenger also knows the place: one line in the chat with that persona, for the staff, the regulars and those who know them.

## Decided by the owner

- The idea: a place of the user's own, with hired characters, regulars and gossip over the counter.
- It gives the town's coins a purpose.
- It must stay about people and scenes, never a spreadsheet of profits.
- Money rules are code with no model call. Numbers are few, shown as pictures or words where possible.
- The hard rules of the app:
  - No deaths.
  - Nothing serious happens while the user is away: no bankruptcy, no staff quitting unseen.
  - Strangers never meet at random.
  - Nothing from a private chat becomes public.
  - Relationships are never changed behind the user's back.
  - A model never writes the user's words.
  - One file has one writer.

## Proposed

Everything below is the design as it was agreed to be built; see "Built otherwise" above.

## Opening a place

**Cost: 300 coins**, the same for all three kinds.

A new resident has 100 coins (`START_COINS`). A shift is 60 minutes, and there are three a day (`SHIFTS_PER_DAY`). `payFor` adds 10% for each level of the skill the job trains. Level 1 needs 5 experience, level 2 needs 15.

Working the cafe shift (25 coins, 1 cooking), with nothing spent:

| Day | Pay of the three shifts | Wallet at the end |
|---|---|---|
| start | | 100 |
| 1 | 25 + 25 + 25 = 75 | 175 |
| 2 | 25 + 25 + 28 = 78 | 253 |
| 3 | 28 + 28 + 28 = 84 | 337 |

The office shift (30 coins) reaches 382 on day 3. So opening takes three days of work, or four with a few coffees and walks.

**Steps**, one short screen each:

1. **What:** three picture cards (cafe, bar, workshop).
2. **Where:** pick a quarter. Not Homes, not an apartment.
3. **Name:** the user types it. A stock name stands in the field. The picture is a stock one, and can be replaced like any place picture.
4. **Open:** 300 coins. The place appears on the map at once.

| Kind | Place kind | Open | Note |
|---|---|---|---|
| Cafe | `cafe` | 09:00 to 21:00 | |
| Bar | `club` | 12:00 to 24:00 | staff and counted guests need `adult === true` |
| Workshop | `custom` | 09:00 to 21:00 | not `workplace`: `spotFor` in meetings leaves such places out |

Hours are fixed by kind. That is four 3-hour bands a day for each. There are 8 seats. No hours or seat fields to tune.

**One place for each persona**, like the apartment. It exists for the town only while its persona is active. While another persona is active it is paused: hidden, no takings, nothing lost. Closing it for good is a button with a question. The coins in the till go to the wallet. The 300 coins are not returned.

## Data

The city plugin writes all of it. It already writes the wallet and the purses, so money never crosses plugins.

The place itself is an ordinary record in `city/places.json` (`by: "you"`), with no `actions`. What makes it a venue is a second file:

`city/venues/u-<personaId>.json`

```json
{
  "v": 1,
  "owner": "u:p1",
  "place": "p-abc123",
  "kind": "cafe",
  "opened": 1760000000000,
  "till": 46,
  "staff": [{ "id": "yaryna", "bands": [3, 4], "since": 1760000000000, "word": false }],
  "asked": { "lisovyk": "2026-12-20" },
  "guests": { "mavka": { "days": ["2026-12-18", "2026-12-19"], "regular": false, "last": 1760000000000 } },
  "upgrades": { "hands": 1, "special": "", "evening": null },
  "gossip": { "day": "2026-12-20", "heard": ["g-1"] },
  "shifts": [{ "id": "2026-12-20#3", "at": 1760000000000, "staff": ["yaryna"], "owner": false }],
  "log": [{ "at": 1760000000000, "kind": "guest", "who": "mavka" }]
}
```

`shifts` keeps 30 entries, `log` 30, `guests.days` 14, `gossip.heard` 50. A `cleanVenue` checks every field on read, as `cleanResident` does.

## Staff

**Who can be asked.** A character that knows the persona at level `acquaintance` or higher (`levelOfUser`, from Life's list), with a feeling above -3. Strangers cannot be hired. One place to start with.

**Who agrees** is decided by code, at once:

| Who | Answer |
|---|---|
| Friend or closer | yes |
| Acquaintance or pen friend, with an interest that fits the kind or a feeling of 1 or more | yes |
| Anyone else who can be asked | not now (ask again in 3 days) |

The answer is a fixed sentence with their face: "Yaryna: yes" or "Lisovyk: not now". No model writes it. Nothing is put in the chat.

**Shifts.** The user taps any of the four bands on the character's card. A band in which the character sleeps (status `off`) is greyed. So is a band that is their own job (`na` or `dnd` in a work band, with a `workplace`). During a shift the character is at the place.

An invitation, a meeting or an aim's step still wins over a shift. That band then has one person fewer. Nothing is said or punished.

**Pay.** 5 coins for each band worked, taken from the takings into the character's purse (`city/purses.json`). The wage is always less than what that person brings in, so the till never goes below zero. The band also counts in `purses.work`, so growth sees it as a day of work.

**Relationships.** Life stays the only writer of its people lists. It reads the venue's `shifts`, as it reads scenes, without words:

- Two staff on the same band: a small talk between the two characters. This builds their acquaintance.
- The user behind the counter with them (`owner: true`): they were seen together. It counts toward the level like a short meeting.
- A band without the user changes nothing toward the user. No feeling ever moves by a rule of the venue.

**Nobody quits by code.** When a worker's feeling drops to -3 or below, the card shows a mark: "wants a word". The worker keeps coming. The user opens the chat, or presses "Let go". Only the user ends a job.

## Guests and regulars

**Named guests** are characters the town's draw puts there. To keep strangers out of each other's way, `placeAt` offers the venue only to a character who:

- knows the persona (level above `stranger`), or
- knows one of the staff or one of the regulars.

Everyone else never draws it. A regular gets a stronger pull to it.

**Passers-by** are the town outside the cast. They have no name, face or place in any list. They only fill cups in the till. So a user with two characters still has a working place.

**A regular** is a guest who came on 4 different days out of the last 14 the app ran. Only visits while the app runs count. A regular never stops being one while the user is away. It lapses after 14 running days without a visit, and only the little mark goes.

What a regular gives: a portrait on the "Regulars" shelf, a fixed word for their habit ("mornings", "evenings"), and the key to the growth steps.

The place earns no relationship by itself. Getting closer happens in chats and scenes, as now.

## Gossip over the counter

When the user's resident is at the place and someone is there, a speech bubble may sit over one face. A tap shows one line.

**Sources, public only:**

- `forum/gossip.json` items: rumours already told in a topic.
- `meetings.json`: the one public sentence (`sum`) of a held meeting.

**Who may say it:** someone present who is in the item's `told` list, or took part in the meeting.

**The words** are fixed templates, not a model: "Yaryna says Mavka and Lisovyk are at odds." A meeting's sentence is shown as stored.

**Limits:** one a band, three a day, never the same item twice. It follows the gossip switch of Settings > Community. A `sweet` rumour is hidden at the tone "none". No chat, scene, promise or lore is read.

Hearing gossip changes nothing: no feeling, no memory, no post. The "Listen" block of the place (`listenView`) keeps working as today.

## A day of the place

Rules run once for each open band of the active persona's place, **after the band has ended**, so that the user's time behind the counter is known. (`payBands` today pays a band when it starts.) A band is worked when at least one staff member is there, or the user is.

```
people  = staff there (+ 1 if the user is behind the counter)
takings = 8 x people + 4 x named guests (at most 4 guests)
wages   = 5 x staff there
till   += takings - wages
```

A guest pays the 4 from their own purse. A guest who cannot pay still visits, and adds nothing.

With the same people on all four bands:

| Staff | Guests a band | Till a day |
|---|---|---|
| 1 | 0 | 4 x (8 - 5) = 12 |
| 1 | 1 | 4 x (8 + 4 - 5) = 28 |
| 2 | 2 | 4 x (16 + 8 - 10) = 56 |
| 3 | 4 | 4 x (24 + 16 - 15) = 100 |

A usual early day (about 28) is worth one shift. A full, grown place passes three shifts (75 to 99), and it cost weeks to get there. The 300 coins come back in about 11 days at 28, or 6 at 56.

**The user behind the counter** is one more action, "Stand behind the counter": a normal 60-minute shift, 25 coins, counted in the three a day. It trains cooking at a cafe or bar and craft at a workshop. It opens the place for that band and allows gossip.

**The till** is collected by a tap on the place card. It holds at most 200 coins. A full till takes nothing more. That is shown as a full jar, with no warning.

**While the app is closed** `payBands` already replays up to 56 missed bands. For the venue the replay adds only takings and wages. It adds no guest days, no regulars, no gossip and no relationship. There is no rent, no stock, no spoilage and no debt.

**What the user sees** is a jar (empty, some, full) with one number. No history of profit, no chart.

## Growing it

Three steps, each a picture that changes something between people. Each is bought once.

| Step | Cost | Needs | What it gives |
|---|---|---|---|
| Another pair of hands | 150, then 300 | 2 regulars, then 4 | a second, then a third staff place |
| House special | 100 | 1 regular | the user names one dish, drink or piece of work; it is on the card and in scenes there |
| Evenings | 250 | 3 regulars | the user picks one weekday evening; regulars and their friends are drawn there; the user can walk into a full room |

No levels of furniture, no prices to set, no staff skills, no marketing.

## Scenes there

"Walk in" works as at any place. The people who can be chosen are those there now, so staff on shift are in the room. `placeOf` in the scenes plugin reads the record as any place.

**Needs the owner's yes:** one line in `placeOf` for a venue, so the model knows whose it is: "This is Sam's own cafe. Yaryna works here. The house special is apple tea." Today no prompt knows anything of the wallet. Without the line the characters treat the user as a visitor in their own place.

The name and the special are the user's words. They are public, like any place name. They are cleaned like other place text.

A scene there moves feelings and makes memories by the existing rules. It earns no coins.

## Screens

No new window. Pictures first, few words.

**Desktop**

- A quarter's dialog gets one card with a plus: "Open your own place". It is there until the persona has one.
- On the map, the quarter shows a small key mark. Your place's card has a ribbon.
- The opened place (`Detail`) keeps its picture, Walk in and Listen. Above them: faces of who works and who visits, a bubble for gossip, the jar, and "Stand behind the counter".
- A button "Staff and growth" opens one dialog with two rows: staff cards with four band dots, and the three growth pictures. The regulars are a shelf of portraits.

**Phone**

- The same place page, one column.
- The Phone's dimmed "Work" app becomes the way in. With a place it opens it. Without one it opens "Open your own place". The unread badge is not used: nothing here calls for attention.

Words on screen: the name, "Walk in", "Stand behind the counter", "Take", "Ask to work", "Let go". Coins show only as a price and in the jar.

## Settings, limits and cost in model calls

- **No new setting.** A user who never opens a place sees one card.
- Limits: one place a persona, 3 staff, 4 counted guests a band, 3 gossip lines a day, till 200. The place counts toward the town's 60 places.
- **Model calls: none added.** Scenes, meetings and chatter at the place use their own caps. A scene there costs what a scene costs today.

## Files and plugins touched

| File | Change |
|---|---|
| `plugins/city/plugin.js` | venue file and routes (`/city/venue`, `/city/venue/hire`, `/release`, `/shifts`, `/take`, `/upgrade`); `placeAt` gets a shift override and the guest filter; the venue settles each ended band, and `payBand` skips it in the ordinary pay and buy rules; `cityView`, `whereAll` hide a paused place; `placeRoute`, place removal, district removal and `/city/reset` keep it; a sweep for deleted personas and characters |
| `plugins/life/plugin.js` | `venueEvents` beside `sceneEvents` |
| `plugins/scenes/plugin.js` | the venue line in `placeOf` (if approved) |
| `plugins/profiles/plugin.js` | `city/venues` in the "personas" part of `RESET_PARTS`; a deleted character leaves the staff and guests |
| `src/screens/settings/reset-api.ts` | the same part list |
| `src/screens/city/` | new `venue.tsx`, `venue-rules.ts`; `index.tsx`, `api.ts`, `strings.ts`, `city.css` |
| `src/shell/phone-apps.ts` | "Work" opens the place |
| Art | three stock pictures, day, evening, night |
| Docs | handbook pages `city`, `residents-shop`, `data`; guide page `city` |

No new permission. The `city-shared` copies do not change: they read `now.json` and `places.json` as before.

## Tests

`test/city-venue.test.ts`:

- Opening takes 300 coins once; a second place for the persona is refused.
- A stranger cannot be hired; the answers match the table; the same input gives the same answer.
- A staff member is at the place in their band, also in `dnd`; not when asleep; an invitation wins.
- A character with no link to the persona, staff or regulars never draws the place.
- The till follows the table above, never goes below zero and stops at 200.
- A replay after a closed app adds money only: no regulars, no gossip.
- Gossip comes from public files, from someone who knows it, at most three a day.
- `/city/reset` keeps the place; a paused persona's place is in no view.
- Nobody is removed from the staff by a tick.
- The cafe arithmetic of "Opening a place" matches `payFor`.

Also `test/reset.test.ts` for the new path, and a Life case: a band without the user changes nothing toward the user.

## Build order

1. **The place.** Open it, name it, see it on the map, walk in, stand behind the counter, guests and the jar. Useful alone: a place of your own for scenes.
2. **Staff.** Ask, shifts, wages, Life's events.
3. **Regulars and gossip.** The shelf, the bubble, the Work app.
4. **Growth.** The three steps.

## Questions for the owner (built with the recommended answers)

1. **May the scene prompt say whose place it is?** Recommended: yes, one line with the owner, the staff and the house special.
2. **May the place earn while the app is closed?** Recommended: yes, money only, with the till capped at 200.
3. **One place for each persona, or one for the whole town?** Recommended: one for each persona, paused while another is active.
4. **Are nameless passers-by acceptable?** Recommended: yes. Without them a small cast earns almost nothing.
5. **Should the bar take only characters marked adult, as staff and guests?** Recommended: yes, the same hard check as for romance.
