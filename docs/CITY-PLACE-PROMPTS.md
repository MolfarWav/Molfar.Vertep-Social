# City: prompts for every place

One picture for each part of the day of every place of the stock town and the ready fantasy quarter, for ChatGPT or any image model that can
take a picture as a reference. Every block below is complete: copy it as it is. The older file `CITY-ART-PROMPTS.md` keeps the characters, the
apartment (its twelve pictures exist) and the shop items.

## How to work
1. **Day first.** 15 places have no picture at all: make their day pictures first. Attach `docs/concepts/assets/scenes/cafe-lipa.png` to the
   first message of a chat and add "use the painting style of the attached picture, not its content", so the town keeps one hand.
2. **Then the light.** Evening and night are made from the finished day picture: attach it and paste the evening block, then the night block, in
   the same chat. The camera and the furniture stay, so the app swaps one for the other without a jump.
3. **If something moved**, answer: "keep the exact layout of the attached picture, change only the light".
4. Save as `docs/concepts/assets/scenes/<id>-<day|evening|night>.png`. The ids are in the headings.

The app shows a missing night picture as the evening one and a missing evening one as the day one, with a tint. A picture drawn in its own light
gets no tint in a scene.

## What exists (2026-12-23)
In `src/screens/city/town-art/`: day, evening and night of every place and a day view of the five quarters. Nothing is left. The evening of `riverside` and the night of `sports` were graded by a script from their other pictures, not drawn; a drawn one may replace them under the same file name.

## What to make first
| Pass | What | Pictures |
|---|---|---|
| 1 | Day pictures of the places that have none: `shop`, `cinema`, `square`, `arcade`, `academy`, `rooftop`, `riverside`, `sports`, `glasshouse`, `office`, `workshop`, `tower`, `station`, `undermarket`, `springs` | 15 |
| 2 | Evening of every place | 23 |
| 3 | Night of the places that are open then: `cinema`, `square`, `rooftop`, `park`, `station`, `elves`, `tavern`, `haunted`, `shadow`, `undermarket`, `springs` | 11 |
| 4 | Night of the places that are closed then (seen when you walk in after hours): `cafe`, `library`, `shop`, `market`, `arcade`, `academy`, `riverside`, `sports`, `glasshouse`, `office`, `workshop`, `tower` | 12 |
| 5 | Pictures of the quarters (optional: without one a quarter shows its piece of the map) | 5 |

61 pictures for the places, 66 with the quarters.

## Centre

### `cafe`: The cafe by the park

Day exists: `docs/concepts/assets/scenes/cafe-lipa.png`. Attach it for the two below.

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: the hanging lanterns and the crystal lamp are lit, the pastry case glows, the
sky in the big windows is peach and violet, long warm light across the tables.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture; the place is closed then)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: the cafe after closing: the tables are empty, one lantern and the crystal lamp left on, moonlight
through the big windows, city lights far outside, no steam from the cups.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

### `library`: The library

Day exists: `docs/concepts/assets/scenes/bookshop-storinka.png`. Attach it for the two below.

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: amber sun through the arched door, all reading lamps lit, dust glowing in the
light, violet sky between the towers outside.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture; the place is closed then)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: a closed library at night: the crystal under the glass dome and one stained-glass lamp by the red
armchair still glow, blue moonlight falls through the arched windows onto the carpet.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

### `shop`: The corner shop

**Day**
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
Background for a visual novel scene, empty of people: inside a small corner grocery in an old stone
building: a wooden counter with a brass scale on the left, shelves with bread, jars, tea tins and small
household things along the walls, crates of vegetables, a notice board full of blank paper scraps, a glass
door and a shop window with a view of a cobbled street and distant glass towers, a small bell over the door,
dried herbs and a lantern hanging from the beams.
Neutral daylight. Landscape 3:2, 1536x1024, eye-level camera. The middle of the floor and the space above it stay clear, because a
character will be placed there. The lower third is calm and a little darker, because a text box sits there.
No people, no animals, no silhouettes, no text, no letters or numbers on signs, no logos, no watermark.
```

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: the lantern and the shelf lamps are lit, orange street light through the shop
window, half of the bread is gone from the shelves.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture; the place is closed then)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: the shop is closed: only a small lamp on the counter glows, a shutter is half down over the window,
neon from the street draws a thin line on the floor.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

### `cinema`: The small cinema

**Day**
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
Background for a visual novel scene, empty of people: the small auditorium of an old one-screen cinema: rows
of worn red velvet seats on both sides with a clear aisle in the middle, a blank pale screen framed by a
heavy curtain and carved gilded plaster, ivy-shaped brass wall lamps, a small balcony, a round projection
window at the back, the house lights are on before the show.
Neutral daylight. Landscape 3:2, 1536x1024, eye-level camera. The middle of the floor and the space above it stay clear, because a
character will be placed there. The lower third is calm and a little darker, because a text box sits there.
No people, no animals, no silhouettes, no text, no letters or numbers on signs, no logos, no watermark.
```

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: the wall lamps are dimmed to a warm amber, the curtain is half open, a soft
projector beam with floating dust crosses the hall, the screen is blank and glows faintly.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: the late show: the hall is dark, the projector beam and the pale glow of the blank screen light the
front rows in cool blue, tiny amber lamps mark the steps of the aisle.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

