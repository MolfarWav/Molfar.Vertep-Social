# Map-based location selection, district hubs, time and schedule UI in life-sim and visual-novel games

Scope: how games let the player pick where to go on an illustrated map and how they show time, schedule and who is where; plus web techniques for hotspots on one large illustrated image. Target use: a city map of districts (icon with a small picture, click opens the district, no walking) over a hand-drawn isometric illustration.

Research caveats (read first): the tools available returned few primary UI teardowns. Several sites (Siliconera, Medium, Stardew wiki, Atelier fandom) refused fetches (403/402). Many game claims below come from wiki or Let's Play pages and from search-result summaries, and are marked "secondary". No source gave pixel measurements of any commercial game's map UI. Nothing was found on Dream Daddy, Nikki, Tokyo Xanadu or Game UI Database specifics (see Gaps).

---

## 1. How do games present map-based location selection (district hubs, markers, travel cost, presence)?

### Takeaway
Across the games checked, destinations are picked from a map (or a menu list) and the unit of cost is time: moving or acting advances a clock or calendar slot. Typical patterns are a segmented city map with one spot per segment (Tokimeki Memorial), a free-roam block where every location lists the time windows it is open and which characters appear (Sakura Wars 3), and a world map of previously discovered places (Atelier). Presence of characters is shown either by marker/portrait on the location or by a schedule table; the best-documented example is Sakura Wars 3's per-location time bars with colored squares per character.

