// The scenes' calls (plugin `scenes`, see plugins/scenes/plugin.js): a scene is a small roleplay session at a place of the City. In the design
// preview (`?screen=city&scene=1`) they answer from a fake kept in the page.
import { currentLang } from "@/i18n/index";
import { PREVIEW, call } from "@/lib/api";
import { castPicture, withCast } from "@/mock/cast-art";
import type { ProfileArt } from "@/mock/profiles";

export interface ScenePerson {
  id: string;
  name: string;
  hue: number;
  picture: string;
  art?: ProfileArt;
}

/** One entry of a scene's log: a line of a character (`by` is their id), of the user ("me") or of the narrator. */
export interface SceneEntry {
  id: string;
  by: string;
  name: string;
  hue: number;
  picture: string;
  at: number;
  say?: string;
  do?: string;
  /** The face the character wears for this line (one of `ART_EXPRS`). */
  mood?: string;
  /** Played while the user was away: the stamp of its turn. */
  off?: number;
  /** Said while the user was there and silent: the stamp of its turn. */
  hush?: number;
  mine: boolean;
}

export interface SceneOutcome {
  summary: string;
  facts: string[];
  mood: { id: string; name: string; text: string }[];
}

export interface SceneView {
  id: string;
  /** Where the scene began. */
  place: { id: string; name: string };
  /** Where its people are now, when they have gone on to another place. */
  at?: { id: string; name: string };
  state: "setup" | "active" | "ended";
  started: number;
  ended?: number;
  premise: string;
  participants: ScenePerson[];
  log: SceneEntry[];
  /** How many times the user has spoken. */
  turns: number;
  /** The characters are being written now. */
  pending: boolean;
  /** The last request failed; "Try again" asks it once more. */
  failed: boolean;
  /** The model felt the scene reached its end. */
  suggestEnd: boolean;
  /** The user has stepped away: the characters talk among themselves until the user comes back. */
  away?: boolean;
  /** The last turn was a silent one of the user's. */
  hush?: boolean;
  /** The user only watches: they are not in the scene (until their first words). */
  watch?: boolean;
  /** It never happened: nobody remembers it, and it is gone when the user leaves. */
  whatif?: boolean;
  outcome?: SceneOutcome;
  /** The user's persona name. */
  user: string;
}

/** A scene in a place's list (the place's earlier and current scenes). */
export interface SceneItem {
  id: string;
  place: { id: string; name: string };
  state: "setup" | "active" | "ended";
  started: number;
  ended?: number;
  turns: number;
  participants: { id: string; name: string; hue: number; picture: string }[];
  summary?: string;
  watch?: boolean;
  whatif?: boolean;
}

const param = (k: string): string => {
  if (!PREVIEW) return "";
  try {
    return new URLSearchParams(location.search).get(k) ?? "";
  } catch {
    return "";
  }
};

const text = (e: unknown): string => (e instanceof Error ? e.message : String(e));

// ---------- the preview's fake ----------

/** A plain grey person as a picture, so the stage has something to show in the preview (`?sceneart=bust|portrait|full`). */
const figure = (hue: number, kind: "bust" | "portrait" | "full"): string => {
  const h = kind === "portrait" ? "<circle cx='60' cy='46' r='34' fill='hsl(" + hue + " 45% 62%)'/><rect x='18' y='84' width='84' height='60' rx='30' fill='hsl(" + hue + " 40% 48%)'/>" : kind === "bust" ? "<circle cx='100' cy='70' r='44' fill='hsl(" + hue + " 45% 66%)'/><path d='M20 300 Q20 140 100 130 Q180 140 180 300Z' fill='hsl(" + hue + " 40% 46%)'/>" : "<circle cx='100' cy='60' r='34' fill='hsl(" + hue + " 45% 66%)'/><path d='M50 440 Q40 120 100 100 Q160 120 150 440Z' fill='hsl(" + hue + " 40% 46%)'/>";
  const vb = kind === "portrait" ? "0 0 120 144" : kind === "bust" ? "0 0 200 300" : "0 0 200 440";
  return "data:image/svg+xml;utf8," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='" + vb + "'>" + h + "</svg>");
};

const fakeCast = (): ScenePerson[] => {
  const kind = param("sceneart");
  const art = (hue: number): Pick<ScenePerson, "art" | "picture"> =>
    kind === "bust" || kind === "full"
      ? { picture: "", art: { use: kind, [kind]: { neutral: figure(hue, kind) } } as ProfileArt }
      : kind === "portrait"
        ? { picture: figure(hue, "portrait"), art: { use: "portrait" } as ProfileArt }
        : { picture: "" };
  const people: ScenePerson[] = [
    { id: "mavka", name: "Mavka", hue: 150, ...art(150) },
    { id: "lis", name: "Lis", hue: 30, ...art(30) },
  ];
  // the cast's own pictures, unless a grey figure was asked for (`?sceneart=`)
  return kind ? people : people.map(withCast);
};

