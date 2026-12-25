// A place as a scene (concept board M1, frame "Scene: your words come first"; decisions in docs/CITY-UI-DECISIONS.md, "Scenes are small roleplay
// sessions"): the screen that opens when the user walks into a place of the City. A scene is a small roleplay session with its own script (written by
// the model when the user walked in), its own memory and an end that is written down for the characters to remember (plugins/scenes). The place's
// picture is the background, the character who spoke last stands on the right in the picture the profile chose for conversations (wearing the face of
// their line's mood), their line is at the top left (what they say, and what they do in italics), the others are small portraits under it, and the
// user's own turn is the big box at the bottom with a Words | Action switch. History opens the whole scene. Leaving ends the scene (the summary is
// written and remembered); there is no "keep it for later", and while the scene goes the shell keeps Profiles, the Journal and the flat shut.
// A turn of several lines is read one line at a time (`turnSteps`): Next (or Enter) goes on, and the user's own turn opens after the last one, so
// no line is ever skipped. The scene may move to another place of the City (`scene.at`, `onMoved`): the picture and the chip follow.
// "Step away" (two characters or more) leaves the others to talk: every "Let them talk" is one turn between them, which the user reads but their
// persona does not hear; words or an action in the box bring the user back.
// "Stay silent" is a turn too: the user is there and hears it, and the others go on. A scene the user only watches (`scene.watch`) has its own
// box: Next asks for the next turn, what is written in it is something that should happen, and "Step in" makes the user one of the scene. A what-if
// is not written down: leaving it deletes it.
// Only a summary that could not be written lets the user out with the scene unfinished. Not built from the board: answer chips with skill odds, locks, "Auto", "Go to the quarter".
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Avatar, themColor } from "@/components/Avatar";
import { useEmoji } from "@/emoji/use-emoji";
import { useT } from "@/i18n/index";
import { useBackLayer } from "@/lib/back-layers";
import { useNav } from "@/shell/nav";
import { clock } from "@/screens/messenger/real";
import { exprFor } from "@/screens/messenger/scene-rules";
import { kindInUse, stageUrl } from "@/screens/profiles/art";
import { EmoText } from "./emo-text";
import { stripEmotion } from "./emotion";
import { DEFAULT_NARR_VIEW, loadNarrView } from "./narr-view";
import { removeScene } from "./scene-api";
import { canHush, canRetry, canSay, canStepAway, moodText, narrOf, played, premiseOf, stepStage, turnSteps } from "./scene-rules";
import { ClockIcon } from "./scenes";
import type { DayPart } from "./stage-rules";
import { useScene } from "./use-scene";

export interface PlaceSceneProps {
  /** The scene the user walked into (plugins/scenes). */
  sceneId: string;
  /** The place's name and its quarter's name, for the chip at the top. */
  place: string;
  quarter: string;
  /** The place's picture for the part of the day ("" = a tint of the speaker's colour). */
  picture: string;
  /** The picture was drawn in the light of `part`: no tint goes over it. */
  lit?: boolean;
  part: DayPart;
  phone: boolean;
  /** The scene has ended (its summary is on screen): nothing in the shell stays shut. */
  onOver: () => void;
  /** The people of the scene have gone to another place of the City. */
  onMoved?: (place: string) => void;
  /** The user left the scene (ended it or dropped it): back to the map. */
  onExit: () => void;
}

