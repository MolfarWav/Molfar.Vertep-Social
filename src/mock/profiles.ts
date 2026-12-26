// Mock profiles for the Profiles screen. In the real app a name comes from the
// character's Soul, not from the card; `hue` is the avatar colour. Only Мавка has
// the full data the boards show; the others get a short About and a default week.
import { castArt, castPicture } from "@/mock/cast-art";
import { scheduleFor } from "@/mock/schedule";
import type { Status } from "@/mock/status";
import type { ImportRef } from "@/mock/profiles-import";

export type ProfileSource = "roleplay" | "own";

export interface Habit {
  id: string;
  text: string;
  /** "self": the profile wrote it; "you": the user added it. */
  by: "self" | "you";
  date?: string;
}

export interface VoiceForm {
  text: string;
  /** 0 short, 1 medium, 2 long */
  length: number;
  /** 0 never, 1 sometimes, 2 often */
  emoji: number;
  /** 0 informal ("на «ти»") .. 100 formal ("церемонно") */
  formality: number;
  never: string[];
  /** (#375) Words and turns of speech that are hers; up to 8 go into a prompt. */
  words: string[];
}

export interface ForumForm {
  rank: string;
  signature: string;
  /** 0..100 rarely .. often */
  frequency: number;
  opensOwn: boolean;
  repliesYou: boolean;
  repliesOthers: boolean;
  favourites: { name: string; on: boolean }[];
}

/** The three types of a character's art: waist-up, an avatar-portrait and full-length. */
export type ArtKind = "bust" | "portrait" | "full";
/** The expressions a type may have a picture for. */
export type ArtExpr = "neutral" | "smile" | "shy" | "sad" | "angry" | "surprised" | "laugh" | "sleepy" | "smirk" | "love" | "scared" | "disgust";

/** One wardrobe's pictures: the same three types as the everyday set. `name` and `note` describe a wardrobe to the person and to the model. */
export interface OutfitArt {
  /** Custom wardrobes only (the four stock ones are named by their id): at most 30 characters. */
  name?: string;
  /** When and how it is worn, one line of at most 120 characters ("a swimsuit for the beach and the pool"); a custom wardrobe needs one. */
  note?: string;
  bust?: Partial<Record<ArtExpr, string>>;
  portrait?: Partial<Record<ArtExpr, string>>;
  full?: Partial<Record<ArtExpr, string>>;
}

/**
 * The character's art: for each type a picture per expression (engine asset URLs) and which type the scene conversations use.
 * The avatar-portrait's "neutral" is not here: it is `ProfileForm.picture`, the one picture the whole app already reads.
 * These sets are the everyday wardrobe. `outfits` holds the others by id ("formal", "home", "underwear", "swim", or a custom "x1" to "x3");
 * `worn` is the one the pictures show now ("" = everyday). An outfit's avatar-portrait "neutral" is in the outfit itself.
 */
export interface ProfileArt {
  use?: ArtKind;
  bust?: Partial<Record<ArtExpr, string>>;
  portrait?: Partial<Record<ArtExpr, string>>;
  full?: Partial<Record<ArtExpr, string>>;
  outfits?: Record<string, OutfitArt>;
  worn?: string;
}

/** What goes on inside the character, read by the presets (docs/PRESETS.md, section 5): 0 to 100 numbers under the keys of a card's Soul tab, short lines and a coping sentence. */
export interface InnerForm {
  traits: Partial<Record<(typeof INNER_TRAITS)[number], number>>;
  spectra: Partial<Record<(typeof INNER_SPECTRA)[number], number>>;
  wants: string[];
  fears: string[];
  coping: string;
  soft: string[];
  /** How they think, a card's Cognition; absent when empty. */
  lived?: string;
  self?: string;
  blind?: string;
  think?: string;
}
export const INNER_MIND = ["lived", "self", "blind", "think"] as const;
export const INNER_TRAITS = ["dominance", "confidence", "shyness", "patience", "curiosity"] as const;
export const INNER_SPECTRA = ["introvert_extrovert", "cautious_reckless", "reserved_emotional", "lawful_rebellious", "suspicious_trusting", "pessimist_optimist"] as const;

