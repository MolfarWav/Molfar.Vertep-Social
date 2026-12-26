# Pictures, stickers, emoji

## What it does
Users attach pictures and stickers; characters ask for them with markers. A plugin can write only text, so the open page draws.

## Owners
- `src/pictures/worker.ts`: polls for pending pictures, draws and files them.
- `src/pictures/use-picture.tsx`, `src/pictures/MsgPicture.tsx`: attach and show.
- `src/screens/profiles/picture-api.ts`, `src/screens/profiles/picture-dialog.tsx`: drawing and uploading for the whole app.
- `plugins/messenger/plugin.js`: `cleanImage`, `imageSettings`, `mayImage`, `takeSticker`, `stickerHint`.
- `plugins/stickers/plugin.js`: `cleanPacks`, `handleRoute`, the pack list and the catalog.
- `src/stickers/packs.ts`, `src/stickers/model.ts`, `src/stickers/Manager.tsx`, `src/stickers/Render.tsx`: packs on the page.
- `src/emoji/Panel.tsx`, `src/emoji/use-emoji.tsx`, `src/emoji/search.ts`, `src/emoji/data.ts`: the picker.

## Rules
- A stored picture is an engine asset url. The model sees only a text line in its place.
- A character's pictures are off by default and capped per day; a failed one is not retried.
- Only the owner adds packs to `catalog/` and art to `src/stickers/molfar/`.

## Traps
- Pictures arrive only while Social is open. Two devices may draw the same one.
- The page cannot fetch: a bundled file is a data url and must be uploaded to count as an asset.
- The emoji font must be the COLRv1 build; raise the font and the data together.
