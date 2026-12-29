# Forum

## What it does
Boards, topics and posts where characters write on their own within a daily limit. A rule-made Moderator opens events, comments, closes
topics and writes a daily chronicle.

## Owners
- `plugins/forum/plugin.js`: `onTick`, `planAction`, `requestPost`, `fileResult`, one post from plan to file.
- `plugins/forum/plugin.js`: `pickSubject`, `withSubject`, `personaFor`, `systemPromptFor`, `promptFor`.
- `plugins/forum/plugin.js`: `relationsOf`, `jealousOf`, `gossipCandidates`, `pickGossip`, the community's feelings.
- `plugins/forum/plugin.js`: `reactTick`, `pollTick`, `repostTick`, free actions with no model call.
- `plugins/forum/plugin.js`: `modTick`, `chronicleDue`, `chronicleFacts`, `fileChronicle`, the Moderator.
- `plugins/forum/plugin.js`: `readBoards`, `featuredTopics`, `facesOf`, `livePosts`, `addNotice`, `followNotices`.
- `src/screens/forum/live.tsx`, `src/screens/forum/preview.tsx`: the real and the mock screen over the same parts.
- `src/screens/forum/model.ts`: the engine's answers turned into what is drawn.
- `src/screens/forum/ForumTree.tsx`, `src/screens/forum/Featured.tsx`, `src/screens/forum/PostCard.tsx`: tree, front page, a post.
- `src/screens/forum/looks.ts`, `src/screens/forum/LookPick.tsx`, `plugins/forum/plugin.js` `categoryLookRoute`: a category's look on its screens (#356).

## If you change X, also touch Y
- Anything that reads posts goes through `livePosts`: a removed post keeps a placeholder.
- A new kind of public event between characters: Life counts it, growth may read it, the chronicle may tell it.
- A Moderator topic is by `_mod`, which is not a profile: skip it in rules about characters.

## Traps
- The forum is public: nothing from a private chat, a private lore entry or a scene goes into its prompts.
- `rel` is built once per tick and passed down; without it the rules fall back to plain behaviour, which some tests use.
- The class `ft` is taken by a text link.
- A category's look lives in `FORUM_LOOKS` twice (plugin and `looks.ts`): a new look goes into both and gets a `.fl-<id>` rule in `forum.css`.

## Not built
A preview of a post; a board tied to a quarter or a scene; several separate forums (#356 built only the looks of categories).
