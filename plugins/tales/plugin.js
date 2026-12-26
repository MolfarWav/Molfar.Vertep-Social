/**
 * Town stories (docs/STORIES.md): now and then something odd happens in the town to three characters who know each other. It lasts some days.
 * Traces lie at places of the City or are overheard there; the user finds them, answers one question ("where did the kettle go?") and decides
 * whom to tell, or walks past. The ending differs. Built so far (step 1): three ready stories, played by code. No model call, and nothing of a
 * story reaches a prompt, so the characters do not speak of it in chats, scenes or on the forum yet.
 *
 * Data (this plugin is the only writer): tales.json
 *   {items: [Tale] (20, oldest first), nextAt}
 *   Tale {id, stock (a key of STOCK), cast: {a, b, c} (profile ids), state: "running"|"ended"|"dropped", day, lastDay, started, ended?,
 *         spots: [{id, place, slot (ms, the start of a 3-hour band), who: [two profile ids]}]    where and when a talk is set; a trace that lies somewhere has none
 *         seen: {<persona>: [clue ids]},   a persona knows only what it found itself ("you" = no persona)
 *         answer?: {option, tell: "a"|"b"|"", by}, ending?: "quiet"|"open"|"kept"|"wrong"|"walked"}
 *
 * A story text is never stored: it is made for the page in its language (`lang`) with the names the characters have now. What the view does not
 * send: the right answer, the truth, the endings (before the end), and the text of a trace that was not found.
 *
 * Routes (relative to /v1/apps/social; `lang` = "uk" or "en"):
 *   GET  /tales?lang=                         View {on, why: ""|"people"|"places", next (ms, 0 = none by itself), now: T | null, past: [T]}
 *   POST /tales/see {id, clue, lang}          a trace that is open now is found
 *   POST /tales/answer {id, option, tell, lang}   from ASK_FROM found traces on, once; ends the story
 *   POST /tales/start {lang}                  the next story begins now (one played before may come again)
 *   POST /tales/drop {id, lang}               the story stops with no ending
 *
 * The clock: `day` goes up by one on every local day on which the app runs, so a story waits for a user who is away. A talk is set for hours in
 * which both are free and the place is open; the city plugin puts them there (`taleNow`). Nobody heard it: it is set again.
 */

const ID = /^[A-Za-z0-9_-]{1,60}$/;
const FILE = "tales.json";
const HOUR_MS = 3600000;
const DAY_MS = 24 * HOUR_MS;
const BAND_MS = 3 * HOUR_MS;
const KEEP = 20;
/** The town rests this long between two stories. */
const REST_MS = 3 * DAY_MS;
/** How many traces the user has found before the question may be answered. */
export const ASK_FROM = 2;
const SLOT_MAX_MS = 40 * HOUR_MS;
const STATUSES = ["online", "away", "dnd", "na", "off"];
const LEVELS = ["stranger", "slight", "acquaintance", "penfriend", "friend", "close", "confidant"];
const ROLES = ["a", "b", "c"];
const ASSET = /^\/v1\/assets\/[A-Za-z0-9_-]{1,80}$/;

const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v) => (typeof v === "string" ? v.trim() : "");
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const ok = (json, status) => ({ status: status || 200, json });
const rid = () => Math.floor(Math.random() * 1e9).toString(36);
const readJson = (fsx, path, dflt) => {
  try {
    return JSON.parse(fsx.read(path));
  } catch {
    return dflt;
  }
};

// <clock-shared>
// One city clock: the pure time functions every plugin uses. Identical in chatter, city, clubs, crossings, forum, journal,
// life, messenger, scenes and stories, pinned by test/city-clock.test.ts: change every copy. `tz` is the user's offset as the browser
// reports it (minutes, UTC minus local: -120 for UTC+2), stored by the page in settings.json `tzOffset`; the sandbox cannot
// be trusted to know the machine's zone, so null falls back to the sandbox's own offset.
const offsetOf = (now, tz) => (Number.isFinite(tz) ? tz : new Date(now).getTimezoneOffset());
const localOf = (now, tz) => new Date(now - offsetOf(now, tz) * 60000);

/** The user's calendar day as YYYY-MM-DD. */
export function localDay(now, tz) {
  return localOf(now, tz).toISOString().slice(0, 10);
}

/** Minutes since local midnight, in the user's time. */
export function minutesOfDay(now, tz) {
  const local = localOf(now, tz);
  return local.getUTCHours() * 60 + local.getUTCMinutes();
}

/** The 3-hour band (0..7), the weekday (0 = Monday), the day, the band id "<day>#<band>" and the minute of the day of `now`, in the user's time. */
export function bandNow(now, tz) {
  const local = localOf(now, tz);
  const band = Math.floor(local.getUTCHours() / 3);
  const day = local.toISOString().slice(0, 10);
  return { band, weekday: (local.getUTCDay() + 6) % 7, day, id: day + "#" + band, minute: local.getUTCHours() * 60 + local.getUTCMinutes() };
}

/** Monday to Friday between 09:00 and 18:00 (bands 3, 4, 5): the hours a character may be at work. */
export const isWorkBand = (band, weekday) => weekday <= 4 && band >= 3 && band <= 5;

/** The status a profile has at `date`: schedule[band][day] (8 bands of 3 hours by 7 days from Monday), in the user's time. */
export function statusAt(schedule, date, tz) {
  const { band, weekday } = bandNow(date.getTime(), tz);
  const row = Array.isArray(schedule) ? schedule[band] : null;
  const s = Array.isArray(row) ? row[weekday] : null;
  return STATUSES.includes(s) ? s : "off";
}
// </clock-shared>
// ---------- the ready stories ----------

