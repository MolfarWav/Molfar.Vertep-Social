# City: local issues and ideas

Kept in this file on purpose: no GitHub issues until the full release. Add to the top; mark done
items with the date. Status: `open`, `idea`, `done`.

## Scenes like a visual novel (2026-12-23, after the owner's evening with one)

- `done` The stage showed only the last line of a turn: 13 of 27 lines of a real scene were never on screen. Lines are now read one at a time.
- `done` The scene has an open question and a goal for everyone; faces, gestures and descriptions are kept from repeating; the town is in the prompt;
  the scene can move to another place; a public trace stays at the place.
- `open` None of the new prompt text was run on a real model yet. Watch: does `go` come only when the user agreed, do goals show, does the narration still describe lamps.
- `idea` Two or three reply hints under the box (chips that fill it, never send).
- `idea` Actions typed between asterisks in Words could be split into words and action.

## Release (2026-12-19: the owner's decisions; no work started)

- `open` Path: move the branch's changes into the owner's local copy of the app, run them on the real engine there, then push to the repository.
- `open` All visuals ship with the release, no empty start. Of the preview cast at most Mavka (tentative). The RPG app is set aside: not finished,
  and not part of this release.
- `open` Weight: tracked files are about 126 MB here against 9 MB on `main`; about 114 MB of it is `docs/concepts`, mostly source PNG (cast 58,
  apartment 31, scenes 22.5). The boards and sources stay on this machine and are not pushed. The history of `city` carries them, so push a
  squashed history without them; deleting the files in a later commit is not enough.
- `open` Shipping the visuals is new work: the map picture, the place pictures and Mavka exist only in the preview (`src/mock/cast-art.ts`,
  `preview-city.ts`). Ship them as WebP in `src/`, the way `city/stock-pictures.ts` does (the apartment set went from 32.7 MB of PNG to 1.0 MB).
  The app has no stock character yet, so a shipped Mavka needs a starter profile.

## Combat (2026-12-23: still being researched)

- `open` A placeholder for now (the owner, 2026-12-23): the rules, a board and a playable prototype are local drafts outside the repo until the research is done. Nothing is in the app. The notes below came before the drafts.
- `idea` From `docs/CITY-CONCEPT.md`, "Combat": JRPG style (two sides, a list of actions, animations); the party comes from the force
  district (staff and part-timers), not from city acquaintances; combat art is an optional block of a card, we ship a base set and a few
  enemies, users add their own.
- `idea` Proposals, not approved: one sprite plus shared effects; one ability mechanic with names per setting; a fight opens the separate
  RPG app, with "defeat up to death" locked to light for fights started from the city.
- `open` Not designed: which place starts a fight, what it pays or costs, whether a skill or an item matters in it. The map has a
  headquarters for force operations (`docs/CITY-UI-DECISIONS.md`, "Map landmarks").

## Shop and fast delivery (2026-12-19)

- `open` Coins need somewhere to go. Step 1 and delivery are built (2026-12-19, local, not tried in the engine). Left: gifts, apartment things. Design, twelve items and their picture prompts: `docs/CITY-SHOP.md`; mockup of the online shop in
  Sites: `docs/concepts/shop.html`. Waiting for the owner.

## The owner's notes on Homes, the apartment and Your profile (2026-12-19)
- `done` Dialog titles have the windows' gradient, in the quarter's hue in the City.
- `done` A window asked for from a City dialog ("Your profile", a door, a rail button) opened behind it; the dialogs close now.
- `done` Homes: the apartment as a picture card, the buildings under the drawing (no hole), no wallet block.
- `done` Your profile: two columns on a wide window (flat, wallet log, reputation), a Skills popup beside the picture.
- `done` The apartment's stock pictures (day, evening, night for four rooms) ship with the app; a rail button opens the flat. Checked in the
  design preview only: the upload of the stock pictures in a real engine is not checked.
- `done` Skill levels open things: an action may carry `need: {skill: level}`; four stock jobs open at level 2 (the owner said yes, 2026-12-19).
- `done` The starting set of skills (the owner, 2026-12-19): cooking, craft, business, talk. Purchases get cheaper with business, talk grows from
  scenes and helps in Crossings.
