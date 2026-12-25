// "Walk in" (concept board M1): a small dialog between a place and its scene. The script is written for the user by default; they may add a
// wish for it, or write the premise themselves, pick who goes in with them and set the tone. A closed place still opens here: it says so
// and lets the user go anyway. With `watch` it sets up a scene the user is not in: two to four characters of the whole town (the ones at the place
// first) and whether it really happens or is a what-if that nobody will remember. The dialog only collects the choices; `onStart` asks the scenes plugin (the model writes the rest).
import { useState, type CSSProperties } from "react";
import { Avatar } from "@/components/Avatar";
import { useT } from "@/i18n/index";
import { Dialog } from "../profiles/dialog";
import { useLeaveAsk } from "../profiles/leave-ask";
import type { CityPerson } from "./api";
import { ClockIcon, LockIcon } from "./scenes";
import { MAX_IN_SCENE, defaultCast, toggleCast, vibesOpen, type Vibe } from "./scene-rules";
import { VibePick } from "./vibe";

export const WISH_MAX = 300;
export const SCRIPT_MAX = 700;
/** The shortest premise of the user's own that is worth sending. */
export const SCRIPT_MIN = 12;

export interface WalkInChoice {
  cast: string[];
  vibe: Vibe | "";
  /** A wish for the written script ("" = none). */
  wish: string;
  /** The user's own premise ("" = the script is written for them). */
  script: string;
  /** Only for a scene to watch: it never happened. */
  whatif?: boolean;
}

/** More people than this get a search box. */
const FIND_FROM = 12;

/** What goes to the plugin: a premise of the user's own replaces the wish. */
export function walkInBody(c: { mode: "write" | "own"; wish: string; script: string }): { wish: string; script: string } {
  return c.mode === "own" ? { wish: "", script: c.script.trim().slice(0, SCRIPT_MAX) } : { wish: c.wish.trim().slice(0, WISH_MAX), script: "" };
}

