// "Життя" (Life): whether the profile keeps a diary and follows the outside world (two switches in the draft, saved with the
// Save bar) and the diary itself (entries, mood, plan). Diary changes are saved at once: the tab says so. Issue #311.
import { useCallback, useEffect, useRef, useState } from "react";
import { useT, currentLang } from "@/i18n/index";
import { ApiError } from "@/lib/api";
import { Switch } from "../ui";
import { deleteEntry, forgetDiary, loadDiary, saveEntry, saveState, SPIRITS, writeDay, type DiaryEntry, type DiaryView, type SpiritsLevel } from "../life-api";
import { SectionPage, type Section } from "../sections";
import { GoalsSection } from "./GoalsSection";
import { MeetingsSection } from "./MeetingsSection";
import { GrowthSection } from "./GrowthSection";
import type { TabProps } from "./types";

type Ask = { kind: "edit"; id: string; text: string } | { kind: "new"; text: string } | { kind: "delete"; id: string } | { kind: "forget" } | null;

const dayLabel = (e: DiaryEntry, lang: string) => {
  const d = new Date(e.at);
  return Number.isNaN(d.getTime()) ? e.day : d.toLocaleDateString(lang, { day: "numeric", month: "long" });
};

export function LifeTab({ form, set, profileId, source }: TabProps) {
  const t = useT();
  const lang = currentLang();
  const [view, setView] = useState<DiaryView | null>(null);
  const [failed, setFailed] = useState("");
  const [ask, setAsk] = useState<Ask>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [mood, setMood] = useState("");
  const [plan, setPlan] = useState("");
  const alive = useRef(true);

  const adopt = useCallback((v: DiaryView) => {
    setView(v);
    setMood(v.diary.mood);
    setPlan(v.diary.plan);
  }, []);

  useEffect(() => {
    alive.current = true;
    setView(null);
    setFailed("");
    if (profileId) {
      loadDiary(profileId)
        .then((v) => alive.current && adopt(v))
        .catch((e: unknown) => alive.current && setFailed(e instanceof Error ? e.message : String(e)));
    }
    return () => {
      alive.current = false;
    };
  }, [profileId, adopt]);

  const run = async (job: () => Promise<DiaryView>) => {
    setBusy(true);
    setNote("");
    try {
      const v = await job();
      if (alive.current) {
        adopt(v);
        setAsk(null);
      }
    } catch (e) {
      if (alive.current) setNote(e instanceof ApiError || e instanceof Error ? e.message : String(e));
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  const write = async () => {
    if (!profileId) return;
    setBusy(true);
    setNote("");
    try {
      const r = await writeDay(profileId);
      if (!alive.current) return;
      adopt(r);
      if (!r.ok) setNote(r.code === "no-model" ? t("profiles.life.noModel") : r.error || t("profiles.life.writeFailed"));
    } catch (e) {
      if (alive.current) setNote(e instanceof Error ? e.message : String(e));
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  const flags = view?.flags;
  const appOff = flags ? !flags.on : false;
  const worldOff = flags ? !flags.world : false;
  const entries = view?.diary.entries ?? [];

  const editor = (text: string, onText: (v: string) => void, onSave: () => void) => (
    <div className="life-edit">
      <textarea className="inp inp-area" aria-label={t("profiles.life.entryLabel")} value={text} maxLength={400} rows={3} autoFocus onChange={(e) => onText(e.target.value)} />
      <div className="life-actions">
        <button type="button" className="btn cta" disabled={busy || !text.trim()} onClick={onSave}>{t("profiles.life.save")}</button>
        <button type="button" className="btn" disabled={busy} onClick={() => setAsk(null)}>{t("profiles.life.cancel")}</button>
      </div>
    </div>
  );

  const sections: Section[] = [
    {
      id: "on",
      title: t("profiles.sec.lifeOn"),
      icon: "sprout",
      tone: "emerald",
      children: (
        <div className="life-flags">
          <Switch on={form.life.on} onChange={(on) => set({ life: { ...form.life, on } })}>{t("profiles.life.on")}</Switch>
          <div className="k">{t(appOff ? "profiles.life.appOff" : "profiles.life.onNote")}</div>
          <Switch on={form.life.world} onChange={(world) => set({ life: { ...form.life, world } })}>{t("profiles.life.world")}</Switch>
          <div className="k">{t(worldOff && !appOff ? "profiles.life.worldAppOff" : "profiles.life.worldNote")}</div>
          {source === "roleplay" && (
            <>
              <Switch on={form.rpNews === true} onChange={(rpNews) => set({ rpNews })}>{t("profiles.life.rpNews")}</Switch>
              <div className="k">{t("profiles.life.rpNewsNote")}</div>
            </>
          )}
        </div>
      ),
    },
  ];

  sections.push({ id: "goals", title: t("profiles.sec.goals"), icon: "star", tone: "orange", children: <GoalsSection profileId={profileId} /> });
  sections.push({ id: "meet", title: t("profiles.sec.meet"), icon: "users", tone: "violet", children: <MeetingsSection profileId={profileId} /> });
  sections.push({ id: "growth", title: t("profiles.sec.growth"), icon: "clock", tone: "teal", children: <GrowthSection profileId={profileId} /> });

  // the mood and the plan exist only once the diary is loaded; until then the diary section carries the unsaved, failed and loading notes
  if (view) {
    sections.push({
      id: "state",
      title: t("profiles.sec.lifeState"),
      icon: "pulse",
      tone: "amber",
      children: (
        <>
        {view.spirits?.on && !appOff && form.life.on && (
          <div className={`life-entry sp-card is-${view.spirits.level}`}>
            <b className="sp-now">{t(`profiles.spirits.${view.spirits.level}`)}</b>
            {view.spirits.hand ? (
              <span className="k">{t("profiles.spirits.byYou")}</span>
            ) : view.spirits.causes.length > 0 ? (
              <ul className="sp-why">
                {view.spirits.causes.map((c, i) => (
                  <li key={i} className={c.up ? "is-up" : "is-down"}>
                    <span aria-hidden="true">{c.up ? "\u2191" : "\u2193"}</span>
                    {t(`profiles.spirits.${c.src}.${c.up ? "up" : "down"}`, { name: c.name })}
                  </li>
                ))}
              </ul>
            ) : (
              <span className="k">{t("profiles.spirits.nothing")}</span>
            )}
            <label className="life-f">
              <span className="lb">{t("profiles.spirits.set")}</span>
              <select className="inp" disabled={busy} value={view.spirits.hand ? view.spirits.level : ""} onChange={(e) => void run(() => saveState(profileId!, { spirits: e.target.value as SpiritsLevel | "" }))}>
                <option value="">{t("profiles.spirits.auto")}</option>
                {SPIRITS.map((s) => <option key={s} value={s}>{t(`profiles.spirits.${s}`)}</option>)}
              </select>
            </label>
            <span className="k">{t("profiles.spirits.note")}</span>
          </div>
        )}
        <div className="life-state">
          <label className="life-f">
            <span className="lb">{t("profiles.life.mood")}</span>
            <input
              className="inp"
              value={mood}
              maxLength={24}
              onChange={(e) => setMood(e.target.value)}
              onBlur={() => mood !== view.diary.mood && run(() => saveState(profileId!, { mood }))}
            />
          </label>
          <label className="life-f life-f-wide">
            <span className="lb">{t("profiles.life.plan")}</span>
            <input
              className="inp"
              value={plan}
              maxLength={200}
              onChange={(e) => setPlan(e.target.value)}
              onBlur={() => plan !== view.diary.plan && run(() => saveState(profileId!, { plan }))}
            />
          </label>
        </div>
        </>
      ),
    });
  }

  sections.push({
    id: "diary",
    title: t("profiles.life.diary"),
    icon: "book",
    tone: "violet",
    children: (
      <>
        <div className="k">{t("profiles.life.savedAtOnce")}</div>
        {!profileId && <div className="k">{t("profiles.life.unsaved")}</div>}
        {failed && <div className="k life-bad" role="alert">{t("profiles.life.loadFailed", { message: failed })}</div>}
        {profileId && !view && !failed && <div className="k">{t("profiles.life.loading")}</div>}

        {view && (
          <>
            <div className="life-actions">
              <button type="button" className="btn cta" disabled={busy} onClick={() => setAsk({ kind: "new", text: "" })}>{t("profiles.life.add")}</button>
              <button type="button" className="btn" disabled={busy || appOff || !form.life.on} onClick={write}>{busy ? t("profiles.life.writing") : t("profiles.life.writeNow")}</button>
            </div>
            {note && <div className="k life-bad" role="alert">{note}</div>}

            {ask?.kind === "new" && editor(ask.text, (text) => setAsk({ kind: "new", text }), () => run(() => saveEntry(profileId!, "new", ask.text)))}

            {entries.length === 0 && ask?.kind !== "new" && (
              <div className="life-empty">
                <h3 className="empty-h">{t("profiles.life.emptyTitle")}</h3>
                <p className="k empty-text">{t("profiles.life.emptyText")}</p>
              </div>
            )}

            <ul className="life-list">
              {entries.map((e) => (
                <li key={e.id} className="life-entry">
                  {ask?.kind === "edit" && ask.id === e.id ? (
                    editor(ask.text, (text) => setAsk({ kind: "edit", id: e.id, text }), () => run(() => saveEntry(profileId!, e.id, ask.text)))
                  ) : (
                    <>
                      <div className="life-meta">
                        <span>{dayLabel(e, lang)}</span>
                        {e.by === "you" && <span className="life-you">{t("profiles.life.byYou")}</span>}
                      </div>
                      <p className="life-text">{e.text}</p>
                      {ask?.kind === "delete" && ask.id === e.id ? (
                        <div className="life-actions" role="group" aria-label={t("profiles.life.deleteAsk")}>
                          <span className="k">{t("profiles.life.deleteAsk")}</span>
                          <button type="button" className="btn life-danger" disabled={busy} onClick={() => run(() => deleteEntry(profileId!, e.id))}>{t("profiles.life.delete")}</button>
                          <button type="button" className="btn" disabled={busy} onClick={() => setAsk(null)}>{t("profiles.life.keep")}</button>
                        </div>
                      ) : (
                        <div className="life-actions">
                          <button type="button" className="btn" disabled={busy} onClick={() => setAsk({ kind: "edit", id: e.id, text: e.text })}>{t("profiles.life.edit")}</button>
                          <button type="button" className="btn" disabled={busy} onClick={() => setAsk({ kind: "delete", id: e.id })}>{t("profiles.life.delete")}</button>
                        </div>
                      )}
                    </>
                  )}
                </li>
              ))}
            </ul>

            {entries.length > 0 && (
              <div className="life-actions">
                {ask?.kind === "forget" ? (
                  <>
                    <span className="k">{t("profiles.life.forgetAsk")}</span>
                    <button type="button" className="btn life-danger" disabled={busy} onClick={() => run(() => forgetDiary(profileId!))}>{t("profiles.life.forget")}</button>
                    <button type="button" className="btn" disabled={busy} onClick={() => setAsk(null)}>{t("profiles.life.keep")}</button>
                  </>
                ) : (
                  <button type="button" className="btn" disabled={busy} onClick={() => setAsk({ kind: "forget" })}>{t("profiles.life.forget")}</button>
                )}
              </div>
            )}
          </>
        )}

        <p className="k">{t("profiles.life.peopleMoved")}</p>
      </>
    ),
  });

  return <SectionPage tab="life" label={t("profiles.sec.menu")} sections={sections} />;
}
