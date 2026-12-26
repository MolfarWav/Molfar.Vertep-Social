// Forms for the user's own places and districts (issue #445, C3). They are inline, above the tiles, like the journal's post form.
import { useId, useState } from "react";
import { useLangPref, useT } from "@/i18n/index";
import { Dialog } from "../profiles/dialog";
import { PictureDialog } from "../profiles/picture-dialog";
import { Field } from "../profiles/ui";
import { LoreField } from "../lore/link-field";
import type { CityDistrict, CityPlace, Hours } from "./api";
import { PlusIcon, SceneCard } from "./scenes";
import { hoursNote, sceneBackground, type DayPart } from "./stage-rules";

export const PLACE_KINDS = ["cafe", "park", "library", "shop", "workplace", "club", "custom"] as const;
export const DISTRICT_KINDS = ["centre", "nature", "work", "fantasy", "custom"] as const;

export interface PlaceDraft {
  id?: string;
  name: string;
  district: string;
  kind: string;
  icon: string;
  text: string;
  tags: string;
  seats: number;
  /** A small picture from before #452 (kept until the user sets or removes the background). */
  picture: string;
  /** (#452) The place's one picture: wide, behind the opened place, the room and a character's chat. */
  background: string;
  /** The same place in the evening and at night ("" = the day picture shows). */
  backgroundEvening: string;
  backgroundNight: string;
  /** Sent only when it was changed (a grid the form cannot show is kept as it is). */
  hours: Hours | null;
  /** "More about this place" (Lore): the text of the entry linked to the place, undefined until it has been read (then it is left alone); its id when there is one. */
  lore?: string;
  loreId?: string;
}

const hh = (band: number) => `${String(band * 3).padStart(2, "0")}:00`;
const DEFAULT_HOURS: Hours = { from: 2, to: 7, days: [0, 1, 2, 3, 4, 5, 6] };

export function draftOf(p: CityPlace | null, district: string, name: string, text: string): PlaceDraft {
  return p
    ? { id: p.id, name, district: p.district, kind: p.kind, icon: p.icon, text, tags: p.tags.join(", "), seats: p.seats, picture: p.picture ?? "", background: p.background ?? "", backgroundEvening: p.backgroundEvening ?? "", backgroundNight: p.backgroundNight ?? "", hours: null }
    : { name: "", district, kind: "custom", icon: "", text: "", tags: "", seats: 6, picture: "", background: "", backgroundEvening: "", backgroundNight: "", hours: { ...DEFAULT_HOURS }, lore: "" };
}

type Slot = "background" | "backgroundEvening" | "backgroundNight";
const SLOTS: { key: Slot; label: string; when: string }[] = [
  { key: "background", label: "city.sform.pic.day", when: "in bright daylight" },
  { key: "backgroundEvening", label: "city.sform.pic.evening", when: "in the evening, with warm lamps lit" },
  { key: "backgroundNight", label: "city.sform.pic.night", when: "at night, dark, with a few lit windows" },
];

/**
 * The scene form (concept board M1, "New scene"): a dialog with the three things a scene needs (a name, a description, a picture) and,
 * under "More", everything else the place has (hours, interests, seats, type, mark, quarter). The card on the right is the scene as the
 * quarter will show it.
 */