export function WalkInDialog({ name, icon, picture, hue, open, note, people, phone, guests, watch, rest = [], onStart, onClose }: { name: string; icon: string; picture: string; hue: number; open: boolean; /** "Open until 23:00". */ note: string; people: CityPerson[]; phone: boolean; /** A room of the user's own flat: `people` are the ones who can be invited, and nobody is chosen at first. */ guests?: boolean; /** The user is not in the scene; `rest` are the characters who are not at the place now. */ watch?: boolean; rest?: CityPerson[]; /** Resolves to an error text, or "" when the scene began (the page then leaves the dialog). */ onStart: (c: WalkInChoice) => Promise<string>; onClose: () => void }) {
  const t = useT();
  const [cast, setCast] = useState<string[]>(() => (guests ? [] : watch ? defaultCast(people).slice(0, 2) : defaultCast(people)));
  const [whatif, setWhatif] = useState(false);
  const [find, setFind] = useState("");
  const all = watch ? [...people, ...rest] : people;
  const seen = find.trim() ? all.filter((x) => cast.includes(x.id) || x.name.toLowerCase().includes(find.trim().toLowerCase())) : all;
  const [vibe, setVibe] = useState<Vibe | "">("");
  const [mode, setMode] = useState<"write" | "own">("write");
  const [wish, setWish] = useState("");
  const [script, setScript] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const going = all.filter((x) => cast.includes(x.id));
  // the mood counts only while it is open for the people picked (romantic and explicit: one adult character)
  const mood: Vibe | "" = vibe && vibesOpen(going).includes(vibe) ? vibe : "";
  const ownOk = mode === "write" || script.trim().length >= SCRIPT_MIN;
  const can = !busy && cast.length >= (watch ? 2 : 1) && ownOk;
  const leaving = useLeaveAsk((mode === "own" ? script : wish).trim() !== "", onClose);
  const go = async () => {
    if (!can) return;
    setBusy(true);
    setErr("");
    const b = walkInBody({ mode, wish, script });
    const e = await onStart({ cast, vibe: mood, ...b, ...(watch && whatif ? { whatif: true } : {}) });
    if (e) {
      setErr(e);
      setBusy(false);
    }
  };
  const who = t(guests ? "city.apt.guests" : watch ? "city.wi.watch.who" : "city.scene.with", { n: MAX_IN_SCENE });
  return (
    <Dialog title={t(watch ? "city.wi.watch.title" : "city.wi.title", { name })} hue={`hsl(${hue} 80% 62%)`} width={640} sheet={phone} onClose={busy ? () => undefined : leaving.close}>
      <form className={`s-city wi ${phone ? "is-phone" : "is-desk"}`} style={{ "--h": hue } as CSSProperties} onSubmit={(e) => { e.preventDefault(); void go(); }}>
        <div className="wi-body">
          <div className="wi-hero" style={picture ? ({ "--bd": `url("${picture}")` } as CSSProperties) : undefined}>
            <span className="wi-mark" aria-hidden="true">{icon || "\u{1F4CD}"}</span>
            <div className="wi-cap">
              <b>{name}</b>
              <span>{open ? <ClockIcon /> : <LockIcon size={14} />}{note}</span>
            </div>
          </div>
          {!open && !watch && <p className="wi-closed" role="status">{t("city.wi.closed")}</p>}
          {watch && (
            <div className="wi-sec">
              <div className="wi-seg" role="radiogroup" aria-label={t("city.wi.real.label")}>
                <button type="button" role="radio" aria-checked={!whatif} className={whatif ? "" : "on"} disabled={busy} onClick={() => setWhatif(false)}>{t("city.wi.real")}</button>
                <button type="button" role="radio" aria-checked={whatif} className={whatif ? "on" : ""} disabled={busy} onClick={() => setWhatif(true)}>{t("city.wi.whatif")}</button>
              </div>
              <span className="k">{t(whatif ? "city.wi.whatif.hint" : "city.wi.real.hint")}</span>
            </div>
          )}
          <div className="ct-cast" role="group" aria-label={who}>
            <h3>{who}</h3>
            {watch && all.length > FIND_FROM && <input className="inp wi-find" type="search" aria-label={t("city.wi.find")} placeholder={t("city.wi.find")} value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} />}
            {all.length === 0 && <span className="k">{t(guests ? "city.apt.noGuests" : "city.walkin.few")}</span>}
            {seen.map((x) => (
              <button key={x.id} type="button" className="ct-pick" aria-pressed={cast.includes(x.id)} disabled={busy} onClick={() => setCast((c) => toggleCast(c, x.id))}>
                <Avatar name={x.name} hue={x.hue} size={24} picture={x.picture || undefined} />
                {x.name}
              </button>
            ))}
          </div>
          <div className="wi-sec">
            <h3>{t("city.wi.script")}</h3>
            <div className="wi-seg" role="radiogroup" aria-label={t("city.wi.script")}>
              <button type="button" role="radio" aria-checked={mode === "write"} className={mode === "write" ? "on" : ""} disabled={busy} onClick={() => setMode("write")}>{t("city.wi.write")}</button>
              <button type="button" role="radio" aria-checked={mode === "own"} className={mode === "own" ? "on" : ""} disabled={busy} onClick={() => setMode("own")}>{t("city.wi.own")}</button>
            </div>
            {mode === "write" ? (
              <>
                <textarea className="inp inp-area ct-area" aria-label={t("city.wi.wish")} maxLength={WISH_MAX} placeholder={t("city.wi.wish.ph")} value={wish} disabled={busy} onChange={(e) => setWish(e.target.value)} />
                <span className="k">{t("city.wi.write.hint")}</span>
              </>
            ) : (
              <>
                <textarea className="inp inp-area ct-area wi-own" aria-label={t("city.wi.own")} maxLength={SCRIPT_MAX} placeholder={t(watch ? "city.wi.watch.own.ph" : "city.wi.own.ph")} value={script} disabled={busy} onChange={(e) => setScript(e.target.value)} />
                <span className="k">{t("city.wi.own.hint")}</span>
              </>
            )}
          </div>
          <VibePick value={mood} onChange={setVibe} people={going} disabled={busy} label={t("city.wi.tone")} />
        </div>
        <div className="sf-foot">
          {err ? <span className="jr-err sf-hint" role="alert">{err}</span> : <span className="k sf-hint" role="status">{busy ? t("city.scene.starting") : ""}</span>}
          <button type="button" className="btn" disabled={busy} onClick={onClose}>{t("city.form.cancel")}</button>
          <button type="submit" className="btn cta" disabled={!can}>{busy ? t("city.scene.starting") : t("city.wi.start")}</button>
        </div>
      </form>
      {leaving.ask}
    </Dialog>
  );
}