- `open` Not built from that set: cooking opens a dinner for guests (and training at the flat's kitchen), craft opens furnishing the flat's rooms,
  talk opens reply choices in scenes. Each needs its own design; a dinner or a talk level shown in a scene means one more line in the scene prompt,
  which the owner has not decided. Later skills: knowledge (library), fitness (park, faster walks), art (music by the river for coins).
- `idea` More behind a level. Candidates: a purchase
  that needs a level, extra scene options.
- `open` Against board M1's quarter: no search in the title, and "Go to the quarter" / "Teleport" stay on each place, not on the quarter.

## Places, Walk in, chat backdrop, forum front page (2026-12-19)
- `done` The New scene form and the opened place were broken by a class clash: the City's `.sc-card` / `.sc-who` met the profile editor's
  `.s-profiles .sc-card { position: absolute }`. The City's classes are now `plc-*`. The stray second close cross in City dialogs is phone-only.
- `done` Walk in is always pressable (a closed place says so inside the dialog). `WalkInDialog` (`city/walk-in.tsx`): who goes in, "Write it
  for me" (default, optional wish) or "I will write it" (own premise), tone chips. The scenes plugin takes `wish` and `script`
  (`POST /scenes/start`). The opened place got a hero picture (`pd-*`). Tests: `test/walk-in.test.ts`, `test/scenes.test.ts`.
- `done` The Messenger scene has a blurred backdrop of the place the character is at now (`placeOf`: part of the day, then the district's
  and the map's picture; independent of `messengerPlace`, which still only decides what the model is told). Not done: a place picture for
  a character at home.
- `done` Forum front page on a desktop: no banner and no strip; the buttons are in the title bar (the "12/30" button opens the strip);
  big cards from boards a2/M1 (`Featured.tsx`: Moderator's events first, hot topics, newest; picture from the topic's first picture), topic
  thumbnails on the board page. Tests: `test/forum-featured.test.ts`. Not built: a picture tied to a board when a topic has none.
- `idea` The concept board `m1.html` still shows the old frames for the quarter, the new scene form and the forum.

## Profiles roster (2026-12-18)
- `done` The desktop Profiles window is a roster of cards (or rows) with a labelled filter; the editor is the next page of the same window
  with "All profiles" and previous / next arrows; neutral copy; Update from Roleplay and Fill empty in one row of the About page; the map
  panel rows no longer use side stripes. Tests 794 pass, typecheck clean; looked at in Vertep and Light and on a phone-sized preview, not
  in Dark and not on a real engine.
- `done` (2026-12-18) Status flower and word on a roster card and row, worked out from the profile's weekly schedule in the user's local time
  (`status-now.ts`, `statusNow`; the plugin's small random shift is not applied, so the tooltip says "by the schedule"). The Ukrainian words
  "Відійшла" and "Недоступна" became neutral ("Нема на місці", "Недоступно"); the Messenger's own status words were not checked.
- `idea` "Where now" on a roster card (needs `city/now.json`; the Profiles store has no place).
- `idea` (2026-12-18, second round) The owner said the form-style boards are "not it": the profile should feel like a visual novel.
  `docs/concepts/profile-vn.html` draws it as a scene in the same language as boards A2 and M1 (place as blurred background, time-of-day
  tint, the card's emotion sprite, a dialogue box that types the character's own line, glass panels with the fields): 1 scene and a menu of
  questions, 2 a conversation of ten short steps, 3 a Persona-style screen with medallions around the character. Uses the real Mavka
  sprites; a silhouette stands in without art. Not built; the owner picks. Open: phones (medallions become a list), whether the spoken line
  is the About text or a generated one.
  Round 3 (owner picked 3): no dialogue text; the bottom row is the character's art (expressions and portraits from the card, with an
  "Add" tile); the side blocks open as full-window cards with icon jumps and Esc; the relationship map and the family tree return as
  "Map" and "Family" buttons under Relationships and as tabs People | Map | Family in its card. Still a mockup, not built into the app.
  Round 4: the art is three types, each with its own set of expressions: waist-up (left), avatar-portrait (middle; also used by the Messenger,
  the Forum, the roster), full-length (right). Each block has Upload and Preview (the full set of expressions) and an "In conversations" radio:
  the owner picks which type a scene conversation uses. In a conversation the portrait is drawn big beside the name, not as a small icon
  (demo in the Preview card; the scene boards a2 and m1 still show the small icon). A phone view is on the board ("Phone" button): stage on top,
  medallions as a 2-column grid, full-screen sheets, three art cards. Open: the expression list (8 here) and which expression a scene picks.
- `idea` The whole profile editor has too much text and too many places (8 tabs, each with a strip of parts, headings said up to three
  times, a hint under almost every field). Three clickable mockups of the whole profile in the app's own window look are in
  `docs/concepts/profile.html`: A five pages without the strip, B a passport of cards with one part open at a time, C presets for the
  automatic behaviour (schedule, forum, diary) with the old fields under "fine tune". The Relationships part alone, three more ways, is in
  `docs/concepts/relations.html`. Nothing chosen or built yet; the owner picks.
- `idea` An overview beside the roster (relations, recent activity) and an editor-first layout: variants B and C of the critique.
- `open` The editor's section strip repeats its heading on the About page (the strip and the section title say the same word).

## Your apartment as a place of its own (2026-12-19, owner's words; design agreed, not built)
- `idea` One apartment per persona of Your profile, each with its own pictures; switching the active persona switches the apartment. It is not
  one room with one picture but a small location of its own that the user sets up and adds scenes to.
  Plan: the apartment is a district (`kind: "apartment"`, owner `u:<personaId>`) and its rooms are ordinary places of that district, so the
  scene form (`PlaceForm`), scene cards, Walk in and the three pictures by part of the day (`sceneBackground`) are reused. One room is the main
  one. Differences from the town: always open (no hours), guests are chosen by the user (nobody "is there" by `city/now.json`), not drawn on the
  map. `home:me` becomes the main room of the active persona's apartment, so a scene at home reads its picture. Entrance: the user's portrait and
  the user's door in Homes. Deleting a persona removes its apartment; Start over, part "Personas", removes them all (add the path to
  `RESET_PARTS` and `reset-api.ts`).
  Hot spots (desk, phone, window, door, mailbox...) are NOT postponed to a later layer: they are built like the quarters on the city map. A spot
  is `{x, y, target}` on the main room's picture, the user adds one, drags it, and binds it to a target (a fixed one such as Journal, Phone,
  Replies, Your profile, Crossings, the city door, or a room of the apartment). Lit a little all the time, brighter on hover, a label above.
  Open: whether a spot may also bind to a variable (a skill, the wallet, a time of day) and what it would do then; whether a room may have its
  own spots or only the main one.
