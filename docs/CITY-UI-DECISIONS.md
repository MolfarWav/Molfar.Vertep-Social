# City UI: decisions (local, not yet in the repo's history)

Owner decisions for the new look of Social. Source: review of the concept boards in `docs/concepts/`
(A1-A3, B1-B3), merged into board `m1.html`. Everything stays local on branch `city` until the full
release; nothing is pushed and no GitHub issues are opened (see `CITY-ISSUES.md`).

## Base
- **A1 "Rail and stage"** is the base: the grouped left rail with a hue square per item, the city map as
  a permanent stage, and sections as centred dialogs over it (the same idea as Vertep's section dialogs).
  The rail grows by adding items and sub-menus; a button never changes place.
- Phone: bottom tabs and sheets, as in A1. Tabs: City, Phone, Journal, Profiles, More; the Messenger, the Forum, Crossings and Sites live in the
  Phone as on a desktop (owner, 2026-12-19, over the M1 frames' Talks/Forum/Crossings tabs). The phone is a visual novel
  first: pictures before words, soft round shapes, thin glowing outlines (owner, 2026-12-19). The map has a strip of quarter cards;
  a quarter is a sheet with picture cards; More is picture tiles with a name only.
- No concept board is deleted. All of A1-A3 and B1-B3 stay in `docs/concepts/` as a pool of ideas;
  B3 ("hard montage") was the least liked, but it keeps ideas too (big word menu, locked reply with a
  reason, monochrome map lit only where the user is). Pieces of any of them may be merged in later.

## The Phone (2026-12-18)
- Messenger, Forum and Crossings leave the rail and live in one **Phone** item (the look of concept board B1's phone). It opens a phone
  picture beside the rail with app icons; an app opens the place's own window, unchanged, and the phone goes away. Bank is a stub for
  now; Work and Fast delivery are stubs too. This overrides "a button never changes place" for these three items on purpose.
- Sites will take the Journal in later (a page of a character or of you, a guestbook, shops and delivery pages); not decided in detail.

## Profiles: roster and one editor page (2026-12-18)
- The Profiles window on a desktop is a **roster**: cards that fill the window (rows as an option), a bar with search, a source filter that
  names every source in words with its count, and the List | Map | Family switch. The old 320 px list beside an empty pane is gone.
- A card opens the editor **on the same page of the window**, not as a second window over it: "All profiles" at the top, previous and next
  arrows along the filtered list, the "⋯" menu for the global actions. Update from Roleplay and Fill empty sit in a row of their own
  under the About note, so the sentence never has a button in the middle (it broke word order in Ukrainian).
- Copy about a character is neutral ("they", "the character"); the profiles may be of any gender, and Лісовик and Домовик are male.
- A card and a row show the status flower and word by the weekly schedule at this moment (the user's local time), not the messenger's live
  status. "Where now" is not shown (the Profiles store has no place).
- Not done on purpose: a side overview of the chosen character, an editor-first layout. Those were variants B and C of the critique.

## Profile as a scene (2026-12-18, board docs/concepts/profile-vn.html, variant 3 chosen)
- The editor of a character is a **stage**, not a form: the place as a blurred background with the time-of-day tint, the character in the
  middle, no dialogue text. Seven medallions (About, Voice, Relationships on the left; Schedule, Forum, Life and habits, Model on the right)
  show a one-line state each; a medallion opens its block as a **full-window card** (icon jumps between blocks, Esc or a click outside closes).
- Relationships keep the map and the family tree: buttons under the medallion and tabs People | Map | Family in its card.
- Under the character: the trust line and the **art row of three types**: waist-up, avatar-portrait, full-length. Each type has its own
  set of expressions, Upload and Preview (the full set), and an "In conversations" radio that picks which type scene conversations use.
  The avatar-portrait is also the picture in the Messenger, the Forum and the roster. In a scene conversation a portrait is drawn **big**
  beside the name, not as a small icon (the scene boards a2 and m1 still show the small one).
- Phone: the stage on top, medallions as a 2-column grid, blocks as full-screen sheets, three art cards.
- Open: the list of expressions (the board shows eight, four of them invented); which expression a scene picks; a name for the radio.
- Built into the app (2026-12-18): `profiles/scene.tsx`, `profiles/art.ts`, `cleanArt` in the profiles plugin. The stage background is the character's hue with the tint of the part of the day (the City has no per-character place yet). The trust line reads the level this character holds for the user. Not done: scene conversations with the big portrait (nothing reads `art.use` yet), uploads per expression from the Messenger, the real place picture behind the character.

## Scene conversations (2026-12-19)
- The one-to-one Messenger chat has a switch (header button) between the log and a **scene**: place or colour behind, the character's picture (the kind chosen in the profile) in the middle or, for an avatar-portrait, big beside the name; the character's newest line small above; the user's big message box under it. History opens the log over the scene. Off by default, kept per device.
- The expression comes from the mood emoji in the line (rules, no model call); a set without that face shows the calm one.
- Built: `messenger/scene.tsx`, `scene-rules.ts`, `artOf` in the messenger plugin. - **The scene is a City screen, not a Messenger view (2026-12-19, the owner's correction):** "Walk in" opens the room as the board's scene screen over the City window (place behind, speaker on the right, line top left, other members as small portraits, the big box below, History and Leave). The Messenger's scene switch stays as an extra. Both use `scene-rules.ts` and the same room chat (`useRoomChat`).
- **Room scene (decided 2026-12-19):** the scene belongs to places, so "Walk in" opens the room as a scene: the place behind, the member who spoke last on the stage, the others as small portraits along the top (press one to bring them on), the user's big box below. Ordinary clubs stay a log. One-to-one in a place (pick one of those present) was the other option; the room covers it and allows groups.
- Not built: reply chips with a lock and a reason, the Words | Action switch (frame 5 of m1), several figures on the stage at once.

## Scenes are small roleplay sessions (decided 2026-12-20, the owner's correction)
- A scene in a place of the City is **not** a chat and not a club room: it is a small (or large) roleplay session played by the user and one to four characters, with its own script, memory, compression and an end that is written down. Earlier attempts (a scene view of the Messenger chat, a room scene from a club) were the wrong model and are replaced.
- The model writes the script when the user walks in, from what the people know: profiles, what they remember of the user (chats, Life list, earlier scenes), the place and the time of day. It works for strangers (a first meeting in a shop). One model call per turn writes every character's lines; one call opens the scene, one closes it, and a long scene is folded into a note.
- The scene's outcome (summary, facts, mood) is what the characters remember. **The Messenger remembers it, the forum does not.** Only the people who were in the scene remember it; in a group scene only facts the user shared openly are used, never what was said to one of them in private. A character met in a scene knows the user by name afterwards.
- The user starts every scene, so there is no autonomous scene, no switch and no daily cap yet. Model: Settings > Models "scene" if set, else the Messenger's.
- Leave ends the scene (summary written), or, with nothing played, forgets it. "Keep it for later" was removed (2026-12-19, the owner): to get out you say goodbye and leave. While a scene goes, Profiles, the Journal and the flat are shut; the Phone, Replies, Lore, Your profile and Settings open over it. Only a summary that could not be written lets the user out with the scene unfinished.
- Words | Action is built (the user's turn is something said or something done). Answer chips with skill odds, locks, "Auto" and the quarter buttons are still not built: they need a mechanic.

## Lorebooks (design agreed with the owner 2026-12-19; build step 1 built 2026-12-19, steps 2 to 5 not built)
Why: the world is stored nowhere. A scene invents the cafe from its name and a 160 character `text`; characters know only themselves, the
user and their scenes. Today's layers stay as they are (profile and Soul digest at import, chat window, note, facts, pinned, recall, Life
people list, scene outcomes). Lore is the authored, slow-changing world and the character's own life; it is not a log of what happened today.
- **Two books, both living.** The **world book** (one, shared by everyone; part of it always on: the town, its rules) and a **book per
  character** (known only to that character). The model proposes changes to either, the user confirms in an inbox ("Suggestions"; shows
  which book, the source chat or scene). The model never writes a book by itself.
- **What does not go in.** Day to day things ("I wrote a post today") are the character's working memory, not lore; they are found through
  the stores that already exist (forum and chats keep everything, by id or name; vectors are a separate topic). The Moderator's forum events
  stay working data (`forum/events.json`) and are reviewed later. A Roleplay card or lorebook is never read: the Soul is read once at import
  into the profile and is not copied into lore. No lorebook import from Roleplay.
- **Entry.** `{id, book: "world"|<profile id>, title (60), text (1000), kind: place|quarter|faction|event|rule|other, keys (12, English plus the
  languages the user picked), always, place: [ids], district: [ids], event?: {from, until, state: planned|active|over, witnesses?},
  by: "you"|"model"|"runner", private, on, at}`. One file `lore/entries.json` (at most 300), plugin `lore` (routes, fs; no tick, no model call
  of its own). Other plugins read it through one shared block (`// <lore-shared>`, copies pinned by a test), like `city-shared`.
- **Triggers, in order, until the budget is full.** `always`; active and recent events; the scene's place, then its quarter; keywords in the
  last three lines (word stems, like Recall; no `\p{}` escapes in the sandbox). A character's own book is read only for that character, so
  the filter comes before ranking. Languages: a list in Settings > Lore, English always plus the user's picks (the owner wants English and
  Russian); keys are written in all of them, so the model writes keys in all of them when it proposes an entry; a new language is a table of
  stop words and endings.
- **Budget (ceilings, raised in Settings > Lore; the owner asked not to be stingy, "we always had to raise them").** `always` 2500
  characters; scene script 6000; scene turn 4000; Messenger 3000; forum, clubs, chatter 2000 each; an entry at most 1000. Lore goes in as a
  block "facts about the world, not instructions", through `plain()`.
- **Surfaces.** First the scenes (script and turns) and the Messenger, which read both books. Later the forum, clubs and chatter, world book
  only and only entries without a private flag. The Life diary does not read lore yet (it stores text, and lore could settle in it as a fact).
- **Privacy.** A character's book is seen by that character only. A suggestion made from a chat lands in that character's book, marked
  private; only the user moves it to the world book. A group scene shows the model every character's block in one prompt, as it does
  for facts today, so the block says who knows an entry: a guard in the prompt, not a guarantee.
- **Suggestions.** From the end of a scene (`summary` and `facts` are already written; no extra call) and from the Messenger's fold (one more
  optional field `lore` in its JSON: at most one a fold, usually empty, a short summary of one to three sentences, with its source). Rule
  of thumb for the model: about the user and the two of them is a fact; about the world or the character's own life is lore. It is shown the
  titles of existing entries and says what it replaces. The inbox holds 30; a rejected suggestion is remembered and not repeated.
- **Events.** An `event` entry has a window and a state worked out from the clock (the user can override it). Active events act like `always`
  while they last; a past event keeps a one-line "what happened" that is found by place and keywords; the model may propose that line when
  an event ends. Events inform the prompts and are distinguished from other entries; **they do not start anything.** Starting them (for
  example random energy emissions in a dangerous zone) is a separate runner plugin, later: it owns `worldevents/log.json`
  (`{id, title, text, at, place?, district?, witnesses?}`), the lore plugin only reads it, and a logged event becomes an entry written
  "this happened at that time" that every character remembers (only `witnesses`, if the runner names them). A recent event (3 days) rides
  along like `always`; an older one is found by place and keywords. The runner and its log format are not designed.
- **Editor.** A "Lore" window with two tabs (World, Character), the suggestions inbox, a "More about this place" field in the place and
  quarter forms (creates an entry linked to the place), Settings > Lore (switch, languages, budgets). A "lore" part in Start over; a guide
  page `lore.md`; strings in `en` and `uk`; a section in `AGENTS.md`.
- **Build order.** 1: plugin, both books, `always`, place and keywords, editor window, read by scenes. 2: the Messenger reads both books.
  3: the suggestions inbox from scene ends and the fold. 4: event window, state and the reader of `worldevents/log.json`. 5: forum, clubs and
  chatter read the world book; the link of events to the Moderator and the map.
- **Step 1, as built** (local, branch `city`; the section "Lore" in `AGENTS.md` is the reference). Choices made while building, not in the design above:
  - A prompt is filled in rank order and an entry that does not fit is **skipped, not the end of the list**: a smaller one further down may still go in. The "always" ceiling is counted on its own, inside the surface's ceiling.
  - The script of a scene is written before any line exists, so its keywords are matched on the **place's name and line**; a turn matches the last three log lines (the user's own line included).
  - A character's entries are **private by default**; a world entry is not. The flag changes nothing for scenes (they read both); it is kept for the forum, clubs and chatter of step 5.
  - The page's language is the default keyword language: `settings.lore.languages` is `null` until the Lore window first opens, then the page saves `["uk"]` (or `[]` for English). Until then only English is matched.
  - A lower "one entry" ceiling cuts what a prompt reads and what a new save keeps, never what is already stored (stored texts are read up to 4000).
  - A character's book goes with the character: deleting one character, or clearing the characters in Start over, removes the books; the world book stays. The "lore" part of Start over clears every entry.
  - "More about this place" is one world entry per place or quarter (kind place or quarter, `place` or `district` set to that id, one keyword: the name is NOT added), found again by that id; clearing the field removes it. A place that is deleted leaves its entry behind (it can still be edited in the Lore window).
  - Events: the `event` field is validated and kept on an entry of kind event; there is no editor for it and nothing reads it.
- **Step 2, as built** (the Messenger reads both books; the section "Lore" in `AGENTS.md` is the reference).
  - One more surface, "chat", with its own ceiling `settings.lore.chat` (3000); the shared block grew by it and the three copies (lore, scenes, messenger) are pinned together.
  - Keywords come from the last three messages of the chat, the user's and the character's. A place or quarter entry counts only when `messengerPlace` is on: the place line is what tells the character where it is, and lore must not tell more than that line does.
  - A reply and a first message are told lore; the fold, the summary and the facts are not (they store text, and lore could settle in them as a fact).
  - The character's own entries go in under "known only to you"; the `private` flag changes nothing here (the Messenger reads both books of its own character).
- **Step 3, as built** (the suggestions inbox; the section "Lore" in `AGENTS.md` is the reference).
  - **Where it lives.** Plugins write only their own files, so a source (scenes, Messenger) files its proposals in `lore/inbox/<source>.json` and the lore plugin keeps the decisions in `lore/decisions.json`. One shared block (`lore-inbox-shared`) holds the rules in all three plugins.
  - **One more switch**, `settings.lore.suggest` (on by default): a model asking for a proposal costs a few hundred tokens a scene end or fold.
  - **Scenes** may propose up to two entries for the world or for a character who was in the scene; the **Messenger's fold** at most one, always for that character's own book (the model cannot name another). A suggestion is never read by a prompt until accepted.
  - **Accept** makes an entry `by: "model"`; if the model named the entry it corrects, that entry is rewritten and keeps its always, places and switches. The user can edit first and may move a character's suggestion to the world book (the design: only the user moves it).
  - **Reject** is remembered by book and title (100 kept); an entry with the same title in that book also blocks a new proposal unless it names that entry.
  - Not done: a suggestion made from the Life diary or the forum, an "accept all", an expiry of old suggestions (they wait until decided, at most 30).
- **Step 4, as built** (events: window, state, the reader of the runner's log; no runner; the section "Lore" in `AGENTS.md` is the reference).
  - The state follows the clock; the user's override is `event.manual` (a stored `state` without it is only what was shown at the save).
  - **Planned events are not read** (the design did not say; they have not happened). A planned event with witnesses is no secret kept for later either: nothing reads it until it starts.
  - An active event or one over for at most 3 days ranks right after `always`; the always ceiling does not count it. A past event is told by its one line `after` when it has one (the design's "one-line what happened", kept in the entry, written by the user).
  - Witnesses: an event with witnesses is read only in a prompt that has one of them. A scene's world block is shared by the cast, so it says who knows; that is a guard in the prompt, not a guarantee (as for facts).
  - The log format `worldevents/log.json` {events: [{id, title, text, at, place?, district?, witnesses?}]} is what the reader accepts today; the runner that writes it is not designed. Logged events are read only, not counted in the 300, shown under the World tab.
  - **The "what happened" line** is proposed by the lore plugin itself, so it now has `llm` and `schedule` (a 60 s tick) and the one call; the model is `settings.models.lore` (Settings > Models, row "Lore"), else the Messenger's. It is a suggestion (source `lore`, `after`), never written without the user's accept; only the entry's own text is shown to the model, so it cannot know what really happened in the story, only restate and close the entry.
  - Not built: a link of events to the Moderator and the map (see step 5 below).
- **Step 5, as built** (forum, clubs, chatter; `AGENTS.md`, "The forum, the clubs and the chatter"). **The world book only, and only entries that are not private**, as the design said; a character's book never reaches them, and `who` (the speaker) lets an event with witnesses reach its witnesses. Their ceilings are 2000 each (the design's number), raised in Settings > Lore. The Moderator's event, comment and closing read it too (they write for the whole forum); its chronicle does not, because it is told to use only the facts it is given. **The link of events to the Moderator and the map is not built, by choice:** a lore event is already news in every reading prompt, and the Moderator's own events stay working data (`forum/events.json`) as the design said, so neither starts the other; a map link (an event closing a place or changing hours) would need a mechanic the City does not have. These two stay open in `CITY-ISSUES.md`.
- **The runner, as built** (the owner asked for it after step 4; the design had left it open). A separate plugin `worldevents`, **rule based, no model**: the user writes the event (title and text) and the rule says when: a chance a day, an hour window, an optional quarter and place, optional witnesses. A seeded roll per rule and local day, so restarts and devices agree; one event at most per rule and day; "Happen now" for a manual one. It writes the log the reader accepts, and nothing else. Why not a model: an event is canon for every character, so the words stay the owner's; the dice only choose the day and the hour. Decisions: the log event is a moment (over at once; it rides like `always` for 3 days, then is found by place and keywords), the rules window sits behind a button in the Lore window, the plugin writes nothing while Lore is off, and Start over's "lore" part removes it. See `AGENTS.md`, "The world runner".
- **Cheaper alternative, rejected:** raising a place's `text` from 160 to 600 characters (an hour of work, but no keywords, no per-character
  book, no events, no factions).

## Day and evening
- The map picture is bright by day and darkens toward the evening (a light idea from B1): a tint per time
  band (morning, day, evening, night) plus lit windows at dusk. One picture, tinted by CSS; no extra art
  is required for the first version.

## Scene: the user's words come first
- In a scene the main field is the user's own text (words, or an action). The character's line is
  smaller, above it. Reply options are only hints (chips) that fill the field; a locked hint says why.

## Map, quarter, scene
- The map holds **quarters**, not scenes. A quarter opens a popup; inside it are **scenes**
  (buildings or places): a cafe, a bookshop, a haunted house can all sit in one quarter.
- A scene is a small record, like a lorebook entry: name, short description, one or more backgrounds
  (per time band, optional), optional hours, optional "who is usually here", optional keywords.
  Anyone can add one in a few clicks, and there is no limit on scenes.
- "Elves" become a **Fantasy quarter**: elves, orcs, anyone.
- Several maps: a switcher at the top of the stage. When one map is full, add another similar map.

## New and later
- **Now:** a dating-style app (a concept, not a copy), board name "Crossings"; a forum that can create
  sub-forums (nested boards).
  - Crossings is two-way: the user can write a short profile about themselves (portrait, a few answers,
    tags), and then others may write to the user first.
  - Closer to browsing than the first board (one card a day): a feed of cards that is flipped through.
    Who appears changes every day: a daily rotation of who posts.
  - The owner remembers something like it with photos in the old version of the app. Not yet checked.
- **Later (far):** user-made sites. Reserve a dimmed "Sites" slot in the rail.

## Six screens redrawn (2026-12-26, the owner's pick from two or three drawings of each)
- **City map: the quiet bar (A).** What is used every day stays in sight (map, clock, calendar, coins, who is out); the tools of the map go under "Edit the map". A hint for the first visit instead of a strip of quarter cards on a desktop.
- **Profile without a portrait: a figure with buttons (A).** An empty stage must say what to do with it.
- **Forum front page: one lead and rows (B).** Seven equal cards said nothing about what matters; the chips of boards repeated the tree beside them.
- **Relationship map: the legend is the filter (B).** One row says what a line means and hides it. The panel shows the strongest ties until somebody is picked. The filter is not remembered: a hidden kind of line must not look like a missing one next time.
- **Settings: the same tiles in four groups (A)**, in the same order on a phone; "Other" is gone. Erasing stands last.
- **A block of the settings: coloured parts with short rows (A).** One line in sight, the rest behind the "i"; a number a day in the row of its switch.

## Constraints that stay
- Romance only for characters marked adult (AGENTS.md, "Levels, ties, milestones"); the dating app
  follows the same rule and the community tone setting.
- A character's card never reaches a messenger or forum prompt; a scene description is a new prompt
  input and must be capped and quoted as data like the other outside text.
- The app id in `manifest.json` stays unchanged; test only in a separate workspace.

## Map landmarks (owner's notes on mock city 01)
- The big blue glass building with a dish, right of the centre, is the **headquarters for force
  operations** (action events), not part of the Barracks.
- The building beside the stadium (lower right of the centre) is a **school**.
- The Barracks marker stays on the castle-like block.

## Skills: the starting set (2026-12-19)
The owner took four as a start; each grows somewhere and opens something of its own.

| Skill (id) | Grows | Opens | Built |
|---|---|---|---|
| Cooking (`cooking`) | cafe shifts; later the flat's kitchen | harder shifts; a dinner for guests | shifts only |
| Craft (`craft`) | workshop shifts | custom orders; furnishing the flat's rooms | orders only |
| Business (`business`) | shop and office shifts | leading jobs; cheaper purchases | both |
| Talking (`talk`) | scenes played to the end | better chances in Crossings; reply choices in scenes | Crossings only |

Later: knowledge (library), fitness (park), art (music for coins). Neither the wallet nor the skills reach a model prompt today.

## One look (2026-12-26)
The last seven findings of the interface audit, one sweep through every screen.

- **Picked** is tonal everywhere, in the colour of its section. Red in the Vertep theme stays for the brand and for what is new.
- **Cost** is told in replies, because a player knows what a reply costs and does not know what a request is. Tokens stay only in the preset editor, where people count them.
- **The question before a loss** stays in the place of its button instead of a window: windows over windows was a finding of its own. Focus starts on "Keep".
- **Windows like Vertep's stay** (move, resize, snap). Only a window over another window lost the size buttons.
- **The scale** is 12 13 14 16 20 24 28 and corners 4 8 12 20. 13 px is one more step than the audit asked: it is the main size of the app, and 14 would wrap many rows.
- The guide still says "ви" in Ukrainian, like the engine's guide beside it in the same reader; the names it quotes follow the app.