### `market`: The market street

Day exists: `docs/concepts/assets/scenes/market-street.png`. Attach it for the two below.

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: strings of lanterns are lit over the canopies, the sun is low behind the
arches, the stalls glow in orange and magenta, long shadows on the cobbles.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture; the place is closed then)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: the market after closing: the canopies stay up, the goods are covered with cloth, a few lanterns and
the blue crystal lamp still lit, wet cobbles reflect the lights of the towers.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

### `square`: The clock tower square

**Day**
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
Background for a visual novel scene, empty of people: a wide old-town square paved with a star pattern in
pale stone, a low round fountain a little off centre, a tall ornate clock tower with a green copper roof and
a clock face with plain marks instead of numbers, a town hall with columns, blossoming pink trees, stone
benches and iron street lamps at the sides, glass towers far behind, a clear open floor in front.
Neutral daylight. Landscape 3:2, 1536x1024, eye-level camera. The middle of the floor and the space above it stay clear, because a
character will be placed there. The lower third is calm and a little darker, because a text box sits there.
No people, no animals, no silhouettes, no text, no letters or numbers on signs, no logos, no watermark.
```

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: the clock face and the street lamps are lit in warm gold, the fountain is lit
from below, the sky is orange and violet, long shadows of the tower across the paving.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: the square is empty and quiet, the clock face shines like a second moon, the fountain glows teal, the
paving is damp and mirrors the lamps.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

### `arcade`: The glass arcade

**Day**
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
Background for a visual novel scene, empty of people: inside a modern shopping arcade under a huge glass
dome: three floors of curved balconies with hanging plants, bright shop windows with clothes, lamps and
curious gadgets, slim escalators at the sides, a small indoor fountain with coloured light, a wide polished
floor in front, floating holographic shapes without any letters.
Neutral daylight. Landscape 3:2, 1536x1024, eye-level camera. The middle of the floor and the space above it stay clear, because a
character will be placed there. The lower third is calm and a little darker, because a text box sits there.
No people, no animals, no silhouettes, no text, no letters or numbers on signs, no logos, no watermark.
```

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: the dome shows a sunset sky, the shop windows glow violet and cyan, warm light
strips run along the balconies, reflections stretch over the polished floor.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture; the place is closed then)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: the arcade is closed: the shop windows are dark, only the fountain and a few violet light strips
glow, stars and moonlight through the glass dome, deep calm shadows.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

### `academy`: The academy