const fakeScenes = new Map<string, SceneView>();
const fakeReplies = [
  { say: "Oh, you came after all. Sit, the tea is still warm.", do: "pushes a cup across the table" },
  { say: "The reeds sounded like a choir last night. <whisper>I could not sleep.</whisper>", do: "" },
  { say: "Ha. I told them the fox would be in the garden again.", do: "grins into the cup" },
];

function fakeScene(id: string, place: { id: string; name: string }, people: ScenePerson[]): SceneView {
  const now = Date.now();
  const first = people[0]!;
  const ended = param("scene") === "summary" && id === "sc-demo";
  const log: SceneEntry[] = [
    { id: "n1", by: "narrator", name: "", hue: 0, picture: "", at: now - 600000, do: "A rainy afternoon at the cafe. Mavka sits by the window with a cup of tea, and the table across from her is free.", mine: false },
    { id: "e1", by: first.id, name: first.name, hue: first.hue, picture: first.picture, at: now - 590000, say: "Is this seat taken?", do: "moves her cup", mine: false },
  ];
  if (ended || param("scene") === "turns") {
    log.push({ id: "m1", by: "me", name: "Ann", hue: 210, picture: "", at: now - 500000, say: "Not at all, please.", mine: true });
    log.push({ id: "n2", by: "narrator", name: "", hue: 0, picture: "", at: now - 481000, do: "Rain drums on the window; the lamp over the counter flickers once.", mine: false });
    log.push({ id: "e2", by: first.id, name: first.name, hue: first.hue, picture: first.picture, at: now - 480000, say: "Thank you. The rain has been going on <stretch>since the morning</stretch>.", do: "sits down", mine: false });
    // two people answer in one turn: the lines are read one at a time
    const next = people[1] ?? first;
    log.push({ id: "e3", by: next.id, name: next.name, hue: next.hue, picture: next.picture, at: now - 479000, say: "Then stay until it stops. I bet it will not before dark.", do: "", mood: "smirk", mine: false });
  }
  return {
    id,
    place,
    state: ended ? "ended" : "active",
    started: now - 600000,
    ...(ended ? { ended: now - 60000 } : {}),
    premise: "A rainy afternoon at the cafe. Mavka sits by the window with a cup of tea, and the table across from her is free.",
    participants: people,
    log,
    turns: log.filter((e) => e.by === "me").length,
    pending: false,
    failed: false,
    suggestEnd: false,
    ...(ended ? { outcome: { summary: "Ann and Mavka shared a table at the cafe and talked about the rain and the reeds. Mavka promised to show Ann the old bridge on Friday.", facts: ["Mavka will show Ann the old bridge on Friday", "Mavka cannot sleep when it rains"], mood: [{ id: "mavka", name: "Mavka", text: "warm and curious" }] } } : {}),
    user: "Ann",
  };
}

const fakeFor = (id: string): SceneView => {
  let s = fakeScenes.get(id);
  if (!s) {
    s = fakeScene(id, { id: "cafe", name: "The cafe" }, fakeCast());
    fakeScenes.set(id, s);
  }
  return s;
};

// ---------- the calls ----------

export async function listScenes(place: string): Promise<SceneItem[]> {
  if (PREVIEW) {
    const out: SceneItem[] = [...fakeScenes.values()].filter((s) => s.place.id === place).map((s) => ({ id: s.id, place: s.place, state: s.state, started: s.started, ...(s.ended ? { ended: s.ended } : {}), turns: s.turns, ...(s.watch ? { watch: true } : {}), ...(s.whatif ? { whatif: true } : {}), participants: s.participants.map((p) => ({ id: p.id, name: p.name, hue: p.hue, picture: p.picture })), ...(s.outcome ? { summary: s.outcome.summary } : {}) }));
    if (param("past") === "1" && place === "cafe" && !out.length) {
      return [{ id: "sc-old", place: { id: "cafe", name: "The cafe" }, state: "ended", started: Date.now() - 86400000 * 2, ended: Date.now() - 86400000 * 2 + 3000000, turns: 6, participants: [{ id: "mavka", name: "Mavka", hue: 150, picture: castPicture("mavka") }], summary: "They met over tea and Mavka told Ann about the old bridge." }];
    }
    return out;
  }
  const r = await call<{ scenes: SceneItem[] }>("GET", "/scenes?place=" + encodeURIComponent(place));
  return r.scenes;
}

export async function loadScene(id: string): Promise<SceneView | null> {
  if (PREVIEW) return fakeFor(id);
  try {
    return (await call<{ scene: SceneView }>("GET", "/scenes/scene?id=" + encodeURIComponent(id))).scene;
  } catch {
    return null;
  }
}