export function PlaceForm({ initial, existingHours, districts, phone, part, hue, room, mine, onSave, onCancel }: { initial: PlaceDraft; existingHours: Hours | null | undefined; districts: { id: string; name: string }[]; phone: boolean; part: DayPart; hue: number; /** A room of the user's own flat: no hours, quarter, type, interests or seats; only the mark under "More". */ room?: boolean; /** The user's own cafe, bar or workshop: its hours, type, interests and seats are fixed, the quarter and the mark are not. */ mine?: boolean; onSave: (v: PlaceDraft) => Promise<void>; onCancel: () => void }) {
  const t = useT();
  const { lang } = useLangPref();
  const [v, setV] = useState<PlaceDraft>(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [pic, setPic] = useState<Slot | null>(null);
  const [more, setMore] = useState(false);
  const editing = !!initial.id;
  const hid = useId();
  const set = (patch: Partial<PlaceDraft>) => setV((x) => ({ ...x, ...patch }));
  // an existing place shows its own hours; a grid the form cannot show says so and stays unless the user sets new ones
  const shown: Hours = v.hours ?? existingHours ?? DEFAULT_HOURS;
  const custom = editing && v.hours === null && !existingHours;
  const setHours = (patch: Partial<Hours>) => set({ hours: { ...shown, ...patch } });
  const dayName = (d: number) => new Date(2024, 0, 1 + d).toLocaleDateString(lang, { weekday: "short" });
  const toggleDay = (d: number) => setHours({ days: shown.days.includes(d) ? shown.days.filter((x) => x !== d) : [...shown.days, d].sort() });
  const districtName = districts.find((d) => d.id === v.district)?.name ?? "";
  const image = (k: Slot) => (k === "background" ? v.background || v.picture : v[k]);
  const firstEmpty = SLOTS.find((s) => !image(s.key))?.key ?? "background";
  const note = hoursNote(shown, true, 0);
  const go = async () => {
    if (!v.name.trim()) return setErr(t("city.form.needName"));
    if (!room && v.hours && (v.hours.from >= v.hours.to || v.hours.days.length === 0)) return setErr(t("city.form.badHours"));
    setBusy(true);
    setErr("");
    try {
      await onSave(v);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };
  const title = t(editing ? "city.sform.edit" : "city.sform.new");
  return (
    <Dialog
      width={1000}
      hue={`hsl(${hue} 80% 62%)`}
      sheet={phone}
      onClose={onCancel}
      title={
        <>
          <span>{title}</span>
          {districtName && <small className="sf-in">{t("city.sform.in", { name: districtName })}</small>}
          {phone && (
            <button type="button" className="ct-dlg-x" aria-label={t("city.stage.close")} onClick={onCancel}>
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            </button>
          )}
        </>
      }
    >
      <form className={`s-city sf ${phone ? "is-phone" : "is-desk"}`} onSubmit={(e) => { e.preventDefault(); void go(); }}>
        <div className="sf-main">
          <div className="sf-fields">
            <Field label={t("city.form.name")}>{(id) => <input id={id} className="inp" maxLength={60} placeholder={t("city.form.name.ph")} value={v.name} onChange={(e) => set({ name: e.target.value })} />}</Field>
            <Field label={t("city.form.text")}>{(id) => <textarea id={id} className="inp inp-area ct-area" maxLength={160} placeholder={t("city.form.text.ph")} value={v.text} onChange={(e) => set({ text: e.target.value })} />}</Field>
            <LoreField kind="place" target={initial.id} value={v.lore} onLoad={(loreId, lore) => set({ lore, loreId })} onChange={(lore) => set({ lore })} />
            <div className="f" role="group" aria-labelledby={hid}>
              <span className="lb" id={hid}>{t("city.sform.pictures")}</span>
              <div className="sf-slots">
                {SLOTS.map((s) => (
                  <button key={s.key} type="button" className={`sf-slot${image(s.key) ? " has" : ""}`} onClick={() => setPic(s.key)}>
                    {image(s.key) ? <img src={image(s.key)} alt="" /> : <span className="sf-plus"><PlusIcon size={20} /></span>}
                    <span className="sf-tag">{t(s.label)}</span>
                    <span className="cs-sr">{t(image(s.key) ? "city.form.picture.change" : "city.sform.pic.add")}</span>
                  </button>
                ))}
                <button type="button" className="sf-slot sf-draw" onClick={() => setPic(firstEmpty)}>
                  <span className="sf-wand" aria-hidden="true">{"\u2728"}</span>
                  <span>{t("city.sform.pic.draw")}</span>
                </button>
              </div>
              <span className="k">{t("city.sform.pic.hint")}</span>
            </div>
            <div className="f">
              <button type="button" className="sf-more" aria-expanded={more} onClick={() => setMore((x) => !x)}>
                <span aria-hidden="true">{more ? "\u2212" : "+"}</span> {t("city.sform.more")}
              </button>
            </div>
            {more && (room || mine) && (
              <div className="sf-extra">
                {mine && (
                  <Field label={t("city.form.district")}>
                    {(id) => (
                      <select id={id} className="inp" value={v.district} onChange={(e) => set({ district: e.target.value })}>
                        {districts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                      </select>
                    )}
                  </Field>
                )}
                <Field label={t("city.form.icon")}>{(id) => <input id={id} className="inp ct-icon" maxLength={8} placeholder={"\u{1F6CB}\uFE0F"} value={v.icon} onChange={(e) => set({ icon: e.target.value })} />}</Field>
              </div>
            )}
            {more && !room && !mine && (
              <div className="sf-extra">
                <div className="f" role="group" aria-label={t("city.sform.hours")}>
                  <span className="lb">{t("city.sform.hours")}</span>
                  {custom && <span className="k">{t("city.form.hours.custom")}</span>}
                  <div className="ct-two">
                    <label className="ct-sel"><span className="k">{t("city.form.from")}</span>
                      <select className="inp" value={shown.from} onChange={(e) => setHours({ from: Number(e.target.value) })}>
                        {[0, 1, 2, 3, 4, 5, 6, 7].map((b) => <option key={b} value={b}>{hh(b)}</option>)}
                      </select>
                    </label>
                    <label className="ct-sel"><span className="k">{t("city.form.to")}</span>
                      <select className="inp" value={shown.to} onChange={(e) => setHours({ to: Number(e.target.value) })}>
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((b) => <option key={b} value={b}>{hh(b)}</option>)}
                      </select>
                    </label>
                  </div>
                  <div className="ct-days" role="group" aria-label={t("city.form.days")}>
                    {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                      <button key={d} type="button" className={`chip${shown.days.includes(d) ? " on" : ""}`} aria-pressed={shown.days.includes(d)} onClick={() => toggleDay(d)}>{dayName(d)}</button>
                    ))}
                  </div>
                </div>
                <div className="ct-two">
                  <Field label={t("city.form.district")}>
                    {(id) => (
                      <select id={id} className="inp" value={v.district} onChange={(e) => set({ district: e.target.value })}>
                        {districts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                      </select>
                    )}
                  </Field>
                  <Field label={t("city.form.kind")}>
                    {(id) => (
                      <select id={id} className="inp" value={v.kind} onChange={(e) => set({ kind: e.target.value })}>
                        {PLACE_KINDS.map((k) => <option key={k} value={k}>{t(`city.kind.${k}`)}</option>)}
                      </select>
                    )}
                  </Field>
                </div>
                <div className="ct-two">
                  <Field label={t("city.form.tags")}>{(id) => <input id={id} className="inp" placeholder={t("city.form.tags.ph")} value={v.tags} onChange={(e) => set({ tags: e.target.value })} />}</Field>
                  <Field label={t("city.form.seats")}>{(id) => <input id={id} className="inp" type="number" min={1} max={200} value={v.seats} onChange={(e) => set({ seats: Math.max(1, Math.min(200, Math.floor(Number(e.target.value) || 1))) })} />}</Field>
                </div>
                <Field label={t("city.form.icon")}>{(id) => <input id={id} className="inp ct-icon" maxLength={8} placeholder={"\u{1F4CD}"} value={v.icon} onChange={(e) => set({ icon: e.target.value })} />}</Field>
              </div>
            )}
          </div>
          <aside className="sf-prev" aria-label={t("city.sform.preview")}>
            <span className="lb">{t("city.sform.preview")}</span>
            <SceneCard name={v.name.trim()} icon={v.icon} picture={sceneBackground({ background: v.background, backgroundEvening: v.backgroundEvening, backgroundNight: v.backgroundNight, picture: v.picture }, part)} people={[]} note={room ? t("city.apt.note") : t(`city.scene.${note.key}`, { at: note.at ?? "" })} closed={false} hue={hue} />
            <span className="k">{t("city.sform.note")}</span>
          </aside>
        </div>
        <div className="sf-foot">
          <span className="k sf-hint">{t("city.sform.foot")}</span>
          {err && <span className="jr-err" role="alert">{err}</span>}
          <button type="button" className="btn" disabled={busy} onClick={onCancel}>{t("city.form.cancel")}</button>
          <button type="submit" className="btn cta" disabled={busy}>{t(editing ? "city.sform.save" : "city.sform.create")}</button>
        </div>
        {pic && (
          <PictureDialog
            name={v.name.trim() || t("city.sform.new")}
            title={t("city.form.picture.title", { name: v.name.trim() || t("city.sform.new") })}
            hue={200}
            about={v.text}
            interests={v.tags.split(",").map((x) => x.trim()).filter(Boolean)}
            initialPrompt={placePrompt(v.name, v.text, SLOTS.find((s) => s.key === pic)?.when)}
            wide
            current={image(pic)}
            phone={phone}
            onUse={(url) => { set(pic === "background" ? { background: url, picture: "" } : { [pic]: url }); setPic(null); }}
            onRemove={() => { set(pic === "background" ? { background: "", picture: "" } : { [pic]: "" }); setPic(null); }}
            onClose={() => setPic(null)}
          />
        )}
      </form>
    </Dialog>
  );
}

export interface DistrictDraft {
  id?: string;
  name: string;
  kind: string;
  /** (#452) The district's picture, behind its tiles; "" = none. */
  background: string;
  /** A line about the quarter ("" = none). */
  text?: string;
  /** The map it stands on ("" = the first). */
  mapId?: string;
  /** "More about this place" (Lore) for a quarter, as in `PlaceDraft`. */
  lore?: string;
  loreId?: string;
}

export function DistrictForm({ initial, canRemove, homes, apartment, phone, maps, onSave, onRemove, onCancel }: { initial: DistrictDraft; canRemove: boolean; /** The town's maps, when it has more than one: the quarter can be moved between them. */ maps?: { id: string; name: string }[]; /** Homes: the name and the picture only. */ homes?: boolean; /** The user's own flat: the name, a line and the picture (no kind, map or lore). */ apartment?: boolean; phone: boolean; onSave: (v: DistrictDraft) => Promise<void>; onRemove?: () => Promise<void>; onCancel: () => void }) {
  const t = useT();
  const [v, setV] = useState(initial);
  const [pic, setPic] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ask, setAsk] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setErr("");
    try {
      await fn();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };
  return (
    <form className="ct-form" onSubmit={(e) => { e.preventDefault(); if (!v.name.trim()) return setErr(t("city.form.needName")); void run(() => onSave(v)); }}>
      <h2 className="ct-fh">{t(apartment ? "city.apt.change" : initial.id ? "city.form.editDistrict" : "city.form.newDistrict")}</h2>
      <div className="ct-two">
        <Field label={t("city.form.name")}>{(id) => <input id={id} className="inp" maxLength={40} placeholder={t("city.form.dname.ph")} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />}</Field>
        {!homes && !apartment && (
          <Field label={t("city.form.dkind")}>
            {(id) => (
              <select id={id} className="inp" value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value })}>
                {DISTRICT_KINDS.map((k) => <option key={k} value={k}>{t(`city.dkind.${k}`)}</option>)}
              </select>
            )}
          </Field>
        )}
      </div>
      {maps && maps.length > 1 && (
        <Field label={t("city.form.dmap")}>
          {(id) => (
            <select id={id} className="inp" value={v.mapId || "main"} onChange={(e) => setV({ ...v, mapId: e.target.value === "main" ? "" : e.target.value })}>
              {maps.map((m) => <option key={m.id} value={m.id}>{m.name || t("city.title")}</option>)}
            </select>
          )}
        </Field>
      )}
      {!homes && <Field label={t("city.form.dtext")}>{(id) => <textarea id={id} className="inp inp-area ct-area" maxLength={160} placeholder={t("city.form.dtext.ph")} value={v.text ?? ""} onChange={(e) => setV({ ...v, text: e.target.value })} />}</Field>}
      {!homes && !apartment && <LoreField kind="quarter" target={initial.id} value={v.lore} onLoad={(loreId, lore) => setV((x) => ({ ...x, lore, loreId }))} onChange={(lore) => setV((x) => ({ ...x, lore }))} />}
      <WidePicture label={t("city.form.dpicture")} hint={t("city.form.dpicture.hint")} url={v.background} onOpen={() => setPic(true)} />
      {pic && (
        <PictureDialog
          name={v.name.trim() || t("city.form.newDistrict")}
          title={t("city.form.picture.title", { name: v.name.trim() || t("city.form.newDistrict") })}
          hue={200}
          about=""
          interests={[]}
          initialPrompt={districtPrompt(v.name, homes ? "homes" : apartment ? "apartment" : v.kind)}
          wide
          current={v.background}
          phone={phone}
          onUse={(url) => { setV((x) => ({ ...x, background: url })); setPic(false); }}
          onRemove={() => { setV((x) => ({ ...x, background: "" })); setPic(false); }}
          onClose={() => setPic(false)}
        />
      )}
      {err && <div className="jr-err" role="alert">{err}</div>}
      <div className="ct-btns">
        <button type="submit" className="btn cta" disabled={busy}>{t("city.form.save")}</button>
        <button type="button" className="btn" disabled={busy} onClick={onCancel}>{t("city.form.cancel")}</button>
        {initial.id && onRemove && !ask && <button type="button" className="btn" disabled={busy || !canRemove} onClick={() => setAsk(true)}>{t("city.form.removeDistrict")}</button>}
      </div>
      {initial.id && !canRemove && <span className="k">{t("city.form.removeDistrict.full")}</span>}
      {ask && onRemove && (
        <div className="ct-ask" role="alertdialog" aria-label={t("city.form.removeDistrict.ask")}>
          <span>{t("city.form.removeDistrict.ask")}</span>
          <button type="button" className="btn danger" disabled={busy} onClick={() => void run(onRemove)}>{t("city.form.remove.yes")}</button>
          <button type="button" className="btn" onClick={() => setAsk(false)}>{t("city.form.keep")}</button>
        </div>
      )}
    </form>
  );
}