**Day**
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
Background for a visual novel scene, empty of people: the inner court of an old academy: pale stone
buildings with tall arched windows and wisteria, a small observatory with a blue glass dome in the middle
distance, clipped lawns, a covered gallery with columns on the left, a stone bench with a pile of books, a
brass sundial, thin elven spires far away, a wide stone path leads towards the viewer.
Neutral daylight. Landscape 3:2, 1536x1024, eye-level camera. The middle of the floor and the space above it stay clear, because a
character will be placed there. The lower third is calm and a little darker, because a text box sits there.
No people, no animals, no silhouettes, no text, no letters or numbers on signs, no logos, no watermark.
```

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: the windows of the lecture halls are lit, the blue dome catches the last orange
light, small lamps glow in the gallery, violet sky.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture; the place is closed then)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: a quiet court at night: one lit window, the observatory dome is open and glows softly from inside, a
sky full of stars, moonlit lawns, faint blue fireflies by the wisteria.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

### `rooftop`: The rooftop bar

**Day**
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
Background for a visual novel scene, empty of people: a small open-air bar on the flat roof of an old tall
building: a curved wooden bar with bottles and hanging glasses on the right, low tables with cushioned
chairs at the sides, planters with grasses and lavender, a glass railing, strings of small bulbs not lit
yet, a wide view over old roofs, the river and glass towers with flying rings, an open wooden deck in front.
Neutral daylight. Landscape 3:2, 1536x1024, eye-level camera. The middle of the floor and the space above it stay clear, because a
character will be placed there. The lower third is calm and a little darker, because a text box sits there.
No people, no animals, no silhouettes, no text, no letters or numbers on signs, no logos, no watermark.
```

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: the strings of bulbs and the bar shelf are lit, the city below turns orange and
violet, the first neon comes on in the towers, candles in glass on the tables.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: deep blue night, the whole city sparkles below, the bulbs and candles give soft gold light, the bar
glows amber with a thin line of magenta neon, stars above.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

## Nature

### `park`: The park

Day exists: `docs/concepts/assets/scenes/park-pond.png`. Attach it for the two below.

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: the crystal lamps on the bridge and the lantern in the gazebo are lit, the pond
mirrors an orange and pink sky, long shadows of the trees.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: moonlight on the pond, the gazebo glows warmly, blue light from the bridge lamps, fireflies over the
lilies, the towers behind are dark shapes with small lights.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

### `riverside`: The riverside

**Day**
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
Background for a visual novel scene, empty of people: a quiet river bank outside the noise of the city: tall
reeds on the left, an old wooden pier going into calm teal water a little to the right, a tied rowing boat,
a fishing net drying on a post, willows bending over the water, flat stones and grass in front, an arched
stone bridge and misty towers far away.
Neutral daylight. Landscape 3:2, 1536x1024, eye-level camera. The middle of the floor and the space above it stay clear, because a
character will be placed there. The lower third is calm and a little darker, because a text box sits there.
No people, no animals, no silhouettes, no text, no letters or numbers on signs, no logos, no watermark.
```

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: the sun is low over the river, the water is copper and rose, a lantern is lit
at the end of the pier, midges and pollen glow in the light.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture; the place is closed then)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: a silver path of moonlight on dark water, the pier lantern makes a small gold circle, thin mist
between the reeds, a few glowing blue water flowers.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

### `sports`: The sports ground

**Day**
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
Background for a visual novel scene, empty of people: a city sports ground seen from the edge of a brick-red
running track: a green field with plain white lines behind it, a row of old wooden seats under a light roof
on the left, a rack with balls and training weights on the right, tall lamp masts, trees and a school-like
building behind, glass towers on the horizon, an empty stretch of track in front.
Neutral daylight. Landscape 3:2, 1536x1024, eye-level camera. The middle of the floor and the space above it stay clear, because a
character will be placed there. The lower third is calm and a little darker, because a text box sits there.
No people, no animals, no silhouettes, no text, no letters or numbers on signs, no logos, no watermark.
```

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: low orange sun across the track, long shadows of the seats and the masts, the
first floodlight is switched on, the grass is gold at the edges.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture; the place is closed then)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: two floodlights make cool white pools on the empty field, the seats are in blue shadow, light mist
over the grass, the city glows behind the trees.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

### `glasshouse`: The glasshouse

**Day**
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
Background for a visual novel scene, empty of people: inside a large old glasshouse of white iron and glass:
giant leaves, orchids, hanging vines and a small citrus tree, a winding path of old tiles widening in front,
a work table with clay pots, tools and watercolours on the right, a shallow pool with lilies, a wrought-iron
bench, mist from small water pipes, sun rays through the glass roof.
Neutral daylight. Landscape 3:2, 1536x1024, eye-level camera. The middle of the floor and the space above it stay clear, because a
character will be placed there. The lower third is calm and a little darker, because a text box sits there.
No people, no animals, no silhouettes, no text, no letters or numbers on signs, no logos, no watermark.
```

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: amber light through the panes, small brass lamps are lit among the leaves, the
glass is fogged and golden, some flowers close for the night.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture; the place is closed then)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: moonlight through the glass roof, night flowers glow faintly blue and violet, one lamp is lit over
the work table, drops shine on the leaves.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

## Work

### `office`: The office

**Day**
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
Background for a visual novel scene, empty of people: a pleasant open-plan office on a high floor: wooden
desks with thin screens that show plain soft shapes and no text, plants, a glass meeting room on the left, a
small kitchen corner with a kettle and mugs on the right, a whiteboard with a few coloured lines, floor-to-
ceiling windows over old roofs and glass towers, an open floor with a rug in front.
Neutral daylight. Landscape 3:2, 1536x1024, eye-level camera. The middle of the floor and the space above it stay clear, because a
character will be placed there. The lower third is calm and a little darker, because a text box sits there.
No people, no animals, no silhouettes, no text, no letters or numbers on signs, no logos, no watermark.
```

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: most desks are empty, desk lamps are lit, the windows are full of an orange and
violet sky, warm reflections on the glass of the meeting room.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture; the place is closed then)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: late night in the office: one desk lamp and one screen still glow, a cold mug beside them, the city
lights fill the dark windows, everything else in calm blue shadow.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