### Cited Findings
- **Tokimeki Memorial (Konami, 1994).** After the player picks a day, the game shows a map of the city divided into segments, each tied to a meeting spot: parks to the west, shopping/entertainment near the station, and out-of-town spots (beach, mountains, zoo, amusement park, stadium) toward the corners. On the date day the game reminds the player who is scheduled. Choosing the same segment three times in a row triggers a different mini-game (a repeat-visit consequence). Source is a Let's Play archive (anecdotal, but it describes screens directly) — [LP Archive, Tokimeki Memorial series, update 34](https://lparchive.org/Tokimeki-Memorial-Series/Update 34)
- **Tokimeki Memorial series (schedule + places).** Gameplay centres on scheduling, dating and stat building; a Tokimemo 3 review says the player fills a weekly planner and chooses among events and locations, and that being at the designated meeting place at the right time can trigger special events — [Retro Replay, Tokimeki Memorial 3](https://retro-replay.com/db/playstation-2/tokimeki-memorial-3-yakusoku-no-ano-basho-de) (secondary, from search summary); see also [Wikipedia: Tokimeki Memorial](https://en.wikipedia.org/wiki/Tokimeki_Memorial)
- **Sakura Wars 3 (Sega, 2001), free-time chart (fan reference).** Each free-time segment is one hour split into twelve five-minute turns. Locations are rows, grouped as city locations and theater base locations. Each scene has a bar for the time span it is open (most open in the first or last half hour). The player can move to any open location each turn, not just nearby ones, so there is no walking cost. Colored squares show which characters appear in each scene, and a red dot marks scenes that can change a character's mood. This is the closest documented match to "district list, who is where, no walking" — [Dampfkraft, Sakura Wars 3 scene charts](https://www.dampfkraft.com/games/sakura-wars-3-scene-charts.html)
- **Project Sakura Wars (Sega, 2019).** Free-roam map where event spots show as green exclamation marks; some events are timed with a gauge; a time-limited dialogue choice system (LIPS) returns, where silence counts as an answer — [Gematsu summary via search](https://gematsu.com/2019/06/project-sakura-wars-first-gameplay-sumire-kaoru-komachi-reiji-and-more-detailed) (page itself returned 403; claims from search-result summary, secondary)
- **Persona 4 Golden (Atlus, 2008/2012).** Locations reached by walking and interacting with doors, stairs, the bus stop; no map screen described on the source page. Day is split into slots (school days: early morning/morning, lunch, afternoon, after school, evening; days off: afternoon and evening). Doing activities spends a slot (friends, club, part-time job, fishing, scooter ride, etc.). Some destinations unlock later (Okina City after three scooter rides; a beach after long rides plus a Courage stat). Going straight to the home switches afternoon to evening — [HXChector Persona 4 Golden walkthrough, passing time](https://www.hxchector.com/persona-4-golden-walkthrough/passing-time-and-locations)
- **Persona 4 Golden NPC presence by day.** Characters are found at specific places on specific days (e.g. one on weekdays in the classroom, at the flood plain on days off; another only on Sundays/holidays on the riverbank; a vendor on fixed weekdays after job unlock) — [Search summary of Persona 4 wiki / guides](https://persona4.fandom.com/wiki/Inaba) (secondary; exact schedule not verified against the game).
- **Persona 3 Reload (Atlus, 2024).** Story-critical tasks are listed under the date / time-of-day / moon display; the map is larger with markers on story locations; fast travel can be launched from the map for locations in the highlighted area; the calendar shows which part-time jobs are open that day — [Search summary (Game8, Kotaku, PC Gamer coverage)](https://game8.co/games/Persona-3-Reload/archives/435519) (secondary, not verified on the pages directly).
- **Persona 5 (Atlus, 2016).** Wikipedia confirms a day/night cycle and weather, and outside school the player takes jobs, leisure and crafting; the page excerpt read did not explain how city destinations are picked — [Wikipedia: Persona 5](https://en.wikipedia.org/wiki/Persona_5)
- **Atelier series.** Manuals confirm a world map for moving to areas already explored, with fast travel via placed stones/points and time advancing when moving between areas; the Ryza/Sophie 2 manual page does not give travel durations — [Koei Tecmo manual, Atelier Sophie 2, exploration basics](https://koeitecmoamerica.com/manual/sophie2/en/4100.html). A guide says Atelier Sophie measures travel in hours (it has both time of day and a calendar), has red spots for random encounters on paths, and a fatigue meter — [Moegamer, Atelier Sophie](https://moegamer.net/2021/06/12/atelier-sophie-the-alchemist-of-the-mysterious-book-alchemist-on-the-road/) (secondary, from search summary). Another search summary says older Atelier (Marie) quests fail if a deadline is missed by 10 days — [Atelier wiki via search](https://atelier.fandom.com/wiki/World_map) (page returned 402; not verified).
- **Metaphor: ReFantazio (Atlus, 2024).** Calendar-based like Persona; the calendar determines when characters and events are available; moving between locations uses up time; some story events carry deadlines with game over if missed; day/night and weather affect behaviour — [Wikipedia: Metaphor: ReFantazio](https://en.wikipedia.org/wiki/Metaphor:_ReFantazio)
- **Hades (Supergiant, 2020) hub.** The House is a single hub that grows as the player collects resources and advances character plots, and new characters arrive; a yellow exclamation mark over an NPC signals an available interaction (fan analysis, single source) — [Prima Games, House of Hades](https://primagames.com/gaming/hades-guide-house-of-hades-house-contractor-upgrades/2); [Medium, Hades responsive underworld](https://medium.com/@Nat.Rowley/how-hades-creates-a-responsive-underworld-915715a7c2a) (403, only via search snippet)
- **Disco Elysium (ZA/UM, 2019).** The map is an illustrated item from the journal (needs to be bought first); fast travel is between three points and works only when standing at one of them; one guide says fast travel does not advance time; guides disagree on point names — [Gamepressure, fast travel](https://gamepressure.com/disco-elysium/how-to-use-fast-travel/z0114df); [Gfinity](https://www.gfinityesports.com/disco-elysium/disco-elysium-how-to-fast-travel/) (secondary). One guide calls the "stand at a point first" rule confusing/poorly explained — same sources.
- **Princess Maker 2 (Gainax, 1993).** The main interface puts the daughter's portrait at the centre, commands and messages at the side, and a large window of the surrounding city; time is a month split into three periods, each assigned training, a part-time job, adventure or free time — [Wikipedia: Princess Maker 2](https://en.wikipedia.org/wiki/Princess_Maker_2). Another source: three tasks assigned per month; rest is needed to avoid illness — [CRPG Addict, Princess Maker 2](https://crpgaddict.blogspot.com/2024/05/game-514-princess-maker-2-1993.html) (secondary, from search summary).
- **Persona series UI design intent (CEDEC 2017 summary).** Atlus aimed for UI that conveys information and also identity; limited accent colours to keep the signature red; central lines draw the eye; information sits on the same side as the mostly white colour — [Siliconera / GamesRadar summaries via search](https://www.siliconera.com/atlus-reveals-design-secrets-behind-persona-5s-distinctive-ui/) (page 403; claim from search summary, secondary). Contrasting view: a critic argues the heavily stylised UI can be hard to parse and Persona 5 Tactica's more conventional UI is more accessible — [Inverse](https://inverse.com/gaming/persona-5-tactica-user-interface) (secondary). Director Hashino noted Atlus UI is "actually really annoying" to design, meaning it is labour-heavy — [PC Gamer](https://www.pcgamer.com/games/rpg/persona-series-director-says-atluss-flashy-menus-are-actually-really-annoying-to-design) (headline only).

### Inferences
- The most reusable pattern for a no-walking district map is Sakura Wars 3's: any open location is reachable in one action, and each location carries its own open time window and character presence. A district icon can therefore carry a small time/presence indicator instead of a travel-time label.
- Tokimeki's "reminder who is scheduled" and Persona's "task list under the date" suggest keeping a short "today" strip visible on the hub rather than only inside district panels.
- Hades' exclamation mark and Sakura Wars' green exclamation/red dot are one-glyph "something new / consequential here" markers; one glyph per marker avoids clutter on art.
- Locked-district presentation in the sources is by gating (stat, story, ride count) rather than shown greyed; none of the fetched pages documents the visual treatment of locked icons.

### Gaps
- No source found describing the visual treatment of hover / selected / locked / closed states on a map marker for any named game (Persona 5 city map, Atelier, Stardew, Animal Crossing).
- No verified source on the Persona 5 Royal Tokyo destination screen, Persona 3/4 map selection screens, Tokyo Xanadu hub, Kamidori Alchemy Meister's map/time costs (search found only generic Atelier manuals), Dream Daddy, Nikki, or Stardew/Animal Crossing maps. These were searched or attempted but not substantiated.
- No source on how any game shows travel-time cost on the map before confirmation (only that time is consumed).
- Game UI Database / Interface In Game were not reached.

---

## 2. How do games show time, calendar, schedule, weather, day/night tinting and events?

### Takeaway
Two clocks dominate: calendar-slot (Persona, Metaphor, Princess Maker, Tokimeki: a discrete number of slots per day/month, actions fill slots) and continuous/real-time (Animal Crossing real time, Sakura Wars 3 five-minute turns inside an hour). Calendar-slot suits an app with discrete district visits; real-time suits "someone is here now". Day/night and weather change behaviour as well as look in the sources found.

### Cited Findings
- **Slots per day.** Persona 4 Golden uses a small number of named slots per day with different free periods on school days and days off — [HXChector](https://www.hxchector.com/persona-4-golden-walkthrough/passing-time-and-locations). Princess Maker 2 uses three periods per month — [Wikipedia: Princess Maker 2](https://en.wikipedia.org/wiki/Princess_Maker_2). Sakura Wars 3 uses twelve five-minute turns per hour-long free segment — [Dampfkraft](https://www.dampfkraft.com/games/sakura-wars-3-scene-charts.html).
- **Calendar defines availability.** In Metaphor: ReFantazio the calendar determines when characters and events are available, deadlines can end the run, and travel uses time — [Wikipedia: Metaphor: ReFantazio](https://en.wikipedia.org/wiki/Metaphor:_ReFantazio). Persona 4 Golden: certain activities are limited by time of day, day of week and weather — [Persona 4 (Wikipedia)](https://en.wikipedia.org/wiki/Persona_4) (via search summary).
- **Persona's calendar is iconic enough that dropping it was a fight.** The PC Gamer headline (26 Dec 2025) says the Persona 5: The Phantom X team had a hard time doing away with the series' calendar system and that convincing the team was difficult; the article body was not retrievable — [PC Gamer](https://www.pcgamer.com/games/rpg/persona-5-the-phantom-x-had-a-hard-time-doing-away-with-the-series-iconic-calendar-system-it-was-very-difficult-to-convince-the-team) (headline only; content unverified).
- **Real-time clock.** Animal Crossing: New Horizons follows the console's real clock, so game hours equal real hours; sources disagree on day reset (5 AM per Twinfinite, ~6-7 AM guessed by Shacknews); fish/bugs and events depend on the clock; the 2.0 Night Owl ordinance changed villager sleep (a 2-6 AM normal window per one source) — [Twinfinite](https://twinfinite.net/guides/animal-crossing-new-horizons-day-reset-time/); [Shacknews](https://shacknews.com/article/117080/how-does-time-work-in-animal-crossing-new-horizons); [Sportskeeda](https://www.sportskeeda.com/esports/how-time-work-animal-crossing-new-horizons) (secondary; conflicting).
- **Stardew Valley (2016).** The on-screen display in the upper right shows day, season, time, weather and gold, with gold directly under the clock; gold from shipping arrives only after sleeping, with an end-of-day summary screen — [Stardew Valley Wiki, Category: Clock images](https://stardewvalleywiki.com/Category:Clock_images); [Stardew Valley Wiki, Gold](https://stardewvalleywiki.com/Gold) (search snippets; pages returned 403 on direct fetch). Mods add next-day weather icons (UI Info Suite 2), which signals players want forecast info the base HUD lacks — [UIInfoSuite2](https://github.com/tqdv/UIInfoSuite2).
- **Time-limited choices.** Sakura Wars' LIPS makes silence a valid answer, i.e., a timer expiring is a content branch, not a failure — [Gematsu via search summary](https://gematsu.com/2019/06/project-sakura-wars-first-gameplay-sumire-kaoru-komachi-reiji-and-more-detailed) (secondary).
- **Quiet days.** In Persona 4 Golden some actions do not consume time (bathroom, harvest/plant) while sleeping advances to the next day; days off have fewer slots — [HXChector](https://www.hxchector.com/persona-4-golden-walkthrough/passing-time-and-locations). Princess Maker requires rest to prevent illness — [CRPG Addict](https://crpgaddict.blogspot.com/2024/05/game-514-princess-maker-2-1993.html).

### Inferences
- For a messenger/forum app where characters act on their own (not turn-based), a real-time-feeling clock (Animal Crossing model) with coarse time-of-day bands (morning/day/evening/night) maps better than Persona's player-spent slots. The Social-City concept already writes presence once per 3-hour band (per AGENTS.md), which equals a band UI: 8 bands a day.
- Day/night tinting: the sources show time-of-day changing behaviour, but none documents tinting a single illustration (no source found). Applying a CSS overlay/filter per band is an inference, not a documented game pattern.
- A quiet day (nobody about) can be handled as in Persona, where days off simply have fewer slots and some actions cost nothing; an empty district can show a calm "empty" state instead of hiding.

### Gaps
- No source on the visual design of calendar widgets (Persona 5 calendar art, Tokimeki date display) beyond that they exist.
- No source on how world/global events, alarms or news appear on a hub screen.
- No source documenting day/night tint on a static illustrated map (e.g. Stardew/Animal Crossing sky shading was not substantiated).
- Weather as UI: only Stardew's HUD icon and Persona's weather-gated activities, thinly sourced.

---

## 3. Money, skills and work displays that stay unobtrusive on a hub (HUD chips)

### Takeaway
The documented pattern is a compact corner cluster: Stardew puts day, season, time, weather and gold in one top-right block, gold directly under the clock; Persona 3 Reload keeps date, time of day and moon in one display with active tasks beneath. Stats live elsewhere (menus), not on the map.

### Cited Findings
- Stardew's top-right block groups day, season, time, weather and gold — [Stardew Valley Wiki, Category: Clock images](https://stardewvalleywiki.com/Category:Clock_images); gold counter below the clock — [Stardew Valley Wiki, Gold](https://stardewvalleywiki.com/Gold).
- Persona 3 Reload: tasks listed under the date/time-of-day/moon display, functionally like Persona 5's HUD — [Game8 via search summary](https://game8.co/games/Persona-3-Reload/archives/435519) (secondary).
- Princess Maker 2 shows age and astrological sign on the main interface; stats are on separate screens — [Wikipedia: Princess Maker 2](https://en.wikipedia.org/wiki/Princess_Maker_2).
- Hades: a clear HUD shows health, boons, resources during runs; a fan analysis praises themed menus (single, non-official source) — [Prima Games](https://primagames.com/gaming/hades-guide-house-of-hades-house-contractor-upgrades/2).
- Atlus argues UI must carry identity while staying readable; the series keeps a small accent palette — [Siliconera via search](https://www.siliconera.com/atlus-reveals-design-secrets-behind-persona-5s-distinctive-ui/) (secondary).

### Inferences
- Money, skill and work chips fit as one cluster in a corner of the hub, with gold/time adjacent, matching Stardew; stat detail belongs in a drawer, not on the illustration.
- Money that updates only at a summary moment (Stardew's sleep summary) is a precedent for not animating counters constantly.

### Gaps
- No pixel/size data or developer commentary on HUD chip design for any game.
- No source on work/skill chips specifically on a map hub.

---

## 4. Layering: map stays visible while district panel, place card or action list opens (side panel, bottom sheet, dialog); mobile adaptation

### Takeaway
I found no game-UI source that documents the panel-over-map layering choice in a quantifiable way. Accessibility standards, however, give firm rules for mobile: 24 CSS px minimum targets (AA), 44 CSS px enhanced (AAA), single-pointer alternatives to pinch zoom, and non-drag alternatives to panning.

### Cited Findings
- **WCAG 2.2 SC 2.5.8 Target Size (Minimum), AA.** Pointer targets at least 24 by 24 CSS px, unless: spacing (a 24 px circle centred on the undersized target must not touch another target's circle), an equivalent control that meets the size exists on the same page, inline in text, user-agent controlled, or essential. W3C also suggests aiming for the larger 2.5.5 size for important controls — [W3C Understanding 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
- **WCAG SC 2.5.5 Target Size (Enhanced), AAA.** 44 by 44 CSS px, with equivalent, inline, user-agent and essential exceptions — [W3C Understanding 2.5.5](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html)
- **WCAG SC 2.5.1 Pointer Gestures.** A map that needs pinch/spread must also work with a single pointer; plus/minus buttons satisfy this. Unrestricted dragging (panning) is covered by 2.5.7 Dragging Movements, which requires a non-dragging alternative — [W3C Understanding 2.5.1](https://www.w3.org/WAI/WCAG22/Understanding/pointer-gestures.html)
- **Apple HIG 44 pt.** Not verified: the Apple page returned no body text, so the 44 pt figure is not cited from Apple. It is only consistent with WCAG's 44 CSS px enhanced target.
- Game-side precedent for map staying while info shows: Persona 3 Reload shows tasks and moon/time info alongside the map, and a button prompt shows information on the current location or places that can be visited — [Game8 via search summary](https://game8.co/games/Persona-3-Reload/archives/435519) (secondary).
- Princess Maker 2's main screen keeps the city window large while commands and messages sit to the side — [Wikipedia: Princess Maker 2](https://en.wikipedia.org/wiki/Princess_Maker_2).

### Inferences
- Side-by-side (map + panel) on desktop and a bottom sheet on phone follows the Princess Maker "city window + side commands" layout in spirit and the AGENTS.md rule of 44 px phone targets.
- Because pinch/pan are only needed if the map exceeds the viewport, a fit-to-screen map with district icons as buttons avoids the gesture requirements entirely; if zoom is offered, add +/- buttons (2.5.1) and a non-drag pan (2.5.7).
- A list fallback (districts as a plain list beside or under the map) satisfies the "equivalent control" exception, helps screen readers and keyboard users, and gives every district a 44 px row.

### Gaps
- No documented game example found of a district panel opening over a map with hover/selected state specs.
- No source on mobile pinch/zoom behaviour in specific games.
- Apple HIG wording unverified (page not retrievable by the fetch tool).

---

## 5. Single large illustrated map with overlaid hotspots in web UI: image map vs SVG overlay vs CSS markers; scaling; object-fit cover; hit area; keyboard focus

### Takeaway
Classic `<map>/<area>` uses fixed pixel coordinates and drifts when the image scales; an SVG overlay with a viewBox equal to the image's pixel size scales with the image. For icon markers with pictures, absolutely positioned HTML buttons placed by percentage inside a wrapper with the same aspect ratio as the image are the simplest accessible option. `object-fit: cover` crops the image, so percentage positions measured on the whole image no longer line up.

### Cited Findings
- **Image-map drift.** Image-map coordinates are fixed pixel values, so hotspots drift out of registration when the image is resized — [Demosthenes, Create a responsive imagemap with SVG](https://demosthenes.info/blog/760/Create-A-Responsive-Imagemap-With-SVG); [Creative Bloq, responsive SVG image maps](https://creativebloq.com/netmag/create-responsive-svg-image-maps-51411831)
- **SVG overlay.** An SVG with a viewBox placed over the image in a relatively positioned wrapper shares one coordinate system and scales with the page; `preserveAspectRatio` controls how the viewBox fits, and a `meet` value is the usual fix for extra blank space — [DEV Community, responsive SVG image overlays](https://dev.to/damjess/responsive-svg-image-overlays-4bni). A forum report says fixing explicit width/height on the SVG can misalign hotspots — [PHPFreaks thread](https://forums.phpfreaks.com/topic/317134-image-hotspots-not-responsive-to-stay-in-same-position). Sources disagree on whether CSS can resize inline SVG; test in target browsers — [WHATWG list, responsive image maps](https://lists.w3.org/Archives/Public/public-whatwg-archive/2015Mar/0105.html) (secondary).
- **`<map>` element basics.** `<area>` shapes such as poly and circle with coords; each area needs `alt`; the `<map>` element has no ARIA role; the MDN page says nothing about keyboard behaviour or responsiveness — [MDN, `<map>`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/map)
- **object-fit / object-position.** `object-position` defaults to 50% 50%, so the crop is centred unless set; one article pairs `object-fit: cover` with focus-point variables to keep a subject in view — [MDN, object-fit](https://developer.mozilla.org/en/docs/Web/CSS/object-fit); [Johannes Odland, cropping with a focal point](https://johannesodland.github.io/2023/02/26/cropping-images-with-css-while-keeping-a-focal-point-in-the-center.html) (page text not fully read).
- Targets: see section 4 (24 px AA, 44 px AAA) — [W3C 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html).

### Inferences (derived reasoning, not directly cited; check before relying)
- For `object-fit: cover`, marker position = (px × W × s + offset_x, py × H × s + offset_y), with s = max(boxW/W, boxH/H) and offset = (box − W·s) × object-position fraction. This is arithmetic from the CSS definition, not from a cited source; it is also what a search summary suggested. The simpler route is to avoid cover: keep the wrapper at the image's aspect ratio (`aspect-ratio` or padding) and place markers by percentage, accepting letterboxing or a scroll/pan on narrow screens.
- On narrow phones a wide illustration is either letterboxed (icons shrink; can drop under 44 px) or cropped (icons can be cut off). A design that keeps marker size fixed in CSS px (not scaling with the image) while their positions scale avoids shrinking targets. A list view is the safe fallback for markers that fall outside the crop.
- Keyboard focus order: real `<button>` or `<a>` elements get tab order from DOM order, so order the DOM by district (e.g. reading order or logical grouping), not by pixel position; an SVG overlay can do the same with focusable elements but needs `role` and a label. (General web practice; not verified here against a cited source.)
- An unlabelled picture marker needs a visible or accessible name (district name) — consistent with MDN's use of `alt` on areas.

### Gaps
- No authoritative (web.dev/MDN) page on responsive hotspots was reached; the sources are tutorials and forums.
- Focus-order and screen-reader behaviour of SVG overlays vs HTML buttons not verified in any cited source.
- Pinch/zoom libraries for web maps were not researched.