/**
 * STOCK[key] = {needs: {<place id>: <its kind>}, days, clues: [{id, day, place} | {id, day, talk: ["b", "c"], at: [place ids]}], options: 3 (the first is
 * the right one; the page gets them shuffled), text: {en, uk}}. The parts: a keeps the secret, b is the one it is about, c sees something. {a} {b} {c}
 * become names. a and b, and b and c know each other, so only those two pairs talk.
 *
 * Rules for a text: the app does not know a character's gender and cannot decline a name. In Ukrainian a name stands in the nominative and what a
 * character does is told in the present; in English it is "they". No deaths, no romance, nothing about who the characters are.
 */
const OUTDOORS = ["park", "square", "cafe", "riverside", "station"];
export const STOCK = {
  kettle: {
    needs: { cafe: "cafe", workshop: "workplace", shop: "shop" },
    days: 6,
    clues: [
      { id: "k1", day: 1, place: "cafe" },
      { id: "k2", day: 2, talk: ["b", "c"], at: OUTDOORS },
      { id: "k3", day: 3, place: "workshop" },
      { id: "k4", day: 4, place: "shop" },
    ],
    text: {
      en: {
        title: "The missing kettle",
        news: [
          [1, "The old blue kettle is gone from the cafe. It has stood by the window longer than anyone remembers, and {b} is not going to let it go."],
          [3, "Somebody has put a jar of flowers where the kettle stood. It does not help."],
          [5, "{b} is looking at new kettles in shop windows. None of them is blue."],
        ],
        ask: "Where did the kettle go?",
        options: ["{a} is mending it in secret", "It got broken, and {c} keeps quiet about it", "Somebody passing through took it along"],
        clues: {
          k1: "There is a clean round mark on the shelf by the window, and a tiny flake of blue enamel. Not one shard on the floor.",
          k2: [
            ["b", "The kettle again. Was there anything strange near the cafe that evening?"],
            ["c", "Only {a} with a big bag, in a great hurry. It was bread, supposedly."],
            ["b", "Bread doesn't clink."],
            ["c", "That is what I thought. It felt awkward to ask."],
          ],
          k3: "On the end bench lies a soldering iron, still warm, and a strip of new copper bent like a handle. A note beside it says: \"Do not touch. Nearly done.\"",
          k4: "The order book of the shop is open: \"Blue enamel, one small tin. Paid.\" In the margin somebody has added: \"A secret. Above all when {b} asks.\"",
        },
        truth: "There was a crack under the handle. {a} took the kettle away so that nobody would get burned, and is mending it in secret. The surprise is just taking longer than planned.",
        endings: {
          quiet: "You say quietly that you know everything, and {a} breathes out. Together you think of a way to keep the secret for one more evening. In the morning the kettle stands by the window, blue as before. {b} pours the first cup without a word. After that there are a great many words.",
          open: "{b} goes straight to the workshop. That is the end of the surprise: {a} is standing there with a brush and blue fingers. A few seconds of silence, then both of them laugh. They finish the paint together, and one side comes out a little crooked.",
          kept: "You tell nobody. Two days later the kettle is back in its place, and nobody can explain how. {a} looks at you over a cup for a second longer than needed. You both know.",
          wrong: "The guess goes round the town and turns out to be wrong. Two days later {a} brings the kettle back, mended, and the cafe goes awkwardly quiet. Then somebody simply puts the water on.",
          walked: "{b} buys a new kettle, a white one. The same morning {a} brings back the old one, already mended. Now two kettles stand by the window, and everyone feels a little awkward.",
        },
      },
      uk: {
        title: "Зниклий чайник",
        news: [
          [1, "Із кав'ярні зник старий синій чайник. Він стояв біля вікна довше, ніж хтось пам'ятає, і {b} так просто цього не лишить."],
          [3, "На місце чайника хтось поставив банку з квітами. Не допомогло."],
          [5, "{b} роздивляється нові чайники у вітринах. Синього немає."],
        ],
        ask: "Куди подівся чайник?",
        options: ["{a} потай його лагодить", "Чайник розбився, і {c} про це мовчить", "Його прихопив хтось проїжджий"],
        clues: {
          k1: "На полиці біля вікна чистий круглий слід і крихітна лусочка синьої емалі. На підлозі жодного уламка.",
          k2: [
            ["b", "Я знову про чайник. Того вечора біля кав'ярні було щось дивне?"],
            ["c", "Хіба що {a} з великою сумкою. І дуже поспіхом. Нібито по хліб."],
            ["b", "Хліб не дзенькає."],
            ["c", "От і мені так здалося. Але питати було незручно."],
          ],
          k3: "На крайньому верстаку лежить іще теплий паяльник і смужка нової міді, зігнута, мов ручка. Поруч записка: «Не чіпати. Майже готово».",
          k4: "У крамниці розгорнута книга замовлень: «Синя емаль, одна маленька бляшанка. Оплачено». На полях дописано: «Це секрет. Особливо коли питає {b}».",
        },
        truth: "Під ручкою чайника була тріщина. {a} забирає його, щоб ніхто не обпікся, і потай лагодить. Сюрприз просто затягнувся.",
        endings: {
          quiet: "Ти тихо кажеш, що все знаєш, і {a} з полегшенням видихає. Удвох ви вигадуєте, як протримати таємницю ще один вечір. Уранці чайник стоїть біля вікна, синій, як і був. {b} мовчки наливає першу чашку. А потім слів стає дуже багато.",
          open: "{b} одразу йде до майстерні. Сюрпризу кінець: {a} стоїть там із пензлем і синіми пальцями. Кілька секунд тиші, а тоді обоє сміються. Дофарбовують уже разом, і один бік виходить трохи кривий.",
          kept: "Ти нікому не кажеш ні слова. За два дні чайник знову на місці, і ніхто не може пояснити, як це сталося. {a} дивиться на тебе поверх чашки на секунду довше, ніж треба. Ви обоє знаєте.",
          wrong: "Здогадка обходить місто й виявляється хибною. За два дні {a} приносить полагоджений чайник, і в кав'ярні западає незручна тиша. Потім хтось просто ставить воду.",
          walked: "{b} купує новий чайник, білий. Того ж ранку {a} приносить старий, уже полагоджений. Тепер біля вікна стоять два чайники, і всім трохи ніяково.",
        },
      },
    },
  },
  light: {
    needs: { library: "library", shop: "shop" },
    days: 7,
    clues: [
      { id: "l1", day: 1, place: "library" },
      { id: "l2", day: 2, talk: ["b", "c"], at: OUTDOORS },
      { id: "l3", day: 3, place: "shop" },
      { id: "l4", day: 4, talk: ["a", "b"], at: OUTDOORS },
      { id: "l5", day: 5, place: "library" },
    ],
    text: {
      en: {
        title: "The light in the library",
        news: [
          [1, "The library is shut for the night, but a light burns there. {c} says it is a ghost. {b} does not believe in ghosts."],
          [3, "Somebody has left a saucer of biscuits on the library steps, \"for the ghost\". By morning it is empty."],
          [5, "Half the town now happens to stroll past the library in the evening."],
        ],
        ask: "Who is in the library at night?",
        options: ["{a} is learning to play and is shy about it", "{c} is playing a joke on everyone", "Somebody has nowhere to sleep"],
        clues: {
          l1: "On the windowsill of the far room stands a cup of tea, half drunk, with a slice of lemon. An odd sort of ghost.",
          l2: [
            ["c", "I tell you, it hums. The same three notes, over and over."],
            ["b", "Ghosts don't trip over the fourth one."],
            ["c", "Maybe it is a ghost with no ear for music."],
            ["b", "Or somebody would rather we did not hear."],
          ],
          l3: "On the notice board at the shop: \"Wanted: the very easiest piano pieces. Please leave them at the counter and ask no questions.\"",
          l4: [
            ["b", "You have been yawning all day. Where are you at night?"],
            ["a", "Reading."],
            ["b", "And why are your fingers running about on the table?"],
            ["a", "...They are reading too."],
          ],
          l5: "In the far room there is dust on everything but the lid of the old piano. Under the lid, in pencil: \"Tuesday: 4 notes. Friday: 7!\"",
        },
        truth: "{a} has a key and comes at night to learn to play the old piano. Nobody was to know until at least one tune came out right.",
        endings: {
          quiet: "You say that the fourth note is nearly clean now. {a} goes red, but the next night there is somebody listening. A week later the library door stands open on purpose, and the light burns for everyone.",
          open: "{b} cannot keep it in. In the evening a small crowd gathers under the window, and at the end somebody claps. The light goes out at once. But the next night it burns again: nobody was laughing, after all.",
          kept: "You keep it to yourself, and now and then you walk past the library late. One night the whole tune sounds, from the first note to the last. Only you know how many nights it took.",
          wrong: "You share your guess, and at night half the town goes to check it. All they find is an open piano and a cup of warm tea. In the morning {a} owns up to everything. The town has one request only: play it.",
          walked: "The light burns for a few more nights and then goes out. {c} tells everyone that the ghost has moved away. Only the lid of the old piano in the far room has no dust on it.",
        },
      },
      uk: {
        title: "Світло в бібліотеці",
        news: [
          [1, "Бібліотека на ніч зачинена, але там горить світло. {c} каже, що це привид. {b} у привидів не вірить."],
          [3, "На сходах бібліотеки хтось лишив блюдце з печивом «для привида». Уранці воно порожнє."],
          [5, "Увечері пів міста тепер випадково прогулюється повз бібліотеку."],
        ],
        ask: "Хто вночі в бібліотеці?",
        options: ["{a} вчиться грати й соромиться", "{c} усіх розігрує", "Комусь ніде ночувати"],
        clues: {
          l1: "На підвіконні дальньої кімнати стоїть чашка з недопитим чаєм і скибкою лимона. Дивний якийсь привид.",
          l2: [
            ["c", "Кажу ж, воно гуде. Ті самі три ноти, знову і знову."],
            ["b", "Привиди не спотикаються на четвертій."],
            ["c", "Може, це привид без слуху."],
            ["b", "Або хтось дуже не хоче, щоб ми почули."],
          ],
          l3: "На дошці оголошень у крамниці: «Шукаю найпростіші ноти для піаніно. Лишіть, будь ласка, на касі й нічого не питайте».",
          l4: [
            ["b", "Ти цілий день позіхаєш. Де ти ночами?"],
            ["a", "Читаю."],
            ["b", "А пальці чого по столу бігають?"],
            ["a", "...Теж читають."],
          ],
          l5: "У дальній кімнаті пил на всьому, крім кришки старого піаніно. Під кришкою олівцем: «Вівторок: 4 ноти. П'ятниця: 7!»",
        },
        truth: "{a} має ключ і приходить уночі вчитися грати на старому піаніно. Ніхто не мав знати, доки не вийде хоча б одна мелодія.",
        endings: {
          quiet: "Ти кажеш, що четверта нота вже майже чиста. {a} червоніє, але наступної ночі грає вже не на самоті. А за тиждень двері бібліотеки навмисно відчинені, і світло горить для всіх.",
          open: "{b} не втримує таємниці. Увечері під вікном збирається гурт, і наприкінці хтось плескає. Світло миттю гасне. Та наступної ночі горить знову: ніхто ж не сміявся.",
          kept: "Ти лишаєш це при собі й часом пізно проходиш повз бібліотеку. Однієї ночі мелодія звучить уся, від першої ноти до останньої. Тільки ти знаєш, скільки ночей на це пішло.",
          wrong: "Ти ділишся здогадкою, і вночі пів міста йде її перевіряти. Там лише відкрите піаніно й теплий чай. Уранці {a} в усьому зізнається. У відповідь просять про одне: зіграти.",
          walked: "Світло горить іще кілька ночей, а потім гасне. {c} усім розповідає, що привид переїхав. І тільки на кришці старого піаніно в дальній кімнаті немає пилу.",
        },
      },
    },
  },
  boats: {
    needs: { square: "custom", riverside: "park", station: "custom" },
    days: 7,
    clues: [
      { id: "b1", day: 1, place: "square" },
      { id: "b2", day: 2, talk: ["b", "c"], at: OUTDOORS },
      { id: "b3", day: 3, place: "riverside" },
      { id: "b4", day: 4, talk: ["a", "b"], at: OUTDOORS },
      { id: "b5", day: 5, place: "station" },
    ],
    text: {
      en: {
        title: "Paper boats",
        news: [
          [1, "Every morning a paper boat floats in the fountain on the square. Inside each there is half a sentence, and nobody sees who lets them go."],
          [3, "{c} collects the boats and dries them on a windowsill. The row is getting longer."],
          [5, "This morning there were two boats, and they floated side by side."],
        ],
        ask: "What are the boats for?",
        options: ["{a} is saying sorry and does not dare to do it aloud", "{c} is making up a game for the whole town", "It is an advertisement for boat trips"],
        clues: {
          b1: "One boat is stuck at the edge of the fountain. Inside, in small even letters: \"...and I still remember the weather that day.\"",
          b2: [
            ["c", "I put them in order. It is not a poem. Somebody is talking to somebody."],
            ["b", "Then why the fountain and not the door?"],
            ["c", "Because nobody has to open a fountain."],
            ["b", "...Show me the one about the pier again."],
          ],
          b3: "A date from last summer is scratched on the last board of the pier. Next to it, under a stone, lie two tickets for the rowing boats. Never used.",
          b4: [
            ["b", "Strange, those boats. You don't know whose they are?"],
            ["a", "No. Is the paper nice, at least?"],
            ["b", "The paper is nice. But one could say it aloud, too."],
            ["a", "Maybe that takes some courage first."],
          ],
          b5: "In the waiting room a sheet of paper lies on a bench, all of it crossed out. One line is left: \"That day I was waited for in vain. I do not know how to begin.\"",
        },
        truth: "There was a promise once: {a} and {b}, a whole day on the river. {a} forgot, and {b} waited on the pier alone. How does one begin after that? So every morning a beginning floats in the fountain.",
        endings: {
          quiet: "You say that the boats have arrived. {a} does not let the next one go in the fountain but brings it in person, and at last the sentence in it is whole. On Sunday, from morning till dark, there is one boat for two on the river.",
          open: "{b} folds a boat too and lets it go at dawn. There is one word inside: \"Sunday?\" {a} stands by the fountain for a long time, and then runs for the tickets.",
          kept: "You tell nobody. The boats float for three more days, and then {b} comes to the square before sunrise and simply waits. Nobody hears what is said there. But from then on the fountain is empty.",
          wrong: "The town likes your version, and for a whole day everyone folds boats. There are forty of them by now, and {b} still finds the one that matters. Not at once, but finds it.",
          walked: "The boats come for a few more days, and then the fountain is drained for cleaning. {a} folds the last one and leaves it on the pier. Whether somebody finds it, nobody knows yet.",
        },
      },
      uk: {
        title: "Паперові кораблики",
        news: [
          [1, "Щоранку у фонтані на площі плаває паперовий кораблик. У кожному пів речення, і ніхто не бачить, хто їх пускає."],
          [3, "{c} збирає кораблики й сушить їх на підвіконні. Рядочок дедалі довший."],
          [5, "Сьогодні вранці корабликів два, і пливуть вони поруч."],
        ],
        ask: "Навіщо ці кораблики?",
        options: ["Так {a} перепрошує, бо вголос не наважується", "{c} вигадує гру для всього міста", "Це реклама прогулянок на човні"],
        clues: {
          b1: "Один кораблик застряг біля краю фонтана. Усередині дрібним рівним почерком: «...і я досі пам'ятаю, яка тоді була погода».",
          b2: [
            ["c", "Я складаю їх по порядку. Це не вірш. Тут хтось до когось говорить."],
            ["b", "То чому фонтан, а не двері?"],
            ["c", "Бо фонтан не треба відчиняти."],
            ["b", "...Покажи ще раз той, що про пірс."],
          ],
          b3: "На останній дошці пірса видряпано дату з минулого літа. Поруч під камінцем два квитки на прокат човнів. Невикористані.",
          b4: [
            ["b", "Дивні ці кораблики. Не знаєш, чиї вони?"],
            ["a", "Ні. А папір хоч гарний?"],
            ["b", "Папір гарний. Та можна було б і вголос."],
            ["a", "Може, на це ще треба назбирати сміливості."],
          ],
          b5: "У залі очікування на лавці лежить аркуш, увесь перекреслений. Цілим лишився один рядок: «Того дня на мене чекали дарма. Не знаю, з чого почати».",
        },
        truth: "Колись була обіцянка: {a} і {b}, цілий день на річці. {a} забуває, а {b} чекає на пірсі на самоті. З чого після такого почати розмову? Тож початок щоранку плаває у фонтані.",
        endings: {
          quiet: "Ти кажеш, що кораблики вже дійшли. Наступний {a} не пускає у фонтан, а приносить у руках, і речення в ньому нарешті ціле. У неділю від ранку до темряви на річці видно один човен на двох.",
          open: "{b} теж складає кораблик і на світанку пускає його. Усередині одне слово: «Неділя?» {a} довго стоїть біля фонтана, а потім біжить по квитки.",
          kept: "Ти нікому не кажеш. Кораблики плавають іще три дні, а тоді {b} приходить на площу вдосвіта й просто чекає. Ніхто не чує, про що там розмова. Але відтоді фонтан порожній.",
          wrong: "Місту твоя версія подобається, і цілий день усі складають кораблики. Їх уже сорок, та {b} все одно знаходить серед них той самий. Не одразу, але знаходить.",
          walked: "Кораблики припливають іще кілька днів, а потім фонтан спускають на чистку. {a} складає останній і лишає його на пірсі. Чи хтось його знайде, поки невідомо.",
        },
      },
    },
  },
};
const ENDINGS = ["quiet", "open", "kept", "wrong", "walked"];