### `workshop`: The workshop

**Day**
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
Background for a visual novel scene, empty of people: inside a craftsman's workshop: a big scarred workbench
on the left with planes, chisels and a half-built wooden chair, tools on the wall, planks, gears and copper
pipes, a small forge with a hood on the right, sawdust in the sun rays from high windows, a wide swept stone
floor in front, a double door open to a yard.
Neutral daylight. Landscape 3:2, 1536x1024, eye-level camera. The middle of the floor and the space above it stay clear, because a
character will be placed there. The lower third is calm and a little darker, because a text box sits there.
No people, no animals, no silhouettes, no text, no letters or numbers on signs, no logos, no watermark.
```

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: low sun through the high windows, the forge glows orange, a lamp hangs lit over
the bench, sawdust sparkles in the air.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture; the place is closed then)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: the workshop after hours: the forge has red embers, one hanging lamp makes a circle on the bench,
moonlight on the tools, a small blue crystal lamp on a shelf.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

### `tower`: The research tower

**Day**
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
Background for a visual novel scene, empty of people: a bright laboratory on a high floor of a glass
research tower: long clean tables with microscopes, glass vessels and a crystal in a ring-shaped device at
the sides, a friendly robot arm at rest, large screens with plain graphs and no letters, a curved window
with a big dish antenna outside and the city below, a shiny empty floor in front.
Neutral daylight. Landscape 3:2, 1536x1024, eye-level camera. The middle of the floor and the space above it stay clear, because a
character will be placed there. The lower third is calm and a little darker, because a text box sits there.
No people, no animals, no silhouettes, no text, no letters or numbers on signs, no logos, no watermark.
```

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: sunset on the curved glass, cyan light strips are switched on, the crystal in
the ring device pulses softly, orange and teal reflections on the floor.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture; the place is closed then)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: the lab at night: the ceiling light is off, the screens and the crystal give cyan and violet light,
the dish antenna is dark against the stars, the city glitters below.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

### `station`: The old station

