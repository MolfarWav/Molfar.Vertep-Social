// "What they are after" in the Life tab (docs/GOALS.md): the aim a character goes for on its own, its steps with the place and the time, how the
// tries went, and the aims before it. The user may propose an aim, decide a step, reword one or put the aim aside. Saved at once.
import { useEffect, useRef, useState } from "react";
import { currentLang, useT } from "@/i18n/index";
import { Switch } from "../ui";
import { decideStep, editStep, loadGoals, newGoal, pauseGoals, stopGoal, type GoalPlace, type GoalStep, type GoalsAnswer, type GoalsView } from "../goals-api";

type Open = { kind: "new"; wish: string } | { kind: "edit"; id: string; text: string; place: string } | { kind: "stop" } | null;

const MARK: Record<GoalStep["state"], string> = { done: "✓", failed: "×", wait: "" };

export function GoalsSection({ profileId }: { profileId: string | null | undefined }) {
  const t = useT();
  const lang = currentLang();
  const [view, setView] = useState<GoalsView | null>(null);
  const [failed, setFailed] = useState("");
  const [open, setOpen] = useState<Open>(null);
  const [busy, setBusy] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [bad, setBad] = useState("");
  // the profile on screen: an answer that comes back for another one is dropped
  const current = useRef(profileId);

  useEffect(() => {
    current.current = profileId;
    setView(null);
    setFailed("");
    setOpen(null);
    setBad("");
    setBusy(false);
    setThinking(false);
    if (profileId) {
      loadGoals(profileId)
        .then((v) => current.current === profileId && setView(v))
        .catch((e: unknown) => current.current === profileId && setFailed(e instanceof Error ? e.message : String(e)));
    }
    return () => {
      current.current = undefined;
    };
  }, [profileId]);

  if (!profileId) return <div className="k">{t("profiles.goals.unsaved")}</div>;
  if (failed) return <div className="k life-bad" role="alert">{t("profiles.goals.loadFailed", { message: failed })}</div>;
  if (!view) return <div className="k">{t("profiles.goals.loading")}</div>;

  const run = async (job: () => Promise<GoalsAnswer>) => {
    setBusy(true);
    setBad("");
    try {
      const r = await job();
      if (current.current !== profileId) return;
      setView(r);
      if (r.ok === false) setBad(t("profiles.goals.failed", { message: r.error ?? "" }));
      else setOpen(null);
    } catch (e) {
      if (current.current === profileId) setBad(e instanceof Error ? e.message : String(e));
    } finally {
      if (current.current === profileId) {
        setBusy(false);
        setThinking(false);
      }
    }
  };
  const think = (wish: string) => {
    setThinking(true);
    void run(() => newGoal(profileId, wish));
  };

  // a stock place has a translated name; a key with no translation comes back as it is
  const nameOf = (p: GoalPlace) => {
    const key = `city.place.${p.id}`;
    const said = p.by === "stock" ? t(key) : key;
    return said === key ? p.name : said;
  };
  const whereOf = (x: { where?: GoalPlace }) => (x.where ? nameOf(x.where) : t("profiles.goals.home"));
  const day = (at: number) => new Date(at).toLocaleDateString(lang, { day: "numeric", month: "long" });
  const when = (slot: number) => {
    const hour = (ms: number) => new Date(ms).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" });
    const now = Date.now();
    if (now >= slot && now < slot + 3 * 3600000) return t("profiles.goals.now");
    return `${new Date(slot).toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" })}, ${hour(slot)}–${hour(slot + 3 * 3600000)}`;
  };

  const g = view.goal;
  const next = g?.steps.find((s) => s.state === "wait");
  const active = view.on && view.lifeOn;

  return (
    <div className="gr go">
      <div className="k">{t("profiles.goals.note")}</div>
      {!view.on ? <div className="k life-bad">{t("profiles.goals.appOff")}</div> : !view.lifeOn ? <div className="k life-bad">{t("profiles.goals.lifeOff")}</div> : <Switch on={!view.paused} onChange={(on) => void run(() => pauseGoals(profileId, !on))}>{t("profiles.goals.on")}</Switch>}

      {g ? (
        <div className="life-entry">
          <div className="life-meta">
            <span>{t("profiles.goals.since", { day: day(g.at) })}</span>
            {g.by === "you" && <span className="life-you">{t("profiles.goals.byYou")}</span>}
          </div>
          <b className="gr-t go-title">{g.title}</b>
          {g.why && <p className="k gr-why">{g.why}</p>}
          <ol className="go-steps">
            {g.steps.map((s) => {
              const log = g.log.filter((x) => x.step === s.id);
              const last = log[log.length - 1];
              return (
                <li key={s.id} className={`go-step is-${s.state}${s === next ? " is-next" : ""}`}>
                  <span className="go-mark" role="img" aria-label={t(`profiles.goals.state.${s === next ? "next" : s.state}`)}>{MARK[s.state]}</span>
                  <div className="go-body">
                    {open?.kind === "edit" && open.id === s.id ? (
                      <div className="life-edit">
                        <textarea className="inp inp-area" rows={2} maxLength={140} autoFocus aria-label={t("profiles.goals.stepText")} value={open.text} onChange={(e) => setOpen({ ...open, text: e.target.value })} />
                        <select className="inp" aria-label={t("profiles.goals.stepPlace")} value={open.place} onChange={(e) => setOpen({ ...open, place: e.target.value })}>
                          <option value="">{t("profiles.goals.home")}</option>
                          {view.places.map((p) => <option key={p.id} value={p.id}>{nameOf(p)}</option>)}
                        </select>
                        <div className="life-actions">
                          <button type="button" className="btn cta" disabled={busy || !open.text.trim()} onClick={() => void run(() => editStep(profileId, s.id, open.text, open.place))}>{t("profiles.life.save")}</button>
                          <button type="button" className="btn" disabled={busy} onClick={() => setOpen(null)}>{t("profiles.life.cancel")}</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <span className="go-text">{s.text}</span>
                        <span className="k">
                          {whereOf(s)}
                          {s === next && s.slot > 0 && !view.paused && active && ` · ${when(s.slot)}`}
                          {s.state !== "wait" && last && ` · ${day(last.at)}`}
                        </span>
                        {s.state === "wait" && last && !last.ok && <span className="k go-again">{t("profiles.goals.again", { day: day(last.at) })}</span>}
                        {last?.helped && <span className="k">{t("profiles.goals.helped")}</span>}
                        {s.state === "wait" && (
                          <div className="life-actions">
                            {s === next && (
                              <>
                                <button type="button" className="btn" disabled={busy} onClick={() => void run(() => decideStep(profileId, s.id, true))}>{t("profiles.goals.well")}</button>
                                <button type="button" className="btn" disabled={busy} onClick={() => void run(() => decideStep(profileId, s.id, false))}>{t("profiles.goals.badly")}</button>
                              </>
                            )}
                            <button type="button" className="btn" disabled={busy} onClick={() => setOpen({ kind: "edit", id: s.id, text: s.text, place: s.place })}>{t("profiles.life.edit")}</button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      ) : (
        open?.kind !== "new" && (
          <div className="life-empty">
            <h3 className="empty-h">{t("profiles.goals.emptyTitle")}</h3>
            <p className="k empty-text">{view.restUntil > Date.now() ? t("profiles.goals.rest", { day: day(view.restUntil) }) : t("profiles.goals.emptyText")}</p>
          </div>
        )
      )}

      {open?.kind === "new" ? (
        <div className="life-entry gr-form">
          <label className="life-f">
            <span className="lb">{t("profiles.goals.wish")}</span>
            <input className="inp" autoFocus maxLength={200} value={open.wish} placeholder={t("profiles.goals.wishHint")} onChange={(e) => setOpen({ kind: "new", wish: e.target.value })} />
          </label>
          {g && <p className="k">{t("profiles.goals.replaces")}</p>}
          <div className="life-actions">
            <button type="button" className="btn cta" disabled={busy} onClick={() => think(open.wish.trim())}>{t(thinking ? "profiles.goals.thinking" : open.wish.trim() ? "profiles.goals.propose" : "profiles.goals.ownChoice")}</button>
            <button type="button" className="btn" disabled={busy} onClick={() => setOpen(null)}>{t("profiles.life.cancel")}</button>
          </div>
        </div>
      ) : open?.kind === "stop" ? (
        <div className="life-actions" role="group" aria-label={t("profiles.goals.stopAsk")}>
          <span className="k">{t("profiles.goals.stopAsk")}</span>
          <button type="button" className="btn life-danger" disabled={busy} onClick={() => void run(() => stopGoal(profileId))}>{t("profiles.goals.stop")}</button>
          <button type="button" className="btn" disabled={busy} onClick={() => setOpen(null)}>{t("profiles.life.keep")}</button>
        </div>
      ) : (
        <div className="life-actions">
          <button type="button" className={g ? "btn" : "btn cta"} disabled={busy || !active} onClick={() => setOpen({ kind: "new", wish: "" })}>{t(g ? "profiles.goals.other" : "profiles.goals.new")}</button>
          {g && <button type="button" className="btn" disabled={busy} onClick={() => setOpen({ kind: "stop" })}>{t("profiles.goals.stop")}</button>}
        </div>
      )}
      {(bad || view.failed) && <div className="k life-bad" role="alert">{bad || t("profiles.goals.failed", { message: view.failed })}</div>}

      {view.past.length > 0 && (
        <>
          <h4 className="gr-h">{t("profiles.goals.past")}</h4>
          <ul className="go-past">
            {view.past.map((p) => (
              <li key={p.id}>
                <span className={`chip go-end is-${p.state}`}>{t(`profiles.goals.end.${p.state}`)}</span>
                <span className="gr-t">{p.title}</span>
                {p.ended && <span className="k">{day(p.ended)}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
