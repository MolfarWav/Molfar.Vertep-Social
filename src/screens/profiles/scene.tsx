// The profile editor as a scene (the owner chose it from the concept board docs/concepts/profile-vn.html): the character stands in the middle
// of a stage, seven medallions on both sides show one line each and open their block as a full-window card, and the bottom row is the
// character's art in three types (waist-up, avatar-portrait, full-length) with Upload and View. The fields themselves are the same tabs as
// before (tabs/*.tsx); only the way to them changed. A phone shows the stage on top, the medallions as a grid and the cards as sheets.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useT } from "@/i18n/index";
import { PREVIEW } from "@/lib/api";
import { useBackLayer } from "@/lib/back-layers";
import type { MockProfile, ProfileForm } from "@/mock/profiles";
import { Gl, type GlyphName, type Tone } from "./glyphs";
import { ART_EXPRS, ART_KINDS, CUSTOM_OUTFITS, NAME_MAX, NOTE_MAX, OUTFIT_LOOK, STOCK_OUTFITS, customFree, dayPart, exprFromName, artCount, artHave, artUrl, isStockOutfit, outfitAllowed, outfitCount, planSorted, stageUrl, kindInUse, withArt, withOutfitInfo, withUse, withWorn, withoutOutfit, wornId, type ArtExpr, type ArtKind, type Seen } from "./art";
import { lookAt } from "./art-sort";
import { ArtDrawDialog } from "./art-draw";
import { PICTURE_MAX_BYTES, WIDE_SIDE, PICTURE_MAX_SIDE, uploadPicture } from "./picture-api";
import { LEVELS, loadPeople, type Level, type Person } from "./people-api";
import type { TabId } from "./tabs/types";

/** The medallions, left column then right column: the block each opens, its icon and tone. "life" holds two tabs (Life, Habits). */
export type CardId = "about" | "relations" | "voice" | "statuses" | "forum" | "life" | "model";
interface CardLook {
  tabs: TabId[];
  icon: GlyphName;
  tone: Tone;
  title: string;
}
export const CARDS: Record<CardId, CardLook> = {
  about: { tabs: ["about"], icon: "user", tone: "cyan", title: "profiles.tab.about" },
  relations: { tabs: ["relations"], icon: "heart", tone: "rose", title: "profiles.tab.relations" },
  voice: { tabs: ["voice"], icon: "mic", tone: "violet", title: "profiles.tab.voice" },
  statuses: { tabs: ["statuses"], icon: "pulse", tone: "teal", title: "profiles.tab.statuses" },
  forum: { tabs: ["forum"], icon: "chat", tone: "sky", title: "profiles.tab.forum" },
  life: { tabs: ["life", "habits", "book"], icon: "sprout", tone: "emerald", title: "profiles.scene.life" },
  model: { tabs: ["model"], icon: "cpu", tone: "orange", title: "profiles.tab.model" },
};
const LEFT: CardId[] = ["about", "relations", "voice"];
const RIGHT: CardId[] = ["statuses", "forum", "life", "model"];
const ALL: CardId[] = [...LEFT, ...RIGHT];

/** The medallion a tab belongs to. */
export const cardOf = (tab: TabId): CardId => (tab === "habits" || tab === "book" ? "life" : tab);

/** How many hearts of five a level fills. */
const HEARTS: Record<Level, number> = { stranger: 0, slight: 1, acquaintance: 2, penfriend: 3, friend: 4, close: 5, confidant: 5 };

export { dayPart };

/** The weekly schedule's share of "online" cells, in percent. */
export function onlinePercent(schedule: ProfileForm["schedule"]): number {
  const all = schedule.flat();
  return all.length === 0 ? 0 : Math.round((all.filter((s) => s === "online").length / all.length) * 100);
}

interface Trust {
  people: number;
  level: Level | null;
}