**Day**
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
Background for a visual novel scene, empty of people: the hall of an old railway station with great iron and
glass arches: two platforms, a dark green and brass train standing on the left with its doors open, a big
round clock with plain marks and no numbers, a small tea kiosk, wooden benches and a trolley with old
suitcases at the right, steam and sunbeams, a wide platform floor in front, a blank departure board.
Neutral daylight. Landscape 3:2, 1536x1024, eye-level camera. The middle of the floor and the space above it stay clear, because a
character will be placed there. The lower third is calm and a little darker, because a text box sits there.
No people, no animals, no silhouettes, no text, no letters or numbers on signs, no logos, no watermark.
```

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: low sun straight through the arches, the lamps along the platforms are lit,
golden steam around the train, long shadows of the columns.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: the last train: its windows glow yellow, the platform lamps make round pools of light, blue night
behind the glass arches, thin steam, the kiosk is closed.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

## Fantasy quarter

### `elves`: The elven grove

Day exists: `docs/concepts/assets/scenes/elven-grove.png`. Attach it for the two below.

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: the lanterns on the bridges and in the great tree are lit, the waterfalls catch
pink and gold light, the veins of light in the tree grow brighter.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: moonlit grove: the great tree shines turquoise, glowing flowers and drifting sparks, warm windows
high in the branches, dark blue sky with stars.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

### `tavern`: The Broken Horn tavern

Day exists: `docs/concepts/assets/scenes/tavern-broken-horn.png`. Attach it for the two below.

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: the hearth and all candle wheels burn bright, orange dusk behind the tall
windows, warm smoke under the beams.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: deep night outside the windows, the hall is lit by the low hearth and a few candles, red and gold
light on the tables, long soft shadows, empty mugs left behind.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

### `haunted`: The haunted house

Day exists: `docs/concepts/assets/scenes/haunted-house.png`. Attach it for the two below.

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: a cold purple dusk, the mist is thicker, one upper window of the house has a
weak greenish light, the street lamps at the left are lit.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: a dark blue night with a big pale moon behind the crooked roof, thick low mist, two windows glow
faint green, the red leaves look almost black, eerie but not gory.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

### `shadow`: The shadow club

Day exists: `docs/concepts/assets/scenes/shadow-club.png`. Attach it for the two below.

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: early evening before the crowd: the neon is softer and pinker, more candles
than neon, the city in the arch is orange and violet.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: the deep of the night: strong violet and magenta neon, a slow haze under the ceiling, thin beams of
light over the empty dance floor, the city in the arch is black and electric blue.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

### `undermarket`: The undermarket

**Day**
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
Background for a visual novel scene, empty of people: a hidden market in a large cavern under the old
streets: narrow stalls of dark wood and patched cloth on both sides with charms, bottles, masks, crystals
and strange machine parts, rope bridges and small lit windows in the rock above, a hole in the roof lets a
shaft of daylight down, copper pipes, teal and violet lamps, an open stone lane in front.
Neutral daylight. Landscape 3:2, 1536x1024, eye-level camera. The middle of the floor and the space above it stay clear, because a
character will be placed there. The lower third is calm and a little darker, because a text box sits there.
No people, no animals, no silhouettes, no text, no letters or numbers on signs, no logos, no watermark.
```

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: the shaft of light from above is orange and thin, all lamps of the stalls are
lit in teal, violet and amber, curls of incense smoke.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: no light from above but a few stars in the hole, the market lives by its lamps: violet neon, green
bottles, amber candles, deep shadows between the stalls, wet stone.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

### `springs`: The moon springs

**Day**
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
Background for a visual novel scene, empty of people: an open-air hot spring among mossy rocks: three round
steaming pools on different levels, warm turquoise water, smooth stone edges, a wooden pavilion with folded
towels and clay jugs on the right, bamboo and ferns, hanging paper lanterns with no letters, a small
waterfall at the left, a flat dry stone terrace in front.
Neutral daylight. Landscape 3:2, 1536x1024, eye-level camera. The middle of the floor and the space above it stay clear, because a
character will be placed there. The lower third is calm and a little darker, because a text box sits there.
No people, no animals, no silhouettes, no text, no letters or numbers on signs, no logos, no watermark.
```

**Evening** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Golden hour turning to dusk: the lanterns are lit, the steam is rose and gold, the sky is violet over the
rocks, warm light on the wet stone.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

**Night** (attach the day picture)
```
Redraw the attached picture of this place. Same place, same camera, same framing, same furniture, walls and plants,
in the same painterly style. Only the light and the time of day change.
Night: a full moon over the rocks and on the water, the pools glow from below in soft turquoise, thick white
steam, small lanterns along the terrace, stars.
Keep the middle clear and the lower third calm, but let the shapes stay readable: not too dark.
No people, no animals, no text, no letters, no watermark. Landscape 3:2, 1536x1024.
```

## The quarters (optional)
Save as `docs/concepts/assets/scenes/quarter-<id>.png`. In the app: open the quarter, "Change the quarter", its picture.

### `quarter-centre`
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
Wide establishing view, seen from a little above: the old centre of the town: a square with a clock tower, a
market street with coloured canopies, a cafe and a glass-domed arcade, a bridge over the river in the
foreground.
Neutral daylight, landscape 3:2, 1536x1024, clear depth, the lower third calm and a little darker.
No people, no animals, no text, no letters or numbers on signs, no logos, no watermark.
```