export function PlaceScene({ sceneId, place, quarter, picture, lit, part, phone, onOver, onMoved, onExit }: PlaceSceneProps) {
  const t = useT();
  const st = useScene(sceneId);
  const { scene, busy, doing, err } = st;
  const [focus, setFocus] = useState("");
  const [showLog, setShowLog] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [endFailed, setEndFailed] = useState(false);
  const [mode, setMode] = useState<"say" | "do">("say");
  // what the box is for while the user only watches: a hint of what happens next, or their first words
  const [enter, setEnter] = useState(false);
  const [draft, setDraft] = useState("");
  const [, tick] = useState(0);
  const box = useRef<HTMLTextAreaElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const emoji = useEmoji({ target: box, value: draft, onChange: setDraft, phone });
  const log = scene?.log ?? [];
  const lastId = log[log.length - 1]?.id ?? "";
  // the next entry puts whoever wrote it on the stage again
  useEffect(() => setFocus(""), [sceneId, lastId]);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const el = logRef.current;
    if (showLog && el) el.scrollTop = el.scrollHeight;
  }, [showLog, lastId]);

  const ended = scene?.state === "ended";
  useEffect(() => {
    if (ended) onOver();
  }, [ended]);
  const movedTo = scene?.at?.id ?? "";
  useEffect(() => {
    if (movedTo) onMoved?.(movedTo);
  }, [movedTo]);
  // what happens around them: where it is drawn is the user's choice, apart for a phone and a computer (Settings > Presets)
  const [view, setView] = useState(DEFAULT_NARR_VIEW);
  useEffect(() => {
    loadNarrView().then(setView).catch(() => {});
  }, [sceneId]);
  const narrMode = phone ? view.phone : view.desk;
  // the lines of the turn, read one at a time; the next turn starts at its first line
  const steps = scene && !ended ? turnSteps(log, narrMode === "step") : [];
  const turnKey = steps[steps.length - 1]?.id ?? "";
  const [read, setRead] = useState({ turn: "", i: 0 });
  const stepAt = read.turn === turnKey ? Math.min(read.i, Math.max(0, steps.length - 1)) : 0;
  const goStep = (i: number) => {
    setFocus("");
    setRead({ turn: turnKey, i });
  };
  const stage = scene ? stepStage(log, scene.participants, focus, steps, stepAt) : null;
  const speaker = stage?.speaker ?? null;
  const line = stage?.line ?? null;
  const art = { picture: speaker?.picture, art: speaker?.art };
  const kind = kindInUse(art);
  const url = speaker ? stageUrl(art, exprFor(moodText(line), line?.mood)) : "";
  const portrait = kind === "portrait";
  const letter = (speaker?.name ?? "").trim().slice(0, 1).toUpperCase();
  const hue = speaker?.hue ?? 150;
  const bg = picture;
  const style = { "--bd": bg ? `url("${bg}")` : "none", "--ps-h": hue } as CSSProperties;
  const premise = scene ? premiseOf(log, scene.premise) : "";
  const writing = (scene?.pending ?? false) || doing === "turn";
  const may = scene ? canSay(scene) && !busy : false;
  const showPremise = !!scene && !played(scene) && !!premise && !ended;
  const narr = scene && !ended && !showLog ? narrOf(log) : null;
  const [openNarr, setOpenNarr] = useState("");
  const step = !focus && steps[stepAt]?.by === "narrator";
  const more = !showLog && !writing && stepAt < steps.length - 1;
  // the top bar grows with a caption in it; the column under it starts below
  const topRef = useRef<HTMLDivElement>(null);
  const [topH, setTopH] = useState(0);
  useLayoutEffect(() => {
    const el = topRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setTopH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const barH = phone ? 44 : 34;
  const leftTop = topH > barH + 2 ? topH + (phone ? 16 : 20) : undefined;

  const send = async () => {
    if (more) return goStep(stepAt + 1);
    const text = draft.trim();
    if (!text || !may) return;
    setDraft("");
    const ok = await st.say(mode === "say" ? { say: text } : { do: text });
    if (!ok) setDraft((d) => d || text);
  };
  const watch = scene?.watch === true;
  const away = scene?.away === true && !watch;
  /** The next turn of a watched scene; the text in the box is what should happen in it. */
  const goOn = async () => {
    if (more) return goStep(stepAt + 1);
    if (!may) return;
    const hint = draft.trim();
    if (hint) setDraft("");
    const ok = await st.say({ away: true, ...(hint ? { hint } : {}) });
    if (!ok && hint) setDraft((d) => d || hint);
  };
  /** The user is there and says nothing. */
  const hush = async () => {
    if (may) await st.say({ hush: true });
  };
  /** The others go on without the user; what is in the box goes along as the parting words. */
  const letTalk = async () => {
    const text = away ? "" : draft.trim();
    if (!may) return;
    if (text) setDraft("");
    const ok = await st.say({ ...(text ? (mode === "say" ? { say: text } : { do: text }) : {}), away: true });
    if (!ok && text) setDraft((d) => d || text);
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void (watch && !enter ? goOn() : send());
    }
  };
  const askLeave = () => {
    if (!scene || ended) onExit();
    else setLeaving(true);
  };
  const { tab: shown } = useNav();
  // only while the City shows: a phone keeps the scene mounted under the pages opened from it
  useBackLayer(phone && shown === "city", () => (leaving ? setLeaving(false) : askLeave()), 1);
  const finish = async () => {
    setEndFailed(false);
    if (await st.end()) setLeaving(false);
    else setEndFailed(true);
  };
  const drop = async () => {
    try {
      await removeScene(sceneId);
    } finally {
      onExit();
    }
  };
  const face = (cls: string) =>
    url ? (
      <img className={cls} src={url} alt="" draggable={false} />
    ) : (
      <span className={`${cls} ps-ph`} aria-hidden="true">
        <b>{letter}</b>
      </span>
    );
  const lineText = (e: { say?: string; do?: string }) => (
    <>
      {e.do && <em className="ps-do">{stripEmotion(e.do)}</em>}
      {e.say && <span><EmoText text={e.say} /></span>}
    </>
  );

  const caption = (at: "top" | "above") =>
    narr && narrMode === at ? (
      <button type="button" className={`ps-narrcap at-${at}${openNarr === narr.id ? " open" : ""}`} aria-expanded={openNarr === narr.id} onClick={() => setOpenNarr(openNarr === narr.id ? "" : narr.id)}>
        <span>
          <EmoText text={narr.do || narr.say || ""} />
        </span>
      </button>
    ) : null;

  return (
    <div className={`ps part-${part}${bg ? " has-bd" : ""}${lit ? " is-lit" : ""}${phone ? " p" : ""}`} style={style} role="group" aria-label={t("city.scene.aria", { name: place })}>
      <div className={`ps-top${narr && narrMode === "top" ? " has-cap" : ""}`} ref={topRef}>
        <span className="ps-chip">
          <ClockIcon size={15} />
          <span>{[place, quarter, clock(Date.now())].filter(Boolean).join(" \u00b7 ")}</span>
        </span>
        {caption("top")}
        <div className="ps-acts">
          <button type="button" className="ps-btn" aria-pressed={showLog} onClick={() => setShowLog((v) => !v)}>
            {t(showLog ? "city.scene.historyHide" : "city.scene.history")}
          </button>
          <button type="button" className="ps-btn" onClick={askLeave}>{t(ended ? "city.scene.over.back" : "city.scene.leave")}</button>
        </div>
      </div>

      {!showLog && !portrait && speaker && (
        <div key={speaker.id} className={`ps-sprite k-${kind}`}>
          {face("ps-sprite-i")}
        </div>
      )}

      {showLog ? (
        <div className="ps-log" ref={logRef} role="log" aria-label={t("city.scene.history")}>
          {log.length === 0 && <p className="ps-none">{t(scene ? "city.scene.none" : "city.loading")}</p>}
          {log.map((m, i) => [
            m.off && !scene?.watch && !log[i - 1]?.off ? <p key={`off-${m.id}`} className="ps-off">{t("city.scene.away.log")}</p> : null,
            m.by === "narrator" ? (
              <p key={m.id} className="ps-narr"><EmoText text={m.do || m.say || ""} /></p>
            ) : (
              <div key={m.id} className={`ps-msg${m.mine ? " mine" : ""}`}>
                <Avatar name={m.name || t("shell.me")} hue={m.hue} size={30} radius={999} picture={m.picture || undefined} />
                <div>
                  <div className="who" style={{ color: m.mine ? "var(--acct)" : themColor(m.hue) }}>
                    {m.mine ? t("shell.me") : m.name}
                    <span className="time">{clock(m.at)}</span>
                  </div>
                  <div className="tx">{lineText(m)}</div>
                </div>
              </div>
            ),
          ])}
          {ended && scene?.outcome && <p className="ps-narr">{scene.outcome.summary}</p>}
        </div>
      ) : (
        <div className={`ps-left${ended ? " is-end" : ""}`} style={leftTop ? { top: leftTop } : undefined}>
          {showPremise && <p className="ps-prem">{premise}</p>}
          {caption("above")}
          {ended && scene?.outcome ? (
            <div className="ps-end" role="region" aria-label={t("city.scene.over")}>
              <h3>{t("city.scene.over")}</h3>
              <p>{scene.outcome.summary}</p>
              {scene.outcome.facts.length > 0 && (
                <>
                  <h4>{t("city.scene.over.facts")}</h4>
                  <ul>{scene.outcome.facts.map((f) => <li key={f}>{f}</li>)}</ul>
                </>
              )}
              {scene.outcome.mood.length > 0 && (
                <>
                  <h4>{t("city.scene.over.mood")}</h4>
                  <ul>{scene.outcome.mood.map((m) => <li key={m.id}><b>{m.name}</b>{": "}{m.text}</li>)}</ul>
                </>
              )}
              <p className="ps-note">{t(scene.watch ? "city.scene.watch.over" : "city.scene.over.hint")}</p>
              <button type="button" className="btn cta" onClick={onExit}>{t("city.scene.over.back")}</button>
            </div>
          ) : (
            <div className={`ps-line${portrait ? " has-port" : ""}`} aria-live="polite">
              {portrait && speaker && !step && <div key={speaker.id} className="ps-port">{face("ps-port-i")}</div>}
              <div className="ps-lb">
                {step && narr ? (
                  <>
                    <p className="ps-narrstep">
                      <EmoText text={narr.do || narr.say || ""} />
                    </p>
                  </>
                ) : (
                  <>
                {speaker && (
                  <span className="ps-np" style={{ borderColor: themColor(hue) }}>
                    {!portrait && <Avatar name={speaker.name} hue={speaker.hue} size={24} radius={999} picture={speaker.picture || undefined} />}
                    {speaker.name}
                  </span>
                )}
                {line ? (
                  <p className={`ps-say${line.answered ? " old" : ""}`}>{lineText(line)}</p>
                ) : (
                  <p className="ps-say none">{scene ? t("city.scene.none") : t("city.loading")}</p>
                )}
                {writing && !err && <p className="ps-note">{t(watch ? "city.scene.watch.writing" : away ? "city.scene.away.writing" : "city.scene.writing")}</p>}
                {scene && scene.failed && !writing && canRetry(scene) && (
                  <p className="ps-note">
                    {t("city.scene.failed")}{err && <span className="err"> {err}</span>}{" "}
                    <button type="button" className="ps-btn ps-retry" onClick={() => void st.retry()}>{t("city.scene.retry")}</button>
                  </p>
                )}
                  </>
                )}
                {steps.length > 1 && !focus && (
                  <div className="ps-steps">
                    <button type="button" className="ps-btn" disabled={stepAt === 0} aria-label={t("city.scene.step.back")} title={t("city.scene.step.back")} onClick={() => goStep(stepAt - 1)}>{"\u2039"}</button>
                    <span>{t("city.scene.step.at", { n: stepAt + 1, all: steps.length })}</span>
                    {stepAt < steps.length - 1 && <button type="button" className="ps-btn ps-next" onClick={() => goStep(stepAt + 1)}>{t("city.scene.narr.next")}</button>}
                  </div>
                )}
                {err && !writing && !(scene && canRetry(scene)) && <p className="ps-note"><span className="err">{err}</span></p>}
              </div>
            </div>
          )}
          {!ended && stage && stage.others.length > 0 && (
            <div className="ps-cast" role="group" aria-label={t("city.scene.cast")}>
              {stage.others.map((m) => (
                <button key={m.id} type="button" className="ps-mem" title={t("city.scene.pick", { name: m.name })} aria-label={t("city.scene.pick", { name: m.name })} onClick={() => setFocus(m.id)}>
                  <Avatar name={m.name} hue={m.hue} size={phone ? 40 : 44} radius={999} picture={m.picture || undefined} />
                  <span>{m.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {!ended && (
        <div className={`ps-you${away ? " is-away" : ""}`}>
          <div className="ps-yh">
            <Avatar name={scene?.user || t("shell.me")} hue={210} size={26} radius={999} />
            <b>{t(watch ? "city.scene.watch.you" : "shell.me")}</b>
            {watch ? scene?.whatif && !phone && <small>{"\u00b7 "}{t("city.wi.whatif")}</small> : scene?.user && <small>{"\u00b7 "}{scene.user}</small>}
            {watch ? (
              <div className="ps-mode" role="group" aria-label={t("city.scene.mode")}>
                <button type="button" aria-pressed={!enter} onClick={() => setEnter(false)}>{t("city.scene.watch.hint")}</button>
                <button type="button" aria-pressed={enter} onClick={() => { setEnter(true); setMode("say"); }}>{t("city.scene.watch.enter")}</button>
              </div>
            ) : (
              <div className="ps-mode" role="group" aria-label={t("city.scene.mode")}>
                <button type="button" aria-pressed={mode === "say"} onClick={() => setMode("say")}>{t("city.scene.mode.say")}</button>
                <button type="button" aria-pressed={mode === "do"} onClick={() => setMode("do")}>{t("city.scene.mode.do")}</button>
              </div>
            )}
          </div>
          {scene?.suggestEnd && !writing && (
            <p className="ps-hint">
              <span>{t("city.scene.suggest")}</span>
              <button type="button" className="ps-btn" onClick={() => setLeaving(true)}>{t("city.scene.suggest.end")}</button>
            </p>
          )}
          {away && !showLog && <p className="ps-hint" role="status">{t("city.scene.away.now")}</p>}
          <textarea
            ref={box}
            className="ps-txt"
            value={draft}
            rows={phone ? 2 : 3}
            maxLength={watch && !enter ? 300 : undefined}
            aria-label={t(watch && !enter ? "city.scene.watch.hint" : mode === "say" ? "city.scene.you" : "city.scene.you.do")}
            placeholder={watch ? t(enter ? "city.scene.watch.enter.ph" : "city.scene.watch.hint.ph") : away ? t("city.scene.away.placeholder") : mode === "say" ? t("city.scene.placeholder", { name: speaker?.name ?? place }) : t("city.scene.placeholder.do")}
            disabled={!scene || !may}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKey}
          />
          <div className="ps-bt">
            {emoji.button}
            {scene && canHush(scene) && !more && !draft.trim() && (
              <button type="button" className="btn ps-away-btn" disabled={!may} title={t("city.scene.hush.hint")} onClick={() => void hush()}>{t("city.scene.hush")}</button>
            )}
            {scene && !watch && canStepAway(scene) && !more && (
              <button type="button" className={`btn ps-away-btn${away && !draft.trim() ? " cta" : ""}`} disabled={!may} title={away ? undefined : t("city.scene.away.hint")} onClick={() => void letTalk()}>
                {t(away ? "city.scene.away.more" : "city.scene.away.go")}
              </button>
            )}
            {watch && !enter ? (
              <button type="button" className="btn ps-say-btn cta" disabled={!more && !may} onClick={() => void goOn()}>{t("city.scene.narr.next")}</button>
            ) : <button type="button" className={`btn ps-say-btn${away && !more && !draft.trim() ? "" : " cta"}`} disabled={!more && (!may || !draft.trim())} onClick={() => void send()}>
              {t(more ? "city.scene.narr.next" : watch ? "city.scene.watch.enter" : away ? "city.scene.away.back" : mode === "say" ? "city.scene.say" : "city.scene.act")}
            </button>}
          </div>
          {emoji.tray}
        </div>
      )}

      {leaving && scene && (
        <div className="ps-exit" role="alertdialog" aria-modal="true" aria-label={t(watch || scene.whatif ? "city.scene.watch.exit" : "city.scene.exit.title")} onKeyDown={(e) => { if (e.key === "Escape" && !busy) { e.stopPropagation(); setLeaving(false); } }}>
          <div className="ps-exit-box">
            <h3>{t(watch || scene.whatif ? "city.scene.watch.exit" : "city.scene.exit.title")}</h3>
            {!played(scene) || scene.whatif ? (
              <>
                <p>{t(scene.whatif ? "city.scene.whatif.exit" : "city.scene.exit.empty")}</p>
                <div className="ps-exit-bt">
                  <button type="button" className="btn cta" onClick={() => void drop()}>{t("city.scene.exit.drop")}</button>
                  <button type="button" className="btn" autoFocus onClick={() => setLeaving(false)}>{t("city.scene.exit.stay")}</button>
                </div>
              </>
            ) : (
              <>
                <p>{t(watch ? "city.scene.watch.exit.hint" : "city.scene.exit.end.hint")}</p>
                {doing === "ending" && <p className="ps-note">{t("city.scene.ending")}</p>}
                {err && doing !== "ending" && <p className="ps-note"><span className="err">{err}</span></p>}
                {endFailed && doing !== "ending" && <p className="ps-note">{t("city.scene.exit.failed")}</p>}
                <div className="ps-exit-bt">
                  <button type="button" className="btn cta" disabled={busy} onClick={() => void finish()}>{t("city.scene.exit.end")}</button>
                  {endFailed && <button type="button" className="btn" disabled={busy} onClick={onExit}>{t("city.scene.exit.skip")}</button>}
                  <button type="button" className="btn" autoFocus disabled={busy} onClick={() => setLeaving(false)}>{t("city.scene.exit.stay")}</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