/** The character's people list: how many it knows and the level it holds for the user (the closest persona). Null until known. */
function useTrust(profileId: string): Trust | null {
  const [trust, setTrust] = useState<Trust | null>(null);
  useEffect(() => {
    let alive = true;
    setTrust(null);
    if (!profileId) return;
    loadPeople(profileId)
      .then((v) => {
        if (!alive) return;
        const users = v.people.filter((p: Person) => p.kind === "user" && p.level);
        const best = users.reduce<Level | null>((a, p) => (p.level && (a === null || LEVELS.indexOf(p.level.id) > LEVELS.indexOf(a)) ? p.level.id : a), null);
        setTrust({ people: v.people.length, level: best });
      })
      .catch(() => alive && setTrust({ people: 0, level: null }));
    return () => {
      alive = false;
    };
  }, [profileId]);
  return trust;
}

type TFn = ReturnType<typeof useT>;

/** One or two short lines for a medallion. */
function summaryOf(id: CardId, form: ProfileForm, trust: Trust | null, t: TFn): string[] {
  switch (id) {
    case "about":
      return [form.about.trim() ? form.about.trim() : t("profiles.scene.sum.about")];
    case "relations":
      return [!trust ? "…" : trust.people > 0 ? t("profiles.scene.sum.people", { n: trust.people }) : t("profiles.scene.sum.peopleNone")];
    case "voice":
      return [form.voice.text.trim() || t("profiles.scene.sum.voiceNone"), ...(form.voice.words.length > 0 ? [t("profiles.scene.sum.words", { n: form.voice.words.length })] : [])];
    case "statuses":
      return [t("profiles.scene.sum.online", { p: onlinePercent(form.schedule) }), ...(form.workplace ? [t("profiles.scene.sum.work", { place: form.workplace })] : [])];
    case "forum":
      return [form.forum.frequency < 30 ? t("profiles.scene.sum.forumLow") : form.forum.frequency > 65 ? t("profiles.scene.sum.forumHigh") : t("profiles.scene.sum.forumMid")];
    case "life":
      return [form.life.on ? t("profiles.scene.sum.diaryOn") : t("profiles.scene.sum.diaryOff"), t("profiles.scene.sum.habits", { n: form.habits.length })];
    case "model":
      return [form.model || t("profiles.scene.sum.modelDefault")];
  }
}

/** A picture, or the letter on the character's colour when there is none (every picture slot has a stand-in). */
function Thumb({ url, kind, name, hue, size }: { url: string; kind: ArtKind; name: string; hue: number; size: number }) {
  const box = { width: size, height: size };
  return url ? (
    <i className={`sc-th k-${kind}`} style={{ ...box, backgroundImage: `url(${url})` }} aria-hidden="true" />
  ) : (
    <i className="sc-th ph" style={{ ...box, background: `hsl(${hue} 40% 30%)`, fontSize: Math.round(size * 0.42) }} aria-hidden="true">
      {name.trim().slice(0, 1).toUpperCase()}
    </i>
  );
}

export /** The name (a custom wardrobe) and the one-line note of a wardrobe. Edited as text and kept on leaving the field, so spaces are not eaten while typing. */
function OutfitInfo({ form, outfit, onSet, t }: { form: ProfileForm; outfit: string; onSet: (patch: Partial<ProfileForm>) => void; t: TFn }) {
  const o = form.art?.outfits?.[outfit];
  const stock = isStockOutfit(outfit);
  const [name, setName] = useState(o?.name ?? "");
  const [note, setNote] = useState(o?.note ?? "");
  useEffect(() => {
    setName(o?.name ?? "");
    setNote(o?.note ?? "");
  }, [outfit, o?.name, o?.note]);
  const keep = () => {
    if (name === (o?.name ?? "") && note === (o?.note ?? "")) return;
    onSet(withOutfitInfo(form, outfit, stock ? { note } : { name, note }));
  };
  return (
    <div className="sc-ainfo">
      {stock ? (
        <p className="k">{t("profiles.art.outfit.look", { look: OUTFIT_LOOK[outfit as (typeof STOCK_OUTFITS)[number]] })}</p>
      ) : (
        <label className="sc-afield">
          <span>{t("profiles.art.outfit.name")}</span>
          <input className="inp" value={name} maxLength={NAME_MAX} placeholder={t("profiles.art.outfit.namePh")} onChange={(e) => setName(e.target.value)} onBlur={keep} />
        </label>
      )}
      <label className="sc-afield">
        <span>{t("profiles.art.outfit.note")}</span>
        <input className="inp" value={note} maxLength={NOTE_MAX} placeholder={t("profiles.art.outfit.notePh")} onChange={(e) => setNote(e.target.value)} onBlur={keep} />
      </label>
      <p className="k">{t("profiles.art.outfit.noteHint")}</p>
      {!stock && (!o?.name || !o?.note) && <p className="k sc-note" role="status">{t("profiles.art.outfit.needNote")}</p>}
    </div>
  );
}

