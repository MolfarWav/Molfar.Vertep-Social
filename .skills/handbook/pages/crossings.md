# Crossings

## What it does
One card a day per mode (friends, hobbies, dating). The character's answer is worked out by rules from what it already feels. No model call.

## Owners
- `plugins/crossings/plugin.js`: `eligible`, `pickCard`, `incoming`, `mutualChance`, `talkLevel`, `crossingsView`, `actRoute`.
- `src/screens/crossings/index.tsx`, `src/screens/crossings/meet.tsx`, `src/screens/crossings/api.ts`: card, list, suggest a meeting.

## Rules
- The day's card and the coin are hashes, so a refresh changes nothing.
- "Not mine" hides a character for 7 days. A quiet no is never shown.
- Dating shows adult characters only, and not at the tone "none".
- State is per persona and goes with the "Personas" part of Start over.

## Not built
A character writing first because of a crossing.