/** Everything the editor changes. Saved on the phone with the save bar. */
export interface ProfileForm {
  nick: string;
  about: string;
  interests: string[];
  habits: Habit[];
  voice: VoiceForm;
  forum: ForumForm;
  /** The profile may add habits itself (the switch in the Habits tab). */
  habitsAuto: boolean;
  /** Life (issue #311): does the profile keep a diary, and does it follow the outside world. */
  life: { on: boolean; world: boolean };
  /** (#449 M4) a profile made from a Roleplay card hears that card's off-screen news (the forum may tell one item); off when absent. */
  rpNews?: boolean;
  /** "provider/model" used for this profile alone; "" = the app's model (Settings > Models). */
  model: string;
  /** How well the character knows you in the messenger: "" = the app default (Settings > Messenger), else "knows", "name" or "stranger". */
  knows?: "" | "knows" | "name" | "stranger";
  /** 18 or older: the only way a romantic tie is allowed (#366). Absent = not marked. */
  adult?: boolean;
  /** "MM-DD": the town holds an evening for it (docs/FESTIVALS.md); absent = not set. No year, so no age. */
  birthday?: string;
  /** Ids of the sticker and custom emoji packs this character may use (issue #329); none or absent = none. */
  stickerPacks?: string[];
  /** The image model for pictures this character sends; "" = the app's (Settings > Pictures). */
  imageModel: string;
  /** An engine asset URL ("/v1/assets/<id>") of a generated picture; "" = the letter avatar. */
  picture: string;
  /** The rest of the character's art (waist-up and full-length pictures, other expressions); absent = none. */
  art?: ProfileArt;
  /** Traits, wants, fears, coping and what matters (the About tab, "Inner life"); absent = none. */
  inner?: InnerForm;
  /** Short labels shown under the name in the list (at most 8, 24 characters each). */
  tags: string[];
  /** schedule[band][day]: 8 time bands (00-03 .. 21-24) by 7 days (Mon..Sun). */
  schedule: Status[][];
  /** (#453) The City place where the character works in its busy hours (a place id); "" or absent = none of its own. */
  workplace?: string;
}

export interface MockProfile extends ProfileForm {
  id: string;
  name: string;
  hue: number;
  source: ProfileSource;
  /** Roleplay profiles only: the card title and the day the vignette was taken. */
  card?: string;
  /** The day the profile was made or last updated from the card: "2026-11-09" (real) or a ready text (mock). */
  cardDate?: string;
  /** The fingerprint of the card text the profile was made from (the plugin sets it; "Update all" compares it). */
  cardHash?: string;
  /** Imported profiles: the card it was made from (the "Update from Roleplay" button reads it again). */
  from?: ImportRef;
}

const BANDS = 8;
const DAYS = 7;

/** Build a schedule from one day pattern for Mon-Fri and separate Sat and Sun patterns. */
function week(weekday: Status[], sat: Status[], sun: Status[]): Status[][] {
  return Array.from({ length: BANDS }, (_, r) =>
    Array.from({ length: DAYS }, (_, d) => (d < 5 ? weekday[r] : d === 5 ? sat[r] : sun[r])),
  );
}

const MAVKA_WEEKDAY: Status[] = ["off", "off", "off", "na", "na", "away", "online", "online"];
const MAVKA_SAT: Status[] = ["off", "off", "off", "away", "online", "online", "online", "dnd"];
const MAVKA_SUN: Status[] = ["off", "off", "off", "away", "away", "online", "online", "online"];

const DEFAULT_VOICE: VoiceForm = { text: "", length: 1, emoji: 1, formality: 30, never: [], words: [] };
const DEFAULT_FORUM: ForumForm = {
  rank: "",
  signature: "",
  frequency: 35,
  opensOwn: true,
  repliesYou: true,
  repliesOthers: true,
  favourites: [],
};

