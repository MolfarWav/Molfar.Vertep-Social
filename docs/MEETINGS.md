# Meetings: characters see each other

Status: built (2026-12-23, local work on branch `city`). The fourth of five approved ideas for more life and initiative, after goals, invitations and agreements.

## How it works

    levels, feelings, interests, an aim's step -> code: who, where, when -> the city puts both there
                                                                        -> one call inside those hours: the talk, one sentence, two feelings
                                                                        -> overheard in the City -> the diary, the relationship, growth, every prompt

- **Who.** Every two hours code looks for two who could meet (the mood of the day leans it, and a friend in low spirits is a reason to come, see `docs/MOOD.md`): acquaintances and closer, weighed by level and feeling; strangers only when something brings them together (see below); a trace is also the reason of a meeting between two who hardly know each other; two who fell out (feeling -3 or less) only when they were at least acquaintances, and then they come to have it out. At most three meetings a day for the app, one ahead per character, 20 hours between one character's meetings, four days between the same two. In a simulated month with four friends that gives more than 12 and fewer than 60.
- **Paths that crossed** (`tracesOf`, seven days back): an answer or the same topic on the forum, two likes or more, a comment under a public journal post, a group chat both write in, a chat of their own. The owner's rule: strangers with nothing between them stay strangers, and acquaintance grows out of the community, by itself or with a push. The page lists up to three such people (`maybe`) with "Bring them together".
- **By chance** (`chanceMeeting`): two who stand at the same place in these very hours start talking, one look in three; no plan ahead, the hours are the current ones.
- **How the community leads to it.** The Life plugin counts group chats, the characters' own chats and journal comments as talks (`communityEvents`), a stranger may now and then comment under a public journal post, two who have spoken start a chat of their own (`autoPair` in the chatter), and a forum topic that brought three together may become the Moderator's club (`topicGroups`). Each keeps its own switch in Settings > Community.
- **When.** A three-hour band from 2 to 40 hours ahead, never at night, in which both are online or away and the place is open. Hours promised to the user (`invites.json`) or taken by an aim's step elsewhere are left alone.
- **Where.** The place of a step of either one's aim comes first: the other comes along. Otherwise a draw that leans to the interests of the two. Not a place of kind workplace (unless the step is there), not a room of a flat.
- **The talk** is one model call, 10 to 60 minutes into the hours, so a user who comes along finds them there first: 6 to 10 lines, one sentence anyone may hear, how each one's feeling moved (-2 to 2). The messenger's model.
- **How it goes is drawn by code** (`turnOf`): left alone, three models out of three ended every quarrel in peace. An ordinary meeting is left to the model in 60%, goes slightly wrong in 20%, falls flat in 10%, goes better than expected in 10%; a quarrel is made up in 40%, unsettled in 35%, worse in 25%.
- **The user comes first.** An invitation to the user for the same hours cancels the meeting, and a scene with either of the two makes it wait. An app that was shut tells the meeting within a day after its hours; later it never was.
- **Dropped by code:** an explicit talk (`overCeiling`), fewer than four lines, one voice only. A second bad answer lets the meeting go.

## What the others read

| Who | What |
|---|---|
| City | `meetingNow`: both at the place, after an invitation to the user and before an aim; `meets` (a name) on a person in `GET /city`; `GET /city/listen` gives the whole talk during its hours (`via: "meeting"`) and `met`, the last three meetings of the place in one sentence each |
| Life | `metDay`: the shape of the next diary day (kind `met`; joined to an aim's step or an evening of waiting when there is one). `meetingEvents`: each line is a talk between the two for their people lists, and `feel` moves the feeling. No extra call |
| Growth | source `meet`. The diary day of a meeting (`dm-` ids) is not a second occasion |
| Prompts | `growthMeetLine` in the `growth-shared` block (every plugin that has it): whom they met in the last five days and what came of it, whom they meet in the next day. In the copy of the profile only |

What is said is heard in the town and may reach the forum, so the request holds nothing of a chat with the user and does not name the persona. It does hold the last two diary days, which are public in the same way.

## Where to look

`plugins/meetings/plugin.js` (its header has the format and the routes), `tabs/MeetingsSection.tsx`, `meetings-api.ts` (preview: `?screen=profiles&tab=life`, `&meet=none`), the opened place in `city/index.tsx` (preview: `?screen=city&district=centre&place=market`), Settings > Life `life.meetings`, `test/meetings.test.ts`, `scripts/meetings-check.mjs` (three meetings of two invented people on a real model, own API key). `meetings.json` is in Start over's "diaries" part; a deleted character takes its meetings along.

## Checked on real models (2026-12-23)

Before the draw: three models in Ukrainian and one in English, two meetings each, all eight filed; the voices kept apart and the second meeting went on from the first, but every one ended warmly. With the draw: two models in Ukrainian, three meetings each, all six filed, and the talk, the sentence and the feelings followed the drawn turn. One small model made mistakes in Ukrainian. Not checked: real characters, weeks of play, small local models.

## Not built

- Three or more at one meeting.
- A meeting the characters agree on in their own chats or on the forum (code picks it; what they write there is not read for plans).
- The user joining the talk as such: "Walk in" starts a scene, which does not know the meeting's lines.
