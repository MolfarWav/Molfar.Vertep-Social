// "How they changed" in the Life tab (docs/GROWTH.md): what has begun to change, what has changed (the old wording struck out, the new one
// under it), undo, and the user's own "replace the old with the new". Saved at once, like the diary.
import { useEffect, useRef, useState } from "react";
import { currentLang, useT } from "@/i18n/index";
import { Switch } from "../ui";
import { GROWTH_PARTS, addChange, editChange, loadGrowth, pauseGrowth, piecesOf, removeChange, reviewNow, settleSeed, toggleChange, type GrowthAnswer, type GrowthPart, type GrowthView } from "../growth-api";
import { From } from "./GrowthFrom";
import { GrowthSkills } from "./GrowthSkills";

type Open = { kind: "new"; part: GrowthPart; old: string; next: string } | { kind: "edit"; id: string; next: string } | { kind: "delete"; id: string } | null;

/** The old wording crossed out and the new one in its place. One that has only begun still holds, so nothing is crossed out: "now" and "later". */
function WasNow({ was, now, begun = false }: { was: string; now: string; begun?: boolean }) {
  const t = useT();
  return (
    <div className="gr-swap">
      {was && <p className="gr-was"><span className="gr-w">{t(begun ? "profiles.growth.still" : "profiles.growth.was")}</span>{begun ? <span>{was}</span> : <del>{was}</del>}</p>}
      <p className="gr-now"><span className="gr-w">{t(begun ? "profiles.growth.later" : was ? "profiles.growth.now" : "profiles.growth.fresh")}</span><span>{now || t("profiles.growth.over")}</span></p>
    </div>
  );
}