/** The picture field of the place and district forms: a wide preview (or "none") and one button that opens the picture window. */
function WidePicture({ label, hint, url, onOpen }: { label: string; hint: string; url: string; onOpen: () => void }) {
  const t = useT();
  const hid = useId();
  return (
    <div className="f" role="group" aria-labelledby={hid}>
      <span className="lb" id={hid}>{label}</span>
      <div className="ct-picrow">
        {url ? <img className="ct-pic is-wide" src={url} alt="" /> : <span className="ct-pic is-wide is-none k">{t("city.form.picture.none")}</span>}
        <button type="button" className="btn" onClick={onOpen}>{t(url ? "city.form.picture.change" : "city.form.picture.add")}</button>
      </div>
      <span className="k">{hint}</span>
    </div>
  );
}

/** The first prompt of a place's picture: a wide view with nobody in it (the people are the characters, drawn over it). */
export const placePrompt = (name: string, text: string, when = "") => {
  const about = text.trim().replace(/[.!?…\s]+$/, "");
  return `A wide view of ${name.trim() || "a place in a town"}${about ? ", " + about : ""}${when ? ", " + when : ""}. Landscape 16:9, no people, no text, soft light.`;
};

const DISTRICT_LOOK: Record<string, string> = {
  centre: "a small town centre with cafes and shops along a square",
  nature: "a park and a river at the edge of a small town",
  work: "a quiet business street with offices and workshops",
  fantasy: "a fairy-tale quarter of a small town, with a tree house, lanterns in the branches and a dragon's roof",
  homes: "a street of apartment buildings with lit windows",
  apartment: "a cosy city flat seen from the doorway: a hall with a coat rack and doors to the other rooms",
};

