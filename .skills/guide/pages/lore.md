# Social: Lore

Lore is what your world is made of: the town, its rules and factions, and the private life of each character. You write it as short entries. When you play a scene or write in the Messenger, the model is told the entries that fit the place and what is being said, so the cafe is the same cafe every time. Open it with "More" at the foot of the rail, then "Lore" (on a phone: the "Lore" tile on "More").

Lore is not a log of what happened. What the characters said in chats, the notes the Messenger keeps and the summaries of scenes stay where they are. Lore is the part you author and that changes slowly.

## Two books

- **World** is one book, shared by everyone in a scene: the town, its laws, a guild, a flood three springs ago.
- **Character** is a book of its own for each character. Only that character knows it. In a scene with several characters each one is told only their own book, and the prompt says so; another character's entries are never put under their name. Pick the character at the top of the tab. The same book shows on the character's profile, under **Life**, tab **Book of life**, beside the weeks the character remembers; its **Open in the Lore** brings you here with that character picked.

Each tab shows how many entries it holds. Press "New entry" (in the title bar; on a phone, in the page) to write one. Each entry is a card with a stripe in the colour of its kind, its keys as chips and its text (long ones fold: "More"). The buttons on a card: **Edit** (the dialog), **Switch off** (kept, but nobody reads it; press again to switch it on), **Always remember** (pins it like the "Always" switch) and **Delete** (asks first). A search box looks in the titles, the texts and the keywords; the pills above the list filter by kind and show how many entries each kind has.

## An entry

- **Title** (60 characters) and **kind**: place, quarter, faction, event, rule or other. The kind is a label for you, except for an event, which has a time (see Events below).
- **What is true**: plain facts in the third person, up to 1000 characters (raise this in Settings > Lore). The model reads them as background, never as orders; angle brackets and tags are cut out.
- **Always on**: the entry goes into every scene. Keep these few.
- **Keywords** (up to twelve): the entry comes in when one of them is said in the last three lines of the scene. A keyword may be a phrase; every word of it must be there. Endings do not matter ("gate" finds "gates", "зона" finds "зоні"). Write the keywords in English and in each language picked in Settings > Lore.
- **Where it applies**: quarters and places of the town. The entry comes in when the scene is at one of those places, or anywhere in one of those quarters.
- **Active**: off keeps the entry but scenes skip it.
- **Private** (world book only): never shown to the forum, the clubs or the messages the characters write to each other. Scenes and the Messenger read it either way.

## What a scene reads

When you walk in, and again at every turn, the scene picks entries in this order until its room is full: the always-on ones, then those tied to this place, then those tied to this quarter, then those whose keyword was said. The world entries go in once, under the place. A character's own entries go in that character's block. An entry that does not fit is skipped and a smaller one may still go in. The script of a scene is written from the place alone (its name and its line); a turn also reads the last three lines.

The room is in characters, set in Settings > Lore: always-on 2500, a scene's script 6000, a scene's turn 4000, a Messenger reply 3000, a forum post 2000, a club message 2000, a message between characters 2000, one entry 1000. They are ceilings, not targets: raise them if entries are left out.

## What the Messenger reads

Every reply of a character in the Messenger, and every message it writes first, is told the same kind of entries: the world book and that character's own book, never another character's. The order is the same (always-on, place, quarter, keywords), and the keywords are looked for in the last three messages of the chat, yours and theirs. The place and the quarter count only when "Tell the character where it is" is on in Settings > Messenger; otherwise a place entry would give away where the character is. The character is told the world facts as background to draw on and its own facts as things only it knows.

## More about this place

The form of a place and the form of a quarter in the City have a field "More about this place". What you write there is kept as an entry of the world book, tied to that place or quarter, and shows in the Lore window like any other. Clear the field to remove the entry.

## Settings

Settings > Lore has a switch (off: nothing reads lore), the languages of the keywords (English is always on; add Ukrainian or Russian) and the sizes above. The first time you open the Lore window the language of the app is picked for you. Start over has a part "Lore" that clears every entry; clearing the characters takes their books and leaves the world book.

## Events

An entry of kind **event** can have a time window: when it starts and when it ends. Its state follows the clock: planned before it starts, happening now while it lasts, over afterwards. You can also fix the state by hand.

- A **planned** event is not read by anyone yet: it has not happened.
- An event that is **happening now**, or ended in the last three days, is told in every prompt like an always-on entry, marked as happening now or lately.
- An **old** event is found only by its place, quarter or keywords, like any other entry. Once it is over you can give it one line, "What happened": that line is told instead of the long text. You do not have to write it: when an event is over and has no line, the model proposes one (it appears in Suggestions, and you can edit it before you accept).
- **Who knows of it**: leave it empty and everyone knows. Name some characters and only they are told; in a scene with several characters the prompt says who knows.

The model for the proposed line is chosen in Settings > Models, "Lore" (empty: the Messenger's model).

### Events that happen by themselves

On the World tab, **Event rules...** opens the world runner. A rule is an event written by you (a title and a text) with a chance a day, the hours it may fall in, an optional quarter and place, and who saw it (empty: everyone). Each day the runner rolls the dice for every active rule; when it hits, the event is written to the log at a time inside your hours. Everyone then knows it as news of the world: told like an always-on entry for three days, afterwards found by place, quarter or keywords. The log is listed under the world book's entries, read only, and the latest events are in the rules window, where you can remove one. No model writes these events: the words are yours.

- At most one event per rule and day. A rule saved at noon does not log a 9:00 event.
- **Happen now** in a rule's form writes its event at once; it does not use up the day's roll.
- While Settings > Lore is off, the runner writes nothing. Clear everything with "Start over" > Lore.
- A rule is only used while the app is open: an event whose hour passed while it was closed is written when it opens, with the time it was meant for.

## Suggestions

When a scene ends, or when a chat folds into the character's memory note, the model may propose a lore entry (and, when an event is over, one line of what happened to it): something about the world, or about a character's own life, that the scene or the chat made clear. A scene may propose up to two, a fold one. They wait on the third tab, **Suggestions**, and nothing in them is read by anyone until you accept.

A card shows the entry, whose book it is for (the world, or one character's own), where it came from and, if it corrects an entry you have, which one. **Accept** makes the entry as it is. **Edit first** opens the entry form: change the text, the keywords or where it applies, and for a character's suggestion you can put it in the world book instead. **Reject** drops it, and the same title is not proposed again. An entry made this way is marked as written by the model. A suggestion that corrects an entry rewrites that entry and keeps its settings.

Up to thirty wait at once; a model that proposes while the inbox is full is ignored. Settings > Lore has a switch, "Models may suggest entries"; off, nothing new is asked for.

## Not built yet

The Life diary, the stories and the journal do not read lore. Nothing is imported from Roleplay: a character's Roleplay card is never read for lore.
