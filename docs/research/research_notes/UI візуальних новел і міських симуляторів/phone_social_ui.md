# Phone, messenger, forum and relationship UI in narrative and social-sim games

Scope note for the report writer. About 40 tool calls were made. Most sources were blocked (Fandom, Game UI Database, Siliconera, Stardew wiki, Fandom Mystic Messenger wiki returned 402/403) or thin. Many named games (Infinity Nikki, Free Life, Florence, Gone Home, Princess Maker, Disco Elysium, Watch Dogs profiler panel, Date Everything!, Dream Daddy's Dadbook) produced no usable UI source. Those are listed under Gaps rather than filled from memory. Every claim in "Cited Findings" was read in a fetched page or a search-result summary; where it came only from a search summary and not a fetched page, it is marked "(search summary only)".

## 1. Messenger UI in games: layout, typing, read states, choices, hand-over to a scene

### Takeaway
Game messengers are mostly scripted chat logs with a few pre-written reply options, paced by simulated typing time and real or fake delays. The best-documented patterns are: reply options limited to 2-3 (Mr. Robot, Cyberpunk), characters talking over the player's decision time (Mr. Robot), real-time delivery via notifications (Lifeline, Mystic Messenger) and a per-character avatar-plus-name-plus-text row layout (Mystic Messenger clone docs). Direct evidence on "read states" and on chat-to-face-to-face hand-over is weak.

### Cited Findings
- Mystic Messenger (2016) plays in real time. The player gets text messages and joins a group chat in a dedicated messenger. A route lasts 11 days. Choices in chat can raise "hearts", and hearts plus chatroom participation decide whether the story continues or ends badly. — [Wikipedia: Mystic Messenger](https://en.wikipedia.org/wiki/Mystic_Messenger)
- Mystic Messenger chat rooms open at set real-world times, including 1:00, 3:00 and 5:00 AM. A missed room can be opened afterwards only by paying (hourglasses). Characters have distinct speech patterns, texting habits and sometimes their own fonts. The game also fakes phone calls and uses push notifications. This is a retrospective opinion piece, not a design analysis. — [Gfinity Esports](https://www.gfinityesports.com/article/ten-years-later-no-otome-has-ever-matched-mystic-messengers-unhinged-immersion)
- A fan engine that imitates the Mystic Messenger messenger (the Mysterious Messenger docs, not the official game) models a chat as a list of entries, each with a sender (name, profile picture, heart icon colour, speech-bubble colours) and text. Display is a scrollable viewport that starts at the bottom, with each message as a horizontal box: avatar on one side, a vertical box of name and text beside it. The typing delay is the character count divided by 6 words, divided by 100 wpm, in seconds. The full version uses a logarithmic curve so short messages take relatively longer. The docs suggest a "typing" indicator or reading time as add-ons. Auto-scroll to the bottom forces the view even if the player reads older messages, which the docs flag as a pitfall. — [Mysterious Messenger docs](https://mysterious-messenger.readthedocs.io/en/latest/how-does-it-work.html). This is a fan reconstruction and may differ from the original.
- Same fan docs: at most 5 choice options fit on screen at once, and the chosen branch is the only text the player sees afterwards. A heart is +1 affection with that character and a broken heart is -1. Guests are invited after a chat topic is introduced and answer by email. After a good chat a character may text or call. — search summary only: [Mysterious Messenger docs, chatrooms](https://mysterious-messenger.readthedocs.io/en/latest/chatrooms.html), [Useful Chatroom Functions](https://mysterious-messenger.readthedocs.io/en/v2.2.1-docs/Useful-Chatroom-Functions.html)
- Mr. Robot: 1.51exfiltrati0n (2017) texting design, from the developers' deep dive: characters keep talking ("idles") while the player chooses; if the player is silent, characters escalate with more urgent texts after waiting politely for minutes. Real texting is uneven, so pacing includes silences, topic jumps and hours-long gaps. The team advises shortening gaps in long sections even though that is less realistic. Several threads run in parallel and info from one can be used in another. Choices are limited to two or three. Choices are stored apart from scripted dialogue and override it, and callbacks to earlier choices make characters look attentive. Spam, wrong numbers and dead-end group threads make the phone feel lived-in. Players should recognise the sender by cadence alone, with subtle specificity, not catchphrases. — [Game Developer deep dive](https://gamedeveloper.com/design/game-design-deep-dive-realistic-chat-in-i-mr-robot-1-51exfiltrati0n-i-)
- Lifeline (3 Minutes Games, 2015): the story runs in real time, new messages arrive as notifications through the day, the player can catch up later, and replies can be sent from an Apple Watch or the iPhone lock screen. One reviewer called the choices a flow chart with obvious decision points. Another reported missing notifications on an older iPhone. — search summary only: [App Store listing and reviews](https://apps.apple.com/gb/app/lifeline/id982354972)
- Persona 5 (2016) group chat: protagonists "jabber in a chatroom during class" and use a phone app to enter the Metaverse. Hashino's thinking about Twitter/Facebook and near-universal phones is said to have shaped this. The source is one article snippet and gives no chat layout. — search summary only: [Persona 5 UI search result](https://counterthreats.netlify.app/8myboa2), unverified for layout.
- Cyberpunk 2077 (2020) texting was inspired by Persona 5 according to former quest director Pawel Sasko, who said so on X (as reported by Gameblog; I could not open X directly). Messages follow up quests, let romance partners speak openly and show results of V's choices at low production cost. Replyable messages carry a marker and replies are pre-set options. The phone is reached from the HUD's bottom-left or from the main menu (Messages). — [Gameblog.fr](https://www.gameblog.fr/jeu-video/ed/news/cyberpunk-2077-inspiration-persona-5-temoignage-727799) for the attribution; usage details are a search summary only: [PC Gamer](https://pcgamer.com/seriously-cyberpunk-2077-stop-it-with-all-the-phone-calls-and-texts)
- Cyberpunk 2077 criticism: calls and texts arrive too often; an auto-answered call can lock the player out of a face-to-face conversation in progress (search summary only, [PC Gamer](https://pcgamer.com/seriously-cyberpunk-2077-stop-it-with-all-the-phone-calls-and-texts)). The Interface In Game critique treats the phone as a low-prominence function and separately complains that shards look the same whether they hold a book excerpt or a private conversation. It praises Deus Ex: Mankind Divided for separating personal talk (emails) from public news (websites). — [Interface In Game](https://interfaceingame.com/articles/cyberpunk-2077-ux-ui-critique)
- Love and Deepspace (2024): a Phone feature "Rewind" lets players change replies in Messages and Moments without limit (v3.0 notes); players say calls and texts add immersion. — search summary only: [App Store listing](https://apps.apple.com/us/app/love-and-deepspace/id6443467666)
- Persona 3 Reload (2024): characters text on free days to propose hanging out. Texts are rarer in the evening, since few links can be pursued then, but special events can still trigger them. The advice is to check messages first thing. — [Kotaku](https://kotaku.com/persona-3-reload-tips-social-links-theurgy-builds-stats-1851216475/3)
- Persona 5 Royal (2019): some Confidants have follow-up phone conversations, exclusive to Royal, shown as dialogue choices. A text from Ryuji at rank 7 appears only on certain days, so the guide says to accept it immediately. — [Digital Trends](https://www.digitaltrends.com/gaming/persona-5-romance-confidants-guide-tips/)
- Hatoful Boyfriend (2011/2014): a classic text VN where a click advances the text or picks a choice, and an arrow at upper right skips already-seen text. Saving at any point is allowed. — [Wikipedia: Hatoful Boyfriend](https://en.wikipedia.org/wiki/Hatoful_Boyfriend)

### Inferences
- The shared pattern is a row log (avatar, name, text) with 2-3 canned replies. This matches the "rows and logs, not bubbles" direction of the Social app. Mystic Messenger's clone docs show name and avatar per row, so per-author colour or font is the main identity cue, not bubble shape.
- Typing delay as a function of message length (log curve) is a cheap way to make autonomous character messages feel alive. Social's characters write on their own, so a "typing" state before delivery needs no model change.
- Escalating follow-ups on player silence (Mr. Robot) and a visible "missed" log (Mystic Messenger, Lifeline) are the documented ways to make a real-time chat meaningful. A caution from Cyberpunk: too many interruptions backfire, so cap the number of unsolicited messages per day.
- Separate containers for private talk and public news (Deus Ex via Interface In Game) support keeping messenger and forum as different tabs with different visual treatments.
- Rewind (Love and Deepspace) suggests a low-cost "retry reply" affordance for choices.

### Gaps
- Typing indicators and read receipts as actually drawn in Mystic Messenger, Lifeline and Persona 5: no source found. The fan docs only suggest a typing indicator as an add-on.
- Persona 5's group chat layout (bubbles vs rows, stamps) and Persona 3 Reload/Persona 4 Golden phone screens: no design source found.
- Date Everything! (2025), Free Life, Infinity Nikki, Florence, Gone Home-style texting, Pokemon phone UI: no usable source. Date Everything! results were generic dating-app mockups.
- How a chat hands over to a face-to-face scene inside the same game (for example Mystic Messenger to a VN scene): no source found.
- Official Mystic Messenger wiki pages (Fandom) were blocked (HTTP 402), so exact timings and the in-room layout were not verified.

## 2. Forum and social feed in games: many authors, threads, notices

### Takeaway
Documented examples are few. Hypnospace Outlaw (2019) presents a whole network as a fake desktop OS with a browser, authored pages of three types, and a tag/search system. Persona 5's Phan-Site is a message board in the story. The general lesson found is that heavy stylistic consistency (a "design bible") and visibly different author voices make a feed feel alive.

### Cited Findings
- Hypnospace Outlaw uses a Windows 9x-style desktop and a fictional browser, Hypnospace Explorer. The player is a volunteer moderator ("Enforcer") who investigates pages and reports forbidden content (illegal content, copyright, viruses, cyberbullying). Reporting earns HypnoCoin for programs, pets and themes. Reporting has consequences for the story. The network is divided into Zones by audience. — [Wikipedia: Hypnospace Outlaw](https://en.wikipedia.org/wiki/Hypnospace_Outlaw)
- Hypnospace page types per Siliconera's developer interview: official bot-run pages announcing ordinance changes, brand parodies, and citizen pages that mix instant-messenger profiles with Geocities-style pages. Tags and search are central; some pages are reachable only via a "Super Search" or game files (TV Tropes, user-edited). — search summary only: [Siliconera interview](https://www.siliconera.com/2016/09/24/hypnospace-outlaws-developer-talks-policing-internet-one-gif-time/), [TV Tropes](https://tvtropes.org/pmwiki/pmwiki.php/Trivia/HypnospaceOutlaw)
- The team found early story concepts could not "sell the illusion of an active, living" social network, so they hired a narrative designer. A Page Builder tool filled the network with content. A design bible governed art, audio and writing, graphics were reduced to a limited palette via dithering, and invented genres replaced real brands. — [Game Developer: Road to the IGF](https://gamedeveloper.com/business/road-to-the-igf-tholen-lasch-nelson-jr-and-cochran-s-i-hypnospace-outlaw-i-)
- Persona 5's Phan-Site: a fan hub for the Phantom Thieves where users post and request targets; a real-world version was built with a working message board where many posters wrote in character. — search summary only: [Game Informer](https://www.gameinformer.com/b/news/archive/2017/04/22/the-persona-5-39-phan-site-39-is-now-a-real-website.aspx)
- Persona 5 (per one article) frames request postings as Reddit-like discourse. — search summary only, weak: [counterthreats.netlify.app](https://counterthreats.netlify.app/8myboa2)
- Mr. Robot (2017) says filler (spam, dead-end group chats) is what makes a fake phone feel real, though it is easy to cut. — [Game Developer deep dive](https://gamedeveloper.com/design/game-design-deep-dive-realistic-chat-in-i-mr-robot-1-51exfiltrati0n-i-)

### Inferences
- A forum of characters who write alone needs the same thing Hypnospace needed: a few distinct author "page types" or voices (system/official notices, brand-like groups, individual citizens) and a strict style bible. Social already has a Moderator voice (`_mod`), which maps to Hypnospace's bot-run official pages.
- Tags plus search as the main browse path (Hypnospace) is compatible with the existing board and search design.
- "Notices" in games mostly appear as moderation outcomes (Hypnospace reports) or story posts, not as unread-count UIs. No game source for notification-centre design was found, so notice patterns must come from general app design, not from games.

### Gaps
- Digital Devil Saga-style, Cyberpunk braindance/news, and Watch Dogs ctOS profile cards: Wikipedia's Watch Dogs page does not describe the profiler (only the ctOS concept and an in-game smartphone). No UI source found.
- How Hypnospace displays threads, replies and unread notices specifically: not found. Only the page types and tags are documented.
- Persona 5's Phan-Site in-game screen layout (vote bars, ranking): not found.

## 3. Relationship display: ranks, hearts, parameters, presence, cards, mood

### Takeaway
Games show relationship progress as a small number of discrete ranks or hearts with explicit unlock gates (event, stat, gift item), plus a "next reward" preview and map-level presence hints. Romance often is a separate gate on top of friendship. Documented examples: Persona 5 Confidant ranks 1-10, Stardew hearts with a bouquet gate, Mystic Messenger hearts per choice, Tokimeki Memorial love meter.

### Cited Findings
- Persona 5 / Royal Confidants: ranks 1 to 10; the pause menu's Confidant section shows the next perk a rank-up gives and the level needed; some ranks need a stat such as Guts or Charm; the arcana is visible before meeting. — [Digital Trends](https://www.digitaltrends.com/gaming/persona-5-romance-confidants-guide-tips/), [Push Square via search](https://www.pushsquare.com/guides/persona-5-royal-confidants-guide-where-to-find-all-confidants-and-how-to-rank-up-fast)
- Persona 5 map as presence indicator: pressing R1 on the map shows icons at train stops where Confidants are present; selecting a stop shows who is there and whether the bond is close to ranking up. Later the player can choose a hangout destination for a Confidant. Romance options appear only in the last two ranks (excluding Awakening). The source does not describe an on-screen romance indicator. — [Digital Trends](https://www.digitaltrends.com/gaming/persona-5-romance-confidants-guide-tips/)
- Persona 5: Confidants evolved from Social Links in Persona 3/4. Ranks unlock combat abilities (party members) or other bonuses (non-party), and the strength of a fused Persona depends on the matching Confidant rank. Real-world activity raises social stats that unlock options. The game runs on a day-night cycle. — [Wikipedia: Persona 5](https://en.wikipedia.org/wiki/Persona_5)
- Stardew Valley (2016): hearts shown in the Social tab, each heart = 250 points. Romance candidates stop at 8 hearts until a bouquet is given, then continue to 10. Decay differs: -2/day before a bouquet, about -10/day after, until 10 hearts. Heart events at 2/4/6/8/10. The 10-heart event leads to dating. — search summary only: [Stardew Valley Wiki, Friendship](https://stardewvalleywiki.com/Friendship), [Social tab](https://stardewvalleywiki.com/Social_tab). Page fetches were blocked (403), so these figures were not verified on the page. Bouquet price sources disagree (300g from PCInvasion vs 200g from an unreliable AI page); not needed here.
- Mystic Messenger: hearts appear in chat as per-choice affection (+1; broken heart -1) and accumulate with participation to gate good/bad endings. — [Wikipedia](https://en.wikipedia.org/wiki/Mystic_Messenger) and search summary only [Mysterious Messenger docs](https://mysterious-messenger.readthedocs.io/en/latest/chatrooms.html)
- Tokimeki Memorial (1994): each partner has a love meter; a date includes one multiple-choice question that raises or lowers it; time is split between asking people out and developing the character's school and sport abilities; at the end the highest love meter confesses. — [Wikipedia: Tokimeki Memorial](https://en.wikipedia.org/wiki/Tokimeki_Memorial)
- Hatoful Boyfriend: weekday class choices each raise one of three stats; stat thresholds gate good endings and routes. — [Wikipedia](https://en.wikipedia.org/wiki/Hatoful_Boyfriend)
- Fire Emblem: Three Houses (2019): actions and dialogue choices affect Support level, a strong one can lead to marriage after a time-skip. Time-point costs per action make the player choose which events to trigger. Lesson plans can build Support between two classmates via group assignments. — [Wikipedia: Three Houses](https://en.wikipedia.org/wiki/Fire_Emblem:_Three_Houses). The page snippet did not give the C/B/A/S rank display.
- Hades (2020): players can improve standing with Underworld characters between runs, unlocking quests, and can romance some NPCs. — [Wikipedia: Hades](https://en.wikipedia.org/wiki/Hades_(video_game)). No display detail found.
- Character voice as identity: Mr. Robot says players should identify a sender by cadence alone. Mystic Messenger characters have distinct fonts and speech patterns. — [Game Developer](https://gamedeveloper.com/design/game-design-deep-dive-realistic-chat-in-i-mr-robot-1-51exfiltrati0n-i-), [Gfinity](https://www.gfinityesports.com/article/ten-years-later-no-otome-has-ever-matched-mystic-messengers-unhinged-immersion)

### Inferences
- A level plus a "what the next step unlocks" preview (Persona 5 menu) is a good fit for Social's seven relationship levels; it makes the number meaningful.
- Presence on a map with a "close to ranking up" hint (Persona 5) maps directly onto the City tab's "who is where now" plus relationship closeness.
- Romance as a separate gated layer on top of friendship (Stardew bouquet, Persona 5 last ranks) mirrors Social's rule that romance needs `adult` and a tier.
- Two-speed decay (Stardew) is a documented way to make closeness feel earned and fragile. Social's `feel` already cools by 0.93 a day.
- Showing a few visible numbers only (hearts) while keeping the rest hidden is the norm; Tokimeki and Hatoful show stats, VN chats show only hearts.

### Gaps
- Princess Maker parameters, Disco Elysium (thought cabinet, skill cards), Dream Daddy: no source found. Dream Daddy's Wikipedia page does not describe Dadbook.
- Persona 5 Confidant screen visual layout (card, stars, meter shape): the search returned guides, not UI analysis.
- Mood/emotion tags and contact cards in games (Mystic Messenger profile statuses, Date Everything! stat cards beyond one fan guide's mention that a character's stat card has a debate): no reliable source.
- Fire Emblem support rank display (C/B/A/S) was not in the fetched part of the page.

## 4. A date arranged by message flowing into a scene

### Takeaway
The best-documented flow is Persona 3 Reload and Persona 5: a character texts, the player accepts from the phone or goes to the character's location, and the time-slot system (day, after school, evening) gates which links are available. Detailed arrival-to-scene transitions are not documented.

### Cited Findings
- Persona 3 Reload: characters text on free days asking to hang out. The player can accept from the phone or travel to the person's location. Evening invites are rarer. — [Kotaku](https://kotaku.com/persona-3-reload-tips-social-links-theurgy-builds-stats-1851216475/3); acceptance from phone or location is from a guide summary only: [Samurai Gamers search result](https://samurai-gamers.com/persona-3-reload/p3re-social-link-list-and-guide/)
- Walkthrough tables list "accept invite over the phone" under daytime slots, separate from after-school and evening events (search summary only, [PowerPyx](https://www.powerpyx.com/persona-3-reload-100-walkthrough/)).
- Persona 5 Royal: select a train stop on the map to see who is there and whether the bond is close to ranking up; a hangout destination can be chosen later in the game. — [Digital Trends](https://www.digitaltrends.com/gaming/persona-5-romance-confidants-guide-tips/)
- Fire Emblem: Three Houses uses a time-point budget per day so the player chooses which social events to do; others are lost. — [Wikipedia](https://en.wikipedia.org/wiki/Fire_Emblem:_Three_Houses)
- Tokimeki Memorial: dates are frequent and brief, built around one multiple-choice question. — [Wikipedia](https://en.wikipedia.org/wiki/Tokimeki_Memorial)
- Mystic Messenger: guests are invited in-chat, then confirm by email, with attendance depending on replies. — search summary only: [Mysterious Messenger docs](https://mysterious-messenger.readthedocs.io/en/latest/chatrooms.html)

### Inferences
- A simple, proven pipeline: message proposes (place + time slot) -> accept/decline/counter as canned replies -> the slot is booked in a calendar or schedule -> at the slot, a "go there" prompt or auto-travel -> a short VN scene -> a result (relationship change, note in the chat). For Social: the message carries a `place` from the City plugin and a band from `city/now.json`.
- Budgeting the slots (Fire Emblem time points, Persona day slots) makes invitations a real choice. Social's 3-hour bands already provide that.
- A short scene with one decisive choice and an immediate score change (Tokimeki) is the cheapest scene format for characters who write on their own.

### Gaps
- No source describes arrival animation, scene start or how the chat transitions to the scene in Persona, Love and Deepspace, Mystic Messenger or Date Everything!. Date flow design is mostly inferred.
- Love and Deepspace date invitations: no source found.

## 5. Mobile-first lessons: thumb reach, bottom nav, sheets over scene

### Takeaway
General mobile guidance (not game-specific) supports a bottom tab bar of at most five items with a "More" overflow, matching Social's current phone layout. No game-specific source on sheets over a scene was found.

### Cited Findings
- Bottom navigation is easier to reach one-handed; secondary items go to the top. — search summary only: [Smashing: Bottom Navigation Pattern](https://smashingmagazine.com/2019/08/bottom-navigation-pattern-mobile-web-pages)
- Keep tab bars to five destinations or fewer; tab bars hold limited features, so use flyout, expandable "More" or gestures. — search summary only: [Smashing: Golden Rules of Bottom Navigation](https://smashingmagazine.com/2016/11/the-golden-rules-of-mobile-navigation-design), [Smashing: One-Hand Usage](https://smashingmagazine.com/2020/02/design-mobile-apps-one-hand-usage/)
- The thumb zone concept comes from Steven Hoober's research and is a general map, not adjusted for phone size. — search summary only: [Smashing: The Thumb Zone](https://smashingmagazine.com/2016/09/the-thumb-zone-designing-for-mobile-users)
- Lifeline lets the player reply from the lock screen or watch, so replies need no full app. — search summary only: [App Store](https://apps.apple.com/gb/app/lifeline/id982354972)
- Mystic Messenger fan docs: the chat view is a scrollable viewport starting at the bottom, with a warning about forced auto-scroll. — [Mysterious Messenger docs](https://mysterious-messenger.readthedocs.io/en/latest/how-does-it-work.html)
- Cyberpunk 2077 puts the phone in the HUD's bottom-left corner and in the menu (search summary only, [PC Gamer](https://pcgamer.com/seriously-cyberpunk-2077-stop-it-with-all-the-phone-calls-and-texts)). The Interface In Game critique files the phone under infrequent actions. — [Interface In Game](https://interfaceingame.com/articles/cyberpunk-2077-ux-ui-critique)
- Animal Crossing: New Horizons (2020) NookPhone: opens with a single button (ZL), has about 16 apps, each with its own icon. Many apps unlock with progress. Layout was not described. — [Nookipedia](https://nookipedia.com/wiki/NookPhone). A Game Developer article argues menu friction in the game is partly deliberate (about inventory, not the phone), so do not treat it as phone evidence: [Game Developer](https://gamedeveloper.com/design/should-players-buy-their-own-ui-)

### Inferences
- A phone-style grid of app icons whose entries unlock with progress (NookPhone) matches Social's "More" tiles (profile, journal, city, settings).
- Reply options as large bottom-anchored buttons (as in Lifeline's lock-screen replies) suit the 44 px target rule.
- A bottom sheet over a scene is consistent with how Cyberpunk and Persona overlay a phone on gameplay, but no source documents it; treat as design judgement.
- Keep chat auto-scroll position-aware (the fan docs' pitfall).

### Gaps
- Game-specific evidence on sheets over scenes, thumb reach in VN apps, and landscape vs portrait phone UI: none found.
- The Smashing articles were not fetched, only seen in a search summary; verify before quoting numbers.