export function plain(id: string, name: string, hue: number, source: ProfileSource, about: string): MockProfile {
  return {
    id,
    name,
    hue,
    source,
    card: source === "roleplay" ? `${name} v2` : undefined,
    cardDate: source === "roleplay" ? "3 листопада" : undefined,
    nick: name,
    about,
    interests: [],
    habits: [],
    habitsAuto: true,
    life: { on: true, world: true },
    model: "",
    imageModel: "",
    picture: castPicture(id),
    ...(castArt(id) ? { art: castArt(id) } : {}),
    tags: [],
    voice: { ...DEFAULT_VOICE, never: [], words: [] },
    forum: { ...DEFAULT_FORUM, favourites: [] },
    // a week of its own, from the text and the id (the same code the engine runs for imports)
    schedule: scheduleFor(id, about),
  };
}

export const PROFILES: MockProfile[] = [
  {
    id: "mavka",
    name: "Мавка",
    hue: 150,
    source: "roleplay",
    card: "Мавка з озера v3",
    cardDate: "8 листопада",
    nick: "Мавка",
    about: "Мешканка озера. Говорить повільно, любить тишу й дрібні новини з берега.",
    interests: ["очерет", "вода", "чутки"],
    inner: { traits: { shyness: 80, patience: 75, curiosity: 60 }, spectra: { reserved_emotional: 25, pessimist_optimist: 60 }, wants: ["тиха осінь"], fears: ["пересохле озеро"], coping: "Замовкає і рахує очерет, поки не відпустить.", soft: ["її слово", "не терпить, коли поспішають"] },
    tags: ["озеро", "тиха", "стара знайома"],
    habits: [
      { id: "h1", text: "Пише вечорами, коротко", by: "self", date: "2 листопада" },
      { id: "h2", text: "Часто згадує Лісовика", by: "self", date: "5 листопада" },
      { id: "h3", text: "Не любить, коли її перебивають", by: "you" },
    ],
    habitsAuto: true,
    life: { on: true, world: true },
    model: "",
    imageModel: "",
    picture: castPicture("mavka"),
    art: castArt("mavka"),
    voice: {
      text: "Повільна, тиха, ставить крапки замість окликів. Рідко питає про себе.",
      length: 1,
      emoji: 0,
      formality: 30,
      never: ["капслок", "«ну типу»"],
      words: ["бережанка", "водичка"],
    },
    forum: {
      rank: "Мешканка озера",
      signature: "очерет, вода, чутки",
      frequency: 35,
      opensOwn: true,
      repliesYou: true,
      repliesOthers: true,
      favourites: [
        { name: "Гостьова хата", on: true },
        { name: "Береги й води", on: true },
        { name: "Базар", on: false },
      ],
    },
    schedule: week(MAVKA_WEEKDAY, MAVKA_SAT, MAVKA_SUN),
  },
  { ...plain("yaryna", "Ярина", 330, "roleplay", "Господиня хутора, тримає все в голові."), tags: ["хутір", "господиня"] },
  plain("lisovyk", "Лісовик", 100, "roleplay", "Говорить мало, але чує все в лісі."),
  plain("pereles", "Перелесник", 20, "roleplay", "Любить обманювати і любить, коли його ловлять."),
  plain("berehynia", "Берегиня", 190, "roleplay", "Береже човни й рибалок на переправі."),
  plain("domovyk", "Домовик", 40, "roleplay", "Сердиться, коли в хаті безладно."),
  plain("chuhaister", "Чугайстер", 260, "roleplay", "Ходить горами, ночами, з великим кроком."),
  plain("horpyna", "Горпина", 290, "roleplay", "Торгує на базарі й знає ціни всім."),
  { ...plain("vodianyk", "Водяник", 210, "own", "Мій власний персонаж для тестів."), tags: ["тест", "річка", "ворчун", "ніч"] },
  plain("motrya", "Мотря", 60, "own", "Сусідка з другої вулиці."),
  plain("panas", "Панас", 230, "own", "Старий дід, що пам’ятає всі повені."),
];

/** The profile's source label key suffix, used by the list and the editor. */
export const SOURCE_KEY: Record<ProfileSource, string> = {
  roleplay: "profiles.source.roleplay",
  own: "profiles.source.own",
};
