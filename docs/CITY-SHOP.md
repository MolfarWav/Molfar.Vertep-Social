# City: shop and fast delivery

**Built 2026-12-19 (local):** the online shop in Sites with delivery, buying in person at an open shop, the bag, and the five
things that need no model call (groceries, thermos, sneakers, suit, toolbox). The other seven are on the shelf, dimmed
"coming later". Gifts (step 3) and apartment things (step 4) are not built.

Why: coins pile up. A shift pays 25 to 70 and there are three a day; the only things to buy are coffee, a film and travel.
Rule for every item: it does something in the game. No item is only a number in a list.

Mockup: `docs/concepts/shop.html` (the online shop as a page of **Sites**, its cart, the order, the bag, and the phone).
The shop name "Torba" is a placeholder. The owner (2026-12-19): the plan was always an online shop under Sites.

## Two ways to buy, one catalogue
- **The online shop** is a site in the **Sites** window (an app of the Phone); the phone's Fast delivery app shows the same catalogue.
- **The shop** (a place in town): you must be there; the item is in your hands at once; no fee.
- **Fast delivery** (the app on the phone, a dimmed stub today): from anywhere; 3 coins fee; arrives in 30 minutes, to your
  apartment, or, for a gift, straight to a character.
- Business takes its discount off both (`priceFor`); the fee is not discounted.

Choices made while building, not asked of the owner:
- Delivery came with step 1 (the online shop sells nothing without it); Fast delivery on the phone opens the same page.
- A home action brings the resident home (`at` = ""), takes 30 minutes and is not a shift.
- The suit adds its 10% to any work that trains Business, so it also counts at a place the user made.
- No "take off" for sneakers: nothing needs it yet.
- The page follows the mockup (shelf with a search, a thing's page, the cart, the order's steps, the phone without the app's
  tabs). Gifting from a thing's page stays dimmed until step 3. The order's steps are drawn from its time; only the arrival is real.

## The first twelve items
| id | Item | Price | What it does |
|---|---|---|---|
| `groceries` | Basket of groceries | 12 | Cook at home: 30 minutes, +2 cooking, once a day |
| `thermos` | Thermos of coffee | 15 | A fourth shift today |
| `flowers` | Bouquet | 20 | Gift |
| `sweets` | Box of sweets | 15 | Gift |
| `book` | Book | 25 | Gift; more for a character who reads |
| `record` | Vinyl record | 30 | Gift; more for a character who likes music |
| `sneakers` | Comfortable sneakers | 60 | Kept. Walking is free and takes 5 minutes |
| `suit` | Business suit (needs business 2) | 150 | Kept. +10% pay at the shop and the office |
| `toolbox` | Toolbox | 120 | Kept. Craft grows at home: 30 minutes, +1, once a day |
| `plant` | Potted plant | 30 | Placed in a room of the apartment |
| `lamp` | Floor lamp | 45 | Placed in a room |
| `turntable` | Record player (needs craft 2) | 120 | Placed in a room |

## How they join the game
- **Gifts.** One gift a character a day. The character receives it in the chat and answers; their feeling toward you rises by
  1, or by 2 when it matches an interest. The Life plugin stays the only writer of its people lists.
- **The apartment.** Placed items are listed on the room. Guests in a scene in that room can notice them.
- **Home actions.** Cooking and the toolbox are actions of the apartment's kitchen and living room. They do not use a shift.
- **Storage.** The resident file gets `bag: {id: count}`; a room gets `items: [id]`.

## Needs the owner's yes
A gift and the things in a room have to reach the model (one short line each). Today nothing from the wallet or the skills
does. Without that line a gift only moves a number.

## Build order
1. Catalogue, shop, bag, groceries, thermos, sneakers, suit, toolbox (no model change).
2. Fast delivery on the phone.
3. Gifts (messenger line, Life feeling).
4. Apartment items (scene line).

Item pictures: `docs/CITY-ART-PROMPTS.md`, "Shop items" (two sheets of six, final files 256x256). Cut and filed 2026-12-19 in
`docs/concepts/assets/items/`; the mockup shows them. The sneakers were redrawn without a brand mark.