// ---------- settings, profiles, places ----------

export function readSettings(fsx) {
  const r = readJson(fsx, "settings.json", null);
  const raw = isObj(r) ? r : {};
  const l = isObj(raw.life) ? raw.life : {};
  return { on: l.on !== false && l.tales !== false, tz: typeof raw.tzOffset === "number" && Math.abs(raw.tzOffset) <= 840 ? raw.tzOffset : null };
}

function rawProfile(fsx, id) {
  if (!ID.test(String(id))) return null;
  const p = readJson(fsx, "profiles/" + id + ".json", null);
  return isObj(p) && str(p.name) && p.source !== "persona" ? p : null;
}
const livesOn = (p) => !isObj(p.life) || p.life.on !== false;
function profileIds(fsx) {
  try {
    return fsx.list("profiles").filter((n) => /^[A-Za-z0-9_-]{1,60}\.json$/.test(n)).map((n) => n.slice(0, -5)).filter((id) => rawProfile(fsx, id)).sort();
  } catch {
    return [];
  }
}

/** The active persona's id, "you" with none. */
function personaOf(fsx) {
  const you = readJson(fsx, "you.json", null);
  return isObj(you) && typeof you.active === "string" && ID.test(you.active) ? you.active : "you";
}

/** The places of the town by id (never a room of an apartment). */
function townPlaces(fsx) {
  const town = readJson(fsx, "city/places.json", null);
  if (!isObj(town) || !Array.isArray(town.places)) return new Map();
  const flats = new Set((Array.isArray(town.districts) ? town.districts : []).filter((d) => isObj(d) && d.kind === "apartment").map((d) => d.id));
  return new Map(town.places.filter((p) => isObj(p) && ID.test(String(p.id)) && !flats.has(p.district) && Array.isArray(p.open)).map((p) => [p.id, p]));
}
/** A story is told of certain places: they must be there and still be what they were. */
const fits = (stock, places) => Object.entries(stock.needs).every(([id, kind]) => places.has(id) && places.get(id).kind === kind) && stock.clues.every((c) => !c.talk || c.at.some((id) => places.has(id)));

