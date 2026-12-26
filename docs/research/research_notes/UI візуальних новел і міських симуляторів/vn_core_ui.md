# Visual-novel core UI conventions and layering of dialogs over a persistent scene

Scope: interface patterns a web UI for a living-city social sim (messenger + forum + city map, characters with emotion sprites) can borrow. Research date: 2026-12-17. Primary sources are engine docs (Ren'Py, Naninovel, TyranoScript), MDN and W3C. Weaker sources (community devlogs, marketplace listings) are flagged. Many VN patterns are old (2000s Japanese ADV/NVL engines); the engine docs cited here are current, so they show the conventions as engines still ship them today.

## 1. ADV vs NVL layouts: proportions, name plates, text speed / auto / skip, click-to-continue

### Takeaway
ADV is the default: a short bottom textbox (about one eighth of screen height in the Ren'Py default; a third-ish and growing in Naninovel) with a name plate on its top-left edge, so the scene and sprites stay visible. NVL is a near-full-screen text page that is cleared by hand, used for narration-heavy scenes. Text speed, auto-forward and skip are player preferences, and skip normally only passes text already read.

### Cited Findings
- Definitions: in ADV the text box covers only part of the screen and the art remains visible; in NVL the text box fills nearly the entire screen. "Kinetic novel" means fully linear with no choices. — [Wikipedia: Visual novel](https://en.wikipedia.org/wiki/Visual_novel)
- Ren'Py: ADV shows one line at a time in a window at the bottom of the screen. NVL stacks text on screen, does not clear itself, and needs an explicit `nvl clear` (or the `{clear}` tag in a monologue block). — [Ren'Py: NVL mode](https://www.renpy.org/doc/html/nvl_mode.html)
- Ren'Py NVL menus: by default ADV menus fill the screen. `nvl_menu` puts the menu directly below the current NVL page. The menu disappears after a choice, so the author is told to follow it with `nvl clear` or another cue of what was chosen. — [Ren'Py: NVL mode](https://www.renpy.org/doc/html/nvl_mode.html)
- Ren'Py default GUI numbers (designed for a 1920x1080 project, per the template; the docs page itself does not state the resolution): `gui.textbox_height` 278 px, textbox anchored to the bottom (`gui.textbox_yalign` 1.0); dialogue text 33 px; name text 45 px; dialogue width 1116 px; namebox x offset 360 px, y offset 0, auto-sized, with 5 px borders. — [Ren'Py: GUI customization](https://www.renpy.org/doc/html/gui.html)
- Inference from those numbers: 278 / 1080 is about 26% of screen height, which contradicts the "about one eighth" in a design blog. Treat 12 to 26% as the real range for ADV. The blog's claim: ADV textbox is about one eighth of screen height, with roughly a third of the box left empty so blocks look consistent. — [Towards the End Sky: UI design, anatomy of visual novels (2024, blog)](https://towardstheendsky.blogspot.com/2024/08/ui-design-anatomy-of-visual-novels.html)
- Name plate: the speaker's name sits above the dialogue, aligned to the box's left edge (blog); in Ren'Py it is a separate nested `namebox` window with its own `who` text, which is where the name colour usually comes from. — [Towards the End Sky](https://towardstheendsky.blogspot.com/2024/08/ui-design-anatomy-of-visual-novels.html); [Ren'Py default screens source](https://raw.githubusercontent.com/renpy/renpy/master/gui/game/screens.rpy)
- Ren'Py `say` screen requires the ids `window`, `who`, `what` (the `what` id drives auto-forward and click-to-continue timing). — [Ren'Py: special screens](https://www.renpy.org/doc/html/screen_special.html)
- Textbox translucency keeps text legible while the background and sprites show through (example: Sabbat of the Witch). Large unconventional frame UIs set a mood but can make basics like saving harder to find. — [Towards the End Sky](https://towardstheendsky.blogspot.com/2024/08/ui-design-anatomy-of-visual-novels.html)
- Line-length guidance from a commenter: the worst cases are text across the whole width, or a box using under about 30% of the width. (Single community comment, low weight.) — [nomnomnami: how can I design a good UI for my VN](https://nomnomnami.itch.io/how-can-i-design-a-good-ui-for-my-vn)
- Naninovel text printers: Dialogue (flexible height, starts at about a third of the screen and grows, name label above the window); Wide (panel layout for wide displays, supports avatars); Fullscreen (fixed size, covers most of the screen, NVL mode, not cleared between prints unless `@resetText`); Chat (messages as bubbles in a vertically scrolling window like a messenger, an "author is typing" animation before the full message appears, avatars, reply choices through a ChatReply handler); Bubble (manga-style speech bubbles anchored to characters). — [Naninovel: text printers](https://naninovel.com/guide/text-printers)
- Ren'Py preference defaults: `text_cps` 0 (0 = instant, otherwise characters per second); `afm_time` 15 (auto-forward wait; larger is slower, line length affects real time); `skip_unseen` False (skip only passes text already seen in any session); `skip_after_choices` False (a choice stops skipping); `transitions` 2 (all) or 0 (none). — [Ren'Py: preferences](https://www.renpy.org/doc/html/preferences.html)
- Ren'Py click-to-continue: a `ctc` screen is shown when dialogue finishes; the Character supplies the ctc displayable. NVL has `config.nvl_page_ctc` and a position setting for the page-end indicator. — [Ren'Py: special screens](https://www.renpy.org/doc/html/screen_special.html); [Ren'Py: NVL mode](https://www.renpy.org/doc/html/nvl_mode.html)
- Ren'Py skip indicator: a small frame saying "Skipping" with three triangles that blink in sequence (0.0 / 0.2 / 0.4 s delays), shown only while skipping. Notify toasts: fade in 0.25 s, out 0.5 s, auto-hide after 3.25 s. — [Ren'Py default screens source](https://raw.githubusercontent.com/renpy/renpy/master/gui/game/screens.rpy)
- Naninovel: Autoplay pauses for a time based on the length of the last printed message, scaled by an "Auto delay" setting; toggled with a key (A) or the "AUTO" panel button. The docs do not describe a visual continue indicator. — [Naninovel: text printers](https://naninovel.com/guide/text-printers)

### Inferences
- A messenger log with a message-composer at the bottom is a close cousin of Naninovel's Chat printer; a forum thread is closer to NVL (page of text, cleared by navigation). Reserving an ADV-style bottom bar for "scene" moments (a character speaking to the player at a place) and using NVL-style full pages for long reading (forum topics, diaries) fits the existing conventions.
- Speed and auto settings are per-player preferences stored by the engine; for a living-city sim, "typing reveal speed" matters only for characters' live messages. Keep an instant option (cps 0).
- A name plate overlapping the top-left edge of the box, in the character's colour, is the cheapest way to tie text to a sprite.

### Gaps
- No source found giving typical proportions for NVL pages beyond "most of the screen"; no numeric guidance for text-block width in VNs beyond one forum comment.
- No authoritative source on typical click-to-continue indicator styles (blinking arrow at the end of the last line is the common convention, but only the Ren'Py `ctc` screen mechanism was verified, not the look).
- Specific UI of Fate/stay night (NVL, 2004) was not found documented; only its genre status in Wikipedia was confirmed.

## 2. Character presentation: sprites, expressions, outfits, backgrounds, transitions, time of day

### Takeaway
Characters are stacked cut-outs over a background layer, referred to by a tag plus attributes ("name happy"), and swapping an attribute changes only the expression. Layered/composited sprites (base + face group + outfit group) avoid combinatorial image counts. Typical commercial sets are around six base expressions, with main characters getting far more. Background changes use a full-scene dissolve or fade, sprite moves use short move transitions.

### Cited Findings
- Ren'Py image naming: first word is the tag, rest are attributes (`eileen happy`); showing `eileen angry` while `eileen` is visible swaps the expression; a minus sign removes an attribute. `scene` clears a layer and shows a background, `show` replaces by tag, `with dissolve` is a 0.5 s dissolve. Built-in layers: master, transient, screens, overlay. — [Ren'Py: displaying images](https://www.renpy.org/doc/html/displaying_images.html)
- Layered images: one character built from stacked layers chosen by attributes or conditions; the docs' own example is 4 outfits x 4 hairstyles x 6 emotions = 96 combinations avoided. Groups make attributes mutually exclusive; `auto` groups pick up files by name (`francis_face_happy.png`); an `always` layer holds the base; `if/elif/else` choose a layer by a runtime variable. — [Ren'Py: layered images](https://www.renpy.org/doc/html/layeredimage.html)
- Naninovel character types: Sprite (a full-height character needs a 1080 px tall texture at the default 1920x1080 reference), Diced, Layered (composition expressions `group>layer`, `group+layer`, `group-layer`), Generic prefab, Live2D, Spine. Appearance is the second part of the id (`@char Sora.Happy`); poses are named states; position is given as percentages from left and bottom (`pos:45,10`); look direction (`look:left`); lip sync driven by speaking events or the voice waveform. — [Naninovel: characters](https://naninovel.com/guide/characters)
- TyranoScript: `[chara_new]` registers a character with a sprite file and display name; `[chara_show]` shows it; `[chara_mod]` swaps the sprite (for example an expression) with an optional crossfade time; `[position]` sets the message layer's geometry and margins; `[trans]` transitions a back page to the front with crossfade by default; `[showmenubutton]` shows the menu button. — [TyranoScript tag reference](https://tyranobuilder.com/tag/)
- Ren'Py transition durations: `dissolve` 0.5 s; `fade` 0.5 s out + 0.5 s in; `pixellate` 0.5 s each way; `move` and `moveinleft/right` 0.5 s; `zoomin/out` 0.5 s; `hpunch/vpunch` 0.25 s (screen shake); `blinds`/`squares` 1 s. `MoveTransition` interpolates images that change position; `ComposeTransition` combines a scene transition with sprite moves (docs call it fairly expensive). — [Ren'Py: transitions](https://www.renpy.org/doc/html/transitions.html)
- Expression set sizes (marketplace listings, not a standard): one pack has 30 characters with six shared expressions (neutral, smile, thoughtful, surprised, sad, angry); another uses 4 per outfit; a collection sells 33 expressions for one character; a developer says they read the whole script to decide how many expressions each character needs, and gave the narrator-viewpoint character more. — [Search results: Fab listing and itch.io posts](https://itch.io/blog/762711/how-i-created-thousands-of-facial-expressions); [Luna 33-expression pack](https://prometheus-pictures.itch.io/luna-emotional-sprite-collection-33-expressions-for-visual-novels-rpgs-romance); [Lemmasoft thread on portraying emotions](https://lemmasoft.renai.us/forums/viewtopic.php?p=324944)
- One commenter warns that if every expression is so obvious that it can only mean one thing, the sprites cannot convey new information. — [Lemmasoft thread on portraying emotions](https://lemmasoft.renai.us/forums/viewtopic.php?p=324944) (single forum voice)
- Side images (a small portrait inside the textbox area) are the default sprite-in-box device in Ren'Py; the default screen skips it on the phone variant because "there's no room". — [Ren'Py default screens source](https://raw.githubusercontent.com/renpy/renpy/master/gui/game/screens.rpy)
- Disco Elysium puts the current speaker's portrait beside the dialogue box, overlapping the scene slightly, and replaces it when someone new speaks. — [Critical Play case study (UAL student blog)](https://tommartin.myblog.arts.ac.uk/?p=168)

### Inferences
- For characters with emotion sprites in a web UI: model a character as `{base, expression group, outfit group}` rather than N flat images; six expressions (neutral, happy, sad, angry, surprised, thoughtful) is the baseline, extra ones only for recurring leads.
- Expression changes should be a quick crossfade of the face/sprite (about 0.2 to 0.5 s) and place changes a move transition; a hard cut for a background is rarely used (0.5 s dissolve is the engine default).
- Time-of-day background variants were not documented in any source I fetched; the conventional approach is a same-framed background image per time band, swapped with a dissolve (or a colour overlay); this is inference, not cited.
- Mapping to the project: the city map's "now/band" model already has three-hour bands; per-band backgrounds are the VN equivalent of "day/dusk/night" variants.

### Gaps
- No cited source for time-of-day background variants as a VN convention (searched implicitly via transitions and layering docs; nothing specific found).
- No source with typical sprite sizes relative to screen height (Naninovel: full-height texture equals the 1080 px reference height; no generic rule found).
- Outfit-variant conventions (how many outfits per character) not found beyond the Ren'Py example.

## 3. Choice menus: layout, timing, hover/focus, locked/hidden choices, consequence hints

### Takeaway
Choices are a vertical, centred list of full-width buttons over the paused scene; unavailable choices are hidden by default or shown disabled; already-chosen choices can be hidden or marked. Games with stat-gated choices (Disco Elysium) use colour and brackets to preview what a choice involves.

### Cited Findings
- Ren'Py default `choice` screen: a vertical box of text buttons, horizontally centred (`xalign 0.5`), vertically anchored at about 270 px on the 1080 px design height, with `gui.choice_spacing` between them. Default idle colour #888888, hover colour #0066cc. — [Ren'Py default screens source](https://raw.githubusercontent.com/renpy/renpy/master/gui/game/screens.rpy); [Ren'Py: GUI customization](https://www.renpy.org/doc/html/gui.html)
- Ren'Py: a choice can carry an `if` condition; if `config.menu_include_disabled` is true unavailable choices appear as disabled buttons, otherwise they are hidden; if no choice is available the menu is skipped. A `set` clause hides choices already taken (their captions are remembered). — [Ren'Py: menus](https://www.renpy.org/doc/html/menus.html)
- Ren'Py choice screen items expose `caption`, `action`, `chosen` (so the screen can style already-seen choices), `args`, `kwargs`. — [Ren'Py: special screens](https://www.renpy.org/doc/html/screen_special.html)
- Naninovel: `@choice` accepts a `lock:` condition (for example `lock:score<10`) which disables the button via its `Interactable` property; the default handler is a vertical ButtonList; ButtonArea ignores layout so choices can sit on an interactive map by `pos`; ChatReply shows reply choices inside the chat printer. — [Naninovel: choice handlers](https://naninovel.com/guide/choices)
- Disco Elysium: low-consequence choices plain orange; skill choices in square brackets with a colour per skill group; high-consequence dice choices white if repeatable and red if one-shot; chance-based choices show their success percentage; a roll plays a dice animation then a coloured splash; failure costs show in a bottom-left readout. — [Critical Play case study](https://tommartin.myblog.arts.ac.uk/?p=168); a second summary (yellow/orange/red difficulty tiers, failures not a dead end) in [Awkward Mixture blog](https://awkwardmixture.blogspot.com/2020/03/disco-elysium-skill-checks.html)
- Steins;Gate: the decision system is the phone trigger (answer or ignore calls and mail), not an on-screen menu; mobile ports tie the trigger to physical gestures (hold portrait to open, landscape to close). Critical reception is mixed (one review praised it, another found the system confusing). — [Wikipedia: Steins;Gate](https://www.Wikipedia.com/wiki/Steins;Gate); [App Store listing (promotional)](https://apps.apple.com/app/id906320410); [WeGotThisCovered review](https://wegotthiscovered.com/gaming/steins-gate/)
- Danganronpa: the interaction is gameplay layered on dialogue (Non-Stop Debate: yellow-marked weak points the player shoots with evidence; Mass Panic Debate and Debate Scrum overlap speakers). Fan sources only for UI details. — [Siliconera on V3 trials](https://www.siliconera.com/dangaronpa-v3-makes-class-trials-complex-frantic/); [Kotaku](https://kotaku.com/danganronpa-captures-the-feeling-of-real-life-arguments-1821589146)
- Naninovel has no documented timeout/hover behaviour on that page; Ren'Py's menu page does not document timed menus either (a `menu_timer` is only in a screen-level pattern I could not verify). — [Naninovel: choice handlers](https://naninovel.com/guide/choices); [Ren'Py: menus](https://www.renpy.org/doc/html/menus.html)

### Inferences
- A city map is a ButtonArea-style choice: places as positioned buttons over the scene; a place list as a ButtonList for phones and keyboard users.
- Locked choices should state why (Ren'Py/Naninovel only grey them out; Disco Elysium's explicit tags are the better model). A "chosen" marker (dim or tick) is cheap, since Ren'Py already exposes the flag.
- Colour-coding for consequence class (neutral, check, one-shot) needs a non-colour second cue (brackets, icon, word); Disco Elysium does use brackets as well as colour.

### Gaps
- Timed choices, hover and focus animations: no authoritative source found in the fetched docs.
- 13 Sentinels: no source analysing its interface was found (only a game-UI-database style screenshot reference via a Sketch blog), so no claims made.
- Fate/stay night and DDLC choice menus: no documented analysis found.

## 4. Quick menu, backlog/history, save/load, settings, without breaking immersion

### Takeaway
VN engines expose out-of-flow functions through a small, low-contrast quick menu at the bottom edge (Back, History, Skip, Auto, Save, Q.Save, Q.Load, Prefs), hidden on demand; a longer game menu (right-click or Escape) holds save, load, preferences. On touch devices the quick menu shrinks to a handful of larger buttons ending in a single "Menu".

### Cited Findings
- Ren'Py quick menu (default): bottom-centre, zorder 100, buttons Back (rollback), History, Skip, Auto, Save, Q.Save, Q.Load, Prefs; shown while `quick_menu` is True. The `touch` variant is a smaller set of larger buttons: Back, Skip, Auto, Menu (opens the game menu). The source comment says the reduction is made "because a mouse may not be present". — [Ren'Py default screens source](https://raw.githubusercontent.com/renpy/renpy/master/gui/game/screens.rpy)
- Ren'Py game menu: the save screen is the default and opens on right-click or Escape. The navigation column lists Return, Preferences, Save, Load, Main Menu, Help, Quit; comments say Help is not relevant on mobile and Quit is banned on iOS. The `small` variant gives a 340 px navigation column. — [Ren'Py: screens](https://www.renpy.org/doc/html/screens.html); [Ren'Py default screens source](https://raw.githubusercontent.com/renpy/renpy/master/gui/game/screens.rpy)
- Ren'Py save/load: 10 slots per page with page selector, each slot showing screenshot, time, name. Preferences cover display, transitions, text speed, skip behaviour, after-choices, auto-forward time, volume sliders. — [Ren'Py: special screens](https://www.renpy.org/doc/html/screen_special.html)
- Ren'Py history: stores each line shown (`config.history_length` must be set), entries keep speaker, text, voice and a rollback identifier so the player can jump back to that line via `RollbackToIdentifier()`. The default history screen starts scrolled to the bottom, entries show the name in the character's colour, tags are filtered, and the empty state has a message. The screen is not predicted (`predict False`) because it can be huge. — [Ren'Py: history](https://www.renpy.org/doc/html/history.html); [Ren'Py default screens source](https://raw.githubusercontent.com/renpy/renpy/master/gui/game/screens.rpy)
- Naninovel: backlog (key L or "LOG" button) re-reads text, reviews choices, replays voiced lines, and can roll back; a printer can be excluded from it. Autoplay via the "AUTO" panel button. — [Naninovel: text printers](https://naninovel.com/guide/text-printers)
- Design-blog view: ADV games keep small quick buttons along the bottom for save, load, skip, settings, ideally small and hideable; NVL games often omit on-screen buttons and rely on a pause menu or a few styled icons. — [Towards the End Sky](https://towardstheendsky.blogspot.com/2024/08/ui-design-anatomy-of-visual-novels.html)
- TyranoScript offers a single menu button (`[showmenubutton]`) as the entry to its menu; remaining behaviour not verified. — [TyranoScript tag reference](https://tyranobuilder.com/tag/)
- Ren'Py also has "notify" toasts (3.25 s) and a `confirm` screen (message, yes_action, no_action) for destructive actions. — [Ren'Py: special screens](https://www.renpy.org/doc/html/screen_special.html)

### Inferences
- Map to the project's shell: top bar / bottom tabs are the "quick menu"; More > Journal/City/Settings is the "game menu"; the messenger's history is already a backlog. A rollback-style "jump to this line" from the backlog corresponds to "open this chat message in context" from search.
- Cheap immersion tricks to borrow: quick menu at low opacity until hover or tap, one-tap hide, skip/auto indicators that appear only while active, save-slot style "last seen" snapshots.
- Sheet-based settings on phones match Ren'Py's `small`/`touch` variants, which swap in fewer, bigger controls and a single Menu door.

### Gaps
- Fate/stay night, Doki Doki Literature Club, Danganronpa, 13 Sentinels menu structures: not documented in any source found (DDLC is built on Ren'Py; no source confirmed which default screens it keeps).
- Game UI Database (gameuidatabase.com) returned 403 to the fetcher, so no screen-type captures were consulted.
- Naninovel UI guide page returned 404; pause/settings structure for Naninovel is not verified.

## 5. Layering popups, dialogs, menus and sheets over a persistent scene; one level deeper; Escape/back; phone adaptation

### Takeaway
The scene stays mounted on its own layer; menus are screens on higher z-orders, modal ones block the layer below, and each level closes with Return/Escape. On the web the native `<dialog>.showModal()` provides the top layer, `::backdrop` dim/blur, inert background and Escape-closes-one-level for free. On phones the engines swap to a smaller-variant screen set rather than scaling the desktop one.

### Cited Findings
- Ren'Py layers and stacking: screens live on layers with a `zorder` (higher = closer); several screens can be shown at once; showing a screen with the same `tag` replaces the old one; `modal` screens block interaction with whatever is below. `ShowMenu('save')` and `Return()` are the open/close actions of the out-of-game menus. Game menu opens on right-click or Escape. — [Ren'Py: screens](https://www.renpy.org/doc/html/screens.html)
- The default quick menu is `zorder 100` and sits above other screens. — [Ren'Py default screens source](https://raw.githubusercontent.com/renpy/renpy/master/gui/game/screens.rpy)
- Ren'Py ships layers `master` (backgrounds and sprites), `transient`, `screens`, `overlay`, so the scene is on a different layer from the UI. — [Ren'Py: displaying images](https://www.renpy.org/doc/html/displaying_images.html)
- Ren'Py screen variants: `small` (phone) swaps smaller textbox/nvl backgrounds, a 340 px navigation column, different scrollbar/slider art; `medium` changes the preferences box width; `touch` shrinks the quick menu; `renpy.variant()` lets script branch on it. — [Ren'Py default screens source](https://raw.githubusercontent.com/renpy/renpy/master/gui/game/screens.rpy); [Ren'Py: screen python](https://www.renpy.org/doc/html/screen_python.html)
- HTML `<dialog>`: `showModal()` makes everything else inert, exposes `aria-modal`, puts the dialog in the top layer, focuses the first focusable element (use `autofocus` on the main control); `::backdrop` can darken or blur the inert content; Escape closes only the last-opened modal dialog (fires `cancel` then `close`); `closedby` selects `none`, `closerequest` (Esc or mobile back gesture) or `any` (also click outside); `show()` gives a non-modal dialog that keeps the page interactive. A custom modal must apply `inert` itself. — [MDN: dialog element](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog)
- Disco Elysium composes dialogue as a tall panel on one side, portraits on the opposite diagonal, so the scene remains visible and the camera zooms to the action. — [Critical Play case study](https://tommartin.myblog.arts.ac.uk/?p=168)
- Portrait mobile VNs: one devlog says landscape-style layouts felt awkward on phones and built a portrait version; a Ren'Py Android thread says there is no room for side images; Ren'Py overrides some layout options on mobile. (Community devlogs; the primary devlog page was blocked, so the claim comes from a search summary.) — [Redseed Games devlog](https://redseedgames.itch.io/dusk-point-reloaded-mikos-journey/devlog/884815/an-attempt-on-portrait-visual-novels-for-android)
- Naninovel's Chat printer is a messenger-style view inside a VN; its ChatReply handler puts choices inside the chat. — [Naninovel: text printers](https://naninovel.com/guide/text-printers); [Naninovel: choice handlers](https://naninovel.com/guide/choices)

### Inferences
- Map: the persistent scene (city background + sprites) is a fixed layer; messenger, forum, map details are sheets or panels at z-order levels above it; each level one deeper (list, then thread, then dialog); Escape or the phone back gesture closes exactly one level, as `showModal()` does natively.
- Backdrop: dim (about 0.5 alpha, as in MDN's example) plus an optional blur keeps the scene readable as context; the scene should be paused or slowed, not unmounted, so sprites and time-of-day stay in place on return.
- On phones, replace side-by-side panels with a bottom sheet over the scene plus a short strip of the sprite visible above it; use `touch`-variant logic (fewer, larger controls, one "Menu" door).
- Phone targets: see section 6 numbers (24 px WCAG minimum; 44 px enhanced).

### Gaps
- No cited source for backdrop blur values or sheet height ratios on VN-style phone UIs.
- No verified detail about how Steins;Gate, Danganronpa, 13 Sentinels or Fate/stay night overlay menus on the scene.

## 6. Accessibility lessons: text size, contrast over art, reduced motion

### Takeaway
VN engines already expose text size, font and contrast overrides to the player; a web port should do the same and add `prefers-reduced-motion`. Text over art needs a backing panel (semi-transparent textbox) rather than relying on outline alone.

### Cited Findings
- Ren'Py ships a Shift+A accessibility menu (font override including a dyslexia-oriented option, high-contrast text, text size and line spacing overrides, self-voicing); developers can add an explicit button with `Preference("accessibility menu")`. (Community sources, not official docs, for the list of options.) — [Community devlog on Ren'Py accessibility](https://quandtuniverse.itch.io/beaconing/devlog/1028254/accessible-design-in-visual-novels-renpy-and-beyond); search summary of [itch.io posts](https://itch.io/devlog/415360/tips-on-making-your-vn-more-accessible.amp)
- Ren'Py self-voicing: `v` toggles; Shift+V screen-reader mode (works with NVDA, JAWS, VoiceOver, Orca); `alt`/`noalt` text tags, `config.auto_image_alt` voice images without alt text. — [Ren'Py: self-voicing](https://www.renpy.org/doc/html/self_voicing.html)
- Ren'Py `gui.system_font` is used for system text such as the accessibility menu; the dialogue default size is 33 on a 1080 px height (about 3% of height). — [Ren'Py: GUI customization](https://www.renpy.org/doc/html/gui.html)
- A semi-transparent textbox keeps text legible over art. — [Towards the End Sky](https://towardstheendsky.blogspot.com/2024/08/ui-design-anatomy-of-visual-novels.html)
- Disco Elysium accessibility review exists (Can I Play That) but I only saw its title; contents not verified. — [Can I Play That?](https://caniplaythat.com/2021/03/31/disco-elysium-the-final-cut-can-i-play-that-accessibility-review/)
- WCAG 2.2 SC 2.5.8 (AA): pointer targets at least 24 x 24 CSS px, or smaller if a 24 px circle around each does not overlap neighbours; enhanced criterion 2.5.5 uses 44 x 44 CSS px. — [W3C: Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
- `prefers-reduced-motion: reduce` indicates the user wants less non-essential motion; large scaling or panning can trigger vestibular discomfort; replace big movement with fades or colour changes, or remove it. Baseline widely available since January 2020. — [MDN: prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion)
- Ren'Py `preferences.transitions` of 0 disables all transitions (a built-in "reduce" switch); screen shake (`hpunch`/`vpunch` 0.25 s) is a transition. — [Ren'Py: preferences](https://www.renpy.org/doc/html/preferences.html); [Ren'Py: transitions](https://www.renpy.org/doc/html/transitions.html)

### Inferences
- Concrete rules for the project: scalable text (a user multiplier on the 14 px base), a font override option, a textbox/panel opacity slider, text-colour chosen against the panel not the art, and a "no scene motion" switch that honours `prefers-reduced-motion` (dissolves become fades or cuts, no camera drift, no shake).
- Status that relies on colour (character mood flowers, locked choices) needs a second cue (label, icon), matching the project's own "colour, centre mark and a word together" rule.
- Keep touch targets at 44 px (project rule) because WCAG's 24 px is only the minimum.

### Gaps
- No official Ren'Py doc page for the Shift+A menu was found; option list rests on community posts.
- No numeric contrast ratio figures for text over art were found in VN-specific sources (WCAG 1.4.3 ratios were not fetched in this pass).
- No evidence on how DDLC, Danganronpa or 13 Sentinels handle accessibility.
