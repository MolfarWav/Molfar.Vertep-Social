# Social: a living city (concept draft)

Date: 2026-12-17. Still under discussion. Nothing here is implemented yet.

## Goal

A town where you really live, and others live too. Half social simulation, partly RPG.
Elves, cyberpunk and ordinary people side by side; magic, teleports, anything.
Every place or meeting can grow into a story. We build on the existing Social app,
not from scratch, and the result merges back into it.

## Decided by the owner

### World and time
- Residents are not built into one card, and nothing revolves around a single organisation.
- The simulation is run by code, models and agents together.
- The city moves in real time. Travel takes real time (up to 5 minutes); no time
  compression for now. Teleport exists.
- No deaths in the city at all. Penalties are fine.
- Global events happen now and then.
- An ordinary day may pass quietly: characters do not need an adventure every day.

### Places
- A global map shows districts as icons with a small picture; a click opens the district.
  Districts make it easy to add new things later. No walking along streets.
- District types: residential; trade and work (buy things, or work there; the same cards
  work there); office work; industrial work; administration (publishes news to the forum,
  raises alarms); force (raids, operations); shadow (closed bars, dark net, crime).
- Places of interest let you do something: work, do nothing, meet people.
- Skills and earning money are needed.

### People
- Characters move, meet and form couples; they get together and break up on their own.
- Breakups build up (grievances, a third person), they are not a dice roll.
- Your own relationship never ends without you.
- A character remembers conversations, messages and the events of their day.

### Messenger, forum, scenes
- Forum and messenger stay. The forum shows city events; internet news stays too, so the
  city feels part of the real world.
- You can arrange a date in the messenger and really meet the character.
- Personal scenes play as a visual novel: less prose, backgrounds, emotion assets from
  the card (uploaded by the user).
- Play only the social side, only combat, or both.

### Combat (direction likely, still being designed)
- JRPG style: two sides facing each other, a list of actions, animations.
- The party comes from the force district (staff and part-timers), not from city
  acquaintances.
- Combat assets are a separate block in a card, optional. We ship a base set and a few
  standard enemies; users add their own.

## Proposals (not approved)

- First slice: one city clock; you as a resident (home, wallet); 5-6 places with actions
  and travel; a messenger date the character actually attends.
- Start with three districts: residential, trade and work, shadow.
- A place is defined by its actions, what they change, and who goes there.
- Routine actions are resolved by code; a model speaks in conversations and notable moments.
- Once a day, notable residents pick goals; code checks they are possible.
- Offline time is computed on return. Nothing serious happens to you while you are away.
- A quiet day costs no model call.
- Teleport costs money, mana or a favour.
- Combat animation: one sprite plus shared effects; frame-by-frame is optional.
- Abilities share one mechanic and differ by name per setting.
- Force-district combat opens the planned separate RPG app. Its "defeat up to death"
  switch must be locked to light for fights started from the city.

## Current state (checked against main d319e90, Social 0.23.0)

- The City plugin gives profiles flats and places; at most 12 districts and 60 places.
- Where a character is gets recomputed per 3-hour band.
- `statusAt` is copied in 7 plugins (chatter, city, clubs, forum, journal, messenger,
  stories); the `<city-shared>` block is copied in 6. One shared city clock should come
  before any time feature.
- The Life plugin writes a diary per character per day with a model call.
- Romance ties are only for adult profiles (hard rule). Automatic couples must keep it.
- The forum reads only public facts from private chats.
- From the handbook, not re-checked in code: meeting at a place does not change who
  knows whom; there is no event calendar.
- Roleplay has sprites, outfits and backgrounds; Social does not read them yet.

## Working rules for this copy

- Work on branch `city`. `origin` is the public Social repository: do not push without
  the owner's word.
- Keep the app id in `manifest.json` unchanged, because this merges back.
- Test in a separate workspace, never on real chats and profiles.
