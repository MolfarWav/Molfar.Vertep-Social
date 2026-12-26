# City: art prompts for the first population and scenes

For image generation in ChatGPT (or any image model). Local file; the art is the owner's work.
All characters are **adults** (apparent age 25 or older): the dating board and romance rules need that.
The cast is the stand-in cast of the concept boards; rename or redesign freely, only keep the ids.

## How many
Start with **7 characters** (the stand-in cast). 5 is the minimum (the messenger's face strip), 10 is a
comfortable first town. Per character: **2 generations** (design sheet, then 4 expressions), about 14 for
the cast. Plus 2 "you" avatars and 8 backgrounds: about **26 generations** in all. Spread it over a few days.

## Files and names
`docs/concepts/assets/cast/<id>/<expression>.png` and `docs/concepts/assets/scenes/<scene-id>.png`.
Cast ids: `mavka`, `yaryna`, `lisovyk`, `pereles`, `berehynia`, `domovyk`, `horpyna`; you: `me-a`, `me-b`.
Expressions to deliver now: `neutral`, `smile`, `shy`, `sad`. Add later: `angry`, `surprised`, `sly`, `laugh`
(a baseline of about six is what visual novels use).

## Working rules (to keep faces the same)
1. One ChatGPT chat per character. Paste the **STYLE LOCK** first, then the design-sheet prompt.
2. Approve the design sheet, then ask for the expressions in the same chat. If the face drifts, attach the
   approved sheet and say: "keep this exact face, hair and outfit".
3. Background of sprites: plain pure white, no floor, no shadow. Cut it out afterwards with any background
   remover. Backgrounds of scenes: no people.
4. Same framing for every expression of one character: the sprites are swapped in place in the app.

## STYLE LOCK (paste before every prompt)
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable silhouette. The look of a lively isometric
fantasy-cyberpunk city game: old stone streets, elves and magic next to neon and glass towers.
All people are adults (apparent age 25 or older). No text, no logos, no watermark.
```

## Step 1. Design sheet (one per character)
```
[STYLE LOCK]
Character design sheet of <DESCRIPTION>.
Left: full-body front view, standing relaxed. Right: waist-up three-quarter view.
Neutral expression. Plain pure white background, no floor, no shadow, no labels, no text.
Keep the face, hair and outfit simple and consistent, so it can be redrawn with many expressions.
```

## Step 2. Expressions (same chat, after approval)
Sheet (fast, for the first pass):
```
Same character, same outfit, same pose and same camera as the approved sheet.
Draw a 2x2 grid of four waist-up busts, facing the viewer, centred, shoulders level, identical size and
position in every cell, plain pure white background, no text.
Expressions: top-left neutral, top-right warm smile, bottom-left shy (slight blush, eyes a little down),
bottom-right sad.
```
Final (one image per expression, better size; repeat for each):
```
Same character, same outfit, same pose, same camera and same framing as the approved sheet.
One waist-up bust, facing the viewer, centred, portrait 2:3, plain pure white background, no shadow.
Only the face changes: <EXPRESSION>.
```

## Step 3. Avatar (optional, otherwise crop the face from the sprite)
```
Same character. Square avatar: head and shoulders, face centred and filling about 60% of the frame,
soft plain background in her/his theme colour (<COLOUR>), no text.
```

## The cast (`<DESCRIPTION>` for step 1)
- **mavka** (forest spirit, gentle, a little shy): young woman, forest spirit, long green hair with a small
  leaf hairpin, fair skin, soft green dress with moss-and-linen details under a light cardigan. Theme colour: green.
- **yaryna** (market trader, sharp and friendly): woman of about 30, plum-magenta hair in a braided bun under
  a patterned headscarf, embroidered blouse and a practical apron, a towel with red embroidery over her arm.
  Theme colour: magenta.
- **lisovyk** (park keeper, calm): man of about 45, olive-brown hair and a short mossy beard, ranger-style
  coat in earth tones with a branch pattern, sturdy and slow-moving. Theme colour: olive.
- **pereles** (trickster, sly): man of about 28, orange-red tousled hair, small fox-like ears, sly half-smile,
  dark leather jacket with faint neon trim from the night city. Theme colour: orange.
- **berehynia** (home guardian, dignified and warm): woman of about 35, long teal-blue braid, warm shawl with
  water-wave embroidery over a simple dress, calm motherly look. Theme colour: teal.
- **domovyk** (handyman, tired and kind): stocky man of about 45, short warm-brown hair, work apron with tools
  in the pockets, rolled sleeves, a small knowing smile. Theme colour: amber.
- **horpyna** (herbalist from the Fantasy quarter, wise): woman of about 50, grey-violet hair with silver
  streaks, healer's robe with herb pouches and small bottles, a pointed ear or two (half-elf). Theme colour: violet.
- **me-a / me-b** (the user's persona, two neutral options): an adult man / an adult woman in plain
  everyday clothes with a blue jacket, friendly neutral face, simple design on purpose (it is a blank to
  identify with). Make avatars only.

## Wardrobe test: Mavka at home (one outfit, `home`)
Goal: test changing clothes and changing faces in the app. One extra wardrobe for one character is enough: `home` ("casual clothes for
staying at home: soft, loose and comfortable", the app's fixed line `OUTFIT_LOOK.home`). Four faces only (neutral, smile, shy, sad), the same as
the everyday set, so a swap of outfit and a swap of face can both be seen.

Files (same names as the everyday set): `docs/concepts/assets/cast/mavka/outfits/home/` with `neutral.png`, `smile.png`, `shy.png`, `sad.png`
(waist-up busts), `full.png` (full length) and `portrait.png` (avatar, neutral). In the app they go into the art card under the wardrobe
"Home"; the avatar-portrait's neutral picture is the one the lists read while the outfit is worn.

Rules: use the same ChatGPT chat as the everyday sheet if it is still there. If not, start a new one and attach `cast/mavka/design-sheet.png` and
`cast/mavka/neutral.png` first, with the line: "keep this exact face, hair, ears, freckles and eye colour; only the clothes change".
The hair stays loose and long, the leaf hairpin stays, so the busts swap in place with the everyday ones (same framing, same anchor).

**1. Outfit sheet** (approve it before the rest)
```
[STYLE LOCK]
Same character as the attached sheet (Mavka, forest spirit): same face, long wavy green hair with the small leaf hairpin, pointed ears, freckles.
New outfit, at home: an oversized soft knit sweater in sage green with a cream collar, loose cream linen trousers with a drawstring, bare feet
(or thick wool socks). Cosy, relaxed, no cardigan, no belt, no boots, a few tiny moss details at most.
Left: full-body front view, standing relaxed. Right: waist-up three-quarter view. Neutral expression.
Plain pure white background, no floor, no shadow, no labels, no text.
```

**2. Four faces** (same chat, after approval)
```
Same character, same home outfit, same pose and same camera as the approved outfit sheet.
Draw a 2x2 grid of four waist-up busts, facing the viewer, centred, shoulders level, identical size and position in every cell,
plain pure white background, no text.
Expressions: top-left neutral, top-right warm smile, bottom-left shy (slight blush, eyes a little down),
bottom-right sad.
```

**3. Full length** (one image, tall)
```
Same character, same home outfit, same camera and style as the approved sheet.
One full-body front view, standing relaxed, centred, tall portrait 2:3, neutral expression, plain pure white background, no floor, no shadow, no text.
```

**4. Avatar**
```
Same character, same home outfit. Square avatar: head and shoulders, face centred and filling about 60% of the frame, neutral expression,
soft plain green background, no text.
```
When the files arrive: the 2x2 sheet is cut into four busts by script (the same way as the everyday set), the sprites are scaled to the same
anchor, and the preview's `src/mock/cast-art.ts` gets the `home` wardrobe for Mavka so it can be tried without uploading.

## The user's apartment: first rooms (living room, kitchen, bedroom, bathroom)
Each persona of Your profile gets its own apartment, and each room of it is a place with up to three pictures (day, evening, night). Four rooms
to start; the user can add more rooms later (a hall, a study, a balcony, a garden, a cellar: a big house is just many rooms), so the prompts below
are a template with one line per room. Files: `docs/concepts/assets/apartment/<flat>/<room>-<day|evening|night>.png`, for example
`apartment/default/living-day.png`. Room ids: `living`, `kitchen`, `bedroom`, `bathroom`.

Rules:
1. One ChatGPT chat per flat. Paste the STYLE LOCK, then the FLAT LOCK below, then the living room. Approve it, then do the other rooms in the
   same chat ("same flat, same materials and palette"), so the rooms look like one home.
2. **Day first, then the same picture re-lit.** Evening and night are made from the approved day picture in the same chat (prompts below), so the
   furniture and the camera stay put. The app falls back evening -> day and night -> evening -> day when a picture is missing, so a first pass of
   four day pictures is enough to start.
3. Landscape 3:2, no people, no pets, no text on anything. Eye-level camera, the back wall and the window in view. Keep the middle of the floor
   and the wall behind it clear (a character is drawn there) and the lower third calm and a little darker (the text box sits there).
4. Nothing explicit and no nudity anywhere (a bedroom is a tidy bed, a bathroom is a bath, tiles and towels). Characters are added by the app.

**FLAT LOCK** (paste once per flat; change the line to make another persona's flat look different)
```
Flat lock: a cosy city flat on the upper floor of an old stone building in a fantasy-urban old town. Warm wooden floors, plaster walls with a little
carved trim, tall windows with a view over old rooftops and, far away, a few glass towers with soft neon. Lived-in but tidy: plants, books,
a rug, hand-made ceramics, small glowing lamps. Palette: warm cream, sage green, honey wood, a little teal. Modern touches are quiet
(a slim lamp, a kettle). No people, no animals, no text, no logos.
```

**Room template (day)**
```
[STYLE LOCK]
[FLAT LOCK]
Background for a visual novel scene, empty of people: <ROOM>. Landscape 3:2, eye-level camera, one-point perspective, soft daylight through the
window. Keep the middle of the floor and the wall behind it clear, calm and slightly darker lower third, no text.
```
`<ROOM>` per file:
1. `living` (the big room): a large living room with a deep sofa and armchairs around a low table, a bookshelf wall, a big window with a wide
   sill and plants, a rug, a cosy corner with a floor lamp, a door to the other rooms on the side wall.
2. `kitchen`: a kitchen with an eating nook: wooden counters, open shelves with ceramics and jars, a kettle and a coffee pot, herbs in pots, a
   small round table with two chairs by the window.
3. `bedroom`: a bedroom with a large bed with soft linen, a bedside table with a small lamp, a wardrobe, a dressing mirror, a window with
   light curtains, a book left open on a chair.
4. `bathroom`: a bathroom in tile and stone with a freestanding bath, a washbasin with a round mirror, folded towels on a shelf, a plant, a small
   window with frosted glass, a bath mat. No one in the bath.

**Evening and night** (same chat, attach or refer to the approved day picture of the room)
```
Same room, same camera, same furniture and same framing as the approved day picture. Only the light changes: <LIGHT>.
```
- `evening`: `golden hour turning to dusk, the sun low and orange through the window, lamps switched on and glowing warm, long soft shadows`
- `night`: `night, the window shows a dark blue sky with distant city lights and a few neon glows, the room is lit only by small warm lamps and a
  candle, deep soft shadows, cosy and quiet`

**More rooms later** (same template, new `<ROOM>`): `hall` an entrance hall with a coat rack, a shoe bench and a mirror; `study` a desk under a lamp
with shelves and a window; `balcony` a small balcony with plants and a chair over the rooftops; `garden` a walled garden with a table and
lanterns; `cellar` a stone cellar with barrels and shelves. A mansion is the same flat lock with "a large old house" and more of these.

Count: 4 rooms x 3 light pictures = 12 generations; the first four (day) are enough to start.

## Scene backgrounds (8)
One image each, **landscape 3:2**, no people, no text or lettering on signs, neutral daylight (the app tints
it for evening and night, so do not bake a sunset in). Leave the lower third calm and a little darker (a text
box sits there) and keep the middle clear enough for a sprite.
```
[STYLE LOCK]
Background for a visual novel scene, empty of people: <SCENE>. Landscape 3:2, neutral daylight, calm and
slightly darker lower third, no text on signs.
```
`<SCENE>` per file:
1. `cafe-lipa` : cosy cafe interior with big windows, wooden tables, a lime tree branch outside the window, steam from cups.
2. `bookshop-storinka` : narrow old bookshop, tall shelves, a spiral wooden staircase, warm lamps, a reading corner.
3. `haunted-house` : an old crooked house with dark windows at the end of a quiet street, overgrown garden, a faint pale mist (still daylight, but eerie).
4. `park-pond` : city park with a pond, a stone bridge, blossoming lime trees and a gazebo.
5. `tavern-broken-horn` : fantasy tavern interior, stone and timber, long tables for both elves and orcs, a big hearth.
6. `elven-grove` : elven grove with glowing trees, rope bridges, soft magic lights, flowers.
7. `market-street` : old-town market street with colourful canopies, stalls of cloth, pottery and fruit.
8. `shadow-club` : underground cave club in the Shadow quarter, purple and pink neon, rough stone, a long bar.

## Shop items (12)
For `docs/CITY-SHOP.md`. An item shows at 56 to 160 px, so it does not need a picture of its own at 1024 px. Generate **two sheets**
(six items each, 1536x1024, the cells are 512 px), cut the cells, remove the white, and save each as 256x256 WebP
(10 to 25 KB) to `docs/concepts/assets/items/<id>.webp`. Done 2026-12-19 from the owner's two sheets. `sneakers` was generated
again on its own, without a brand's mark.

`sheet-1`: `groceries`, `thermos`, `flowers`, `sweets`, `book`, `record`
```
Game item icons on one sheet: a 3x2 grid of six separate objects, one object centred in each square cell, equal size,
wide empty white space between them, three-quarter view from slightly above. Painterly fantasy-urban style, soft cel
shading, rich saturated colours, warm rim light from the upper left, clean readable silhouette that still reads very
small. Plain pure white background, no floor, no shadow, no glow, no borders, no grid lines, no text, no logos, no brand marks.
Row 1, left to right: a woven basket of groceries (bread, eggs, greens); a steel thermos with a leather strap; a bouquet of meadow flowers in brown paper.
Row 2, left to right: an open box of round chocolate sweets; a thick dark green hardback book, no title; a vinyl record half out of a painted sleeve.
```

`sheet-2`: `sneakers`, `suit`, `toolbox`, `plant`, `lamp`, `turntable`
```
Game item icons on one sheet: a 3x2 grid of six separate objects, one object centred in each square cell, equal size,
wide empty white space between them, three-quarter view from slightly above. Painterly fantasy-urban style, soft cel
shading, rich saturated colours, warm rim light from the upper left, clean readable silhouette that still reads very
small. Plain pure white background, no floor, no shadow, no glow, no borders, no grid lines, no text, no logos, no brand marks.
Row 1, left to right: a pair of teal and cream sneakers with red laces; a dark blue suit jacket on a wooden hanger; an open red metal toolbox with tools.
Row 2, left to right: a leafy plant in a glazed clay pot; a floor lamp with an amber shade, switched on; a wooden record player with a brass horn.
```

## Battle (backgrounds and enemies, 2026-12-22)
For combat, which is still being researched (`docs/CITY-ISSUES.md`, "Combat"). Files: `docs/concepts/assets/battle/<id>.png` and `docs/concepts/assets/foes/<id>.png`.

A battle background is not a scene background. The fighters stand on it in two groups and the command panel covers the bottom, so:
an open floor across the lower 40%, nothing tall in the middle, the detail at the left and right edges and far away, and a darker,
calmer picture than a scene (white numbers sit on it). On a phone only the middle third shows.

### Background (paste after the STYLE LOCK)
```
[STYLE LOCK]
Battle background for a side-view turn-based game, landscape 3:2, 1536x1024.
<PLACE>.
Eye-level camera, slightly low. A wide, flat, empty floor fills the lower 40% of the frame, from edge to edge, with
simple texture and no objects on it. The centre is open and deep; buildings, trees and props stay at the far left, the
far right and in the distance. Night or dusk, low contrast, soft mist near the ground, two or three coloured light
sources. No people, no creatures, no animals, no text, no signs with letters.
```

| Id | `<PLACE>` |
|---|---|
| `old-house-yard` | The overgrown yard of an abandoned wooden house, crooked fence, dead vines, cold violet moonlight |
| `night-market` | A closed market street at night, folded stalls and awnings at the sides, wet cobblestones, warm lanterns |
| `back-alley` | A narrow old-town alley between brick houses, pipes and roots on the walls, teal and magenta neon glow without letters |
| `underground` | A cavern hall under the city, stone arches, violet crystals, a dark smooth stone floor |
| `rooftop` | A flat roof in the glass-tower quarter, antennas and vents at the edges, city lights and flying rings far below |
| `factory-floor` | An empty factory hall, chains and still machines at the sides, orange furnace light through high windows |
| `red-zone` | A cracked square at the edge of a glowing red rift, broken paving, floating stones far away, red haze |
| `elven-ruins` | Ruins of an elven temple in a night grove, white columns at the sides, glowing blue moss, a round stone floor |

Start with `old-house-yard`, `back-alley` and `underground`: one for each contract of the prototype.

### Enemy
```
[STYLE LOCK]
Full-body enemy for a side-view turn-based game: <ENEMY>.
Standing in a fighting pose, turned three-quarters to the LEFT, the whole figure in frame with a small margin, readable
silhouette, portrait 2:3. Plain pure white background, no floor, no shadow, no text. Menacing but not gory.
```

| Id | `<ENEMY>` |
|---|---|
| `shade` | a hunched beast made of dark violet smoke, two horns, long claws, glowing lilac eyes and a jagged grin |
| `whisper` | a tall hooded ghost of blue-grey mist, torn sleeves, an empty black face with two pale lights |
| `thug` | an adult street marauder, scrap armour, a dark red scarf over the face, a heavy club, amber goggles |
| `boss` | a towering horned shadow with a crimson glow inside the chest, four arms, ragged smoke for legs |

The companions stand on the left and look right. A battle pose of a character uses the prompt of its design sheet plus:
"in a fighting pose, turned three-quarters to the RIGHT, full body, plain pure white background".