/** Walks in: the model writes the script (a few seconds). Resolves to {error: text or "", scene}. */
export async function startScene(place: { id: string; name: string }, people: ScenePerson[], vibe: string = "", own: { wish?: string; script?: string; watch?: boolean; whatif?: boolean } = {}): Promise<{ error: string; scene: SceneView | null }> {
  if (PREVIEW) {
    await new Promise((r) => setTimeout(r, 400));
    const s = fakeScene("sc-" + Date.now().toString(36), place, people.map(withCast));
    if (own.script) s.premise = own.script;
    if (own.watch) {
      Object.assign(s, { watch: true, away: true, ...(own.whatif ? { whatif: true } : {}) });
      s.log[1]!.off = s.log[1]!.at;
    }
    fakeScenes.set(s.id, s);
    return { error: "", scene: s };
  }
  try {
    const r = await call<{ scene: SceneView }>("POST", "/scenes/start", { place: place.id, participants: people.map((p) => p.id), ...(vibe ? { vibe } : {}), lang: currentLang(), ...(own.script ? { script: own.script } : own.wish ? { wish: own.wish } : {}), ...(own.watch ? { watch: true } : {}), ...(own.watch && own.whatif ? { whatif: true } : {}) });
    return { error: "", scene: r.scene };
  } catch (e) {
    return { error: text(e), scene: null };
  }
}

/** What a turn sends: the user's words and/or action; `away` = the user is not there and the others go on among themselves (`hint`: what should happen, in a scene they only watch);
 * `hush` = the user is there and says nothing. */
export interface SceneTurn {
  say?: string;
  do?: string;
  away?: boolean;
  hush?: boolean;
  hint?: string;
}

/** One turn (nothing = ask again after a failure). Resolves to the scene as it is now. */
export async function sendTurn(id: string, turn: SceneTurn): Promise<{ error: string; scene: SceneView | null }> {
  if (PREVIEW) {
    const s = fakeFor(id);
    const now = Date.now();
    if (turn.say || turn.do) s.log.push({ id: "u" + now, by: "me", name: s.user, hue: 210, picture: "", at: now, ...(turn.say ? { say: turn.say } : {}), ...(turn.do ? { do: turn.do } : {}), mine: true });
    await new Promise((r) => setTimeout(r, 700));
    s.away = turn.away === true;
    s.hush = turn.hush === true;
    if (!s.away && !s.hush) s.watch = false;
    if (s.away || s.hush) {
      if (turn.hint) s.log.push({ id: "h" + now, by: "narrator", name: "", hue: 0, picture: "", at: now, do: turn.hint, off: now, mine: false });
      s.participants.slice(0, 2).forEach((who, i) => {
        const r = fakeReplies[(s.log.length + i) % fakeReplies.length]!;
        s.log.push({ id: "e" + now + i, by: who.id, name: who.name, hue: who.hue, picture: who.picture, at: Date.now(), say: r.say, ...(r.do ? { do: r.do } : {}), ...(s.away ? { off: now } : { hush: now }), mine: false });
      });
      s.turns = s.log.filter((e) => e.by === "me").length;
      s.suggestEnd = false;
      return { error: "", scene: { ...s, log: [...s.log] } };
    }
    if (s.turns % 2 === 0) s.log.push({ id: "n" + now, by: "narrator", name: "", hue: 0, picture: "", at: now, do: "The rain eases; somewhere a cart <heavy>rattles</heavy> over the cobbles.", mine: false });
    const who = s.participants[s.log.length % s.participants.length]!;
    const r = fakeReplies[s.log.length % fakeReplies.length]!;
    s.log.push({ id: "e" + now, by: who.id, name: who.name, hue: who.hue, picture: who.picture, at: Date.now(), say: r.say, ...(r.do ? { do: r.do } : {}), mine: false });
    s.turns = s.log.filter((e) => e.by === "me").length;
    s.suggestEnd = s.turns >= 3;
    return { error: "", scene: { ...s, log: [...s.log] } };
  }
  try {
    const r = await call<{ ok: boolean; error?: string; scene?: SceneView }>("POST", "/scenes/turn", { id, ...turn });
    return { error: r.ok === false ? (r.error ?? "") : "", scene: r.scene ?? null };
  } catch (e) {
    return { error: text(e), scene: null };
  }
}

/** Ends a scene: the model writes the summary the characters will remember. */
export async function endScene(id: string): Promise<{ error: string; scene: SceneView | null }> {
  if (PREVIEW) {
    await new Promise((r) => setTimeout(r, 700));
    const s = fakeFor(id);
    s.state = "ended";
    s.ended = Date.now();
    s.outcome = { summary: "Ann and " + s.participants.map((p) => p.name).join(" and ") + " spent the afternoon together. They talked about the rain and agreed to meet again.", facts: ["They agreed to meet again on Friday"], mood: s.participants.map((p) => ({ id: p.id, name: p.name, text: "warm and curious" })) };
    return { error: "", scene: { ...s } };
  }
  try {
    const r = await call<{ ok: boolean; error?: string; scene?: SceneView }>("POST", "/scenes/end", { id });
    return { error: r.ok === false ? (r.error ?? "") : "", scene: r.scene ?? null };
  } catch (e) {
    return { error: text(e), scene: null };
  }
}

export async function removeScene(id: string): Promise<void> {
  if (PREVIEW) {
    fakeScenes.delete(id);
    return;
  }
  await call<{ ok: boolean }>("POST", "/scenes/remove", { id });
}
