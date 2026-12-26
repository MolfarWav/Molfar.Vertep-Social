# Journal

## What it does
Dated posts by the user and the characters: the public side of a life whose private side is the diary. Expired stories are filed here.

## Owners
- `plugins/journal/plugin.js`: `canRead`, the one rule of who may read a post.
- `plugins/journal/plugin.js`: `pickWriter`, `fileWriterResult`, `postSystem`, posts by characters.
- `plugins/journal/plugin.js`: `pickCommenter`, `fileCommentResult`, `commentSystem`, comments.
- `plugins/journal/plugin.js`: `mirrorPass`, `cleanMirrorStory`, stories that ran out.
- `src/screens/journal/index.tsx`, `src/screens/journal/api.ts`: the screen.

## Rules
- `visible` is "all", "friends" or "me". Friends are two sides that follow each other.
- Posts and comments by characters are off by default and capped per day.
- A comment owed to the user ignores the chance.

## If you change X, also touch Y
- Anything that shows a post to a character or puts it in a prompt asks `canRead` first.
- A new owner id must not be `mirror`, `state` or `follows`: those are files of the plugin.
- The prompts take the Forum's preset (`mode` "post" or "comment").