export function GrowthSection({ profileId }: { profileId: string | null | undefined }) {
  const t = useT();
  const lang = currentLang();
  const [view, setView] = useState<GrowthView | null>(null);
  const [failed, setFailed] = useState("");
  const [open, setOpen] = useState<Open>(null);
  const [busy, setBusy] = useState(false);
  const [looking, setLooking] = useState(false);
  const [note, setNote] = useState<{ bad: boolean; text: string } | null>(null);
  // the profile on screen: an answer that comes back for another one is dropped
  const current = useRef(profileId);

  useEffect(() => {
    current.current = profileId;
    setView(null);
    setFailed("");
    setOpen(null);
    setNote(null);
    setBusy(false);
    setLooking(false);
    if (profileId) {
      loadGrowth(profileId)
        .then((v) => current.current === profileId && setView(v))
        .catch((e: unknown) => current.current === profileId && setFailed(e instanceof Error ? e.message : String(e)));
    }
    return () => {
      current.current = undefined;
    };
  }, [profileId]);

  if (!profileId) return <div className="k">{t("profiles.growth.unsaved")}</div>;
  if (failed) return <div className="k life-bad" role="alert">{t("profiles.growth.loadFailed", { message: failed })}</div>;
  if (!view) return <div className="k">{t("profiles.growth.loading")}</div>;

  const run = async (job: () => Promise<GrowthAnswer>, after?: (r: GrowthAnswer) => void) => {
    setBusy(true);
    setNote(null);
    try {
      const r = await job();
      if (current.current !== profileId) return;
      setView(r);
      setOpen(null);
      after?.(r);
    } catch (e) {
      if (current.current === profileId) setNote({ bad: true, text: e instanceof Error ? e.message : String(e) });
    } finally {
      if (current.current === profileId) {
        setBusy(false);
        setLooking(false);
      }
    }
  };
  const look = () => {
    setLooking(true);
    void run(() => reviewNow(profileId), (r) => {
      if (r.code === "quiet") setNote({ bad: false, text: t("profiles.growth.quiet") });
      else if (!r.ok) setNote({ bad: true, text: t("profiles.growth.reviewFailed", { message: r.error ?? "" }) });
      else if (!r.applied && !r.begun && !r.learned) setNote({ bad: false, text: t("profiles.growth.nothing") });
    });
  };

  const day = (at: number) => new Date(at).toLocaleDateString(lang, { day: "numeric", month: "long" });
  // when the next look back comes by itself: the days count, and something has to have happened
  const auto = !view.reviewedAt
    ? t(view.ready ? "profiles.growth.auto.soon" : "profiles.growth.auto.first")
    : `${t("profiles.growth.auto.last", { day: day(view.reviewedAt) })} ${view.nextAt > Date.now() ? t("profiles.growth.auto.next", { day: day(view.nextAt) }) : t(view.ready ? "profiles.growth.auto.soon" : "profiles.growth.auto.wait")}`;
  const nameOf = (key: string) => t(`profiles.inner.k.${key}`).split("|")[0];
  const moved = (n: Record<string, number>) => Object.entries(n).map(([k, d]) => `${nameOf(k)} ${d > 0 ? "+" : "−"}${Math.abs(d)}`).join(", ");
  const pieces = open?.kind === "new" ? piecesOf(view.now[open.part]) : [];

  return (
    <div className="gr">
      <div className="k">{t("profiles.growth.note")}</div>
      {!view.on ? <div className="k life-bad">{t("profiles.growth.appOff")}</div> : <Switch on={!view.paused} onChange={(on) => void run(() => pauseGrowth(profileId, !on))}>{t("profiles.growth.on")}</Switch>}

      {view.on && !view.paused && <div className="k" role="status">{auto}</div>}

      {view.numbers.length > 0 && (
        <ul className="gr-nums" aria-label={t("profiles.growth.numbers")}>
          {view.numbers.map((n) => (
            <li key={n.key} className="chip">{nameOf(n.key)} {n.from} → {n.to}</li>
          ))}
        </ul>
      )}

      <div className="life-actions">
        <button type="button" className="btn" disabled={busy || !view.on} onClick={look}>{t(looking ? "profiles.growth.looking" : "profiles.growth.review")}</button>
        <button type="button" className="btn" disabled={busy} onClick={() => setOpen({ kind: "new", part: "about", old: "", next: "" })}>{t("profiles.growth.add")}</button>
      </div>
      {note && <div className={`k${note.bad ? " life-bad" : ""}`} role={note.bad ? "alert" : "status"}>{note.text}</div>}
      {view.failed && !note && <div className="k life-bad">{t("profiles.growth.reviewFailed", { message: view.failed })}</div>}

      {open?.kind === "new" && (
        <div className="life-entry gr-form">
          <label className="life-f">
            <span className="lb">{t("profiles.growth.part")}</span>
            <select className="inp" value={open.part} onChange={(e) => setOpen({ ...open, part: e.target.value as GrowthPart, old: "" })}>
              {GROWTH_PARTS.map((p) => <option key={p} value={p}>{t(`profiles.growth.part.${p}`)}</option>)}
            </select>
          </label>
          <label className="life-f">
            <span className="lb">{t("profiles.growth.old")}</span>
            <select className="inp" value={open.old} onChange={(e) => setOpen({ ...open, old: e.target.value })}>
              <option value="">{t("profiles.growth.oldNone")}</option>
              {pieces.map((p, i) => <option key={i} value={p}>{p}</option>)}
            </select>
          </label>
          <label className="life-f">
            <span className="lb">{t("profiles.growth.new")}</span>
            <textarea className="inp inp-area" rows={2} maxLength={["about", "coping", "lived", "self", "blind", "think"].includes(open.part) ? 400 : 120} value={open.next} placeholder={open.old ? t("profiles.growth.newHint") : undefined} onChange={(e) => setOpen({ ...open, next: e.target.value })} />
          </label>
          <div className="life-actions">
            <button type="button" className="btn cta" disabled={busy || (!open.next.trim() && !open.old)} onClick={() => void run(() => addChange(profileId, open))}>{t(open.old ? "profiles.growth.replace" : "profiles.growth.addNew")}</button>
            <button type="button" className="btn" disabled={busy} onClick={() => setOpen(null)}>{t("profiles.life.cancel")}</button>
          </div>
        </div>
      )}

      {view.seeds.length > 0 && (
        <>
          <h4 className="gr-h">{t("profiles.growth.seeds")}</h4>
          <p className="k gr-hint">{t("profiles.growth.seedsHint")}</p>
          <ul className="life-list">
            {view.seeds.map((s) => (
              <li key={s.id} className="life-entry gr-seed">
                <b className="gr-t">{s.title}</b>
                <WasNow was={s.old} now={s.new} begun />
                {s.why && <p className="k gr-why">{s.why}</p>}
                <From from={s.from} />
                <div className="life-actions">
                  <button type="button" className="btn" disabled={busy} onClick={() => void run(() => settleSeed(profileId, s.id, "now"))}>{t("profiles.growth.seedNow")}</button>
                  <button type="button" className="btn" disabled={busy} onClick={() => void run(() => settleSeed(profileId, s.id, "drop"))}>{t("profiles.growth.seedDrop")}</button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <GrowthSkills key={profileId} profileId={profileId} skills={view.skills} busy={busy} run={run} />

      {view.changes.length > 0 && <h4 className="gr-h">{t("profiles.growth.changes")}</h4>}
      {view.changes.length === 0 && view.seeds.length === 0 && open?.kind !== "new" && (
        <div className="life-empty">
          <h3 className="empty-h">{t("profiles.growth.emptyTitle")}</h3>
          <p className="k empty-text">{t("profiles.growth.emptyText")}</p>
        </div>
      )}
      <ul className="life-list">
        {view.changes.map((c) => (
          <li key={c.id} className={`life-entry${c.on ? "" : " gr-off"}`}>
            <div className="life-meta">
              <span>{day(c.at)}</span>
              {c.part && <span>{t(`profiles.growth.part.${c.part}`)}</span>}
              {c.by === "you" && <span className="life-you">{t("profiles.life.byYou")}</span>}
              {!c.on && <span>{t("profiles.growth.undone")}</span>}
            </div>
            <b className="gr-t">{c.title}</b>
            {open?.kind === "edit" && open.id === c.id ? (
              <div className="life-edit">
                <textarea className="inp inp-area" rows={3} maxLength={400} autoFocus aria-label={t("profiles.growth.new")} value={open.next} onChange={(e) => setOpen({ ...open, next: e.target.value })} />
                <div className="life-actions">
                  <button type="button" className="btn cta" disabled={busy || (!open.next.trim() && !c.old)} onClick={() => void run(() => editChange(profileId, c.id, open.next))}>{t("profiles.life.save")}</button>
                  <button type="button" className="btn" disabled={busy} onClick={() => setOpen(null)}>{t("profiles.life.cancel")}</button>
                </div>
              </div>
            ) : (
              <>
                {c.part && <WasNow was={c.old ?? ""} now={c.new ?? ""} />}
                {c.numbers && <p className="gr-moved">{moved(c.numbers)}</p>}
                {c.missed && <p className="k gr-why">{t("profiles.growth.missed")}</p>}
                {c.why && <p className="k gr-why">{c.why}</p>}
                <From from={c.from} />
                <div className="life-actions">
                  {open?.kind === "delete" && open.id === c.id ? (
                    <>
                      <span className="k">{t("profiles.growth.deleteAsk")}</span>
                      <button type="button" className="btn life-danger" disabled={busy} onClick={() => void run(() => removeChange(profileId, c.id))}>{t("profiles.life.delete")}</button>
                      <button type="button" className="btn" disabled={busy} onClick={() => setOpen(null)}>{t("profiles.life.keep")}</button>
                    </>
                  ) : (
                    <>
                      <button type="button" className="btn" disabled={busy} onClick={() => void run(() => toggleChange(profileId, c.id, !c.on))}>{t(c.on ? "profiles.growth.undo" : "profiles.growth.redo")}</button>
                      {c.part && <button type="button" className="btn" disabled={busy} onClick={() => setOpen({ kind: "edit", id: c.id, next: c.new ?? "" })}>{t("profiles.life.edit")}</button>}
                      <button type="button" className="btn" disabled={busy} onClick={() => setOpen({ kind: "delete", id: c.id })}>{t("profiles.life.delete")}</button>
                    </>
                  )}
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