interface SceneProps {
  profile: MockProfile;
  form: ProfileForm;
  dirty: boolean;
  phone: boolean;
  /** The open block (a tab id; null = the stage only). */
  tab: TabId | null;
  onTab: (tab: TabId | null) => void;
  onSet: (patch: Partial<ProfileForm>) => void;
  /** The body of a tab (the editor builds it, so every tab gets the same props as before). */
  renderTab: (tab: TabId) => ReactNode;
  /** The desktop top bar (back, who, arrows, menu, Cancel and Save) or the phone's header; the editor owns them. */
  top: ReactNode;
  /** The phone's save bar (the desktop has Save in the top bar). */
  bottom?: ReactNode;
  /** Opens the model-drawn picture dialog (the avatar-portrait). */
  onDraw: () => void;
  /** Opens the relationship map or the family tree. */
  onView?: (mode: "map" | "family") => void;
}

export function ProfileScene({ profile, form, phone, tab, onTab, onSet, renderTab, top, bottom, onDraw, onView }: SceneProps) {
  const t = useT();
  const trust = useTrust(profile.id);
  const [expr, setExpr] = useState<ArtExpr>("neutral");
  const [artView, setArtView] = useState<ArtKind | null>(() => (PREVIEW ? (new URLSearchParams(location.search).get("art") as ArtKind | null) : null));
  const [notice, setNotice] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const target = useRef<{ kind: ArtKind; expr?: ArtExpr; outfit: string }>({ kind: "bust", outfit: "" });
  // the wardrobe the art card edits ("" = everyday); a custom slot that has no entry yet is a wardrobe being made
  const [outfit, setOutfit] = useState("");
  // the filled tile the Replace and Remove buttons work on (the face on show until another is pressed)
  const [picked, setPicked] = useState<ArtExpr | null>(null);
  // "Draw with a model" of the art card: the type, and one expression when a tile asked for it (none = the dialog picks the empty ones)
  const [drawFor, setDrawFor] = useState<{ kind: ArtKind; outfit: string; expr?: ArtExpr } | null>(null);
  const part = dayPart(new Date().getHours());
  const kind = kindInUse(form);
  // the radio shows what the user picked, even before that type has a picture
  const chosen = form.art?.use ?? kind;
  const open: CardId | null = tab ? cardOf(tab) : null;
  // a picture that does not load (its file is gone) counts as none
  const [dead, setDead] = useState("");
  const wanted = stageUrl(form, expr);
  const url = wanted === dead ? "" : wanted;

  // Escape closes the card on top (the art card first)
  useEffect(() => {
    if (!open && !artView) return;
    const key = (e: KeyboardEvent) => {
      // the drawing window over the art card closes itself first
      if (e.key !== "Escape" || drawFor) return;
      if (artView) setArtView(null);
      else onTab(null);
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [open, artView, onTab, drawFor]);

  // the form may have changed under a running upload: each file is added to the latest copy kept here
  const live = useRef(form);
  live.current = form;

  const pick = (k: ArtKind, e?: ArtExpr) => {
    target.current = { kind: k, expr: e, outfit };
    if (file.current) {
      file.current.multiple = e === undefined;
      file.current.value = "";
      file.current.click();
    }
  };
  // an upload of many files runs for a while: it stops if the editor moves to another profile or closes
  const busy = useRef(false);
  const owner = useRef(profile.id);
  owner.current = profile.id;
  useEffect(() => () => void (owner.current = ""), []);
  const upload = async (files: File[]) => {
    if (busy.current) return;
    busy.current = true;
    const id = profile.id;
    const { kind: view, expr: only, outfit: o } = target.current;
    const say: string[] = [];
    setNotice("");
    try {
      // one tile takes one file; many files are sorted by their names and by what the model sees in them
      let plan: ({ kind: ArtKind; expr: ArtExpr } | null)[] = [only ? { kind: view, expr: only } : null];
      if (!only) {
        // a name that says the expression needs no model; the others are shown to it
        const seen: (Seen | null)[] = files.map(() => null);
        const unnamed = files.map((_, i) => i).filter((i) => !exprFromName(files[i]!.name));
        if (unnamed.length) {
          const looked = await lookAt(unnamed.map((i) => files[i]!), (done) => setNotice(t("profiles.art.looking", { done, total: unnamed.length })));
          if (owner.current !== id) return;
          if (looked.error) say.push(t("profiles.art.nolook", { message: looked.error }));
          unnamed.forEach((i, n) => (seen[i] = looked.seen[n] ?? null));
        }
        plan = planSorted(live.current, files.map((f) => f.name), seen, view, o);
        const out = files.filter((_, i) => !plan[i]).map((f) => f.name);
        if (out.length) say.push(t("profiles.art.leftout", { names: out.join(", ") }));
      }
      let cur = { picture: live.current.picture, art: live.current.art };
      const placed: Partial<Record<ArtKind, number>> = {};
      for (const [i, slot] of plan.entries()) {
        const f = files[i];
        if (!f || !slot) continue;
        try {
          const u = await uploadPicture(f, { side: slot.kind === "portrait" ? PICTURE_MAX_SIDE : WIDE_SIDE, maxBytes: PICTURE_MAX_BYTES });
          if (owner.current !== id) return;
          const patch = withArt(cur, slot.kind, slot.expr, u, o);
          cur = { ...cur, ...patch };
          onSet(patch);
          if (!placed.bust && !placed.portrait && !placed.full) setExpr(slot.expr);
          placed[slot.kind] = (placed[slot.kind] ?? 0) + 1;
        } catch (e) {
          say.push(t("profiles.art.failed", { message: e instanceof Error ? e.message : String(e) }));
          break;
        }
      }
      const list = ART_KINDS.filter((k) => placed[k]).map((k) => `${kindName(k)} ${placed[k]}`);
      if (!only && list.length) say.unshift(t("profiles.art.sorted", { list: list.join(", ") }));
      setNotice(say.join(" "));
    } finally {
      busy.current = false;
    }
  };

  const kindName = (k: ArtKind) => t(`profiles.art.kind.${k}`);
  const exprName = (e: ArtExpr) => t(`profiles.art.expr.${e}`);
  const countText = (k: ArtKind) => t("profiles.art.count", { n: artCount(form, k, outfit), total: ART_EXPRS.length });
  const outfitName = (id: string) => (id === "" ? t("profiles.art.outfit.base") : isStockOutfit(id) ? t(`profiles.art.outfit.${id}`) : form.art?.outfits?.[id]?.name || t("profiles.art.outfit.custom"));
  const worn = wornId(form);
  const faceOf = (k: ArtKind) => (k === "bust" ? expr : "neutral");

  const sprite = url ? (
    <img className="sc-sprite-img" src={url} alt="" draggable={false} onError={() => setDead(url)} />
  ) : (
    <svg className="sc-sprite-ph" viewBox="0 0 300 420" aria-hidden="true">
      <path d="M150 26c42 0 66 32 66 78 0 34-14 62-34 76v24c8 14 26 20 52 28 38 12 52 42 56 96l4 92H6l4-92c4-54 18-84 56-96 26-8 44-14 52-28v-24c-20-14-34-42-34-76 0-46 24-78 66-78z" />
    </svg>
  );
  // no picture of any type yet: the way to the first one stands where the character will
  const first = url ? null : (
    <div className="sc-first">
      <div className="sc-first-b">
        <button type="button" className="btn cta" onClick={() => pick("portrait", "neutral")}><Gl name="img" size={17} />{t("profiles.art.first")}</button>
        <button type="button" className="btn" onClick={onDraw}><Gl name="spark" size={16} />{t("profiles.art.first.draw")}</button>
      </div>
      {!phone && <small>{t("profiles.art.first.note")}</small>}
    </div>
  );

  const trustLine = (
    <div className="sc-trust" aria-label={t("profiles.scene.trust")}>
      <span>{t("profiles.scene.trust")}</span>
      {trust?.level ? (
        <>
          <span className="sc-hearts" aria-hidden="true">
            {"♥".repeat(HEARTS[trust.level])}
            {"♡".repeat(5 - HEARTS[trust.level])}
          </span>
          <span className="k">{t(`profiles.people.level.${trust.level}`)}</span>
        </>
      ) : (
        <span className="k">{trust ? t("profiles.scene.trustNone") : "…"}</span>
      )}
    </div>
  );

  const radio = (k: ArtKind) => (
    <button type="button" role="radio" aria-checked={chosen === k} className={`sc-rad${chosen === k ? " on" : ""}`} title={t("profiles.art.useTip")} onClick={() => onSet(withUse(form, k))}>
      <i aria-hidden="true" />
      {t("profiles.art.use")}
    </button>
  );

  const artBar = (
    <div className="sc-art" role="radiogroup" aria-label={t("profiles.art.title")} data-worn={worn || undefined}>
      {ART_KINDS.map((k) => (
        <div key={k} className={`sc-ab${chosen === k ? " cur" : ""}`}>
          <div className="sc-abh">
            <b>{kindName(k)}</b>
            {radio(k)}
          </div>
          <div className="sc-abm">
            <button type="button" className="sc-abt" aria-label={artCount(form, k) ? `${t("profiles.art.use")}: ${kindName(k)}` : `${t("profiles.art.upload")}: ${kindName(k)}`} onClick={() => (artCount(form, k) ? onSet(withUse(form, k)) : pick(k))}>
              {artCount(form, k) === 0 ? <i className="sc-th add" style={{ width: 56, height: 56 }} aria-hidden="true">+</i> : <Thumb url={artUrl(form, k, faceOf(k)) || artUrl(form, k, artHave(form, k)[0] ?? "neutral")} kind={k} name={profile.name} hue={profile.hue} size={56} />}
            </button>
            <div className="sc-abc">
              <span className="k">{countText(k)}</span>
              <span className="sc-btns">
                <button type="button" className="btn" onClick={() => pick(k)}>{t("profiles.art.upload")}</button>
                <button type="button" className="btn" onClick={() => setArtView(k)}>{t("profiles.art.view")}</button>
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  const medallion = (id: CardId) => {
    const c = CARDS[id];
    const lines = summaryOf(id, form, trust, t);
    return (
      <button key={id} type="button" className={`sc-med${open === id ? " on" : ""}`} data-tone={c.tone} aria-label={t("profiles.scene.open", { title: t(c.title) })} onClick={() => onTab(c.tabs[0]!)}>
        <span className="sc-med-t">
          <i className="sec-i"><Gl name={c.icon} size={19} /></i>
          <span>{t(c.title)}</span>
        </span>
        {lines.map((l, i) => (
          <span key={i} className="sc-med-v">{l}</span>
        ))}
      </button>
    );
  };

  const relGo = onView && profile.id ? (
    <div className="sc-relgo">
      <button type="button" className="btn" onClick={() => onView("map")}><Gl name="map" size={15} />{t("profiles.rel.map")}</button>
      <button type="button" className="btn" onClick={() => onView("family")}><Gl name="tree" size={15} />{t("profiles.rel.tree")}</button>
    </div>
  ) : null;

  const col = (ids: CardId[]) => ids.map((id) => (id === "relations" ? <div key={id} className="sc-relwrap">{medallion(id)}{relGo}</div> : medallion(id)));

  // the open block: a card over the whole stage (a sheet on the phone)
  const card = open ? (
    <div className="sc-modal" onMouseDown={(e) => e.target === e.currentTarget && onTab(null)}>
      <section className="sc-card" data-tone={CARDS[open].tone} role="dialog" aria-label={t(CARDS[open].title)}>
        <header className="sc-chead">
          <i className="sec-i"><Gl name={CARDS[open].icon} size={19} /></i>
          <h2>{t(CARDS[open].title)}</h2>
          {CARDS[open].tabs.length > 1 && (
            <div className="seg" role="tablist">
              {CARDS[open].tabs.map((x) => (
                <button key={x} type="button" role="tab" aria-selected={tab === x} className={tab === x ? "on" : ""} onClick={() => onTab(x)}>
                  {t(x === "habits" ? "profiles.tab.habits" : x === "book" ? "profiles.tab.book" : "profiles.tab.life")}
                </button>
              ))}
            </div>
          )}
          <span className="sc-jumps" role="group" aria-label={t("profiles.scene.cards")}>
            {ALL.map((id) => (
              <button key={id} type="button" className={`sc-jb${open === id ? " on" : ""}`} data-tone={CARDS[id].tone} title={t(CARDS[id].title)} aria-label={t(CARDS[id].title)} aria-current={open === id ? "true" : undefined} onClick={() => onTab(CARDS[id].tabs[0]!)}>
                <Gl name={CARDS[id].icon} size={18} />
                <span>{t(CARDS[id].title)}</span>
              </button>
            ))}
          </span>
          <button type="button" className="ib" aria-label={t("profiles.scene.close")} onClick={() => onTab(null)}><Gl name="x" size={16} /></button>
        </header>
        <div className="pe-main sc-cbody">{tab ? renderTab(tab) : null}</div>
      </section>
    </div>
  ) : null;

  useBackLayer(phone && (!!open || !!artView), () => (artView ? setArtView(null) : onTab(null)), 2);

  const sel: ArtExpr = picked ?? (artView === "bust" ? expr : "neutral");

  // the art card: the set of expressions of one type, a conversation as it will look, and where the type is used
  const artCard = artView ? (
    <div className="sc-modal" onMouseDown={(e) => e.target === e.currentTarget && setArtView(null)}>
      <section className="sc-card" data-tone="cyan" role="dialog" aria-label={t("profiles.art.cardTitle", { kind: kindName(artView) })}>
        <header className="sc-chead">
          <i className="sec-i" data-tone="cyan"><Gl name="img" size={19} /></i>
          <h2>{t("profiles.art.cardTitle", { kind: kindName(artView) })}</h2>
          <span className="sc-jumps" />
          <button type="button" className="ib" aria-label={t("profiles.scene.close")} onClick={() => setArtView(null)}><Gl name="x" size={16} /></button>
        </header>
        <div className="sc-abody">
          <div className="seg sc-akinds" role="tablist">
            {ART_KINDS.map((k) => (
              <button key={k} type="button" role="tab" aria-selected={artView === k} className={artView === k ? "on" : ""} onClick={() => setArtView(k)}>{kindName(k)}</button>
            ))}
          </div>
          <section className="sc-awear">
            <h3 className="sc-ah">{t("profiles.art.outfit.title")}</h3>
            <div className="seg sc-aouts" role="tablist" aria-label={t("profiles.art.outfit.aria")}>
              {["", ...STOCK_OUTFITS, ...CUSTOM_OUTFITS.filter((id) => form.art?.outfits?.[id] || id === outfit)].map((id) => {
                const ok = outfitAllowed(form, id);
                return (
                  <button key={id || "base"} type="button" role="tab" aria-selected={outfit === id} disabled={!ok} title={ok ? undefined : t("profiles.art.outfit.adultOnly")} className={outfit === id ? "on" : ""} onClick={() => setOutfit(id)}>
                    {outfitName(id)}
                    {worn === id && <i className="sc-wdot" role="img" aria-label={t("profiles.art.outfit.worn")} title={t("profiles.art.outfit.worn")} />}
                  </button>
                );
              })}
              {customFree(form) && !(outfit !== "" && !isStockOutfit(outfit) && !form.art?.outfits?.[outfit]) && (
                <button type="button" onClick={() => setOutfit(customFree(form)!)}>+ {t("profiles.art.outfit.add")}</button>
              )}
            </div>
            {outfit === "" ? <p className="k">{t("profiles.art.outfit.baseHint")}</p> : <OutfitInfo form={form} outfit={outfit} onSet={onSet} t={t} />}
            <div className="sc-arow">
              {(outfit !== "" || worn !== "") && (
                <button type="button" className={`btn${worn === outfit ? " on" : ""}`} aria-pressed={worn === outfit} disabled={outfit !== "" && outfitCount(form, outfit) === 0 && worn !== outfit} onClick={() => onSet(withWorn(form, worn === outfit ? "" : outfit))}>
                  {worn === outfit ? t("profiles.art.outfit.worn") : t("profiles.art.outfit.wear")}
                </button>
              )}
              {outfit !== "" && form.art?.outfits?.[outfit] && (
                <button type="button" className="btn" onClick={() => { onSet(withoutOutfit(form, outfit)); setOutfit(""); }}>{t("profiles.art.outfit.remove")}</button>
              )}
            </div>
          </section>
          <section className="sc-aset">
            <h3 className="sc-ah">{t("profiles.art.set", { count: countText(artView) })}</h3>
            <div className="sc-arow sc-abatch">
              <button type="button" className="btn" onClick={() => pick(artView)}>{t("profiles.art.uploadFiles")}</button>
              {outfitAllowed(form, outfit) && <button type="button" className="btn" onClick={() => setDrawFor({ kind: artView, outfit })}>{t("profiles.art.draw")}</button>}
              {radio(artView)}
            </div>
            <p className="k sc-bhint">{t("profiles.art.batchHint")}</p>
            {notice && <p className="k sc-note" role="alert">{notice}</p>}
            <div className="sc-tiles">
              {ART_EXPRS.map((e) => {
                const u = artUrl(form, artView, e, outfit);
                const on = u !== "" && sel === e;
                return u ? (
                  <div key={e} className="sc-tw">
                    <button type="button" className={`sc-tile${on ? " on" : ""}`} aria-pressed={on} onClick={() => { setPicked(e); setExpr(e); onSet(withUse(form, artView)); }}>
                      <Thumb url={u} kind={artView} name={profile.name} hue={profile.hue} size={92} />
                      <small>{exprName(e)}</small>
                    </button>
                    <button type="button" className="sc-tx" aria-label={t("profiles.art.removeFor", { expr: exprName(e) })} title={t("profiles.art.removeFor", { expr: exprName(e) })} onClick={() => onSet(withArt(form, artView, e, "", outfit))}>
                      <span aria-hidden="true"><Gl name="x" size={13} /></span>
                    </button>
                  </div>
                ) : (
                  <button key={e} type="button" className="sc-tile empty" aria-label={t("profiles.art.addFor", { expr: exprName(e) })} onClick={() => pick(artView, e)}>
                    <i className="sc-th add" style={{ width: 92, height: 92 }} aria-hidden="true">+</i>
                    <small>{exprName(e)}</small>
                  </button>
                );
              })}
            </div>
            {artUrl(form, artView, sel, outfit) !== "" && (
              <div className="sc-arow">
                <span className="k">{exprName(sel)}</span>
                <button type="button" className="btn" onClick={() => pick(artView, sel)}>{t("profiles.art.replace")}</button>
                {outfitAllowed(form, outfit) && <button type="button" className="btn" onClick={() => setDrawFor({ kind: artView, outfit, expr: sel })}>{t("profiles.art.drawAgain")}</button>}
              </div>
            )}
          </section>
          <section className="sc-ause">
            <h3 className="sc-ah">{t("profiles.art.demo")}</h3>
            <div className={`sc-demo d-${artView} part-${part}`} style={{ ["--ph-hue" as string]: profile.hue }}>
              {artView !== "portrait" && (
                <div className="sc-dsp">
                  {artUrl(form, artView, faceOf(artView), outfit) ? <img src={artUrl(form, artView, faceOf(artView), outfit)} alt="" draggable={false} /> : <Thumb url="" kind={artView} name={profile.name} hue={profile.hue} size={120} />}
                </div>
              )}
              <div className="sc-dbox">
                {artView === "portrait" && (
                  <div className="sc-dport">
                    {artUrl(form, "portrait", "neutral", outfit) ? <img src={artUrl(form, "portrait", "neutral", outfit)} alt="" draggable={false} /> : <Thumb url="" kind="portrait" name={profile.name} hue={profile.hue} size={96} />}
                  </div>
                )}
                <span className="sc-dname">{profile.name}</span>
                <p>{t("profiles.art.demoLine")}</p>
              </div>
            </div>
            <h3 className="sc-ah">{t("profiles.art.uses")}</h3>
            <ul className="sc-uses">
              {(artView === "bust" ? ["a", "b"] : artView === "portrait" ? ["a", "b", "c", "d"] : ["a", "b"]).map((x) => (
                <li key={x}>{t(`profiles.art.uses.${artView}.${x}`)}</li>
              ))}
            </ul>
          </section>
        </div>
      </section>
    </div>
  ) : null;

  const drawDialog = drawFor && (
    <ArtDrawDialog
      profileId={profile.id}
      name={profile.name}
      hue={profile.hue}
      about={form.about}
      interests={form.interests}
      form={form}
      kind={drawFor.kind}
      outfit={drawFor.outfit}
      kindName={kindName(drawFor.kind)}
      outfitName={outfitName(drawFor.outfit)}
      exprName={exprName}
      expr={drawFor.expr}
      phone={phone}
      onUse={(list) => {
        // every picture goes onto the latest copy of the form, one after another, and the draft gets them in one change
        let cur = { picture: live.current.picture, art: live.current.art };
        for (const d of list) cur = { ...cur, ...withArt(cur, drawFor.kind, d.expr, d.url, drawFor.outfit) };
        onSet(cur);
        if (list[0]) {
          setPicked(list[0].expr);
          setExpr(list[0].expr);
        }
      }}
      onClose={() => setDrawFor(null)}
    />
  );

  const input = <input ref={file} type="file" className="sc-file" accept="image/png,image/jpeg,image/webp,image/gif" tabIndex={-1} aria-hidden="true" onChange={(e) => { const fs = [...(e.target.files ?? [])]; if (fs.length > 0) void upload(fs); }} />;

  if (phone) {
    return (
      <div className={`sc sc-phone part-${part}`} style={{ ["--ph-hue" as string]: profile.hue }} aria-label={t("profiles.scene.aria", { name: profile.name })}>
        {top}
        <div className="sc-pstage">
          <div className={`sc-sprite${url ? "" : " is-ph"}`}>{sprite}</div>
          {first}
          {trustLine}
        </div>
        <div className="sc-pscroll">
          <div className="sc-pgrid">{ALL.map((id) => (id === "relations" ? <div key={id} className="sc-relwrap">{medallion(id)}</div> : medallion(id)))}</div>
          {relGo}
          <h3 className="sc-ah">{t("profiles.art.title")}</h3>
          {artBar}
          {notice && !artView && <p className="k sc-note" role="alert">{notice}</p>}
        </div>
        {bottom}
        {card}
        {artCard}
        {drawDialog}
        {input}
      </div>
    );
  }

  return (
    <section className={`sc part-${part}`} style={{ ["--ph-hue" as string]: profile.hue }} aria-label={t("profiles.scene.aria", { name: profile.name })}>
      {top}
      <div className="sc-stage">
        <div className={`sc-sprite${url ? "" : " is-ph"}`}>{sprite}</div>
        {first}
        <div className="sc-col sc-left">{col(LEFT)}</div>
        <div className="sc-col sc-right">{col(RIGHT)}</div>
        <div className="sc-bottom">
          {trustLine}
          {artBar}
          {notice && !artView && <p className="k sc-note" role="alert">{notice}</p>}
        </div>
        {card}
        {artCard}
      </div>
      {drawDialog}
      {input}
    </section>
  );
}
