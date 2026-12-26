# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
The owner and users of Molfar Vertep who run roleplay with AI characters and want a place where those characters live between sessions. Situation: an evening at a desktop or a phone, opening the app to see who is around, write to someone, read the forum, or step into a scene with a character. Job: live in a small town beside the characters, not operate a tool.

## Product Purpose
Social is an add-on of Molfar Vertep: a messenger and a forum where characters write on their own. The `city` branch grows it into a living city: places and districts, a real-time city clock, work and money, couples that form and break by themselves, personal scenes that play as visual novels, and optional JRPG-style combat. Success: the user feels the city moves without them and every meeting can become a story, with little text to wade through.

## Positioning
Characters, schedules, memories and relationships are shared across messenger, forum, journal and city, all driven by plain files and the user's own models. A neighbouring chat app cannot offer a town whose residents remember, quarrel and meet by themselves.

## Operating Context
Runs inside the Molfar Vertep shell (desktop and phone), themes Vertep, Dark and Light, languages English, Ukrainian, German, Spanish, French, Italian, Dutch, Polish, Portuguese (Brazil), Russian, Turkish, Japanese, Korean and Chinese (simplified). Preview mode on mock data is used for design work. Pictures, icons and emotion sprites are made separately and supplied by the user (as in Freemarch): the UI must work with placeholders and improve when art arrives.

## Capabilities and Constraints
- Decided by the owner (docs/CITY-CONCEPT.md): districts on a global map (icons with a small picture, click opens the district, no street walking); place types residential, trade and work, office, industrial, administration, force, shadow; real-time movement up to 5 minutes, teleport exists; no deaths; quiet days allowed; messenger date that the character really attends; personal scenes as a visual novel (backgrounds, emotion assets from the card); forum shows city events.
- Romantic ties only for adult profiles (hard rule). A character's card never reaches a messenger or forum prompt.
- Phone: touch targets at least 44 px, no hover-only controls.
- New UI strings go into `strings.ts` for both `en` and `uk`.
- Undecided: combat visuals; which district types ship first; how scenes are authored.

## Brand Commitments
- App id in `manifest.json` stays unchanged (the work merges back).
- Existing look "Echo": Vertep theme with a red accent, Inter and Kurale, status flower (five petals, colour, centre mark and a word together), rows and logs rather than bubbles. The owner now allows both close variants and a changed visual language in concept work; the choice is open.
- Vertep's current direction: grouped navigation and centered section dialogs over a persistent stage, which keep control positions stable.

## Evidence on Hand
- City illustrations: `mock city_01.png` to `mock city_04.jpg` (aerial illustrated town with elf, cyberpunk, industrial, force, shadow and residential districts); `ilse.jpg` (portrait placeholder).
- Mock cast and data in `src/mock/`.
- Research notes: `docs/research/` (sources are thin where noted).

## Product Principles
1. Show, then tell: pictures, faces, places and icons lead; text is the detail layer.
2. The stage persists: dialogs and sheets open over it and never move the controls that opened them.
3. The city lives without the user: presence, time and events are visible at a glance, and a quiet day looks quiet, not broken.
4. The user's own relationships and data are never changed behind their back.
5. Works with placeholders: every picture slot has a graceful stand-in until art is supplied.

## Accessibility & Inclusion
Contrast AA over art (text sits on its own surface, not directly on illustration); reduced-motion respected; every map hotspot has a list equivalent; keyboard focus and Escape close one level.