- `done` (2026-12-19) Apartment, first slice built as planned above: `kind: "apartment"` district with an owner persona, rooms as places, set-up from
  Homes, rooms as scene cards with the three pictures, "Invite guests" with a guest list, scenes read the room's picture and count as a scene at the
  user's home, hidden from other personas, outside the town's caps, kept by "restore", swept when the persona is deleted. Tests: `test/city-apartment.test.ts`.
  Looked at in the design preview (Vertep theme, desktop): the flat, an opened room, set-up from Homes, the guest dialog. Not checked: a real engine, a
  phone width, Dark and Light, the room form's picture dialog.
- `open` Apartment, not built: the hot spots on the flat's picture (placed, dragged and bound like the quarters on the city map; the flat's `background`
  is the natural picture for them); the old "Invite guests" button of Homes (a scene at `home:me`, no picture) still exists next to the new one and
  should lead into the flat's big room once the flat exists; no entry by the user's portrait yet; a character's own flat is still just a door;
  after Start over "Personas" the apartments of the old personas stay hidden in `places.json` until a persona list exists again (they are swept then).
- `done` Art test (2026-12-19): one wardrobe only, Mavka "home" (neutral, smile, shy, sad, full, portrait); prompts in `CITY-ART-PROMPTS.md`,
  "Wardrobe test: Mavka at home". Files cut from the owner's two sheets into `docs/concepts/assets/cast/mavka/outfits/home/`; the preview's
  `cast-art.ts` carries it as `art.outfits.home`, and `?wear=home` puts it on (looked at in the Messenger scene, Vertep theme: the everyday and
  the home bust swap in the same place). Not checked: the art card's wardrobe editor with these files, a scene that dresses her by itself,
  Dark and Light. The cut leaves a faint light halo on the loose hair strands of `full` and `portrait`.

## Planned ideas (2026-12-18, owner's words; preliminary, may be dropped)
- `idea` **Your apartment** (preliminary issue). Pressing your portrait opens the apartment: an interactive picture of a room with hot
  spots. A spot is lit a little all the time, brighter on hover, with a label above it. Spots lead to features that exist: desk (Journal,
  write), phone (the Phone below), window (a view of the city, day / evening / night pictures like a scene), shelf or wardrobe (Your
  profile, personas, portrait), mailbox (Replies), pinboard (your Crossings card), door (the city map). The room picture is made in
  `PictureDialog`; spot positions are `{x, y, target}` and can be arranged by dragging like the quarters on the map; a phone gets the same
  targets as a list. Fits the Homes district: the flat could be the user's own door there, and guests could be invited later. Open: what the
  portrait opens today (check before building) and whether the room has one picture or three by part of the day.
- `done` (2026-12-18) **Phone**, first slice: the rail item, the popup, Messenger / Forum / Crossings as apps opening their windows, Bank,
  Work and Fast delivery as dimmed stubs, summed badges, `?phone=open` in the preview, tests 791 pass. Left: the apps are not
  drawn inside the phone screen (they open as the existing windows on purpose); no Bank, Work or Delivery pages; looked at in the Vertep
  theme only. The notes below are the original idea.