function hash01(seed) {
  let h = 0x811c9dc5;
  const s = String(seed);
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

// ---------- the file ----------

function cleanTale(x) {
  if (!isObj(x) || !ID.test(String(x.id)) || !Object.prototype.hasOwnProperty.call(STOCK, String(x.stock)) || !isObj(x.cast) || !ROLES.every((r) => ID.test(String(x.cast[r])))) return null;
  const known = STOCK[x.stock].clues.map((c) => c.id);
  const seen = {};
  for (const [who, list] of Object.entries(isObj(x.seen) ? x.seen : {})) if (ID.test(who) && Array.isArray(list)) seen[who] = known.filter((id) => list.includes(id));
  const spots = (Array.isArray(x.spots) ? x.spots : []).filter((s) => isObj(s) && known.includes(s.id) && ID.test(String(s.place)) && Number.isFinite(s.slot)).map((s) => ({ id: s.id, place: s.place, slot: s.slot, who: (Array.isArray(s.who) ? s.who : []).filter((w) => ID.test(String(w))).slice(0, 2) }));
  const state = ["running", "ended", "dropped"].includes(x.state) ? x.state : "dropped";
  const a = isObj(x.answer) && [0, 1, 2].includes(x.answer.option) ? { option: x.answer.option, tell: ["a", "b"].includes(x.answer.tell) ? x.answer.tell : "", by: ID.test(String(x.answer.by)) ? x.answer.by : "you" } : null;
  return {
    id: x.id,
    stock: x.stock,
    cast: { a: x.cast.a, b: x.cast.b, c: x.cast.c },
    state,
    day: Math.max(1, Math.floor(num(x.day))),
    lastDay: str(x.lastDay),
    started: num(x.started),
    spots,
    seen,
    ...(a ? { answer: a } : {}),
    ...(state === "ended" ? { ending: ENDINGS.includes(x.ending) ? x.ending : "walked", ended: num(x.ended) } : {}),
  };
}

export function readTales(fsx) {
  const d = readJson(fsx, FILE, null);
  const o = isObj(d) ? d : {};
  return { items: (Array.isArray(o.items) ? o.items : []).map(cleanTale).filter(Boolean), nextAt: num(o.nextAt) };
}
const writeTales = (fsx, d) => fsx.write(FILE, JSON.stringify({ ...d, items: d.items.slice(-KEEP) }, null, 2));
const runningOf = (d) => d.items.find((x) => x.state === "running") || null;

// ---------- who it happens to ----------

/** How well two know each other (the Life plugin's lists, read only): the higher level of the two as a number, or -1 when they are strangers or at odds. */
function bond(fsx, a, b) {
  const of = (x, y) => {
    const d = readJson(fsx, "life/people/" + x + ".json", null);
    const p = isObj(d) && Array.isArray(d.people) ? d.people.find((q) => isObj(q) && q.key === "c:" + y) : null;
    return p ? { level: Math.max(0, LEVELS.indexOf(p.lvl)), feel: num(p.feel) } : { level: 0, feel: 0 };
  };
  const [x, y] = [of(a, b), of(b, a)];
  return Math.max(x.level, y.level) < 1 || Math.min(x.feel, y.feel) <= -3 ? -1 : Math.max(x.level, y.level);
}

/** Three for a story: a and b, and b and c know each other and are not at odds. Those who were not in the last story first. Null with none. */
export function pickCast(fsx, d, seed) {
  const ids = profileIds(fsx).filter((id) => livesOn(rawProfile(fsx, id)));
  const last = d.items[d.items.length - 1];
  const lately = new Set(last ? ROLES.map((r) => last.cast[r]) : []);
  const bonds = new Map();
  const knows = (a, b) => {
    const k = a < b ? a + "|" + b : b + "|" + a;
    if (!bonds.has(k)) bonds.set(k, bond(fsx, a, b));
    return bonds.get(k);
  };
  const cands = [];
  for (const b of ids) {
    const near = ids.filter((x) => x !== b && knows(x, b) >= 1);
    for (const a of near) for (const c of near) if (a !== c) cands.push({ cast: { a, b, c }, w: (knows(a, b) + knows(b, c)) * [a, b, c].reduce((w, x) => (lately.has(x) ? w * 0.3 : w), 1) });
  }
  let r = hash01(seed + "|cast") * cands.reduce((n, c) => n + c.w, 0);
  for (const c of cands) {
    r -= c.w;
    if (r < 0) return c.cast;
  }
  return cands.length ? cands[cands.length - 1].cast : null;
}

/** The ready story that comes next. By itself each comes once; `again` (the user's button) also takes the one played longest ago. "" = none. */
function pickStock(d, places, seed, again) {
  const can = Object.keys(STOCK).filter((k) => fits(STOCK[k], places));
  const played = (k) => d.items.map((x) => x.stock).lastIndexOf(k);
  const fresh = can.filter((k) => played(k) < 0);
  if (fresh.length) return fresh[Math.floor(hash01(seed + "|stock") * fresh.length)];
  return again && can.length ? can.sort((x, y) => played(x) - played(y))[0] : "";
}

/** Begins a story: {tale} or {why: "people"|"places"|"played"}. */
export function beginTale(fsx, d, now, tz, again) {
  const seed = "tale|" + now;
  const places = townPlaces(fsx);
  const stock = pickStock(d, places, seed, again);
  if (!stock) return { why: Object.keys(STOCK).some((k) => fits(STOCK[k], places)) ? "played" : "places" };
  const cast = pickCast(fsx, d, seed);
  if (!cast) return { why: "people" };
  return { tale: { id: "ta-" + now.toString(36) + "-" + rid(), stock, cast, state: "running", day: 1, lastDay: localDay(now, tz), started: now, spots: [], seen: {} } };
}

// ---------- the days ----------

// <fest-shared>
/**
 * The evenings of the town the character `id` goes to (the festivals plugin's `festivals.json`, read only; docs/FESTIVALS.md), oldest first:
 * [{id, kind, what, place, name, slot, host, persona, with, others (names), state, done}]; [] when they are switched off. `what` is the evening in words, as the
 * character would hear it. Identical in every plugin that reads it: test/festivals.test.ts pins the copies.
 */
function festivalsOf(fsx, id) {
  const d = readJson(fsx, "festivals.json", null);
  const me = (x) => x.people.find((p) => isObj(p) && p.id === id && p.answer === "yes");
  const list = (isObj(d) && Array.isArray(d.items) ? d.items : []).filter((x) => isObj(x) && (x.state === "ahead" || x.state === "held") && Number.isFinite(x.slot) && ID.test(String(x.place)) && Array.isArray(x.people) && me(x));
  if (!list.length) return [];
  const s = readJson(fsx, "settings.json", null);
  if (isObj(s) && isObj(s.life) && (s.life.on === false || s.life.festivals === false)) return [];
  const words = (v) => String(v || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
  const nameOf = (x) => (ID.test(String(x)) ? words((readJson(fsx, "profiles/" + x + ".json", null) || {}).name) : "");
  return list.map((x) => ({
    id: String(x.id),
    kind: String(x.kind),
    what: x.kind === "fair" ? "the town's fair" : x.kind === "concert" ? "a concert for the whole town" : x.kind === "party" ? "a party at somebody's home" : x.host === id ? "your own birthday party" : nameOf(x.host) + "'s birthday party",
    place: x.place,
    name: words(x.name),
    slot: x.slot,
    host: String(x.host || ""),
    persona: String(x.persona || ""),
    with: nameOf(me(x).with),
    others: x.people.filter((p) => isObj(p) && p.answer === "yes" && p.id !== id && p.id !== me(x).with).map((p) => nameOf(p.id)).filter(Boolean).slice(0, 5),
    state: x.state,
    done: Number.isFinite(x.done) ? x.done : 0,
  }));
}
// </fest-shared>

/** The hours an invitation to the user, a meeting, an evening of the town or a step of an aim already takes. */
function takenBy(fsx, id) {
  const out = new Set();
  const g = readJson(fsx, "goals/" + id + ".json", null);
  const step = isObj(g) && g.paused !== true && isObj(g.goal) && Array.isArray(g.goal.steps) ? g.goal.steps.find((s) => isObj(s) && s.state === "wait") : null;
  if (step && num(step.slot)) out.add(step.slot);
  const list = (file) => {
    const f = readJson(fsx, file, null);
    return (isObj(f) && Array.isArray(f.items) ? f.items : []).filter(isObj);
  };
  for (const x of list("invites.json")) if (x.profile === id && ["draft", "asked", "yes"].includes(x.state) && num(x.slot)) out.add(x.slot);
  for (const x of list("meetings.json")) if ((x.a === id || x.b === id) && x.state === "ahead" && num(x.slot)) out.add(x.slot);
  for (const f of festivalsOf(fsx, id)) out.add(f.slot);
  return out;
}

/** The next hours in which both are awake and free and one of the places is open: {place, slot} or null. Never the hours of now: the city has already said who is where. */
export function talkSpot(fsx, who, at, now, tz, seed) {
  const places = townPlaces(fsx);
  const people = who.map((id) => rawProfile(fsx, id));
  if (people.some((p) => !p)) return null;
  const taken = who.map((id) => takenBy(fsx, id));
  const { minute } = bandNow(now, tz);
  const start = now - (minute % 180) * 60000 - (now % 60000);
  for (let k = 1; start + k * BAND_MS - now <= SLOT_MAX_MS; k++) {
    const slot = start + k * BAND_MS;
    const { band, weekday } = bandNow(slot + 60000, tz);
    if (band < 2 || taken.some((t) => t.has(slot)) || people.some((p) => !["online", "away"].includes(statusAt(p.schedule, new Date(slot + 60000), tz)))) continue;
    const open = at.filter((id) => places.has(id) && Array.isArray(places.get(id).open[band]) && places.get(id).open[band][weekday] === 1);
    if (open.length) return { place: open[Math.floor(hash01(seed + "|" + slot) * open.length)], slot };
  }
  return null;
}

const found = (x, clue) => Object.values(x.seen).some((l) => l.includes(clue));

/** Sets the hours of the talks whose day has come, and again when nobody heard one. Returns whether something changed. */
function setTalks(fsx, x, now, tz) {
  let changed = false;
  for (const c of STOCK[x.stock].clues) {
    if (!c.talk || c.day > x.day || found(x, c.id)) continue;
    const old = x.spots.find((s) => s.id === c.id);
    if (old && now < old.slot + BAND_MS) continue;
    const who = c.talk.map((r) => x.cast[r]);
    const spot = talkSpot(fsx, who, c.at, now, tz, x.id + c.id);
    if (!spot) continue;
    x.spots = [...x.spots.filter((s) => s.id !== c.id), { id: c.id, ...spot, who }];
    changed = true;
  }
  return changed;
}

function endTale(d, x, ending, now) {
  Object.assign(x, { state: "ended", ending, ended: now });
  d.nextAt = now + REST_MS;
}

// ---------- the view ----------

const langOf = (v) => (v === "uk" ? "uk" : "en");

/** Whether a trace can be found now: "seen", "open", "ahead" (a talk with its hours set), or "" (its day or hours have not come). */
export function clueState(fsx, x, c, persona, now, tz) {
  if ((x.seen[persona] || []).includes(c.id)) return "seen";
  if (x.state !== "running" || c.day > x.day) return "";
  if (!c.talk) return "open";
  const s = x.spots.find((y) => y.id === c.id);
  if (!s || now >= s.slot + BAND_MS) return "";
  if (now < s.slot) return "ahead";
  // both must be there: an invitation of the user's takes one of them away
  const d = readJson(fsx, "city/now.json", null);
  const where = isObj(d) && d.id === bandNow(now, tz).id && isObj(d.where) ? d.where : {};
  return s.who.length === 2 && s.who.every((id) => where[id] === s.place) ? "open" : "";
}

function taleView(fsx, x, lang, persona, now, tz) {
  const stock = STOCK[x.stock];
  const text = stock.text[lang];
  const people = {};
  for (const r of ROLES) {
    const p = readJson(fsx, "profiles/" + x.cast[r] + ".json", null) || {};
    people[r] = { id: x.cast[r], name: str(p.name).replace(/[<>{}]/g, "").slice(0, 60) || "?", hue: num(p.hue), picture: typeof p.picture === "string" && ASSET.test(p.picture) ? p.picture : "" };
  }
  const say = (s) => s.replace(/\{([abc])\}/g, (_, r) => people[r].name);
  const over = x.state === "ended";
  const clues = stock.clues.map((c) => {
    const state = clueState(fsx, x, c, persona, now, tz);
    const spot = x.spots.find((s) => s.id === c.id);
    const body = text.clues[c.id];
    return {
      id: c.id,
      kind: c.talk ? "talk" : "place",
      state,
      place: state ? c.place || (spot ? spot.place : "") : "",
      ...(c.talk && spot && (state === "ahead" || state === "open") ? { slot: spot.slot } : {}),
      ...(state === "seen" ? (c.talk ? { lines: body.map(([r, s]) => ({ by: people[r].id, name: people[r].name, hue: people[r].hue, picture: people[r].picture, text: say(s) })) } : { text: say(body) }) : {}),
    };
  });
  // the same order every time, and not the right one first every time
  const order = [0, 1, 2].sort((i, j) => hash01(x.id + "|" + i) - hash01(x.id + "|" + j));
  const seen = clues.filter((c) => c.state === "seen").length;
  return {
    id: x.id,
    title: text.title,
    news: say(text.news.filter(([day]) => day <= x.day).pop()[1]),
    cast: ROLES.map((r) => people[r]),
    day: Math.min(x.day, stock.days),
    days: stock.days,
    clues,
    ask: say(text.ask),
    options: order.map((i) => ({ id: i, text: say(text.options[i]) })),
    tell: ["a", "b"].map((r) => ({ id: r, name: people[r].name })),
    left: Math.max(0, ASK_FROM - seen),
    ...(over ? { ending: { id: x.ending, text: say(text.endings[x.ending]) }, truth: say(text.truth), ended: num(x.ended), ...(x.answer ? { answer: say(text.options[x.answer.option]), right: x.answer.option === 0 } : {}) } : {}),
  };
}

export function talesView(fsx, asked, now) {
  const lang = langOf(asked);
  const { on, tz } = readSettings(fsx);
  const d = readTales(fsx);
  const persona = personaOf(fsx);
  const running = runningOf(d);
  let why = "";
  let next = 0;
  if (on && !running) {
    const r = beginTale(fsx, d, now, tz, false);
    // "played": nothing comes by itself any more, the button starts one again
    if (r.tale) next = Math.max(now, d.nextAt);
    else if (r.why !== "played") why = r.why;
    else if (!pickCast(fsx, d, "any")) why = "people";
  }
  return { on, why, next, now: on && running ? taleView(fsx, running, lang, persona, now, tz) : null, past: d.items.filter((x) => x.state === "ended").reverse().map((x) => taleView(fsx, x, lang, persona, now, tz)) };
}

// ---------- routes ----------

export function handleRoute(req, host) {
  if (!host || !host.fs) return ok({ error: "no file access" }, 500);
  const fsx = host.fs;
  const [path, query] = String((req && req.path) || "").split("?");
  // the engine asks every plugin in turn and takes the first answer: another plugin's path gets null
  if (path !== "/tales" && !path.startsWith("/tales/")) return null;
  const now = Date.now();
  if (path === "/tales" && req.method === "GET") {
    const m = /(?:^|&)lang=([a-z]{2})/.exec(query || "");
    return ok(talesView(fsx, m ? m[1] : isObj(req.query) ? req.query.lang : "", now));
  }
  if (req.method !== "POST") return ok({ error: "not found" }, 404);
  const b = isObj(req.body) ? req.body : {};
  const { on, tz } = readSettings(fsx);
  const d = readTales(fsx);
  const x = runningOf(d);
  const done = () => {
    writeTales(fsx, d);
    return ok(talesView(fsx, b.lang, now));
  };
  if (path === "/tales/start") {
    if (!on) return ok({ error: "town stories are switched off in Settings" }, 409);
    if (x) return ok({ error: "a story is already going on" }, 409);
    const r = beginTale(fsx, d, now, tz, true);
    if (!r.tale) return ok({ error: r.why === "people" ? "a story needs three characters who know each other" : "the places of the ready stories are not in the town", code: r.why }, 409);
    d.items.push(r.tale);
    return done();
  }
  if (!["/tales/see", "/tales/answer", "/tales/drop"].includes(path)) return ok({ error: "not found" }, 404);
  if (!on || !x || x.id !== b.id) return ok({ error: "this story is not going on" }, 409);
  const persona = personaOf(fsx);
  if (path === "/tales/see") {
    const c = STOCK[x.stock].clues.find((y) => y.id === b.clue);
    const state = c ? clueState(fsx, x, c, persona, now, tz) : "";
    if (state === "seen") return ok(talesView(fsx, b.lang, now));
    if (state !== "open") return ok({ error: "there is nothing to find here now", code: "gone" }, 409);
    x.seen[persona] = [...(x.seen[persona] || []), c.id];
    return done();
  }
  if (path === "/tales/answer") {
    if (![0, 1, 2].includes(b.option) || !["a", "b", ""].includes(b.tell)) return ok({ error: "no such answer" }, 400);
    if ((x.seen[persona] || []).length < ASK_FROM) return ok({ error: "too little is known yet" }, 409);
    x.answer = { option: b.option, tell: b.tell, by: persona };
    endTale(d, x, b.option !== 0 ? "wrong" : b.tell === "a" ? "quiet" : b.tell === "b" ? "open" : "kept", now);
    return done();
  }
  Object.assign(x, { state: "dropped", spots: [] });
  d.nextAt = now + REST_MS;
  return done();
}

// ---------- onTick ----------

/** One tick: a story begins when the town has rested, its day moves on, its talks get their hours, and one nobody solved ends by itself. */
export function onTick(_ctx, host) {
  const fsx = host && host.fs ? host.fs : null;
  if (!fsx) return;
  const { on, tz } = readSettings(fsx);
  if (!on) return;
  const now = Date.now();
  const d = readTales(fsx);
  const x = runningOf(d);
  if (!x) {
    if (now < d.nextAt) return;
    const r = beginTale(fsx, d, now, tz, false);
    if (!r.tale) return;
    d.items.push(r.tale);
    writeTales(fsx, d);
    return;
  }
  // one of the three is gone (an empty list may be a failed read)
  if (profileIds(fsx).length && ROLES.some((r) => !rawProfile(fsx, x.cast[r]) || !livesOn(rawProfile(fsx, x.cast[r])))) {
    Object.assign(x, { state: "dropped", spots: [] });
    d.nextAt = now + REST_MS;
    writeTales(fsx, d);
    return;
  }
  let changed = false;
  const today = localDay(now, tz);
  if (today > x.lastDay) {
    x.day++;
    x.lastDay = today;
    changed = true;
  }
  if (x.day > STOCK[x.stock].days) endTale(d, x, "walked", now);
  else if (setTalks(fsx, x, now, tz)) changed = true;
  if (changed || x.state !== "running") writeTales(fsx, d);
}