### `quarter-nature`
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
Wide establishing view, seen from a little above: the green side of the town by the river: a park with a
pond and a gazebo, willows, a wooden pier, a white iron glasshouse and a running track between trees.
Neutral daylight, landscape 3:2, 1536x1024, clear depth, the lower third calm and a little darker.
No people, no animals, no text, no letters or numbers on signs, no logos, no watermark.
```

### `quarter-work`
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
Wide establishing view, seen from a little above: the working side of the town: glass towers with soft neon,
a research tower with a dish antenna, brick workshops with copper pipes and a railway station with iron
arches.
Neutral daylight, landscape 3:2, 1536x1024, clear depth, the lower third calm and a little darker.
No people, no animals, no text, no letters or numbers on signs, no logos, no watermark.
```

### `quarter-homes`
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
Wide establishing view, seen from a little above: a quiet quarter of homes: old stone houses with tiled
roofs and small gardens, laundry lines, a round court with a fountain and a pergola.
Neutral daylight, landscape 3:2, 1536x1024, clear depth, the lower third calm and a little darker.
No people, no animals, no text, no letters or numbers on signs, no logos, no watermark.
```

### `quarter-fantasy`
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
Wide establishing view, seen from a little above: the fantasy quarter: an elven grove with rope bridges, a
timber tavern, a crooked old house in the mist, steaming pools among rocks and an opening to a violet-lit
cavern.
Neutral daylight, landscape 3:2, 1536x1024, clear depth, the lower third calm and a little darker.
No people, no animals, no text, no letters or numbers on signs, no logos, no watermark.
```

## Festivals (not drawn yet, the app does not use them yet)

Today the app hangs a drawn garland over the place's own evening picture. One picture per kind would be enough.

### `festival-fair`
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
A town fair in the open air, ready for the evening: rows of small stalls with striped awnings, sweets, apples
and crafts, strings of paper lanterns between the trees, a clear path through the middle.
Early evening light, landscape 3:2, 1536x1024, clear depth, the lower third calm and a little darker.
No people, no animals, no text, no letters or numbers on signs, no logos, no watermark.
```

### `festival-concert`
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
A small stage for a town concert: warm spotlights, instruments left on their stands, fairy lights above, an
empty floor in front with a few benches at the sides.
Early evening light, landscape 3:2, 1536x1024, clear depth, the lower third calm and a little darker.
No people, no animals, no text, no letters or numbers on signs, no logos, no watermark.
```

### `festival-birthday`
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
A table laid for a birthday: a cake with lit candles, garlands, wrapped gifts, cups and plates, an evening
window behind.
Early evening light, landscape 3:2, 1536x1024, clear depth, the lower third calm and a little darker.
No people, no animals, no text, no letters or numbers on signs, no logos, no watermark.
```

### `festival-party`
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
A living room ready for a party at home: garlands, soft lamps, a table with food and glasses, cushions on
the floor, the night city in the window.
Early evening light, landscape 3:2, 1536x1024, clear depth, the lower third calm and a little darker.
No people, no animals, no text, no letters or numbers on signs, no logos, no watermark.
```

## A place of the user's own (not drawn yet)

Today such a place starts with the pictures of the stock cafe, rooftop bar or workshop. For the evening and the night replace the light line
as for the places above.

### `venue-cafe`
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
A tiny cafe of somebody's own, seen from the door: four mismatched tables, a low counter with cakes under glass,
a stove with a kettle, hand-painted cups on a shelf, a linden tree in the window.
Soft daylight, landscape 3:2, 1536x1024, clear depth, the lower third calm and a little darker.
No people, no animals, no text, no letters or numbers on signs, no logos, no watermark.
```

### `venue-bar`
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
A tiny bar of somebody's own: eight seats, a short wooden counter with bottles and glasses, low amber lamps, an
old tram bell hanging over the bar, a small round table by the window.
Soft daylight, landscape 3:2, 1536x1024, clear depth, the lower third calm and a little darker.
No people, no animals, no text, no letters or numbers on signs, no logos, no watermark.
```

### `venue-workshop`
```
Style lock: painterly fantasy-urban illustration with soft cel shading and visible brush texture, rich
saturated colours, warm rim light, clean readable shapes. The look of a lively fantasy-cyberpunk city: old
stone streets, wisteria, lanterns, crystals and elven arches next to neon and glass towers with floating rings.
A small workshop of somebody's own: a long oak bench with a half-made chair, tools on the wall in neat rows, wood
shavings, a counter for orders by the door, light from a high window.
Soft daylight, landscape 3:2, 1536x1024, clear depth, the lower third calm and a little darker.
No people, no animals, no text, no letters or numbers on signs, no logos, no watermark.
```