- `idea` **Phone** (replaces Messenger, Forum and Crossings in the rail). One rail icon opens a phone as a popup picture; it holds app
  icons, and each app opens as its own popup (window). Messenger, Forum, Crossings go in; later Bank (account, income, spending), Work
  (find a job that exists in the city), Fast delivery (a site of orders), more. Visual source: concept board B1 ("Messenger as a phone over the
  scene": a rounded phone frame with a notch, bubbles, a ticket-style invitation; `docs/concepts/b1.html`, `.phone`), merged with the M1 look.
  Things to settle first:
  - It moves three rail items into one, against the earlier rule "a button never changes place" (`CITY-UI-DECISIONS.md`). The owner may
    overrule it; the rail then has Phone, Journal, Profiles, Sites, bell and More.
  - Badges (unread chats, forum Replies) must roll up onto the phone icon and the app icons.
  - Apps open as normal windows (reuse `Window`) or inside the phone screen? Normal windows reuse everything and are the cheap start.
  - Bank needs an economy the app does not have (no coins, income or spending anywhere; the coin chip was left out of the map on purpose).
    Work could read each profile's `workplace` and the city places. Delivery is a site, so it belongs to Sites. Plan the data model before the art.
  - A phone keeps its own layout: the phone's rail is the bottom tabs; the Phone app there is probably just the grid.
- `idea` **Sites** vs Journal. Personal pages look like the Journal that already exists. Option: Journal moves into Sites as "a page" (a
  character's or the user's page with posts, a guestbook, links); Sites then also holds the shop and delivery pages of the Phone. Undecided.

## Open questions
- `done` Where do scene backgrounds live? Asset urls per time band on the place; a missing band falls back to the day one.
- `open` Scene data format and plugin: extend `plugins/city/` (now read-only, no model calls) with
  write routes for quarters and scenes, or a new plugin. The C3 places and districts editors
  (`placeRoute`, `districtRoute`) already exist: a quarter is a district, a scene is a place. Check how
  far they go before adding anything.
- `done` (2026-12-17) Several maps: `mapId` on a district and a `maps` list in `places.json` (plugin, switcher, map form, tests).
- `done` Dialogs are windows on a desktop: drag by the title, resize by the edges, snap to a half or the whole screen, remembered by title (`src/lib/popup-window.ts`).
- `done` Messenger sides (contact list, card) fold and unfold smoothly (`sides.ts`); contacts and clubs have a "..." menu: ignore, remove, mute, delete (`row-menu.tsx`, `contacts.json`).
- `done` Text links used as actions became buttons (City, Crossings, Messenger, Profiles).
- `open` A sketch with annotations on the map (an arrow from the top left to the market, text "...quarter here") arrived without words and its handwriting did not read; ask what is wanted.
- `open` What a scene description does in a prompt (cap, quote as data) and who may see it.
- `done` (2026-12-17) Sub-forums: a `parent` field on a board, one level, no migration (home, board page, add and delete). Not done: linking a board to a quarter or scene.
- `done` (2026-12-17) Crossings v1: plugin `crossings` (daily card per mode, waiting characters, rules-only coin, adult-only dating), page and tab, "Write first" opens the chat. "Suggest a meeting" and the user's own card are done too (2026-12-17); not done: characters writing first.

- `open` Map landmarks to add as districts or scenes: the force-operations headquarters (blue glass
  building) and the school beside the stadium. The stock `PLACES` has "Stadium" only.
- `open` Crossings v2: own profile (the user writes about themselves) and others writing first, a daily
  rotating feed that is flipped through. Check the old photo feature the owner remembers; the current
  `src/` has no photo or gallery code, so it may live in an older variant.
- `open` Art for the first population: prompts are in `CITY-ART-PROMPTS.md`; files go to
  `docs/concepts/assets/cast/` and `assets/scenes/`. Done so far (2026-12-17 batch): mavka, yaryna
  (neutral, smile, shy, sad, full, portrait; background cut out by script, white pockets removed).
  Board M1 uses them (`REAL` table in `kit.js`); A1-A3, B1-B3 still show placeholder busts for everyone.
  Done (2026-12-18): lisovyk, pereles, berehynia, domovyk, horpyna cut from their sheets the same way
  (the four expressions share one canvas and one anchor, so they swap in place; `full` and `portrait`
  from the design sheet; `kit.js` `REAL` lists all seven). The new lisovyk sheets are in the same style
  as the rest, so the earlier deferral no longer applies.
  Avatars me-a / me-b are one 1254x1254 picture each with a painted blue background (nothing to cut
  out); `avatar-768.jpg` (the app's upload side limit) and `avatar-128.jpg` were made beside the
  original.
  Not yet drawn: the `sly` expression (mapped to neutral for now).
  Done (2026-12-19): the design preview shows them: `src/mock/cast-art.ts` fills the cast's `picture` and `art` and the town's places get
  the eight scene backgrounds (four more mock places: market street, the tavern, the haunted house, the shadow club); `?art=none` turns it off.
  The rest of this work (twelve expressions, wardrobes, the face the model chooses, the mood of a scene or chat, homes as places) is in
  "Not done yet" at the end of this file, with what is still missing.
  Not in the real app: none of these files reach it; a bundled file does not reach the page, so they
  would have to be uploaded as engine assets and written into `profile.art`.

## Known problems in the concept boards
- `open` Boards A1-A3, B1-B3 use placeholder art: crops of mock city 01 / 03 and SVG busts. Real art is
  drawn separately.
- `open` B1 and B3: the "Elves" label sits under the menu on the map frame.
- `open` The boards load fonts from Google Fonts; they need network.
- `open` The preview is the design preview on mock data. A full isolated engine copy, like
  Vertep-Redesign, was not built.

## Ideas
- `idea` (2026-12-19) **Lorebooks**: designed with the owner, not built. Decisions in `CITY-UI-DECISIONS.md`, "Lorebooks". Open: the event
  runner plugin and the format of `worldevents/log.json`; whether a calendar of the fictional world is wanted (the design uses the real
  calendar); how the Moderator's forum events and the map's place hours link to lore events; a vector search over the working memory
  (posts, chats) is a separate topic. Check before building: `stemsOf` in `plugins/messenger/plugin.js` (about line 1026) uses `\p{L}`,
  which AGENTS.md says the QuickJS sandbox lacks; the lore matcher must use explicit letter ranges as Recall does.
- `done` (2026-12-19) Lorebooks, build step 1: plugin `lore`, the shared reader read by the scenes, the Lore window, Settings > Lore, Start over, guide page. Not checked: a real engine, a real model, the light and dark themes, a phone width. Not built: steps 2 to 5 (Messenger, suggestions inbox, events, forum/clubs/chatter).
- `open` Lore: the stemmer cuts endings only. Ukrainian vowel alternations ('ганок' / 'ганку', 'стіл' / 'стола') and Russian ones do not meet; the writer adds both forms as keywords. A real fix needs a stem table per language (the design already says a new language is a table of stop words and endings).
- `open` Lore: "More about this place" does not rename the entry's title when the place is renamed until the form is saved again, and a deleted place leaves its entry (the Lore window can still edit or delete it).
- `open` Lore: `stemsOf` in the messenger and `recallStems` use explicit ranges; the first still uses `\p{L}` (see the Lorebooks idea above). Fix it before step 2 copies the reader into the messenger.
- `open` `test/skeleton.test.ts` ("no model names or personal paths") walks the whole repo and timed out once at 5 s while the full suite ran in parallel on a busy disk; alone it takes 0.3 s. Raise its timeout if it recurs.
- `idea` Lore: a "what the model would read here" preview in the entry dialog or on a place (the selected entries and their size), so a writer sees why an entry is left out.
- `idea` Scene as a mini-lorebook: keywords that pull a scene in when a character mentions it (now part of the Lorebooks design above).
- `idea` "Draw from description" button in the scene creator (reuses the picture dialog and
  `POST /v1/images`).
- `idea` Sites (user-made pages) as a far-future rail item.
- `idea` Day tint per map region (windows lit earlier in the cyber quarter).

## Transfer into `src/` (local, branch `city`, nothing pushed)
- `done` Slice 1 (2026-12-17): desktop rail (`src/shell/rail.tsx`) replaces the top bar; the City tab is a map of the whole
  town (`stage.tsx`, `stage-rules.ts`) with a medallion per quarter (= district, Homes too), tinted by the part of the day;
  a medallion opens the quarter as the shared dialog whose body is the old City page; "Move quarters" (drag, arrow keys),
  "Add quarter", "Map picture". Plugin: `map: {x, y}` per district, `map.background` for the picture (`POST /city/pos`,
  `POST /city/map`). Tests: `city-map`, `city-stage`; whole suite 731 pass, typecheck clean. Guide pages city, index,
  journal and AGENTS.md updated (English pages only; `l10n/` not regenerated).
- `open` The real app starts with no map picture (a bundled file does not reach the page): the user adds one in
  "Map picture". The preview uses `docs/concepts/assets/city.jpg` when `preview-city.ts` serves it.
- `done` The quarter dialog shows scene cards and a scene form (Slice 2).
- `done` The other screens are windows over the map and the app starts on the map (Slice 3).
- `done` (2026-12-17) The shared dialog starts beside the rail (`--rail-w`).
- `open` The map has no lit windows at evening (the board had them; they depend on the picture).
- `open` Dragging was checked with a mouse only; touch (pointer events, `touch-action: none` in arrange mode) not tried on a device.
- `done` The dead top-bar CSS is removed.
- `open` Two untracked photos of a Lisovyk draft sit in the repo root.
- `done` Slice 2 (2026-12-17), checked against concept board M1: the quarter dialog is two sides (picture, line, who is here | scenes as
  cards with a picture by part of the day, hours line, lock when closed, "Add a scene" tile); the scene form is its own dialog with
  name, description, Day / Evening / Night pictures and a live card; the rail has the dimmed Crossings and Sites, the bell "Replies"
  (badge from the forum) and a "More" menu (Your profile, Settings); the map has the map-name chip, four part chips (preview a tint) and
  "N in town". Plugin: `backgroundEvening`, `backgroundNight` per place, `text` per district. Tests 738 pass, typecheck clean.
- `open` Left out of the board on purpose: "Go to the quarter" and "Teleport" buttons (no movement or coins in the app), the coin chip,
  the map switcher "City | Surroundings | +" (the plugin has one map; needs a list of maps with their own quarters), the "Who often
  comes" and "Keywords" pills of the scene form (the plugin has interests as tags; guests are drawn by rules).
- `open` The scene hours line says "Opens at" only on a day the scene keeps hours; the weekday comes from the page's clock.
- `done` The opened scene and the Crossings card follow the part of the day. The messenger chat has no place picture, so nothing to change there.
- `open` The bell opens the replies page; the "Sites" place is dimmed with a "coming later" hint, no page.
- `done` Slice 3 (2026-12-17): on a wide screen the app starts on the map; Messenger, Forum, Journal, Profiles, Your profile and Settings are
  one large window over it (`src/shell/window.tsx`: title bar tinted by the place's hue, a cross, dim layer, Esc from the frame; the map
  is `inert` while it is open). Phone unchanged. Looked at 1280x800 in Vertep, Dark and Light; tests 738 pass.
- `done` (2026-12-17) The double headings are gone for Forum home, Journal and Your profile (`useInWindow()`); the title bar is the heading.
- `done` (2026-12-17) The screens' main buttons (Forum search, bell and New topic, Journal's Write, Your profile's Add, the Crossings modes) sit in the window's title bar (`WinActions`).
- `done` (2026-12-18) The Profiles list buttons (New, Import, Update all) and the Messenger's Add contact sit in the title bar; the Messenger list bar carries the search. Settings has no buttons of its own (tiles only).
- `done` Windows stack (several open, none modal, dock for minimised ones); the old "a window is a swap" note is out of date.
- `done` Esc inside a place belongs to the place; it closes the window only from the frame or title bar (kept on purpose).
- `open` `scripts/shot.cjs` shots of a screen now show the window over the map; the design preview's old full-page look is gone on desktop.
- `done` See above: the quarter and scene dialogs leave the rail visible.

## Profile scene in the app (2026-12-18)
- Four of the eight expressions (Angry, Surprised, Laughing, Sleepy) are my guess; the owner has not fixed the list. `ART_EXPRS` in `profiles/art.ts` and the plugin's `ART_EXPRS` must change together.
- `art.use` is only stored. Scene conversations (a big portrait beside the name) need a Messenger mode that does not exist yet; `a2.html` and `m1.html` still show the small icon.
- A card hosts the old tab bodies, so each card keeps its own horizontal section strip. A full redesign of the inner pages (the board's two-column card body) is not done.
- The stage has no real place behind the character; it is a tinted gradient in the profile's hue.
- Uploaded waist-up and full-length pictures are scaled to 1280 px on the long side; a transparent cut-out PNG keeps its alpha only if `uploadPicture` keeps it (not checked).

## Scene conversations in the app (2026-12-19)
- The mood is read from emoji only; a line with no emoji is always the calm face. A model-chosen expression (one more field in the reply) would be better but costs prompt tokens: owner's call.
- The scene shows only the newest line, so a reply of several messages in a row shows the last one; the earlier ones are in History.
- Checked in the design preview with a temporary mock art and with placeholders; not checked against a real engine chat with a place picture.
- A room scene shows one figure at a time; the board draws a group. Several figures on the stage (the last two speakers) would be closer to the board but crowd a narrow chat column.
- The room header drops the stack of member avatars in a scene (the cast row shows them) and the club name (the place chip shows it).

## Place scene in the City (2026-12-19)
- The board's Words | Action switch, answer chips (skill odds, locked chip with a reason) and "Auto" are not built: they need a mechanic (skills, items, a model that writes actions). Words only for now.
- Leaving a room ends it at once, with no question, like the Messenger's "Leave the room". The room is also in the Messenger, so closing the City tab does not end it.
- The scene is not remembered: reload the City and it shows the map; the room is still under Clubs. A way back to a room you left the scene of (a chip on the map) is open.
- Checked in the design preview with temporary art and placeholders, on a desktop and a phone width; not checked against a real engine room.

## Scenes as roleplay sessions (2026-12-20)
- Not checked against a real engine and a real model: the scenario, turn, fold and end prompts are only covered by simulated-host tests and the design preview. The JSON the model must return (and how often a small model breaks it) is the first thing to try, like `scripts/clubs-check.mjs` does for clubs; a failed script deletes the scene, a failed turn keeps the user's line and offers "Try again".
- No control for the scene model in Settings > Models yet (`models.scene`, else the Messenger's). No daily cap and no autonomous scenes: the user starts all of them.
- A date needs the character to come: nothing makes a character go to a place after the user invited them (Crossings' "Suggest a meeting" only fills a message box). Scenes start from the City, with whoever is at the place now. Starting a scene with a chosen character from the Messenger or Crossings (and the character arriving) is open.
- After a scene the characters do not write first about it, and the Life diary and the people list (feeling, level, milestones) are not moved by it. Only the Messenger's reply and first-message prompts carry the memory (`sceneMemory`). A natural next step: a check-in subject after a scene, a note in the Life diary, a feeling change from the `mood`.
- The forum, the clubs and the characters' own talks do not know scenes (the owner's decision). A third person who was in a scene remembers it only if they were in it.
- The old club rooms (`POST /clubs/room`, the Messenger's room scene, `useRoomChat`) are still there, but the City no longer opens them. Remove or repurpose them when the owner decides.
- A scene cannot be deleted from the screen yet (the `POST /scenes/remove` route exists); an ended scene stays in the place's list (the newest three show).
- The summary card lists the moods as the model wrote them, in the model's language; the labels around it follow the UI language.
- Checked in the design preview (desktop and a phone width): the premise card, a turn with a Words and an Action line, the leave question, the end card, the place card with the picker and an earlier scene. Not checked: Dark and Light themes, a real engine.

## Not done yet: expressions, wardrobes, moods and homes (2026-12-19)

Done in the app and the design preview (local, branch `city`, nothing pushed): twelve expressions (`smirk`, `love`, `scared`, `disgust` added);
wardrobes (everyday, formal, home, swimsuit, underwear for adults only, three own) with an editor in the art card; the model names the face of
each line (scene JSON `mood`, `[[mood: id]]` in the Messenger and in rooms); a scene dresses each character at its start to suit the place
(`scene.outfits`); the user picks a mood for a scene and for a one-to-one chat (`vibe`); a home is a place for a scene (the user's flat, a
character's flat); underwear is a wardrobe to choose only in an explicit scene at a home with an adult character.

Not done (nothing below exists yet):
- [ ] Nothing was run on a real model. The `mood` marker, the wardrobe choice and the mood line are tested with answers written by hand
      (`test/scenes-mood-outfit.test.ts`); how well a model follows them is unknown. `scripts/scenes-check.mjs` has not been run either.
- [ ] The cast has no pictures for other wardrobes (formal, home, swimsuit, ...) and no art for `smirk`, `love`, `scared`, `disgust`
      (a set without a face shows the calm one). The real app has no cast at all: the user uploads pictures in the art card.
- [ ] The user's flat has no picture (planned). A scene at a home shows a plain colour; `sceneBackground` should read the flat's picture.
- [ ] A party is only a scene of one to four guests in the user's flat: no invitations the characters answer, no guest list kept, no events.
- [ ] The wardrobe and the mood do not change during a scene (only at its start). A chat and a room are not dressed by place.
- [ ] The mood is for scenes in the City and one-to-one chats only: clubs, rooms, the forum and the first message of the day (`planFirst`)
      have none and ask for no face.
- [ ] A scene at a home does not check that the character is at home or awake on the server (the Homes page offers "Visit" only on a lit
      door); a character can also be invited while they are out.
- [ ] The guide pages exist in English only; `.skills/guide/l10n/` was not regenerated.
- [ ] The preview does not show wardrobes in scenes (no wardrobe art for the cast), and the home scene in the preview reuses the cafe's fake script.
- [ ] Stray drafts in the repository root (`Lisovyk_asset.jpg`, `Lisovyk_full.jpg`, `ilse.jpg`, `mock city_*.png|jpg`) are not committed: the owner
      decides where they belong.

## Lorebooks, step 2 (the Messenger reads both books)

- [x] Done: `loreFor` and the `chat` ceiling (`settings.lore.chat`, 3000); both the reply and the first message are told lore. See "Lore" in `AGENTS.md`.
- [ ] The first-message path (`requestFirst`) passes `lore` but no test drives it end to end; the reply path is tested through `/messenger/send`.
- [ ] The Messenger's copy of `cut` spells the joiner characters as raw characters, the lore and scenes copies as escapes. The same code, so the pin test
      compares `cut` by name only for the other plugins; make the three spellings identical when someone next touches `cut`.
- [ ] A chat with several personas keys lore only by keywords in the last three messages; nothing about the persona (a persona's own facts) is lore.
- [ ] Lore is not shown in the Memory dialog, so the user cannot see what a reply was told (idea: a "what the model read" preview, as noted for scenes).

## Lorebooks, step 3 (the suggestions inbox)

- [x] Done: scene ends (up to two) and the Messenger's fold (one) may propose entries; the Lore window has a Suggestions tab; `settings.lore.suggest`. See "Lore" in `AGENTS.md`.
- [ ] Not run on a real model: whether a model proposes sensible entries, stays in the rule "world or own life, not what happened between the two", and answers the JSON with the extra key
      without breaking the summary or the note. The prompts were only read by tests. Watch for models that propose something every time.
- [ ] The inbox has no expiry and no "accept all"; a stale suggestion waits until decided (30 at most, then new ones are dropped silently).
- [ ] A rejected suggestion is remembered by book and lower-cased title only: the same fact under another title comes back. Fuzzy matching was left out on purpose.
- [ ] The scene's inbox card says only "From a scene": it does not link to the scene or name the place. The Messenger's says "From a chat" without the persona.
- [ ] The fold of a chat with several personas can file the same id twice (same character, same `upto`); the second is dropped, which is harmless but means one persona's proposal can shadow another's.

## Lorebooks, step 4 (events)

- [x] Done: event window and state (clock, or fixed by the user), active and recent events read like always-on entries, witnesses, the reader of `worldevents/log.json`, event fields in the entry dialog and a state chip. See "Lore" in `AGENTS.md`.
- [x] Done: the runner is the `worldevents` plugin (rules by the user, seeded daily roll, no model). Tested with the Lore reader; not run for days in a real engine.
- [ ] Runner: a witness list "who is at the place then" (from `city/now.json`) is not possible while an empty list means everyone; it needs a flag in the log format and the reader.
- [ ] Runner: events are moments, with no duration (a logged event is over at once). A lasting emission ("for three hours") needs `until` in the log and the reader.
- [ ] Runner: only rolls while the app is open; a rule that should fire at night is written when the app next opens (with the planned time). Said in the guide.
- [ ] Runner: no condition or chain (only at night, only after another event); no pause on a quiet day.
- [ ] Runner: the rules window is not checked on a phone or in the light and dark themes.
- [x] Done: the lore plugin proposes the one-line "what happened" for an event that is over (`models.lore`, a suggestion with `after`). Not run on a real model.
- [ ] The model sees only the entry's own text, so its line is a restatement, not knowledge of what happened in play. A richer source (the scenes and chats at that place in the event's window) would need cross-plugin reads.
- [ ] Asked about only events that ended in the last 30 days; older ones never get a proposal.
- [ ] `planned` events are not read at all; an event the characters can already know of in advance (a wedding announced a week ahead) needs a "known early" flag.
- [ ] The log is capped at the newest 50 events and only the newest 3 days ride like always-on; a busy runner could flood the prompts: add a count cap for recent events.
- [ ] The date-time inputs use the browser's own time zone while "On <day>" in a logged event uses the engine's `tzOffset`: they agree only when both are the user's.
- [ ] A witnessed event in a scene is shown to the whole cast with a note; a weak model can leak it. The Messenger is safe (one character at a time).
- [ ] Not seen on a phone or in the light and dark themes.

## Lorebooks, step 5 (forum, clubs, chatter)

- [x] Done: the forum (posts and the Moderator's events, comments and closings), the clubs and the chatter read the public world book with ceilings of their own. Not run on a real model; the prompts were checked as text.
- [ ] The Moderator's chronicle does not read lore; a lore event the chronicle should mention would have to come from the runner's log as a fact (like a milestone).
- [ ] The Moderator does not start events from lore (and a runner event does not make a forum topic): each stays on its own side. Decide with the owner whether a runner rule may open an event topic on the forum.
- [ ] The map: a lore event does not close a place or change its hours. The City has no such mechanic.
- [ ] The forum, clubs and chatter find no place or quarter entries, because they have no place; a place entry is read only by its keywords there.
- [ ] The Life diary, the stories and the journal do not read lore.
- [ ] The prompts of the forum, clubs and chatter grow by up to 2000 characters (about 500 tokens): check the cost with free models before leaving the defaults.

## Lore window look (after the owner's remark, 2026-12-19)

- [x] Done: the list follows the Vertep worlds' world book: kind pills with counts, cards with a stripe and key chips, actions on the card. Checked in the preview (dark and light, desktop); not on a phone.
- [ ] "Try it" (the world book's test button): type a line and see which entries a prompt would read for it. Needs a route that runs `loreSelect` for a surface, place and text; not built.
- [ ] The Vertep world book also has a banner for notes to review and a "Retire" that archives; here "Switch off" keeps the entry in the list.
- [ ] The rules dialog, the entry dialog and the Suggestions cards keep the old look.

## Relationships and growth (2026-12-22)

- [x] Done: levels need days and not only lines, silence wears them down, City scenes count, the end card of a scene fits the window. See "The pace of relationships" in `docs/DECISIONS.md`.
- [ ] The `feel` field of a scene's end was not run on a real model; a model that leaves it out changes nothing.
- [x] Growth of characters, step 1 (`docs/GROWTH.md`): the new wording replaces the old one, a timeline with undo, read by the Messenger and scenes. The switch `habitsAuto` now works through it.
- [x] Growth takes its events from the whole town (talks between characters, clubs, the forum, journal comments, rumours, friends), and every surface reads the changed character. Run on three real models, see `docs/GROWTH.md`.
- [x] Growth: skills with levels from practice; days at the workplace are logged in `city/purses.json` (`work`) and count.
- [ ] Growth: a character's pay and jobs do not depend on its skill yet.
- [x] Goals (`docs/GOALS.md`): an aim of their own with steps in the City; Cognition of a Roleplay card in the inner life.
- [x] Invitations (`docs/INVITES.md`): a character asks you to a place of the City, waits there and remembers.
- [x] Agreements (`docs/PROMISES.md`): promises and events ahead are written down after a conversation and raised in time.
- [x] Ten more places (eight in the stock quarters, two in the Fantasy quarter); they join a town that exists.
- [ ] Pictures of the places: 15 have none, evening and night are missing everywhere but the apartment. Prompts: `docs/CITY-PLACE-PROMPTS.md`.
- [x] Meetings between characters (`docs/MEETINGS.md`): two agree on a place and an hour, talk there, are overheard and remember it.
- [x] The mood of the day (`docs/MOOD.md`), by rules from what happened. With it all five approved ideas for initiative are built.
- [x] Every stock place ships with day, evening and night pictures and every quarter with a view (75 files in `town-art/`); the map button adds them.
- [x] The evening of the riverside and the night of the sports ground, graded by a script from the other pictures of those places.
