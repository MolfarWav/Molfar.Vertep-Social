// Crossings (concept board M1): one card a day per mode (friends, hobbies, dating), a portrait on the place where the character is now,
// "Interested" or "Not mine"; when a character feels the same it is a crossing and shows in the list on the right, where you can write
// first. The rules and the data are the plugin's (plugins/crossings/plugin.js); this page only draws them.
// Preview: ?screen=crossings&mode=friends|hobbies|dating, state=empty|notone.
import "../profiles/profiles.css";
import "./crossings.css";
import { useCallback, useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { useT } from "@/i18n/index";
import { useBrokenPictures } from "@/lib/broken-pictures";
import { PREVIEW } from "@/lib/api";
import { useIsPhone } from "@/lib/use-phone";
import { WinActions, useInWindow } from "@/shell/in-window";
import { useChrome, useNav } from "@/shell/nav";
import { dayPart, sceneBackground } from "../city/stage-rules";
import { MeetDialog } from "./meet";
import { Dialog } from "../profiles/dialog";
import { answer, loadCrossings, saveLikes, MODES, type CrossCard, type CrossItem, type CrossPlace, type CrossView, type Mode } from "./api";

const param = (k: string): string => {
  if (!PREVIEW) return "";
  try {
    return new URLSearchParams(location.search).get(k) ?? "";
  } catch {
    return "";
  }
};

const Ico = ({ d, size = 18 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const HEART = "M12 20c-5-3.4-8-6.2-8-9.6A4.4 4.4 0 0 1 12 8a4.4 4.4 0 0 1 8 2.4c0 3.4-3 6.2-8 9.6z";
const CROSS = "M6 6l12 12M18 6L6 18";
const CHAT = "M4 5h16v11H9l-5 4z";
const PEN = "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4";
const PIN = "M12 21s-6.5-5.7-6.5-11A6.5 6.5 0 0 1 12 3.5 6.5 6.5 0 0 1 18.5 10C18.5 15.3 12 21 12 21zM12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z";

type Said = { kind: "mutual" | "quiet" | "pass"; id: string; name: string } | null;

export function Crossings() {
  const t = useT();
  const phone = useIsPhone();
  const inWin = useInWindow();
  useChrome({ bar: !phone });
  const { openChat } = useNav();
  const [meet, setMeet] = useState<null | { id: string; name: string }>(null);
  const [mine, setMine] = useState(false);
  const [mode, setMode] = useState<Mode>(() => (MODES as string[]).includes(param("mode")) ? (param("mode") as Mode) : "friends");
  const [data, setData] = useState<CrossView | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<Said>(null);

  const load = useCallback(async (m: Mode) => {
    try {
      setData(await loadCrossings(m));
      setState("ready");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setState("error");
    }
  }, []);
  useEffect(() => {
    void load(mode);
  }, [mode, load]);

  // the stock town's place names are by id; the page shows the stored name for any place
  const placeName = (p: CrossPlace) => {
    if (p.by !== "stock") return p.name;
    const v = t(`city.place.${p.id}`);
    return v === `city.place.${p.id}` ? p.name : v;
  };

  const reply = async (id: string, name: string, act: "like" | "pass", card: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await answer(mode, id, act);
      setSaid(r.mutual ? { kind: "mutual", id, name } : act === "pass" ? { kind: "pass", id, name } : { kind: "quiet", id, name });
      if (!card && act === "pass") setSaid(null);
      await load(mode);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setState("error");
    } finally {
      setBusy(false);
    }
  };

  const pick = (m: Mode) => {
    if (m === mode) return;
    setSaid(null);
    setMode(m);
  };
  const tabs = (
    <div className="cr-tabs" role="tablist" aria-label={t("crossings.modes")}>
      {MODES.map((m) => {
        const info = data?.modes.find((x) => x.id === m);
        const off = info ? !info.on : false;
        return (
          <button key={m} type="button" role="tab" id={`cr-tab-${m}`} aria-selected={mode === m} className={`cr-tab${mode === m ? " on" : ""}${off ? " is-off" : ""}`} title={off ? t("crossings.mode.dating.off") : undefined} onClick={() => pick(m)}>
            {t(`crossings.mode.${m}`)}
            {info && info.waiting > 0 && <span className="cr-dot" aria-label={String(info.waiting)}>{info.waiting}</span>}
          </button>
        );
      })}
    </div>
  );

  const body = (() => {
    if (state === "loading") return <p className="k cr-msg" role="status">{t("crossings.loading")}</p>;
    if (state === "error")
      return (
        <div className="cr-msg" role="alert">
          <p>{t("crossings.error", { message: error })}</p>
          <button type="button" className="btn" onClick={() => { setState("loading"); void load(mode); }}>{t("crossings.retry")}</button>
        </div>
      );
    if (!data) return null;
    const dateOff = mode === "dating" && data.tone === "none";
    return (
      <div className="cr-grid">
        <section className="cr-left" aria-labelledby={`cr-tab-${mode}`} role="tabpanel">
          {data.card ? (
            <Card card={data.card} placeName={placeName} busy={busy} onPass={() => void reply(data.card!.id, data.card!.name, "pass", true)} onLike={() => void reply(data.card!.id, data.card!.name, "like", true)} onWrite={() => openChat(data.card!.id)} />
          ) : (
            <div className="cr-card is-blank">
              <div className="cr-blank">
                <span className="cr-blank-ico"><Ico d={HEART} size={30} /></span>
                <h2>{dateOff ? t("crossings.nodating.title") : data.doneToday ? t("crossings.done.title") : t("crossings.none.title")}</h2>
                <p className="k">{dateOff ? t("crossings.nodating.text") : data.doneToday ? t("crossings.done.text") : t("crossings.none.text")}</p>
              </div>
            </div>
          )}
          {said && (
            <p className={`cr-said is-${said.kind}`} role="status">
              {said.kind === "mutual" ? t("crossings.result.mutual", { name: said.name }) : said.kind === "pass" ? t("crossings.result.pass", { name: said.name }) : t("crossings.result.quiet")}
              {said.kind === "mutual" && <button type="button" className="btn cta" onClick={() => openChat(said.id)}>{t("crossings.write")}</button>}
            </p>
          )}
        </section>
        <section className="cr-right" aria-label={t("crossings.list.title")}>
          <h2 className="cr-h">{t("crossings.list.title")}</h2>
          {data.list.length === 0 ? (
            <p className="k">{t("crossings.list.empty")}</p>
          ) : (
            <ul className="cr-list">
              {data.list.map((x) => (
                <Row key={x.id} x={x} busy={busy} placeName={placeName} onMeet={() => setMeet({ id: x.id, name: x.name })} onWrite={() => openChat(x.id)} onAnswer={() => void reply(x.id, x.name, "like", false)} onNo={() => void reply(x.id, x.name, "pass", false)} />
              ))}
            </ul>
          )}
          <p className="cr-note k"><Ico d="M12 8v5M12 16.5v.1M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z" size={16} />{t("crossings.note")}</p>
        </section>
      </div>
    );
  })();

  return (
    <div className={`s-profiles s-crossings ${phone ? "is-phone" : "is-desk"}`}>
      {mine && data && <LikesDialog likes={data.likes} phone={phone} onClose={() => setMine(false)} onSave={async (l) => { await saveLikes(l); setMine(false); await load(mode); }} />}
      {meet && <MeetDialog who={meet.name} whoId={meet.id} phone={phone} onClose={() => setMeet(null)} onPick={(place) => { const m = meet; setMeet(null); openChat(m.id, t("crossings.meet.draft", { place })); }} />}
      {phone ? (
        <header className="hd">
          <h1 className="hd-title cr-title">{t("shell.crossings")}</h1>
        </header>
      ) : null}
      <div className="cr-scroll">
        <div className="cr-page">
          {inWin ? <WinActions scope="s-profiles s-crossings">{tabs}</WinActions> : tabs}
          <div className="k cr-intro">
            {!phone && t("crossings.intro")}{" "}
            {data && (data.likes.length > 0 ? (
              <span className="cr-mine">
                <span>{t("crossings.mine.lead")}</span>
                {data.likes.map((x) => <span key={x} className="cr-like">{x}</span>)}
                <button type="button" className="btn cr-pen" onClick={() => setMine(true)}><Ico d={PEN} size={15} />{t("crossings.mine.change")}</button>
              </span>
            ) : (
              <button type="button" className="btn" onClick={() => setMine(true)}>{t("crossings.mine.add")}</button>
            ))}
          </div>
          {body}
        </div>
      </div>
    </div>
  );
}

/** The picture of the place for the part of the day it is now (night falls back to evening, evening to day). */
const bg = (p: CrossPlace): string => sceneBackground({ background: p.picture, backgroundEvening: p.pictureEvening, backgroundNight: p.pictureNight }, dayPart(new Date().getHours()));

function Card({ card, placeName, busy, onPass, onLike, onWrite }: { card: CrossCard; placeName: (p: CrossPlace) => string; busy: boolean; onPass: () => void; onLike: () => void; onWrite: () => void }) {
  const t = useT();
  const pics = useBrokenPictures();
  return (
    <article className="cr-card" style={{ "--ch": card.hue } as React.CSSProperties}>
      <div className="cr-stage">
        {card.place && bg(card.place) && <div className="cr-bg" style={{ backgroundImage: `url("${bg(card.place)}")` }} />}
        <span className="cr-here"><Ico d={PIN} size={15} />{card.place ? t("crossings.here", { place: placeName(card.place) }) : t("crossings.home")}</span>
        {pics.shown(card.picture) ? <img className="cr-portrait" src={card.picture} alt="" onError={() => pics.failed(card.picture!)} /> : <span className="cr-av"><Avatar name={card.name} hue={card.hue} size={132} radius={66} /></span>}
      </div>
      <div className="cr-body">
        <h2 className="cr-name">{card.name}</h2>
        <div className="cr-ask">
          <span className="cr-q">{t("crossings.about")}</span>
          <p>{card.about || t("crossings.about.none")}</p>
        </div>
        {card.tags.length > 0 && (
          <ul className="cr-tags" aria-label={t("crossings.tags")}>
            {card.tags.map((x) => <li key={x} className={card.shared?.includes(x) ? "is-shared" : undefined}>{x}</li>)}
          </ul>
        )}
      </div>
      <div className="cr-acts">
        <button type="button" className="cr-round" aria-label={t("crossings.pass")} title={t("crossings.pass")} disabled={busy} onClick={onPass}><Ico d={CROSS} size={22} /></button>
        <button type="button" className="cr-round is-like" aria-label={t("crossings.like")} title={t("crossings.like")} disabled={busy} onClick={onLike}><Ico d={HEART} size={26} /></button>
        <button type="button" className="btn cr-first" disabled={busy} onClick={onWrite}><Ico d={CHAT} size={17} />{t("crossings.write")}</button>
      </div>
    </article>
  );
}

function Row({ x, busy, placeName, onWrite, onMeet, onAnswer, onNo }: { x: CrossItem; busy: boolean; placeName: (p: CrossPlace) => string; onWrite: () => void; onMeet: () => void; onAnswer: () => void; onNo: () => void }) {
  const t = useT();
  const kind = x.kind === "waiting" ? t("crossings.kind.waiting") : x.today ? t("crossings.kind.today") : t("crossings.kind.mutual");
  const line = x.tags.length > 0 ? t("crossings.line.likes", { tags: x.tags.join(", ") }) : t("crossings.line.none");
  return (
    <li className={`cr-row is-${x.kind}${x.kind === "mutual" && x.today ? " is-today" : ""}`}>
      <Avatar name={x.name} hue={x.hue} size={44} radius={22} picture={x.picture || undefined} />
      <div className="cr-row-main">
        <b>{x.name}</b>
        <span className="cr-kind">{kind}</span>
        <span className="k">{x.place ? `${line} · ${placeName(x.place)}` : line}</span>
      </div>
      <div className="cr-row-acts">
        {x.kind === "waiting" ? (
          <>
            <button type="button" className="btn cr-answer" disabled={busy} onClick={onAnswer}>{t("crossings.answer")}</button>
            <button type="button" className="btn" disabled={busy} aria-label={t("crossings.pass")} title={t("crossings.pass")} onClick={onNo}><Ico d={CROSS} size={16} /></button>
          </>
        ) : (
          <>
            <button type="button" className="btn" onClick={onMeet}>{t("crossings.meet")}</button>
            <button type="button" className="btn" onClick={onWrite}>{t("crossings.listWrite")}</button>
          </>
        )}
      </div>
    </li>
  );
}

/** Your card: a few words about what you like. A card shows the words it shares, and each shared word makes a crossing a little likelier. */
function LikesDialog({ likes, phone, onSave, onClose }: { likes: string[]; phone: boolean; onSave: (l: string[]) => Promise<void>; onClose: () => void }) {
  const t = useT();
  const [text, setText] = useState(likes.join(", "));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <Dialog title={t("crossings.mine.title")} width={480} sheet={phone} onClose={onClose}>
      <form
        className="s-crossings cr-meet"
        onSubmit={(e) => {
          e.preventDefault();
          setBusy(true);
          setErr("");
          onSave(text.split(",").map((x) => x.trim()).filter(Boolean)).catch((x) => {
            setErr(x instanceof Error ? x.message : String(x));
            setBusy(false);
          });
        }}
      >
        <p className="k">{t("crossings.mine.hint")}</p>
        <label className="lb" htmlFor="cr-likes">{t("crossings.mine.label")}</label>
        <input id="cr-likes" className="inp" maxLength={140} autoFocus placeholder={t("crossings.mine.ph")} value={text} onChange={(e) => setText(e.target.value)} />
        {err && <div className="jr-err" role="alert">{err}</div>}
        <div className="ct-btns">
          <button type="submit" className="btn cta" disabled={busy}>{t("crossings.mine.save")}</button>
          <button type="button" className="btn" disabled={busy} onClick={onClose}>{t("crossings.mine.cancel")}</button>
        </div>
      </form>
    </Dialog>
  );
}