export const districtPrompt = (name: string, kind: string) =>
  `A wide view of ${name.trim() || "a district"}, ${DISTRICT_LOOK[kind] ?? "a district of a small town"}. Landscape 16:9, seen from a little above, no people, no text.`;

export type { CityDistrict };

/** A map of the town: its name, and (for a map after the first) taking it away; its picture is the map's own "Picture" button. */
export function MapForm({ initial, canRemove, phone, onSave, onRemove, onCancel }: { initial: { id: string; name: string }; canRemove: boolean; phone: boolean; onSave: (name: string) => Promise<void>; onRemove?: () => Promise<void>; onCancel: () => void }) {
  const t = useT();
  const [name, setName] = useState(initial.name);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ask, setAsk] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setErr("");
    try {
      await fn();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };
  const first = initial.id === "main";
  return (
    <Dialog title={t(initial.id ? "city.maps.editTitle" : "city.maps.newTitle")} width={520} sheet={phone} onClose={onCancel}>
      <form className="ct-form" onSubmit={(e) => { e.preventDefault(); if (!name.trim() && !first) return setErr(t("city.form.needName")); void run(() => onSave(name.trim())); }}>
        <Field label={t("city.form.name")}>{(id) => <input id={id} className="inp" maxLength={40} autoFocus placeholder={first ? t("city.title") : t("city.maps.name.ph")} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <span className="k">{t(initial.id ? "city.maps.editHint" : "city.maps.newHint")}</span>
        {err && <div className="jr-err" role="alert">{err}</div>}
        <div className="ct-btns">
          <button type="submit" className="btn cta" disabled={busy}>{t("city.form.save")}</button>
          <button type="button" className="btn" disabled={busy} onClick={onCancel}>{t("city.form.cancel")}</button>
          {initial.id && !first && onRemove && !ask && <button type="button" className="btn" disabled={busy || !canRemove} onClick={() => setAsk(true)}>{t("city.maps.remove")}</button>}
        </div>
        {initial.id && !first && ask && onRemove && (
          <div className="ct-ask" role="alertdialog" aria-label={t("city.maps.remove.ask")}>
            <span>{t("city.maps.remove.ask")}</span>
            <button type="button" className="btn danger" disabled={busy} onClick={() => void run(onRemove)}>{t("city.form.remove.yes")}</button>
            <button type="button" className="btn" onClick={() => setAsk(false)}>{t("city.form.keep")}</button>
          </div>
        )}
      </form>
    </Dialog>
  );
}
