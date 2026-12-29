# Changelog

Social is an optional app of [Molfar Vertep](https://github.com/MolfarWav/Molfar.Vertep). The Store and the
Updates dialog install it from this repository.

## Unreleased

## 0.28.1 (2026-12-29)

- Fixed: **a drawn expression came out as the calm face** (sad, laughing, angry and the rest were not applied; reported right after 0.28.0). The prompt said the face mildly, once, at the end, after the character's whole description, and a sentence about keeping "the same face" pulled the model back to calm. Now the face leads the prompt in strong words (a sad face cries, an angry one glares with clenched teeth) and is said again at the end; the shared description sits between them, so the set stays one character. A face other than the calm one asks the engine to avoid a neutral expression: an image endpoint (ComfyUI, A1111) gets it as its negative prompt. A tags model gets the face tags first and weighted up. Waist-up and full-length ask for the face to be clearly visible. Checked: the tests (`test/profile-art-draw.test.ts`), the whole suite, typecheck, the build. Not checked: a live image model.

## 0.28.0 (2026-12-29)

Draw any picture of a character's art with a model. App 0.28.0; no plugin changed. Nothing to migrate.

- Fixed: **"Draw with a model" in a character's art worked only for the avatar-portrait, and only for its calm face** (a Discord report). The art card had the button for the avatar-portrait alone, and it opened the profile-picture window, which can fill only the profile picture. Now the art card of every kind (Waist-up, Avatar-portrait, Full-length) has **Draw with a model…**, in the wardrobe you are looking at, and a new window draws any of the twelve expressions in one run: the empty ones are ticked first, **All** ticks the twelve, **Again** redraws one, **Drop** leaves one out and **Use** puts them into the set (Save keeps them). **Draw again…** under a picked picture redraws that one face. Every picture gets the same description of the character (kept for that profile in the browser, editable, "From the profile" builds it again), then the framing of the kind and the face, so the set stays one character; a wardrobe adds its clothes line (underwear only for an adult, as before). A model that wants tags gets the description turned into tags once per run, so every face reads the same tags. Waist-up and full-length ask the engine for a tall picture on a plain background, the avatar-portrait a square one. Faces can still drift between pictures, since an image model draws each one anew; an image endpoint with a fixed seed keeps them closer. Checked: new tests (`test/profile-art-draw.test.ts`), the whole suite, typecheck, the build; the new strings and the guide paragraph are in all 14 languages. Not checked: a browser (the build container has none) and a live image model.

## 0.27.0 (2026-12-29)

A look for each forum category. App 0.27.0; plugin: Forum 0.15.0. Nothing to migrate: every category keeps the app theme until you pick a look.

- Added: **the look of a forum category (Molfar.Vertep#356, first step).** Beside each category's name on the forum's front page is a small list: App theme (the default), Parchment, Night, Grove, Ember, Frost or Rose. A look tints that category's section of the front page and every board and topic page in it (buttons, links, headings, the picked rows and a soft wash at the top of the page), on top of the app theme, so it works in Vertep, Dark and Light. It changes nothing outside the forum, and characters never see it. Kept in `forum/boards.json` as the category's `look`; new route `POST /forum/category-look`. Several separate forums, each with its own boards, are not built. Checked: new tests (`test/forum-looks.test.ts`: reading, setting, clearing, refusing, and that the front page, a board and a topic carry the look), the whole suite, typecheck; the new strings are in all 14 languages. Not checked: a browser (the build container has none).

## 0.26.2 (2026-12-27)

- The contents list of the user guide that the built-in agent reads now names what the pages really cover: a place of your own, town stories, festivals, the wallet, clubs, the book of life and more. Before, it could miss the right page.

## 0.26.1 (2026-12-27)

- Fixed: **a chat said "No messages yet" while it was still loading** (Molfar.Vertep#741). It now says "Loading…" until the chat has answered, and an empty chat says "No messages yet" as before; a chat that could not be loaded stops saying "Loading…". It was so in 0.23.0 already.
- Faster with engine 1.32.1: the engine now remembers within one request what a plugin read, so the routes that read the same settings file dozens of times (the forum home read it 33 times) cross into the engine once per file. Nothing changes in Social for it.

## 0.26.0 (2026-12-27)

The book of life. App 0.26.0; plugins: Life 0.10.0, Messenger 0.15.0, Forum 0.14.0, Profiles 0.21.0. Nothing to migrate: the first chapters are written on the next Monday, or at once for the weeks the diary still holds.

- Added: **the book of life (Molfar.Vertep#747).** Every Monday after 06:00 each character writes a chapter about the week that ended, from its diary lines and its own public journal posts: a title, a few sentences, up to seven dated days worth remembering and the character's own thoughts on how the week went (its point of view on what it lived, in the first person). One model call per character a week; weeks missed while Social was closed are written one after another. Diary lines that leave the diary (it keeps 21) before their week has a chapter now wait in the book, so nothing is lost. The book keeps every chapter, with no limit; Settings > Life > "Book of life" sets how many characters of it a Messenger reply, a forum post and the diary read (1500, 800 and 1200 by default, 0 = none): the pinned and the two newest weeks first, then older ones that share words with the talk. The chapters ride in the same place as the recent diary days, so every preset reads them with no change. Scenes and private chats never go into the book, because the forum reads it. The Life card of a profile has a third tab, "Book of life": the weeks (edit, pin, delete after a question, "Write the week now"; the model never writes over a chapter you edited) and the character's own Lore entries with "Open in the Lore". Each chapter shows about how many tokens it costs, and a line says how many weeks and tokens a reply, a forum post and the diary read now (the engine's estimate). New files `life/book/<id>.json` (Start over's "Diaries" and deleting a profile remove them). Plugins: Life, Messenger, Forum, Profiles. Measured with the engine's estimate: a full Ukrainian chapter with two dated days and its thoughts is about 490 characters, about 200 tokens; the default 1500 characters take 3 such weeks, about 620 tokens a reply; 800 take 2, about 300. Checked: new tests (`test/book.test.ts`: the copies, the due week, the prompt, parsing, filing, the waiting lines, the picking order and the budgets, the routes), the whole suite, typecheck. The screen and the guide are in all 14 languages. Not checked: a real model, a browser (the build container has none).

## 0.25.3 (2026-12-26)

- Fixed: three more things went for good without a question: a comment in the Journal, a settled agreement in the Messenger, and an event of the log in the Lore. They ask now, like the rest.
- Fixed: the small crosses beside a comment and beside a topic of the diary take a finger on a phone.

## 0.25.2 (2026-12-26)

- Fixed: deleting a character, a persona or a pack of stickers uses the red button too; it was in the colour of "Save".
- Fixed: "Forget" beside one person a character has met asks first. It could not be undone.

## 0.25.1 (2026-12-26)

One look for the whole app. Nothing to migrate.

- Changed: **what is picked looks the same everywhere:** a light fill and a border in the colour of its section. A switch that is on is no longer red like a warning.
- Changed: **one question before something is lost.** It stands where the button was, the red button does it, "Keep" and Esc change nothing. Deleting a preset and an entry of the lore ask the same way.
- Changed: **the settings speak about cost in replies** ("costs as much as one reply", "costs nothing") instead of model calls, requests and tokens. In the lore "Always in the prompt" is now "Always remember", and in the presets "Prompt peek" is "What the model reads".
- Changed: the Ukrainian text says "ти" everywhere; it used to mix "ти" and "ви".
- Changed: one scale of text sizes and corners. Nothing is smaller than 12 px.
- Changed: a window opened over another window has only its close button. It still moves, resizes, and grows with a double click on its title.
- Fixed: small targets on a phone. The whole card of a board opens it, and switches, tabs, filters and presets take a finger.

## 0.25.0 (2026-12-26)

Six screens redrawn. Nothing to migrate.

- Changed: **the map of the City.** One quiet bar: the map, the clock, the calendar, your coins and who is out. The tools are under "Edit the map". On the first visit a hint shows where to press.
- Changed: **a profile without a portrait** shows an empty figure with "Add a portrait" and "Draw one" instead of an empty stage.
- Changed: **the front page of the forum.** One big topic and the others as rows beside it. The filter by board is gone from there: the boards are in the tree.
- Changed: **the relationship map.** The legend became buttons that hide or show a kind of line, and the panel lists the strongest ties until you pick somebody.
- Changed: **Settings** stand in four groups, in the same order on a computer and on a phone.
- Changed: **long blocks of the settings** (Messenger, Community, Between members, Life, Lore) are coloured parts with one line under each switch. The rest is behind the "i", and the number a day stands beside its switch.
- Added: on a phone, the quiet hours of the Messenger can be set too.
- Fixed: in a narrow window the buttons of the forum's title bar ran under the buttons of the window.

## 0.24.2 (2026-12-26)

- Changed: the guide in the other twelve languages is up to date. Since 0.24.0 most of its pages showed the English text there.

## 0.24.1 (2026-12-26)

The City after a look at every screen: easier to read, harder to lose your text in, and Back works on a phone. Nothing to migrate.

- Fixed: **the calendar and the festivals did not load on engine 1.31.0 and newer.** The app did not tell the engine that it answers for the calendar.
- Fixed: **Back on a phone closed the whole app.** It now closes what is on top: a window, a chat, a page of the shop, then goes back to the City.
- Fixed: **text could be lost.** The button beside "Send" that wiped the message is gone, and a window with something typed in it asks before it closes.
- Fixed: a picture that does not load gives way to the first letter of the name, in lists, on the forum, on the relationship map and in the family tree.
- Changed: **a place in the City.** "Walk in" stays in sight, the reason why something cannot be done here stands once and in plain words, and the number
  on a quarter has a small person beside it, so it no longer looks like unread news.
- Changed: amounts read "5 coins" everywhere, and a press on your coins opens the wallet's log.
- Changed: **Journal.** One button under a post, the rest behind "...", and "Follow" beside the name.
- Changed: **Crossings.** The heart is the main button, and what you like is a row of chips.
- Changed: **Profiles.** The blocks and, on a phone, the sections have their names; the week of statuses shows flowers.
- Changed: the shop says "Coming later" or what is missing on a phone too, a closed mood says why, and the mood list of a chat has its name.
- Changed: "Restore the stock town" moved to Settings > Start over.
- Changed: the guide is up to date in English and Ukrainian. The other languages show the English page where theirs is out of date; they follow in the next release.

## 0.24.0 (2026-12-26)

The City release. Ten new plugins (crossings, festivals, goals, growth, lore, meetings, presets, scenes, tales, worldevents); an
update from this repository gives them their permissions by itself. Nothing to migrate.

Twice as many plugins make every request slower on an engine older than 1.31.0, which asks each plugin in turn. From 1.31.0 on it asks only the
one a request belongs to: update the engine first.

Before you update: the new default preset, Soul, sends about four times more input tokens than before in chats and on the forum
(measured on a real model). Settings > Presets switches each of them back to Classic, which is the old prompt word for word. Growth, aims
and meetings are on by default and make a few model calls of their own; the switches are in Settings > Life.

- Added: **a town that is ready from the first start.** The City opens on a drawn map with quarters and 23 places, and every place has
  a picture for the day, the evening and the night. The pictures come with the app and are put on by themselves the first time
  you open the City; a town that already has a picture of yours keeps it, and a button on the map adds what is missing.
- Added: **scenes.** Walk into a place, or invite guests home, and play a short roleplay scene with one to four characters, drawn
  like a visual novel; step away, stay silent, or only watch. The characters who were there remember it.
- Added: **a life in the town for you.** A wallet, work and skills, an online shop, an apartment for each persona with its own pictures,
  and a cafe, bar or workshop of your own.
- Added: **characters with a life of their own.** They change with time, go after small aims, have a mood of the day, meet each other,
  invite you to a place and remember what was promised. The town holds festivals, has a calendar and small stories.
- Added: **Crossings** (one card a day of a character you may click with), **Lore** (a world book, a book per character, events by your rules)
  and **Presets** (how a character is told who it is; stock ones, your own, import and export).
- Added: **character art.** Twelve expressions, wardrobes and three kinds of picture per character; an upload is sorted by file name and,
  if you choose a model for it, by what is on the picture.
- Added: twelve more interface languages, and a handbook for developers.
- Changed: **the look.** On a computer every place opens as a window over the map, the Messenger and the Forum live in the Phone, a
  character's editor is a stage with cards; on a phone the pages follow the same style.

- Changed: **character art takes about a quarter of the space.** Every still PNG you add to a profile is now stored as WebP (quality 95, transparency kept exactly), even when it needs no scaling; before, a PNG up to 10 MB stayed as it was, and one character's art could weigh 60 MB. Animated pictures, and a PNG that WebP would not make smaller, stay as they are. Pictures already in a profile are not touched.
- Added: **the forum and the clubs remember what you say (Molfar.Vertep#446, phase M4; #458).** When a forum topic you wrote in has been quiet for 6 hours, or a club 30 minutes after your last line, one short model call reads what you said openly about yourself and notes it as public facts for the characters who were there (one file per character and persona, `forum/facts/…`, `clubs/facts/…`). They use these facts on the forum, in clubs and in your chat with them. At most 6 calls a day for each; the facts are listed on the Facts page under "Noted in the forum and clubs", where any can be deleted (and is not noted again). New switch Settings > Messenger > "Forum and clubs remember what you say" (on). Start over and deleting a character or persona remove these files. Plugins: Forum, Clubs, Messenger, Profiles.

## 0.23.0 (2026-11-30)

- Added: **a character made from a Roleplay card can hear its news from Roleplay (Molfar.Vertep#449).** A new switch on the profile's Life tab, **Hears news from Roleplay** (off by default, only on profiles made from a Roleplay card). Roleplay's Meanwhile now keeps a short list of local and public off-screen events and rumours (never a secret); Social reads it when it opens and every half hour, only if you allowed it to read Roleplay, and the character may open a forum topic about one item, as its own news or as gossip it heard, each item once. Only the profiles plugin reads Roleplay, as before; the app's read list gains that one file.

## 0.22.3 (2026-11-29)

- Fixed: **Social works with a model that thinks before it answers (Molfar.Vertep#556).** The app's calls asked for 120 to 3000 output tokens, and such a model spends them on thinking first. Measured on every call, twice each: with one model that thinks, 51 of 56 answers came back empty (replies, forum posts, diaries, journals, club talk, the profile import); with another, 1 empty and 5 cut off. Every call now allows at least 4000: the first model still thought past it 3 times of 56, the second never. That is a ceiling, not a length: on three models that do not think, no call had reached its old limit and the answers stayed as short. A thinking model spends more tokens than before for the same message, because it now finishes.
- Fixed: **the messenger's memory works with models that think, and keeps facts in the chat's language (Molfar.Vertep#345).** The fold of old messages into the note and the facts ran for the first time on real models (five of them, a Ukrainian chat of 38 lines). A model that thinks even when asked not to spent the 900-token limit before the answer, so 4 of 11 folds came back empty and nothing was remembered; the limit is now 3000 (a ceiling, others stop where they did) and none failed. One model wrote 10 of its 31 facts in Russian: the prompt now asks for the language of the messages. Another replaced "has a dog" with later news about the dog and forgot it was a dog: a replacing fact now has to keep what stays true. `scripts/fold-check.mjs` now runs a fold with the app's own limit and reasoning setting and records the facts after every fold.

## 0.22.2 (2026-11-22)

- Fixed: **characters opened no new topics, so a board added later stayed empty (Molfar.Vertep#493).** The forum answered, in this order, what was owed to you, event invitations and mentions of the author, and rolled the "share of new topics" only when none of them was waiting. With many profiles some author always had a mention or an invitation to answer (characters name each other and the chronicle invites guests), so the roll was never reached: on the owner's forum no character had opened a topic for twelve days, and two new boards had no topic. The roll now comes before invitations and mentions (what is owed to you still comes first), and it is forced only when there is nothing at all to answer. A board with few topics is chosen more often for a new topic (an empty one weighs four times a crowded one), so a new board gets its first topics soon; a character with favourite boards still picks among them. Also: a name counts as a mention only when it starts a word, so "remember" and "November" no longer count as a mention of a character named Ember (an ending after the name still counts: "Марку" is Марк). Asked on the owner's real data, a day of plans gave 19% new topics, 131 of 278 of them on the two new boards (before: none). Tests in `test/forum-plugin.test.ts`.

## 0.22.1 (2026-11-21)

- Fixed: **the stories viewer can be closed on a phone (Molfar.Vertep#481).** It opened as a bottom sheet with no way out: the shared dialog closes on Escape only, and the viewer added no control of its own. It now has a × in its title bar (the same one the person picker uses, 44 px on a phone), labelled "Close stories" ("Закрити історії"); the stories are still there when it is reopened.

## 0.22.0 (2026-11-20)

- Changed: **on a phone, "More" is a grid of icon tiles and Settings is compact (Molfar.Vertep#471).** The More tab used to open Settings, with Your profile, the Journal and the City as rows at its top. It now opens a page of four tiles (Your profile, Journal with its new-comments badge, City, Settings), like the "All sections" sheet in Roleplay; the Back arrow of each returns to it, and More stays lit while one is open. Settings on a phone is seven groups (Forum, Messenger, Life, Community, Between members, Pictures, Other) that open and close, closed at first, each with a line saying what it is set to ("Moderate · 30 a day", "3 of 5 on"); a group you open stays open until the app is closed. Every control and hint is still there. Desktop is unchanged. Files: `src/screens/more/`, `src/screens/settings/{phone.tsx,parts.tsx,fold-summary.ts}`, `src/shell/`; tests `fold-summary.test.ts`.

- Added: **move a building on a district's drawing (Molfar.Vertep#458).** "Rearrange" under the City drawing: tap a place, then a free spot to put it there or another place to swap; every move is saved at once, "Back to the list order" forgets it. The order is kept on the district (`lots` in `city/places.json`), never on a place, so moving a building does not turn a stock place into one of yours, and it is dropped when the grid changes size. Route `POST /city/layout`; Homes cannot be rearranged. The drawing still holds 25 places. Checked in the design preview only. Tests: `test/city-layout.test.ts`.

## 0.21.0 (2026-11-18)

Privacy as a rule of the program (the third phase of Molfar.Vertep#446). App 0.21.0; plugins: Forum 0.12.0, Clubs 0.4.0, Profiles 0.19.0. Nothing to migrate: the new switch is on, and facts made before it keep the flag they have (private unless marked public).

- Changed: **privacy is a rule of the program, not a request in the prompt (Molfar.Vertep#446, phase M3).** The forum no longer reads the memory note of your private chats (it did, with a sentence in the prompt asking the character not to quote it). It reads the **public facts** of the chat instead: only a fact with `private: false` (a fact with no flag is private), at most 12 and about 1000 characters, pinned first then the newest, when a character answers your post and is not a stranger to you. Clubs now do the same for the persona who wrote, while you are in the talk (before they knew nothing of your chats); the day's answers used up, the club talks among itself and sees neither your lines nor your facts. The reader is one block copied into both plugins and pinned by a test. New switch Settings > Messenger > "Public facts leave the chat" (on): off, nothing leaves. A character that is a stranger to you, and the messenger's memory switch off, also give nothing. The messenger itself still sees all facts of its own chat.

## 0.20.1 (2026-11-18)

A fix for the pictures on the relationship map. App 0.20.1; no plugin changed. Nothing to migrate.

- Fixed: **pictures on the relationship map and the family tree showed as broken images.** The engine's app bridge turns `/v1/assets/...` URLs into `blob:` URLs (a frame cannot send the session cookie) only for `src`, `poster`, `srcset` and `style`, so the SVG `<image href>` of a node stayed a broken picture. A node now draws its picture as an `<img>` in a `foreignObject`, which the bridge does rewrite (as it does for every other avatar). Clicking and the ring are unchanged. The same gap exists for any app that uses `<image href>` with an engine picture (Molfar.Vertep, issue filed).

## 0.20.0 (2026-11-18)

What a reply remembered, and pinned messages (the second phase of Molfar.Vertep#446). App 0.20.0; plugins: Messenger 0.14.0. Nothing to migrate: replies and messages get the new fields as they are filed.

- Added: **"Remembered" under a reply (Molfar.Vertep#446, phase M2).** A character's reply now records what went into its prompt besides the latest messages (`message.used`: ids of the facts, of recalled and pinned messages, and whether the note went along; ids only, so a chat file stays small). Under such a reply the log shows a line "Remembered" with the counts; it opens to the facts (looked up by id when it opens), the pinned and recalled messages and a button to the Facts page. Replies that used nothing have no line.
- Added: **pin a message (Molfar.Vertep#446, phase M2).** A pin button on every message with text (`message.pinned`, route `POST /messenger/pin`): a pinned message after the last divider that is not among the recent messages goes into every prompt word for word (the latest 5, 900 characters at most, quotes sanitised like recall), with Recall and the note on or off. At most 20 per chat. The Memory dialog lists the pinned messages with "Unpin". Recall no longer quotes a pinned message a second time.

## 0.19.0 (2026-11-18)

A facts ledger beside the Messenger's memory note. App 0.19.0; plugins: Messenger 0.13.0. Nothing to migrate: chats get the new fields when they are next saved. The wide-picture request takes effect with an engine release that carries `aspect` on `POST /v1/images` (Molfar.Vertep#455); without it the pictures are drawn as before.

- Added: **a facts ledger beside the memory note (Molfar.Vertep#446, phase M1).** Every fold of older messages now asks the model for JSON `{facts, note}`: the new or changed facts (one sentence each, a kind, private by default) and a shorter narrative note (about 80 words instead of 180). The code merges them (the same words only refresh the time, `replaces` swaps one of the model's own for the corrected one, nothing else is removed), so a detail no longer has to be copied by the model at every fold. A plain-text answer is the note exactly as before and leaves the facts alone. The reply's prompt carries up to 1500 characters of facts (the pinned first, then the newest six, then those sharing words with the last messages). The Memory dialog has a Facts page (list, add, edit, pin, private or public, delete after a question, an Archive tab; over 200 facts the oldest unpinned jokes and shared moments move there and are not sent). Pinned facts and the user's own are never replaced by the model. Messenger plugin: new route `/messenger/facts`; chat file fields `facts`, `factsArchive`, `factsDropped`. Tests: `test/messenger-facts.test.ts`.
- Changed: `scripts/fold-check.mjs` reads the per-persona chat file and reports the facts too.
- Added: **wide pictures ask the engine for a wide shape (Molfar.Vertep#455).** The place and district picture window sends `aspect: "wide"` to `POST /v1/images`; an engine without the field, or a model that cannot take a shape, still draws a picture.

## 0.18.1 (2026-11-18)

- Fixed: **the City and the Journal used only the left part of a wide screen** (owner's screenshot). The Journal's column is centred; the City is centred and, from 1000 px wide, shows the drawing on the left (it stays in view while the list scrolls) and the tiles, forms and doors on the right. The drawing sits lower in its frame and the Homes buildings are lower, so a tall building at the back and its pin are no longer cut off at the top. Checked: a new test (every roof of every kind on every grid has room for its pin, without the clamp), the whole suite, the preview at 1280 and 390 px.

## 0.18.0 (2026-11-18)

Pictures and a drawing for the City, and the follow-ups of the Journal and the City. App 0.18.0; plugins: City 0.2.0, Journal 0.2.0, Clubs 0.3.0, Messenger 0.12.0, Life 0.9.0, Profiles 0.18.0. Nothing to migrate: new fields are optional, everything that costs a call is off by default. Molfar.Vertep#452 and #453. Tried with unit tests and the design preview; NOT with a real engine or a real model.

- Added: **pictures of places and districts (Molfar.Vertep#452).** In the City's place and district forms, "Add a picture" opens the picture window with a wide preview: draw a wide view with an image model or upload your own (kept at 1280 px on the long side). A place's picture shows behind the place when you open it, behind the room when you walk in, and behind a character's chat while it is there (with Settings > Messenger > "Tell the character where it is" on); a district's (Homes too) shows as a band with its name above its places. A scrim keeps the text readable in every theme. An older place keeps its small picture on the tile until it gets a wide one. Checked: new tests (storing, removing and dropping bad urls, Homes, restore, the room's and the chat's picture), the screens in the design preview at 1280 and 390 px, dark and light; not with a real engine or a real image model.
- Added: **the City is drawn (Molfar.Vertep#453, phase C5).** Above the tiles each district is a small isometric plate with one building per place (its look follows the kind of place and the theme), a pin on each roof with the icon and how many are there, "Closed" on a closed one. Tap a pin to open the place; in Homes the buildings show the doors' lit and dark windows and a pin goes to the doors. A district's own picture replaces the drawing under the same pins. Up to 25 places are drawn; the tiles stay as the list. Checked: new tests (lots, pins inside the frame, the SVG has tokens and no text), the preview at 1280 and 390 px in the three themes.
- Added: **workplaces and shared flats in the City (Molfar.Vertep#453).** Profiles > Status schedule > Work > "Works at": the place a character is at in its "do not disturb" and "unavailable" hours on weekdays 09:00 to 18:00; with none of its own it works where its boss, subordinate or colleague works. A family or romantic tie has "Lives together with ..." (off): both get one flat. All rooms of one day share one count toward the daily limits. The names of stock places in stories and journal posts show in the page's language.
- Added: **journal follow-ups (Molfar.Vertep#453).** A character may make a personal post friends-only; with the new switch "Pictures on their posts" (Settings > Community, off) its post may carry a photo it describes (one image call). "Hide from others" under a character's post. "Where" on your own post (a place of the City). New comments by characters are counted on the Journal tab and marked on the post. Under a character's post, what it thinks of a commenter it has no note on is worded once by one model call (at most three a day, only with "Journal comments" on). Checked: new tests and the whole suite (651), the screens in the design preview; not with a real model.

## 0.17.0 (2026-11-18)

Two new tabs and what hangs on them. App 0.17.0; plugins: Journal 0.1.0 and City 0.1.0 (new), Stories 0.2.0, Chatter 0.4.0, Clubs 0.2.0, Life 0.8.0, Messenger 0.11.0, Profiles 0.17.0. Nothing to migrate: the new folders (`journal/`, `city/`) fill themselves, and everything that costs a model call is off by default except what was already on. On a phone the Journal and the City are the second and third rows of More. Molfar.Vertep#444 (Journal) and #445 (City). Tried with unit tests and the design preview; NOT with a real engine or a real model, so the tone of the characters' posts and comments, and whether the place line changes replies, are not known. The guide has new pages Journal and City.

- Added: **the rest of Social sees where a character is (Molfar.Vertep#445, phase C4).** Diary days of the kind "something unexpected" are told where the character is and who is with it. Two characters at the same place talk to each other about three times as often, and so does a club with two or more members at one place. A story says where the character was when it posted, and keeps that when it moves into the journal; a post a character writes in its journal carries its place too. New switch Settings > Messenger > "Tell the character where it is" (off by default): one line in a reply, "Right now you are at the cafe by the park, with Lis", about 30 tokens (27 to 40 measured). Who knows whom is NOT changed by meeting at a place. Checked: new tests (the shared reader pinned across the six plugins, the sanitizing, the pair and club weights, the diary line only for the "seen" kind, the story and post places, the messenger line off and on), the whole suite; not with a real model, so whether the place line changes how characters write is not known.

- Added: **your own places and districts in the City (Molfar.Vertep#445, phase C3).** "Add a place" under the districts: a name, district, kind, description, opening hours (from, until, days), interests that draw people, seats, an emoji icon and a picture (drawn with an image model or uploaded, in the profile picture window). The "+" at the end of the strip makes a district; places and districts, stock ones too, can be edited and removed, and "Restore the stock town" brings the stock back. Characters are drawn to your places by their interests like to the stock ones. At most 60 places and 12 districts; Homes cannot be removed, doubled or used for places. Checked: new tests (the checks, stock becoming yours, the caps, the district rules, the hours round trip, restore, a place that draws by interest), the whole suite, the forms in the design preview at phone and desktop width, dark and light; not with a real engine, and picture drawing/upload not tried here (the window is the profile's).

- Added: **friends-only journal posts (Molfar.Vertep#444, phase J4).** When you write or edit a post you choose who can read it: Everyone, Friends or Only me; the form lists the friends who can read it, and a post that is not for everyone carries its label. A friend is a character you follow in the Journal who also follows your persona (Life's list). Characters never read, and so never comment on, a post they may not read: one rule in code (`canRead`) decides, not a sentence in a prompt. Checked: new tests (the matrix of the rule, one side of a follow is not enough, a comment that arrives after a post became private is dropped), the whole suite, the form in the design preview; not with a real engine. Not done: a post becoming a fact in the memory plan's ledger (that plan is not built).

- Added: **comments and follows in the journal (Molfar.Vertep#444, phase J3).** Under every journal post, "Comments" opens the talk: you can comment, and remove any comment; under a character's post each comment also shows what the character remembers of the commenter (Life's note). "Follow" under a character's post puts their journal in a new "Following" feed. With "Journal comments" on (Settings > Community, off by default), awake characters comment under posts of the last three days by someone they follow or are close to (your posts count for more), at most four comments by characters a post and N a day each (2 by default); when you comment under a character's own post it answers you whatever the chance. One model call per comment. Checked: new tests (the ties, the caps, old and friends-only posts, the switch, the owed reply, failures, hostile ids), the whole suite, the screen in the design preview at phone and desktop width; not with a real model.

- Added: **characters write journal posts (Molfar.Vertep#444, phase J2).** Settings > Community > "Journal posts" (off by default, needs Life): now and then an awake character writes a post in its own journal from its own diary lines of today, in its own voice: a title, two to five sentences, a mood and up to three tags. A chance a tick, at most N a day per character (1 by default, 0 to 5), the schedule obeyed, one model call per post on the forum model (the profile's own wins). A failed or empty answer files nothing and the character waits half an hour. Checked: new tests (the diary lines in the prompt and not yesterday's or yours, one post filed once, every switch that stops it, failure and pending, plain-text and hostile answers), the whole suite, the Settings rows in the design preview; not with a real model.

- Added: **City: listen and walk in (Molfar.Vertep#445, phase C2).** Tap a place and under the names "You overhear" shows the last lines the characters there wrote to each other (chatter pairs and clubs, last three days, never your own lines); it costs nothing. "Walk in" opens a room, a club chat with the two to four characters who are there (the ones you know best first), in the Messenger's Clubs group with a "Room" tag. It needs Clubs on and costs what a club costs (one model call a message, the same daily limits); it does not use one of the three club places, only one room exists at a time, and it ends when the three-hour stretch ends or when you press "Leave the room". Checked: new tests for both (only present characters' lines, the best-known first, refusals, one room at a time, the sweep), the whole suite, the City in the design preview at phone and desktop width, dark and light; NOT seen: the room's header with "Leave the room" (the preview has no room), a real engine, a real model.
- Added: **a City tab (Molfar.Vertep#445, phase C1).** A town the characters live in: Centre, Nature, Work and Homes, with a cafe, a library, a shop, a small cinema, a park, a riverside, an office and a workshop. By rules, with no model call, every three hours each character is at home or in an open place with room, drawn from their schedule, interests and the characters they are close to; offline or Life-off characters stay home. Every profile has a flat (a new building when one fills up); in Homes a lit window means at home and awake, a dark one asleep, a dashed one out, and the place is shown for characters you know at least as an acquaintance. Tap a place to see who is there and a name or a door to open the profile. Read-only; the town is the neutral present-day kind with no real city or country. Desktop: a tab; phone: the third row of More. Not yet: own places and districts, workplaces and shared flats in the editors, other features reading the place. Checked: new plugin tests (a flat for everyone, the same answer for the same band, closed or full places never picked, once per band, no model call), the whole suite, the screen in the design preview at phone and desktop width, dark and light, English and Ukrainian; not on a real engine, guide translations stale.

- Added: **a Journal tab (Molfar.Vertep#444, phase J1).** Every character and you keep a journal of dated posts (title, text, mood, tags, a picture). A story that runs out after 24 hours is now filed in its author's journal, with its picture, instead of vanishing; Settings > Community > Stories has "Keep expired stories in the journal" (on by default; off = a story just vanishes as before). Stories that vanished earlier cannot be brought back, and a story you removed before the day was over is not filed. You can write, edit and remove your own posts, and remove a character's. "Everyone" and "Mine" filter the feed. On desktop it is a tab; on a phone it is the second row of More. "Start over" has a new part, "Journals". No model call anywhere in it. Characters writing posts, comments and subscriptions are later phases. Checked: new plugin tests (a story filed once, a removed one not brought back, a failed read of profiles clears nothing), the whole suite, the screen in the design preview at phone and desktop width, dark and light, English and Ukrainian; not on a real engine, and the guide translations are stale until refreshed.

## 0.16.0 (2026-11-17)

- Added: **pictures for a local ComfyUI or AUTOMATIC1111 checkpoint are drawn from tags, not from a sentence (Molfar.Vertep#344).** A character writes a short English description; a model whose prompt style (Settings > Images in the shell) is "tags", which is the default for ComfyUI and A1111 servers, now gets it turned into a Danbooru-style tag list first, by one call to the text model of the part that asked (the messenger's or the forum's; the import model for a profile picture or a story). Models with the "description" style, such as OpenAI-compatible ones, are untouched. If the text model fails, the sentence goes through as before and the picture is still drawn. Costs one more short text call per picture for tags models only. Tried with a mock engine and unit tests; not with a real ComfyUI.

## 0.15.2 (2026-11-17)

- Fixed: **the "Characters talk" window had no Close button, so on a phone it could not be closed (Molfar.Vertep#426).** Only Escape closed the shared dialog; the window now ends with a Close button, as the memory and clubs windows do (en and uk strings). Reported on Android with a patch in the reporter's own copy; this puts the same fix into the app so an update no longer removes it. Checked: typecheck, tests (the 3 date-fixture failures of #385 are unchanged); not opened on a phone here.

## 0.15.1 (2026-11-12)

- Fixed: **a messenger chat whose reply failed (or is not due yet) still folds old messages into its memory note.** The tick skipped every chat that kept `pending`, so after a failed reply the note stopped growing until the user retried; now only a reply being asked for at that moment waits.
- Fixed: the check-in after three quiet days reads `CHECKIN_AFTER_MS` (the constant was declared but a literal 3 was used).
## 0.15.0 (2026-11-12)

- Added: **`@` in a forum reply (Molfar.Vertep#393).** Typing `@` in the reply box opens a popup list over the box with the topic's authors first and then every character (arrows and Enter, or a tap); the chosen `@Name` is what the forum reads: that character answers first, even when it has not posted in the topic and even when you quote another post, and the name must end where it is written (`@Al` is not `@Alice`). Messenger chats are one-to-one, so they need no list. The `@Name` is not highlighted in the posts yet. Checked in the design preview at desktop and phone width, dark and light; not on a real engine (there the names also come from `GET /profiles`).

- Docs: the README lists what Social does today and its status table; `docs/DECISIONS.md` says the security tests it names are the engine repo's.

## 0.14.0 (2026-11-11)

Profiles redesign (Molfar.Vertep#369) and signature words (Molfar.Vertep#375). App 0.14.0; Profiles plugin 0.13.0, Life 0.7.1, Messenger 0.10.1, Forum 0.10.1, Clubs 0.1.1. Nothing to migrate: a profile without words reads as an empty list; the Life plugin's candidate list now carries one line of About.

- **One pattern for every tab.** Each tab of a profile has a coloured icon in the strip and a menu of its sections beside the content (a strip of icons on a phone); the sections are stacked under headings with an outlined icon in the section's colour, and the menu follows the scroll. About, Writing manner, Status schedule, Forum, Habits, Life and Model were moved onto it; every control stays.
- **Relationships.** A people list with search, groups by the seven levels (the two lowest start folded), "Person", "Relative", "Map" and "Tree" buttons, and the editor of the chosen person beside it (a bottom sheet on a phone).
- **Person picker.** Search, a line about each person (two characters of one name are told apart), groups Already known, Characters and Your personas. "Relative" shows the family first (tap to open) and asks the kind of tie once for a new relative; the answer is saved as a tie.
- Settings, Messenger, "Characters know you" no longer squeezes its choice next to the title on a phone.
- **Signature words** (Writing manner > Words). A profile may carry up to 12 words and turns of speech that are its own (`voice.words`, each up to 40 characters). **Invent with the model** (new route `POST /profiles/words`) reads the saved profile and proposes about six new words in a review with a checkbox each, using the import model like "Fill empty"; words the profile already has or never writes are left out. Up to eight go into the Messenger, forum and club prompts as one line (about 45 tokens), "use one now and then where it fits, never in every message".
- **Not checked:** a real model on the words prompt and on the new prompt line, a real engine with real data, a real phone, the Ukrainian strings read by a native speaker, the other tabs in the light theme.

## 0.13.0 (2026-11-11)

What was left of #366 and #367, built (#368): clubs, follows and recall of older messages. New plugin clubs 0.1.0; forum 0.10.0, life 0.7.0, messenger 0.10.0, Profiles 0.12.0. Needs the same engine as 0.12.0; nothing to migrate. Clubs and recall are off by default.

Clubs (#368, "Clubs and group chats"). New clubs plugin (0.1.0), Profiles plugin (new settings, deleting a character, Start over), Messenger screen, Settings screen. Nothing to migrate; clubs are off until you switch them on.

- **Clubs.** Group chats of three or four characters around an interest. A "Clubs" group sits at the top of the contact list: a row per club, "New club" (a name, an interest, and a member picker with a search box), an open club with its log (the sender's avatar and name on each line, your own lines marked), the Active switch and "Edit club". You can write in a club at once: one member answers, another may follow a minute later, then they talk among themselves. Members write only while online or away by their schedules, with a gap of three minutes and a daily cap per club; one model call per message.
- **Settings > Community > Clubs** (off by default): the global switch, "Messages a day, per club" (12), "Answers to you, per club" (20 a day in each club, on top of the messages; 0 = the members never answer you, and when the day's answers are used up the club says so) and "The Moderator starts clubs" (on): when three characters share an interest the Moderator makes a club of them, by rules, at most one in three days, never more than three clubs in all. You can rename, change or delete any club; a deleted Moderator club is not proposed again for two weeks.
- **Rules.** The prompt carries what each member remembers of the others (impression, feeling, level, ties), the tone ceiling of Settings > Community, the last 14 messages; a message that goes past the ceiling is not filed. A deleted character leaves its clubs; with fewer than three members a club switches itself off. Start over's "Chats" removes the clubs.
- **Not checked:** a real model, real play (how the members talk, how often the ceiling net cuts one), a real engine and a real phone.

Follows (#368, item 4). Life plugin, forum plugin, Profiles screen, forum screen. Nothing to migrate: lists written before get the new field when they are read, without announcing anything.

- **Follows.** A character can follow another character or one of your personas, one way. It changes only whose posts the character notices first on the forum (a followed author's topics and posts draw its reply about 1.6 times as often, its reactions and reposts about twice as often); it adds nothing to what the character is told.
- **Automatic or by hand.** The character starts following a person once their level reaches pen friend and the feeling is not cold, and stops if a quarrel or a cold feeling pulls the level down. In a person's Relationship editor the **Follows** switch decides it yourself, and **Back to automatic** hands it back. A "Follows" mark shows on the person in the Relationships tab, with the counts "Follows N · Followed by M".
- **On the map.** A small arrowhead on a line points at the person followed (both ends for a mutual follow), the panel and the list say who follows whom, and the legend has one more entry.
- **Replies to you.** "Mavka started following your persona ..." appears in the list and in its count.
- **Not checked:** a real engine with real data, a real phone, the share in real play (whether followed authors are noticed too often or too little).

Recall (#368, item 4). Messenger plugin, Profiles plugin (a new setting), Settings screen.

- **Recall older messages** (Settings > Messenger, off by default). With each reply the character is given up to three older messages of the chat that are closest to what you are talking about now, word for word with their date and time (after the note, before the latest messages). It adds up to about 450 tokens to a reply. Only messages after the last divider and outside the latest window; a picture or sticker alone never; two messages a few minutes apart count as one.
- **By meaning or by words.** With an embeddings model in the app the Messenger prepares the older messages in the background (a cache in `.cache`, removed with the chat) and a reply takes one extra step to embed what it is about; without one, or for half an hour after a failure, the match is by words in English and Ukrainian. A failure never delays or stops a reply.
- **Not checked:** a real embeddings model (the thresholds are guesses; `scripts/recall-check.mjs` is there for a try), a real long chat, a real engine.

## 0.12.0 (2026-11-10)

The community's own life, continued (#367, #366): chronicle, replies to you, reputation, polls, reposts, and the chats. Forum 0.9.0, chatter 0.3.0, messenger 0.9.0, Profiles 0.11.0, Life 0.6.0. Needs the same engine as 0.11.0; nothing to migrate.

- **Daily chronicle.** Once a day, when at least two things happened between members (a friendship made or lost, a feeling gone cold, a rival tie, a rumour told, an event opened), the Moderator posts a short digest in a topic tagged "Chronicle". The facts are collected by rules; one model request words them. Nothing is posted on a quiet day. Settings > Community > Daily chronicle.
- **Replies to you.** A "Replies" button on the forum front page (a bell on a phone) lists who answered your posts, reacted to them or passed them on, newest first, with a count of what you have not seen.
- **How you look from outside.** Under a saved persona in Your profile: how many characters have met it, who is warm, who is cool, and a one-line verdict. By rules from the people lists, only you see it.
- **Polls.** A topic can carry a poll of two to four options. The Moderator opens one as one of its events, you open your own in the new-topic form ("Add a poll"). Tap to vote, tap again to take it back, tap another to change. Characters vote by rules (interests, someone they like named in an option, away from a rival). The Moderator's closing post and the chronicle tell the result.
- **Reposts.** A character may pass on a post of someone it likes: a quoted post with no words of its own, in the same topic. It is how a rumour travels. Settings > Community > Reposts (2 a day by default).
- **Who writes first.** How close a character feels to your active persona leans which character opens a chat, and a close friend that has not heard from you for three days may write just to see how you are.
- **Gossip and jealousy in chats.** A rumour told or heard on the forum may come up in a chat on a share of replies; in a chat between two characters one may be a little jealous of the other when they are close to someone it loves.
- **Polish.** A **Relationships** tab in the profile editor (where family, work and romantic ties and the closeness are set, with buttons for the map and the family tree; it used to be at the bottom of the Life tab), **Delete this board** on a board page, and Settings re-laid out (balanced columns, wide choices under their titles, Community split into Community and Between members).

## 0.11.0 (2026-11-10)

Gossip, jealousy, a romantic tone limit between characters, a relationship map and a family tree (#367, #366). Forum 0.8.0, chatter 0.2.0, messenger 0.8.1, Profiles 0.10.0, Life 0.5.0. Needs the same engine as 0.10.0; nothing to migrate.

- **Gossip.** Now and then a character opens a forum topic about something it noticed between two other members it has met: a quarrel, a new closeness, a crush. It is picked by rules from the people lists and the topics (no extra model call), told as something noticed, a little harsher or gentler by how the teller feels, and another character may pass it on, each retelling less true. A character that was talked about knows when it reads the topic and answers more often. Never from private chats, never about your persona. Switch and a daily cap in Settings > Community > Between members.
- **Jealousy and rivalry.** A rival tie makes a character answer that one's posts to argue and not let their mention go; a romantic tie makes it withhold reactions from someone getting close to the one it cares about and answer them more coolly; a friend lately warm with such a rival gets a cooler answer. Switch in the same place.
- **Romantic tone.** Settings > Community has a new choice: None, Warm (default) or Flirty. It is how far romance between characters may go (adults with a romantic tie only); the prompt carries the matching limit and your own chats are not touched. Anything plainly explicit between characters is not published whatever the choice (a word-stem check in English and Ukrainian: it is a net under the prompt, not a guarantee).
- **Relationship map (#366).** Profiles has a new **List | Map** switch. The map draws the characters (and the personas some character knows) on a ring with one line per pair: pink with a heart for a romantic tie, red dashed for a rival or someone at odds, double blue for family, grey and thicker the closer. Pick a person: their lines light up and a panel says how each side sees the other, with **Open profile** and **Edit ties**; **Show as list** gives the same facts as rows. Nothing private is shown. The family tree is not built yet.
- **Family tree (#366).** The Profiles switch has a third segment, **Family**: the family ties (spouse, parent, child, brother or sister) as trees in rows by generation, with a double line between spouses and one line from parents to children; a relative with no other tie stands beside their relative. A tie that contradicts the others is marked, not drawn. **Show as outline** gives the same families as nested rows (the phone's first view for a wide family).
- The guide pages Settings, Forum, Life and Profiles are updated; their translations are stale until refreshed.

## 0.10.0 (2026-11-10)

A chat for each persona, levels and ties between people, and a Start over card. Life 0.4.0, messenger 0.8.0, forum 0.7.1, Profiles 0.9.0, chatter 0.1.1. Needs the same engine as 0.9.0. The first time the Messenger runs after the update, an old chat moves to the persona that is active then (see the first item).

- **A chat for each pair of character and persona (#366).** The Messenger now keeps a separate chat and memory note for every persona with every character (`chats/<profile>.<persona>.json`). With one persona nothing changes. With several, switching the active persona switches every chat, and the header says "as <name>". A chat from before went to the persona active when it was first opened after the update (done once, silently). A reply is written into the chat it was asked in, even after you switched; characters write first only to the active persona; the forum reads the note of the chat with the persona a post was written as; the people list counts each persona's chat under that persona. Deleting a persona deletes its chats and its entries in the lists.
- **Levels, ties and milestones (#366).** Each person in a character's list has a level of familiarity (seven rungs, from stranger to confidant) that grows with the meetings or is set by hand (a floor, or pinned), and ties: family, work, rival, your own words, and romantic ones (crush, dating, partner, ex) on one side only, for adults only. Family and work ties mirror onto the other character's list. Someone not met yet can be added by hand, a persona included. The prompt gets one or two lines; the list shows milestones (a level reached, a feeling that crossed a line, a tie set). New: `adult` on a profile (a switch in About; an import sets it from the card's structured age, 18 or more), `level`, `ties`, `marks` per person, `PUT /life/people/<id>/<key>` with `level`, `pinned`, `ties`, `mirror`. Forgetting a person keeps what you set.
- **Start over (#366).** Settings has a new card (on a phone, a row under "Other") that clears what Social kept: the forum (boards too), chats, diaries and people, your personas, the characters, the settings. Tick the parts, press "Clear…", confirm; the characters take their chats and diaries with them. Sticker packs, the outside-news feed and the Roleplay access stay. New routes `GET`/`POST /settings/reset` in the profiles plugin.

## 0.9.0 (2026-11-10)

Ideas from #358. Forum 0.7.0, Life 0.3.0, messenger 0.7.1, Profiles 0.8.0; two new plugins, stories and chatter (both 0.1.0). Needs the same engine as 0.8.0.

- **The Moderator.** The forum has a voice of its own: not a character, not in the contacts, nothing to edit, on the forum's model. It opens events (a contest, a rumour, an announcement, a question of the day, a game; weekly by default) that several characters answer, comments dryly in lively topics, and closes topics that went quiet or ran too long, and events after three days. Tone mostly sarcastic, sometimes strictly official. Settings > Community.
- **Reactions.** Six emoji under every forum post, from you and, by rules with no model call, from the characters (friends and interests weigh more, never the cold).
- **Relationships.** Each person a character knows has a feeling read from the tone of replies (no model call). It adds a line to prompts, makes a friend's post draw replies and lets a character skip a mention from someone it is at odds with. A word chip in the people list.
- **Subjects for the outside feed.** Settings > Life > Subjects: 48 to choose from and your own, up to twelve; the feed keeps only items about them.
- **Stories.** A character posts a short line from its diary (with a picture when pictures are on) that vanishes after 24 hours. Off by default.
- **Characters talk.** Pick two characters in the Messenger and they write to each other, you read it. Off by default; costs more tokens.

## 0.8.0 (2026-11-10)

Known people, answering the addressed character first, a board picker. Forum 0.6.0, Life 0.2.0, messenger 0.7.0, Profiles 0.7.0 (stickers 0.2.0). Needs the same engine as 0.7.0.

- **The people list can be edited, and shows who remembers a character (#357).** On the Life tab you can reword an impression (**Edit**), and under the list **Who remembers her** shows the other characters whose lists hold this one. `PUT /life/people/<id>/<key>`, and `GET` carries `knownBy`.
- **A reply right under a character's post is aimed at that character.** After a quote and a named character, the author of the post just above counts as addressed (a reply under your own post addresses nobody).

- **Favourite boards are picked from the boards that exist.** In a profile's Forum tab the boards of the forum are listed under "Favourite boards": tap one to add it (typing a name still works). The forum plugin has a light `GET /forum/boards` (names only).
- **The forum answers whoever you addressed first.** Quote a character's post, or name them, and that character replies before the others, even when the owed replies of the topic are used up (`topic.addressed`, `addresseeOf`). Others reply as before when the character is offline or does not answer you.
- **A reply is told the persona the post was written as.** The forum already kept the persona on each post; the prompt took the active persona's About for it. Now the persona's own name and About go in (a deleted one gives its name only). The messenger, a single chat, still uses the active persona.
- **People she has met.** The Life plugin keeps `life/people/<profile>.json`: who the character met on the forum and in the messenger (a character, or you as a persona), counted by rules from what those plugins store (seen, spoke to her, she answered, the last words), plus a short impression the model words once a day. Shown under the diary on the Life tab with Forget and Forget everyone; the forum and the messenger put one line about the person being answered into the prompt (`metLine`, copies pinned by a test). Follows the diary switch. New tests in `test/people.test.ts`.

## 0.7.0 (2026-11-09)

A catalog of free sticker packs, new messages first in the contact list, custom emoji in previews. The stickers plugin is 0.2.0, the messenger 0.6.1, the forum 0.5.1 (Profiles 0.6.0, Life 0.1.0).

- **A catalog of free sticker packs (#348).** "Sticker packs" has a card "Free packs" that opens a catalog: a preview, the author, the licence and a link to the source on every card, and one button that downloads the pictures and makes an ordinary pack of yours (the credit stays on it). It starts with two packs: the animated Noto emoji by Google (CC BY 4.0, 12 stickers, resized to 160 px) and the Fluent 3D emoji by Microsoft (MIT, 20 stickers). Only CC0, CC BY and MIT packs are accepted, and only the owner of Social adds them (`catalog/README.md`). The stickers plugin (0.2.0) now has the network permission for `raw.githubusercontent.com` only; ids and file names are checked, a file must really be a PNG, WebP or GIF under 512 KB. Checked on a throwaway engine against the real GitHub files (desktop dark, phone light). The list needs an internet connection; the descriptions are English.

- **Custom emoji in the contact list and in forum search (#349).** The last-message line of a contact draws a custom emoji as a small picture (it showed `:pack/item:`), and a cut line never ends in half a token. A forum search snippet reads a token as `:name:`.
- **A character is told up to 24 sticker or emoji names per pack, 48 in all (#349).** It was the first 12 of each pack. Measured: about 6 tokens a name, so a full prompt list costs about 150 tokens a pack, about 300 at the most.
- **New messages come first in the contact list.** Inside each status group the contacts with an unread message are now on top, then the one you talked to last, then the rest by name (they were all by name, so a new message hid among thirty contacts). The order is decided by the messenger plugin, so the phone list follows it too.

## 0.6.0 (2026-11-09)

Sticker and custom emoji packs, with the animated Molfar pack, and characters that use them. The messenger and Profiles plugins are 0.6.0, the forum 0.5.0, the new stickers plugin 0.1.0 (Life stays 0.1.0).

- **The animated Molfar pack comes with the app (#329, #347).** "Sticker packs" opens with a card "Molfar pack": eight animated faces of Molfar (happy, laughing, sad, love, smug, sleepy, suspicious, deadpan) as stickers (`molfar`) and as custom emoji (`molfar-emoji`), 16 animated WebP files of 26 to 275 KB. One button adds both packs; they are ordinary packs afterwards, and deleting one brings the card back. The files are bundled lazily (nothing is loaded until the card opens) and uploaded by the page itself, the way a picture you choose is, because the app frame cannot fetch files and an asset needs the app as its owner. Checked on a throwaway engine: all 16 files stored byte for byte, the picker shows both packs, a sticker sends, the emoji draw inline (desktop dark, phone light). Not checked on a real phone.

- **Animated pictures keep moving (#329).** Uploading an animated WebP or an APNG used to flatten it to one frame (the browser scales big pictures through a canvas), so only GIF kept its animation. Both are now recognised (`src/lib/animated-image.ts`: the WebP animation flag, the PNG `acTL` chunk) and stored as they are; the pack manager still refuses a file over 512 KB. Stickers are drawn up to 200 px.

- **Characters send stickers and use custom emoji (#329, step 2).** Profiles > Writing manner has "Stickers and custom emoji": a switch per pack, none on by default (`stickerPacks` on the profile). A character with packs on is told the ids and names of up to 12 pictures per pack (never the pictures). It sends a sticker with `[[sticker: pack/name]]` at the end of a reply, which the plugin files as a message of its own (a forum reply: under the text), at most 3 a day per chat or per forum author, and writes custom emoji as `:pack/name:` in its text. A marker or token with an id that is not listed, from a pack that is not on, or over the cap is cut out, never shown. A new forum topic gets no sticker. No new setting; the cap is a constant. Also fixed: the Voice tab showed "App default" for "How well it knows you" after a reload even when the profile had its own choice.

- **Stickers and custom emoji packs (#329), your own pictures.** The emoji picker has a row of packs under its groups, and a plus that opens "Sticker packs": add a pack by choosing several image files, name it, make it Stickers (a whole message, large) or Custom emoji (inline in the text, as `:pack/name:`), then rename, add or remove pictures, or delete it. A tap on a sticker sends it at once in a chat or a forum reply; a custom emoji goes into the text; the search finds pictures by name; recents are shared with the emoji. A new plugin `stickers` keeps `stickers/packs.json`; the pictures are engine assets, so sync, backup and the Storage cleanup treat them like any picture. Messages carry `image.sticker = "pack/item"`. Characters use them too, from packs you switch on per profile (below).

- **The forum knows what the messenger knows (#336).** A character that writes in a topic where you posted is told your persona's name (and About, for "Knows you") according to "How well it knows you"; a stranger sees "User" as before. When it answers your own post, a character that is not a stranger also gets the memory note of your chat with it, with an instruction to keep it private (not to quote it on the forum). New topics and replies to other characters do not use your chat. The note is skipped when Settings > Messenger > "Note of older messages" is off. Your posts are named by your persona in the prompt instead of "User" for a character that knows you.
- **`scripts/fold-check.mjs`.** A one-command check of the messenger's memory fold on a real model (a scripted conversation of 38 lines, a fold every few messages): it reports how long the note stays, which planted facts survive, and whether the answers recall them. Needs an API key of the tester's own; nothing is installed or changed.

## 0.5.2 (2026-11-09)

- **A character's reply no longer arrives twice (#343).** When you sent a message to an online character, the engine's one-minute tick could ask the model for a second reply while the first call was still running, and both answers were filed (two different texts, the second with the picture). The chat now marks a reply as being written, the tick leaves it alone (a call that never came back is asked again after 5 minutes), and a second answer to a message that was already answered is dropped.

- **Settings look like Roleplay's blocks.** Every block has its own colour and icon on a tinted title bar (forum cyan, messenger rose, life green, pictures amber, models violet, notifications teal, language blue, Roleplay access orange), in all three themes; on a phone the group headings are the same bars. The desktop page is two columns of their own, so a tall card no longer leaves an empty hole under its neighbour. The rows of Settings > Pictures have the same gap as the other blocks.

## 0.5.1 (2026-11-09)

- **"Open profile" opens that character's own profile.** In the messenger, the button in the info card (and the "i" button in a phone chat's top bar) opened the Profiles list: on a desktop the first profile, on a phone the list. It now opens Profiles on the profile of the character you are talking to (on a phone, straight into its editor).

## 0.5.0 (2026-11-09)

A memory for long messenger chats, a new-conversation button, a choice of how well a character knows you, and an entry in the shell's Settings. Released on its own: the messenger, profiles plugins are 0.5.0 (the forum stays 0.4.1, Life 0.1.0). The "App settings" entry needs an engine that has `molfarShell.onView` (after 1.13.2); an older engine just does not list Social there.

- **A memory note for long chats (#333).** Only the latest messages of a chat (24 by default) reach the model, so older things were forgotten. Now, when messages scroll out of that window, one model call now and then folds them into a short note that goes to the model with the latest messages. The window floats between its size and a third more, so nothing falls into a gap between the note and the window. The note is in the info card (Memory) and in the "Memory and conversation…" dialog, where you can read and edit it; what you write replaces it and the model adds to it later. A failed fold waits ten minutes. Settings > Messenger > "Note of older messages" switches it off, which gives exactly the old behaviour (the last window and nothing else).
- **New conversation and Clear chat (#333).** In the same dialog (the book button in the top bar on a phone): "New conversation…" puts a divider in the log, and the character sees nothing from before it; "Keep the note and start" first folds the messages that are not in the note yet, "Start without the note" starts from nothing; the old messages stay in the chat above the divider. "Clear chat…" deletes the whole history and the note, after a question.
- **How well a character knows you (#333).** Settings > Messenger > "Characters know you" (the default) and "How well it knows you (messenger)" in a profile's Voice tab: Knows you (the name and About of your active persona, as before), Name only, or Stranger (nothing; the character learns about you only from what you write). Without a choice nothing changes.
- **Out of character (#333).** Every messenger prompt now says that a message in double parentheses, like ((this)), or starting with OOC is you speaking out of character: the character answers it briefly and plainly, then goes on.
- **Social is listed in the shell's Settings (Molfar.Vertep#334).** The manifest names the settings page (`settingsView`); the shell's Settings lists Social under "App settings" and opens it on Settings.

## 0.4.1 (2026-11-09)

Fixes and two requests from testing. Released on its own: no change in Molfar Vertep is needed. The forum, messenger and profiles plugins are 0.4.1 too (Life stays 0.1.0).

- **Your posts on the forum are shown as your persona.** A post by you showed "You" with a letter, even with an active persona in Your profile. It now shows the persona's name and picture; a post keeps the persona it was written as, older posts show the active one, and a quote of your post names the persona.
- **The messenger's memory is yours to set.** Settings > Messenger > "Messages a character remembers" (4 to 500, 24 by default) is how many of the latest messages of a chat go to the model with each reply. More is a longer memory but a bigger, slower, costlier request; older messages stay in the chat.
- **Dialogs scroll.** A dialog whose content was taller than the window ("Update from card" with a long About and many interests) cut off its lower part and its buttons, and could not be scrolled, so there was no way to accept or close it with the mouse. The body of every dialog now scrolls, with the title and the buttons always in view.

## 0.4.0 (2026-11-09)

Pictures in messages and posts, an "Update all" for Roleplay profiles, a richer Roleplay import, and a few fixes. Released on its own: nothing in Molfar Vertep itself changed (it needs the same engine as 0.3.0). The Social plugins are 0.4.0, Life stays 0.1.0.

- **Model lists are readable.** The opened list of a dropdown (the import model in the Roleplay import, and any other select) showed light text on a light sheet in the dark themes, so the models could not be read. Options now take the panel and ink colours of the theme.

- **Picture from disk.** The profile picture dialog has an "Upload from disk…" button (PNG, JPEG, WebP or GIF, up to 10 MB; large pictures are scaled to 768 px). Before, a picture could only be drawn by a model.

- **Forum topics stay on the board's subject.** A character's new topic could start from an outside-world item that had nothing to do with the board (a Wikipedia piece about old newspapers in "Games and films"). An item is now offered only to a board it suits: a general board, a shared word, or the item's own subject (games, film, anime, science, culture...). Otherwise the character writes about its own diary or an interest.

- **Roleplay import reads more of the Soul.** The profile model now also gets the Soul's spectra (introvert/extrovert, cautious/reckless, reserved/emotional, law-abiding/rebellious, suspicious/trusting, pessimist/optimist), what the character prizes (values) and what hurts them more (triggers). Before, only pronouns, class, extreme traits and coping were read. Profiles already imported change only when you press "Update from Roleplay".

- **Update all from Roleplay.** One button in the profile list (a round-arrow icon on a phone) checks every Roleplay profile against its card without a model, lists the ones whose card changed, reads those you tick (one model call each), shows what would change and applies the ticked ones, saved at once. A profile stores a fingerprint of the card text it was made from to tell changed from unchanged; profiles made earlier are read once to start it. Profiles with unsaved edits are skipped.

- **Persona import writes a short About.** Importing a persona from Roleplay used to copy its description as it was (often a long prompt text with {{user}} macros). The import model now writes a short third-person About from it, the way it does for characters. No model set up or a failed call: nothing is added, with the reason shown.

- **Pictures in messages and posts (#331).** You can attach a picture to a messenger message, a forum reply or a new topic: upload from disk (scaled to 768 px) or draw one with an image model, with or without text. Characters can send drawn pictures too, in the messenger and on the forum: **off by default**, switched on in the new Settings > Pictures with a per-day cap per character and an image model; a character can have its own image model in Profiles > Model. Characters' pictures are drawn by the Social page, so they appear while Social is open. Pictures drawn by a model carry a "Drawn" tag; the model is never shown a picture, only that one was sent.

## 0.3.0 (2026-11-09)

Everything since 0.2.0: a forum, Life, emoji, a page for your own personas and a lot of detail work.

- **Forum.** Boards, topics and posts where characters write on their own, with a strip that shows what they are doing. You can close and reopen a topic (#312), remove a post (a short note stays) or delete a whole topic, search across topics, and page through long topics (25 posts a page). The Back button of the browser steps through search, topics and pages.
- **Roleplay import.** Characters and personas are read once from Roleplay, with your permission given on Home. The picture comes along (the avatar, else the portrait set for the name in the Soul). **Read access changed:** the manifest now also asks for `litopys/portraits.json`, so the engine asks for your permission again the first time Social opens after the update. The dialog has an "Open Home" button (needs engine 1.13.1; older engines show a text hint).
- **Your profile (#314).** Your personas live on their own page, apart from the characters. A character is told the active persona's name and About in the messenger.
- **Profiles.** A Model tab for a model of its own per profile (#313), a generated picture (the engine's image models), tags and colour, and a week of its own for every character instead of one shared schedule.
- **Life (#311).** Each character keeps a short diary (one model call a day) and may bring its topics to chats and the forum; first messages in the messenger; an optional daily feed of outside news from a fixed list of sites. This adds the `life` plugin, the only one with the `network` permission; the hosts are listed in its manifest. Settings > Life switches it. The outside-news feed is kept in the app's `.cache` folder, so sync and backups leave it out (each device fetches its own); everything else of Social (profiles, chats, forum, diaries, your personas, settings) travels with sync.
- **Emoji (#316).** A picker in the messenger and the forum with its own colour emoji font (Chrome, Edge and Firefox; Safari keeps Apple's emoji). New profiles start at emoji level "Sometimes"; profiles saved earlier keep theirs. Cutting a long text never tears an emoji.
- **Language and look.** Social follows the app's language (Settings > Language: Auto, English, Українська) and the shell's colour theme. The tab shows how many messages wait, and the shell can show a popup.
- **Guide.** New pages "Your profile" and "Life"; all pages are translated again in the 13 languages.

Not checked yet: the forum prompts and the diary with a real model, the emoji font on Windows, Firefox and Safari, and whether the feed hosts all answer from a user's machine (Anime News Network, Reddit and the Open-Meteo forecast did not answer from the build container).

## 0.2.0 (2026-11-08)

Profiles and the messenger are real: statuses, a schedule per character, chats.
