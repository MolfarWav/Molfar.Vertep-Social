# Character presets: how a character is told who it is and how to play (spec, local work, branch `city`)

Status: **design agreed with the owner on 2026-12-20. Built so far (2026-12-20): step 0 (the Scenes row in Models), step 1 (the engine, the `presets` plugin, Classic: Messenger, the Messenger reads its slot, the Prompt peek route), step 2 (the Settings tile, list, preset window, section editor, Prompt peek and the phone group, checked against the board with `scripts/mock-compare.cjs`), step 3 (the inner life of a profile, the generated temperament line, the stock preset Soul: Messenger, the inner plan cut from replies), step 4 (Soul: Forum and Classic: Forum, the Forum reads its slot, its Prompt peek), step 5 (Narrator: Scenes and Classic: Scenes, `narr`, `event`, the scene engine, the emotional text; `narr` on the stage in three places chosen by the user), step 6 (clubs, chatter, journal and stories read the Messenger or Forum preset; a Roleplay preset's texts can be imported). Not built: step 7; no scene and none of step 6 has been run against a real model.** Labels used below: *read* (seen in a file this session),
*owner* (the owner's decision), *proposal* (design, not tested), *unverified* (not checked; read the code before relying on it).
Everything stays local on branch `city` with the rest of the City work (see `CITY-ISSUES.md`).

Companion board: `docs/concepts/presets.html` (the look of the Settings tile and the preset windows). **Implement exactly that look;
do not invent another one** (owner, 2026-12-20).

## 1. Why

The prompts of the Messenger, the Forum and the Scenes give the model the character as a flat list of facts
(`Who you are: ...`, `Your interests: ...`, `How you write: ...`) and one line "Stay in character". What is missing (*read*):

- no principle of living as a person (do not act as an assistant, show traits through what is said and done, keep your own opinions);
- no rule for how the card is to be read (as what the character knows about itself, not as a file to recite);
- no **temperament**: a profile has about, interests, habits and voice, but no traits, no wants and fears, no "how they act under strain"
  (the model invents new wishes every reply);
- no explicit "where am I writing" (one clause in the first line), and no writing principle per place;
- no prose in the scenes (the model writes `say` and a short `do`; the narrator's only line is the premise, written by code);
- the length words sit in three plugins as copies (`LENGTH_WORDS`, `EMOJI_WORDS`).

Roleplay already solved most of this in two presets of the owner's: **Vertep Persona** (the model *is* the character, first person,
the card as "what I know about myself", a Desk that says how to read every note, a hidden inner plan, "This reply" with the size and an
anchor at the very end) and **Vertep Minds** (a storyteller who decides what the story wants; Muse; "who owns what"). They are the
owner's files, not in this repo. The Roleplay app's **World DM** keeps a scene from stalling (see section 8.5). This spec ports the ideas, not the files.

## 2. Decisions (owner, 2026-12-20)

1. **Three presets, one per surface**, not one preset for everything. Each plugin loads its own slot, so there is no `surface` condition in
   a text and nothing mixes. Messenger and Forum are small; Scenes is larger.
   - **Soul: Messenger** and **Soul: Forum**: base Vertep Persona, single mode (the model is the character).
   - **Narrator: Scenes**: base Persona's Narrator mode (one narrator wears each character in turn) plus ideas from Minds
     (Muse, "who owns what"). The full Minds approach (a Mind decides threads, price and doors) stays as a **reserve**; a narrator "taste"
     comes later.
2. Later surfaces reuse a preset: clubs and the characters' own chatter use the Messenger preset; journal posts and stories use the
   Forum preset. A slot of their own can be added later.
3. **Temperament** gets real fields in the profile (section 5).
4. **Scenes get prose** (`narr`) and an **emotional text** module (section 8). Messenger and Forum get a writing principle instead, no tags.
5. The Roleplay **World DM** idea is ported into the Narrator preset as a "scene engine", in **two layers**: text in the preset, and a small
   counter in code that says "the scene is idling" (section 8.5). No extra model call.
6. The **Settings** get a tile "Presets" with a list (Messenger, Forum, Scenes) and a button opposite each row that opens that preset's
   own window; Models gets a row "Scenes" (section 10).
7. Credits to the author of the Sola preset stay for now (section 12).
8. Messenger copy must not assume the two know each other: the person may be a stranger who has only just started writing.

## 3. What the prompts are today (*read*)

| Surface | Where | Shape |
|---|---|---|
| Messenger | `systemPromptFor` in `plugins/messenger/plugin.js` (line 640) | One flat system string; history goes as user/assistant messages. `stranger` and `knows` (knows, name, stranger) change the first lines. Length cap `MAX_TOKENS` 200/400/800. |
| Forum | `systemPromptFor` in `plugins/forum/plugin.js` (line 1296); `requestPost` for a topic or a reply | Same shape, shorter. Caps 250/450/800. |
| Scenes | `scenarioRequest` (1073), `turnRequest` (1103), `castBlock` (963), `endRequest` (1139), `foldRequest` (1162) in `plugins/scenes/plugin.js` | A director. Output is JSON: `{lines: [{who, say, do, mood}], end}`; the script is JSON too. `max_tokens` through `roomy(...)`. |
| Clubs, chatter | `clubSystem` (`plugins/clubs`, 870), `chatSystem` (`plugins/chatter`, 569) | Own copies of the same idea. |
| Journal, stories | `plugins/journal`, `plugins/stories` | *unverified* (function names not read). |

The model of a surface: `settings.models.messenger`, `.forum`; the scenes read `models.scene`, else `models.messenger`
(`readSettings`, `plugins/scenes/plugin.js` line 240), and no screen sets it (see section 10).

## 4. The presets

### 4.1 What a preset is

A preset is the **instruction layer around the data** that already exists (about, interests, relation lines, memory, place, lore, diary,
vibe, gossip, facts). The data builders stay in code; the preset decides the wording around them: who the model is, how to read each block,
how to live in the text, where it writes, the size, the anchor. Three presets, three **kinds**: `messenger`, `forum`, `scene`. A kind has its
own sections and its own pickers; a messenger preset has no prose pickers and a scene preset has no texting rhythm.

### 4.2 File format (*proposal*; the shape follows Roleplay's presets, simplified)

`presets/<id>.json` (the stock ones ship inside the plugin and are read only):

```json
{
  "v": 1, "id": "soul-messenger", "name": "Soul: Messenger", "kind": "messenger", "stock": true,
  "description": "...", "credits": ["..."],
  "sections": [
    { "id": "who", "name": "Who I am", "on": true, "where": "head", "text": "...", "when": "", "credit": "", "locked": false }
  ],
  "variables": [
    { "id": "size", "label": "Reply size", "type": "choice", "question": "...", "default": "as_set",
      "choices": [ { "id": "shorter", "label": "Shorter", "value": "...", "hint": "..." } ] }
  ]
}
```

- `where`: `head` (the top of the system prompt, in section order) or `tail` (the end of the prompt, after the data and the history note,
  so the size and the anchor are read last). In a chat the tail stays in the system prompt by default; an option puts a short bracketed
  note after the last user message for weak models (**to be tested**: the model may quote it).
- `when`: a condition, same syntax as in the text (`{{#if}}`); an empty condition = always.
- `locked` sections are never shown as editable and cannot be switched off (section 11).
- A variable is a picker: `choice` (buttons or a select), `toggle`, or `text` (a free box such as "Your notes").

### 4.3 The text language (a tiny template)

`{{char}}`, `{{user}}`, `{{var:<id>}}` (the picked value), `{{#if x}} ... {{else if x == "a"}} ... {{else}} ... {{/if}}` with `==`, `!=`,
`contains`, `&&`, `||`, and `{{random::a::b::c}}` (one pick per request). Values from code are available as names: `known`
(`stranger`, `name`, `knows`), `level` (the relation level), `first` (the first message of the chat), `adult`, `vibe`, `speaker`, and
the picks. There is no other logic. The engine is written once and copied between the plugins that read presets inside
`// <preset-shared>` markers (the same pattern as `lore-shared`, pinned by a test that compares the copies); it uses no Unicode property
escapes (the plugin sandbox has none).

### 4.4 Storage and routes (*proposal*)

A new plugin `plugins/presets/` (permissions routes, fs; no model call) is the only writer of `presets/` and of `presets/state.json`
`{active: {messenger, forum, scene}, picks: {<presetId>: {<varId>: value}}}` (stock presets are read only, so a user's picks live here).
Routes: `GET /presets` (the list, the active ones, the picks), `POST /presets/active`, `POST /presets/picks`, `POST /presets/save` (copy or
edit a user preset), `POST /presets/remove`, `POST /presets/import` (a file), `GET /presets/export?id=`. The surface plugins read the same
files read only. The **prompt peek** (a dry render with no model call) is a route of each surface plugin, because only it can build its prompt:
`GET /messenger/prompt-peek?profile=`, `GET /forum/prompt-peek?profile=`, `GET /scenes/prompt-peek?...`; each returns the rendered text with a
token estimate (`estimateTextTokens`, already used for the sticker hint).
The folder is in Start over's "settings" part (a new file must belong to a part, or it survives a reset).

### 4.5 Stock presets and Classic

Each kind ships two stock presets: **Soul** (messenger, forum) or **Narrator** (scenes), and **Classic**, which renders **exactly today's
prompt**. A test pins `Classic` against the current `systemPromptFor` / `turnRequest` output, so the change can be rolled back and compared.
Stock presets are generated from one source by a build script (like the owner's `build_vertep_*.py`), so the shared passages (the temperament
key, how to read the notes, living as a person) do not drift between the three. A user's copy is an independent file.
The default is **Soul** for a surface that has one (owner, 2026-12-20, ahead of the comparison in section 13); Classic is one select away and is the fallback when the Soul file is missing or does not verify. The presets plugin writes the stock files on a one-minute tick, so a surface finds them before Settings is opened.
The user can keep several presets per kind (stock, Classic, copies, imported files) and switches the active one in the Settings; the choice is `presets/state.json` `active[kind]`.

## 5. Temperament and inner life (profile fields)

*Read:* a profile (`cleanProfile`, `plugins/profiles/plugin.js` line 309) has about, interests, habits, voice, forum, life, schedule. It has
**no** traits, wants, fears or strain behaviour. In Roleplay a card's Soul has `traits` (dominance, confidence, shyness, patience, curiosity,
0 to 100), `spectra` (introvert-extrovert, cautious-reckless, reserved-emotional, lawful-rebellious, suspicious-trusting, pessimist-optimist,
0 to 100), `triggers`, `values` and `coping`. There the model sees only one line, `Temperament: ...` and `Under strain: ...`; the numbers only tilt
the dashboard's arithmetic (`docs/SOUL.md`, `temperamentLine` in Roleplay's `plugins/relations/plugin.js`).

*Proposal.* A new block **Inner life** in the profile (`profile.inner`), the same scales so an import from a card's Soul is one to one:

- `traits` (5) and `spectra` (6), 0 to 100, as in Roleplay;
- `wants` and `fears` (short lists, up to 5 each), `coping` (up to 300 characters, how they act under strain), `soft` (up to 6 plain lines
  of what they hold dear or what hurts, in words, not event ids: Social has no dashboard physics).

Where it comes from: an import and "Update from Roleplay" copy the card's Soul; "Fill empty" proposes the rest with a model; the user edits it
by hand (a section of the About tab, with an icon and a tone, as the profile editor rules ask). The card itself is still never read for a prompt
(AGENTS rule): the prompt reads the saved profile only.

How it reaches the model: a generated line (like Roleplay's `temperamentLine`, with the same thresholds: 70 and over or 30 and under for a
trait, outside 45 to 55 for a spectrum) plus `wants`, `fears`, `coping`, `soft`, wrapped as the block **Who I am inside**.
Because Social has no arithmetic that makes temperament matter, the **preset text must say how it acts**. The section "Temperament: how it acts"
holds a key (written new for Social, one short passage per extreme, in all three presets from one source), for example: a shy character answers
shorter and hedges, an impatient one cuts in, a curious one asks, a patient one does not push, an emotional one shows it in rhythm, a reserved one
says less than it feels. The section also says: live it, never recite it; a trait is shown through what is said and done, never announced.

## 6. Soul: Messenger (kind `messenger`)

**Prompt order (head):** Who I am (the model is the character; not an assistant; own life, moods, a day behind them) · who wins when things
disagree (the person's out-of-character note first, then the character's fixed facts, then what already happened, then small inventions) ·
the card as what I know about myself (with the three headers: what I am and what others see, who I am inside, the person as I know them) ·
**Temperament: how it acts** · **How I read what I know** (names each existing data block and says how to use it: the diary is true and mine,
the relation lines are how I feel about them, the memory note is mine, the facts are things they told me, the place and the lore are background,
gossip is hearsay; never recite a note) · **Living as a person** · **Writing in a chat** · **Here: a chat**.
**Data blocks in between** are the existing ones (recent days, relation, scenes, place, lore, wearing, vibe, gossip, facts, elsewhere, summary,
pinned, recall) and keep their code and tests. Each is wrapped under a short label so "How I read what I know" can point at it.
**Tail:** inner plan (optional) · **This reply** (size, language, form) · reminder (optional) · **anchor** ("I am {{char}}; my goals, wishes and fears are
the ones in my card, not new ones for this turn") · the locked lines (section 11).

**Here: a chat** depends on how well they know each other, from code (`known`, `level`, `first`):
- *stranger / first messages:* a person I do not know yet, or have only just started writing with: I do not assume a shared past, pet names or
  inside jokes; I feel them out, I am curious or guarded as I am; I do not know their name until they say it.
- *knows the name:* I use the name; the register follows how things stand.
- *close:* the full voice, shared references, shortcuts.

**Writing principle (messenger):** a person typing on a phone to another person. Short, uneven lines; answer the last thing said before bringing
a new topic; no narration, no stage directions, no `*actions*`; emotion goes through rhythm (a broken sentence, an ellipsis, one word in capitals,
an emoji at the profile's level), and is not named unless a real person would name it. Answer in the person's language.

**Pickers:** Reply size (Shorter, As the character, Longer: the profile's own `voice.length` stays and the picker moves it one step; `max_tokens`
follows the final level), Temperament shows (Light, Clear, Strong: how hard the key leans), Inner plan (Off, Small, Big; a hidden `<plan>` the plugin
cuts before filing), Reminder at the end (Off, On), Patch for this surface's model (a note per model family, Off by default), Your notes (text).

## 7. Soul: Forum (kind `forum`)

Same skeleton as the Messenger preset (the shared passages come from the same source). Different parts:

- **Here: a forum:** a public board, many readers, the other characters and a human user write here too; I write for the topic and for the post I
  answer, not for one person. A new topic and a reply are two cases of one section (the code passes `mode`).
- **Writing principle (forum):** a post has a stance and a point; it may quote and answer a named post; length and form are longer and a little
  more composed than a chat; the board's culture and my rank and signature are mine; private chat content never appears (the existing rule stays
  in code).
- Pickers: Post size, Temperament shows, Inner plan, Patch, Your notes. No texting-rhythm picker.

## 8. Narrator: Scenes (kind `scene`)

### 8.1 Stance
The preset speaks to the model in the first person of the narrator ("I tell this scene and I wear each person in turn; while one speaks I take
them as my own self, their past, wants and fears, and do not carry the others at the same time"). The output is still JSON, so the prose is
third person, present tense, close to whoever speaks (picker: third person close, or first person of the speaker). The narrator's own voice
never appears in the story or in a character's mouth. Every character keeps its own block (`castBlock`: card, temperament, `coping`, the quiet
goal, what they remember about the user).

### 8.2 Which requests read it
`scenarioRequest` (the script) and `turnRequest` (a turn). `endRequest` (the summary) and `foldRequest` (the note) are technical, low
temperature, and stay in code.

### 8.3 Prose: the new field `narr`
Today a turn is `{lines: [{who, say, do, mood}], end}`. *Proposal:* add a top-level `narr` (one to three sentences about what happens around
them: light, sounds, movement, bodies; third person, present tense) and `event` (see 8.5), so a turn is
`{narr, lines: [...], event, end}`. Rules: never write what the user says, does, thinks or feels (an existing rule); the world and the other
characters only. `narr` is filed as a narrator entry (`by: "narrator"`, as the premise is today) with its own cap (`NARR_MAX`); the page must show it.
**UI open item:** the scene stage today draws `do` in italics and `say` in the box, and a narrator entry only in History. Where `narr` sits is
decided against board `docs/concepts/m1.html` (frame "Scene: your words come first") before any CSS; if the board has no place, it is shown to the
owner first (a separate strip, or inside the box set apart).
Picker **Prose:** Off, Light (1 sentence), Normal (2), Rich (3); `max_tokens` follows.

### 8.4 Emotional text (scenes only)
Taken from the Sola preset's typography blocks (credit, section 12) and cut to a **voice set** (owner: agreed):
- tonal: `whisper`, `bite`, `trembling`, `steady`;
- kinetic: `heavy`, `shake`, `stretch`, `echo`.
No colours and no gradients: a speaker already has a hue on the stage. A shout has no tag of its own in Sola's set (it is `shake` or `heavy` plus
capitals); a `shout` tag is added only if the owner asks.
- Syntax: `<whisper>"..."</whisper>`, one tag per quoted line, attribution and narration outside; at most one or two accents a turn.
- Allowed inside `say` and `narr`, not in `do`.
- **Render:** a pure parser on the page with a **whitelist** of these eight names; unknown tags are dropped, nothing goes through `innerHTML`;
  each tag becomes a `<span class="em-...">`; animations respect `prefers-reduced-motion`. (Roleplay's regex scripts for the same effects are a
  possible source for the CSS: *unverified*, not read.)
- **Strip:** a `stripEmotion` function removes the tags before the text reaches anything that is not the stage: the fold, the summary request, facts,
  `sceneMemory` (what the Messenger and the forum know about a scene), notifications and the History export. The log may keep the tags so a reload
  draws them; the model sees them only in the newest 4 log entries (older ones are stripped), so history does not teach over-styling (Sola does the same).
- Picker **Emotional text:** Off, Voice.

### 8.5 The scene engine (the Roleplay World DM, ported)
*Read:* the Roleplay DM (`plugins/world/plugin.js`, `LEVEL_RULES`, `LEVEL_SHARED`, `REACH_RULES`; guide `world-dm.md`) runs after replies on its own
model and sends one concrete event into the next reply. What carries over to a scene:
- **an event** is one concrete thing in the next turn, grown from this place and these people, fitting the tone, never from nowhere;
- the event says **what happens, never how people feel about it** (that is the characters' own reply);
- **reach:** an event reaches them only by a way this world allows; a person in it knows only what they saw, heard or were told;
- **no repeats:** the DM is shown the last five events and must send another kind; a mood that offers nothing funny sends none;
- **no events in an explicit scene**; the adult rule for lewd comedy stays (`vibesFor` already gates `explicit` and `romantic`);
- **a pause after a big event**, and a quiet aftermath rather than a new danger;
- levels: gentle (the world moves off screen, news is soft), storyteller (hooks and complications), antagonist (consequences aimed at what they care
  about); the other levels (anime, fan-service, chaos) are **not** in v1.
Not carried: fronts with clocks, the world book, people coming back, secret threads (Lore and the `worldevents` runner cover those).

**Layer 1: text.** A section "Scene engine" in the Narrator preset with the rules above in the narrator's first person, plus a **Muse**
(`{{random::...}}`, ten or so small things, replacing `TURNS_OF_EVENTS`), picker **Drive:** Off, Gentle, Storyteller, Antagonist.
**Layer 2: code.** The plugin keeps `scene.events` (the last five `event` strings the narrator filed) and shows them under "Already used, do not
repeat the kind". It counts turns since the last `event` (default 3, a setting in the preset window) and, when the scene is idling, adds a tail
note "the scene is idling: something small happens this turn, from this place". After an `event` it holds for two turns. Never in a scene whose vibe
is `explicit`. No extra model call. *(The idle rule, its threshold and the pause are proposals; tune them on a real model.)*

### 8.6 Size
Pickers: Lines a turn (1, 1 to 2, 1 to 3), Prose (8.3), `say` length (Short, Medium) with `max_tokens` after them (today `roomy(600)`).
The size words live in the tail "This reply", never only in one section.

## 9. Size control (all three)

Lesson from the Roleplay tests: a large target makes a model pad with clothing and reactions, and "a short reply is a failure" feeds it. So
"This reply" says what to **fill** the reply with (what the people do and say, what this turn changes, the next step of something wanted;
never an outfit or an inventory), and no section may make the reply shorter or longer than its stated size. The size is stated in the tail, not
only in the middle. The profile's own `voice.length` still counts (section 6).

## 10. Settings (stick to `docs/concepts/presets.html`)

- **Tile "Presets"** in the Settings grid, in the third row after "Start over" (owner's mark on the screenshot). It needs a name, a tone and an
  icon in `src/screens/settings/tone.tsx` first (`LOOK`, `BlockIcon`), and strings in `strings.ts` for `en` and `uk`.
- **The window** (a shared `Dialog`, like Models): a list, one row per surface, **Messenger, Forum, Scenes**. Each row has a **select that switches the
  active preset** of that surface (the stock Soul or Narrator, the stock Classic, the user's own copies and loaded files; one row can offer more than one,
  the sketch's figure 2b) and **a button opposite it that opens that preset's own window**; a row below loads the user's own file.
- **A preset window:** a select in the header switches to another preset of the same surface without closing the window; left, the pickers of that kind; right, its sections in prompt order (an eye to switch a section off, the token estimate,
  a lock on the fixed ones; a click opens the editor for the text); on a stock preset the edit button first makes a copy; below, the **Prompt peek**
  (pick a character, see the assembled prompt and its size). Buttons: Duplicate, Import, Export, Reset to stock.
- **Phone:** a group that folds, pickers only and the peek read only; section editing is desktop first.
- **Models** (`ModelRows` in `parts.tsx`, line 93): add a row **Scenes** (after Forum). Three changes: the row, the key `scene` in the profiles plugin's
  settings merge (`plugins/profiles/plugin.js` line 638 to 646 carries only messenger, forum, import, image, lore, look; **a `scene` value would be
  dropped on save**) and in the defaults (line 497) and the mock type, and strings `settings.models.scene` in `en` and `uk`. The scenes plugin
  already reads `models.scene` first.
- **Known gap:** the owner's screenshot of Models shows four rows. The branch has five (Messenger, Forum, Profile import, Lore, and "Sorting
  character art" = `look`, added in commit `ba6e278`), so the screenshot is from an older build. After the next build check that all six rows
  (with Scenes) show.

## 11. What stays in code and is never in an editable preset (locked)

The tone ceiling (`TONE_LINE`, `ROMANCE_CEILING`, `overCeiling`), the adult rule (`adult === true`, `romanceFor`, `vibesFor`, `intimateHome`), the
out-of-character line (`OOC_HINT`), the "never invent facts about the real world" line, the rule that the card never reaches a prompt, the rule that the
user's actions are never written, `ignored` and stranger handling, and the markers the plugins cut (`[[image: ...]]`, `[[mood: ...]]`, `[[sticker: ...]]`).
They are appended after the preset's text, so no preset, edited or imported, can remove them. A preset also cannot call anything: it is text and
a few conditions.

## 12. Credits

The emotional-text module and its wording are adapted from the Sola V5 Flame preset by Pyrxpia, **used with the owner's permission**. Credit stays for
now and is shown in the preset's `credits`, its description and the preset window. Every section from that source has an id with the prefix `sola_`
and a `credit` field, so each can be replaced by the project's own text later (owner: keep the idea, write our own, then drop the credit).
**Answered (owner, 2026-12-20):** the permission is already covered, it was granted when the built-in Sola preset was released in Molfar Vertep.
Nothing from Sola's jailbreak, Braille, colour or HUD blocks is taken.

## 13. Checks and tests

- `Classic` equals today's output for each surface (a pinned test).
- The `preset-shared` copies are identical (pinned); the engine handles every macro and rejects a text with an unclosed `{{#if}}` (a verify function, like
  the owner's `verify_vertep_*.py`).
- Locked lines are present in every rendered prompt, whatever the preset.
- `stripEmotion` and the tag parser: whitelist, nesting, broken tags, a tag left open.
- A new string goes to `strings.ts` for **both** languages (`test/skeleton.test.ts` fails otherwise); the UI change updates its guide page in `.skills/guide/pages/`.
- **On a real model** (needs the owner's API key; not run): a script like `scripts/fold-check.mjs`, `scripts/preset-check.mjs`, runs a fixed set of
  prompts per surface with Classic and Soul/Narrator and counts reply length against the target, assistant-sounding openings, repeated openings, clothing
  words per 100, tags per turn, and (scenes) events per ten turns. Soul and Narrator become the default only after this comparison.
- Open question for that run: a reminder after the last user message (does the model quote it?).

## 14. Build order (*proposal*)

0. Prerequisites: the Models row Scenes and the `scene` key; check the `look` row on the next build.
1. The engine (`preset-shared`), the `presets` plugin, the Classic presets and their pin tests; the Messenger reads its slot (nothing changes for the user).
2. Settings: the tile, the list window, the preset window and the Prompt peek (Messenger only at first).
3. Inner life in the profile (fields, editor section, import from a card's Soul, Fill empty) and **Soul: Messenger**.
4. **Soul: Forum**.
5. **Narrator: Scenes**: `narr`, `event`, the scene engine, the emotional text (parser, CSS, strip), the stage place for `narr`.
6. Clubs, chatter, journal and stories take their presets; the Roleplay-preset import (copy text, mark unknown macros; no automatic port, because
   Roleplay's sections refer to markers Social does not have).
7. The real-model comparison, then the default, then own text for the credited parts.

## 15. Not decided

Notes from building step 6 (2026-12-20):

- **No new kinds** (section 2, decision 2): the side surfaces read the Messenger or Forum slot and a `mode` value tells them apart. Each Classic renders the old hand-written prompt byte for byte (`test/presets-side.test.ts`).
- **The default follows the slot** (owner, 2026-12-20: keep it). Clubs, chatter, journal and stories run Soul unless the user picked another preset.
- **Own copies made before step 6** have no branches for the new modes.
- **Import of another app's preset:** the file does not say its surface, so the page asks. Every copied text is off and the import is not made active. Long texts are split into parts. No macro is translated: unknown ones are marked and render as nothing.
- **Not done:** the Prompt peek for the four side surfaces; import on a phone.

Notes from building step 5 (2026-12-20):

- **`narr` on the stage** (owner, 2026-12-20): board `docs/concepts/m1.html` has no place for it, so there are three and the user chooses, apart for a computer (default: a caption at the top) and a phone (default: in the speaker's box, then "Next").
- **Narrator: Scenes is the default** of the scenes, as Soul is of the other surfaces.
- **No `say` length picker** (section 8.6): the board's Scenes window has none.
- **The emotional-text wording is the project's own**, written from section 8.4; the Sola text was not copied. The preset still carries the credit for the idea.
- A preset section may say `msg: true`: it goes into the user message. Classic: Scenes needs this to stay byte for byte.
- `event` and `narr` are asked for only when the preset's pickers ask; an answer's extra fields are otherwise dropped.

Notes from building steps 0 to 2 (2026-12-20):

- **Where a section sits.** The spec's peek draws a "chat history" chip before the closing parts. Sections carry an informational `where` ("head" or "tail") for that; the prompt order is still the list order, and the chip is only a picture of where the chat falls. Classic: Messenger marks its style, never, words and write sections as tail.
- **`{{block:name}}`** is a macro the spec's 4.3 does not list: a data section's text is `{{block:name}}`, which the surface plugin fills.
- **Names in Ukrainian.** A stock preset may carry `loc.uk`; the preset's own English text is never translated. A user preset has no `loc`.
- **Reset to stock** is a button at the foot of the pickers column; the board draws only Duplicate, Import and Export in the header. A copy is also deletable there ("Delete this preset", asked twice).
- **The board's data.** Figure 1 says "3 stock" and figure 2 says "3 presets: 2 stock, 1 yours": the preview shows the second by default and `?yours=0` the first. The board draws Models and Presets title strips in their tone's colour; the shared Dialog used to draw every Settings window in the accent, and now takes the tone for all of them.
- **What the checklist (`scripts/mock-compare.cjs`) cannot see.** States the board does not draw (an error notice, an empty list, the section editor, import with unknown macros, a long name that wraps, the Forum and Scenes windows of the real app, which wait for their plugins), the phone (the board has no phone form), the dark and light themes (the board is drawn in Vertep colours), and anything behind the shared Dialog chrome (its 48 px strip, the reset and maximise buttons, which the board does not draw). Typed text in the notes box is in the ink colour; the board draws a sample line in the faint colour.
- **The faint colour.** The board's `--faint` (#8b94a8) is a step lighter than the token (#6f7689); the Vertep theme uses the board's value inside the preset windows, Dark and Light keep the token.

Notes from building step 4 (2026-12-20):

- **What the Forum code passes.** `mode` ("topic" or "reply"), `known` (only when the user is in the conversation, else empty), `adult`, `inner`. No `level` and no `first`.
- **Shared passages** speak of a chat or of the forum through `{{#if mode}}`, so Soul: Messenger renders as before. A copy of the passage in a user's preset shows the condition.
- **Locked on the Forum:** the language and real-world facts line, the picture marker and the stickers. There is no out-of-character line: the forum is public and had none.
- **Surface helpers** (inner life, size, plan room) are generated from `scripts/presets/surface.js` into both plugins (`// <preset-surface>`).
- **The peek** of the Forum shows an answer to the user, for the profile's own "how well they know you"; there is no selector for it.
- **Cost.** Soul: Forum is several times longer than Classic, and the forum writes on its own up to its daily cap.

Notes from building step 3 (2026-12-20):

- **What Fill empty fills.** Wants, fears, coping and "what matters" only; the traits and spectra are numbers a model would invent, so they come from a card's Soul or from the user's hand. The review shows the four new fields next to the old ones.
- **`soft`.** The spec's "soft" is plain lines, not event ids: an import turns a card's values and triggers into "holds dear: ..." and "hurts: ...". Social has no event table to point them at.
- **`inner` is stored only when something is in it**, so a profile made before is byte for byte what it was.
- **The value `level`** for the "Here" section comes from the Life plugin's entry for the persona (`stranger` when there is none and the profile's `known` says stranger). The Prompt peek maps `known` to a level (stranger, acquaintance, close) because it has no real chat; the real reply reads the real one.
- **The inner plan** costs tokens: the call's `max_tokens` grows by 300 (Small) or 700 (Big). A reply that opens a `<plan>` and never closes it is cut to nothing and counts as a failure like an empty answer; the plan is never saved or shown.
- **The size picker** moves the profile's own length one step, as the spec says; the profile's `voice.length` stays the base.
- **The Soul text is new**; nothing is copied from the owner's Roleplay presets. The temperament key follows the same thresholds as Roleplay's line so a card's Soul reads the same way. Untested with a model: whether the wording makes a model act on it. **The owner made Soul the default before the comparison; the comparison with Classic on a real model is still to do.**
- **The phone** shows the new About section in the strip of icons; it was not screenshotted.

- The look of `narr` on the stage (8.3).
- The idle threshold and the pause (8.5).
- Whether a preset may carry its own `max_tokens` or only the pickers do (6, 8.6).
- Where "a narrator's taste" (a Mind) sits when it comes: a picker in the Narrator preset or a second preset.
- A `shout` tag.
