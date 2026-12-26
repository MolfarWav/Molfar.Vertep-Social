// A place of the user's own on the page (docs/BUSINESS.md): the dialog that opens it (what, where, a name), what it shows when it is opened in its
// quarter (the jar, the regulars, somebody with something to tell) and the dialog "Staff and growth". The rules are the city plugin's.
import { useState, type CSSProperties, type ReactNode } from "react";
import { Avatar } from "@/components/Avatar";
import { currentLang, useT } from "@/i18n/index";
import { useNav } from "@/shell/nav";
import { Dialog } from "../profiles/dialog";
import type { YouView } from "./api";
import { closeVenue, grow, hear, hire, openVenue, release, setShifts, takeTill, type VenueAnswer, type VenueFace, type VenueStaff, type VenueStep, type VenueView } from "./venue-api";
import { OPEN_COST, VENUE_KINDS, bandText, bandsOf, jarLevel, type VenueKind } from "./venue-rules";
import { CoinIcon } from "./wallet";

const Svg = ({ size, children }: { size: number; children: ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
export const KeyIcon = ({ size = 16 }: { size?: number }) => <Svg size={size}><circle cx="8" cy="15.5" r="4.2" /><path d="M11 12.5L19.5 4M16 7.5l3 3M13.5 10l2 2" /></Svg>;
const BubbleIcon = ({ size = 18 }: { size?: number }) => <Svg size={size}><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5zM8.5 10h.01M12 10h.01M15.5 10h.01" /></Svg>;
const HandsIcon = () => <Svg size={24}><circle cx="9" cy="8" r="3.2" /><path d="M3.5 19c0-3.3 2.4-5.5 5.5-5.5s5.5 2.2 5.5 5.5M18 8v6M15 11h6" /></Svg>;
const DishIcon = () => <Svg size={24}><path d="M4 17h16M6 17a6 6 0 0 1 12 0M12 11V9M5 20h14" /></Svg>;
const LampIcon = () => <Svg size={24}><path d="M12 3v2M8 5h8l1.5 4v6L16 18H8l-1.5-3V9zM10 21h4M12 9v5" /></Svg>;

/** Monday first, in the page's language. */
const weekdayName = (d: number, weekday: "short" | "long"): string => new Intl.DateTimeFormat(currentLang(), { weekday }).format(new Date(2024, 0, 1 + d));

/** The till as a jar: how full it is says enough, the number is beside it. */
const Jar = ({ till, max }: { till: number; max: number }) => {
  const h = 34 * jarLevel(till, max);
  return (
    <svg className="ve-jar" width="52" height="60" viewBox="0 0 52 60" aria-hidden="true">
      <clipPath id="ve-jar-in"><path d="M10 15h32c4 4 5 8 5 12v20a8 8 0 0 1-8 8H13a8 8 0 0 1-8-8V27c0-4 1-8 5-12z" /></clipPath>
      <g clipPath="url(#ve-jar-in)">
        <rect className="ve-coins" x="0" y={55 - h} width="52" height={h} />
        {h > 0 && [8, 18, 28, 38, 46].map((x, i) => <ellipse key={x} className="ve-coin" cx={x} cy={55 - h + (i % 2 ? 1 : -1)} rx="6" ry="2.4" />)}
      </g>
      <path className="ve-glass" d="M10 15h32c4 4 5 8 5 12v20a8 8 0 0 1-8 8H13a8 8 0 0 1-8-8V27c0-4 1-8 5-12zM11 6h30v6H11z" />
    </svg>
  );
};

/** One call at a time, with its failure in words. */
function useRun(onDone: (r: VenueAnswer) => void) {
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const run = async (key: string, what: () => Promise<VenueAnswer>, after?: (r: VenueAnswer) => void) => {
    setBusy(key);
    setErr("");
    try {
      const r = await what();
      onDone(r);
      after?.(r);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy("");
    }
  };
  return { busy, err, run };
}

export interface VenueHereProps {
  venue: VenueView;
  you: YouView | null | undefined;
  onAnswer: (r: VenueAnswer) => void;
  onManage: () => void;
  onOpenPerson: (id: string) => void;
}

/** What the opened place shows under its picture. */
export function VenueHere({ venue, you, onAnswer, onManage, onOpenPerson }: VenueHereProps) {
  const t = useT();
  const { busy, err, run } = useRun(onAnswer);
  const [taken, setTaken] = useState(0);
  const teller = [...venue.staff, ...venue.regulars].find((x) => x.id === venue.bubble);
  const said = venue.said;
  const shut = venue.open && !venue.behind && !venue.staff.some((s) => s.here);
  return (
    <section className="ve-here" aria-label={t("city.venue.mine")}>
      <div className="ve-row">
        <div className="ve-till">
          <Jar till={venue.till} max={venue.tillMax} />
          <span>
            <small>{t("city.venue.till")}</small>
            <b>{venue.till}</b>
          </span>
          <button type="button" className="btn" disabled={!venue.till || busy !== ""} onClick={() => void run("take", takeTill, (r) => setTaken(r.taken ?? 0))}>{t("city.venue.take")}</button>
        </div>
        <button type="button" className="btn cta ve-manage" onClick={onManage}><KeyIcon />{t("city.venue.manage")}{venue.staff.some((s) => s.word) && <i className="ve-dot" role="img" aria-label={t("city.venue.word")} />}</button>
      </div>
      {taken > 0 && venue.till === 0 && <span className="k" role="status">{t("city.venue.taken", { n: taken })}</span>}
      {venue.till >= venue.tillMax && <span className="k">{t("city.venue.full")}</span>}
      {shut && <p className="ve-shut">{t(venue.staff.length ? "city.venue.nobody" : "city.venue.alone")}</p>}
      {(venue.special || venue.evening !== null) && (
        <div className="ve-tags">
          {venue.special && <span className="ve-tag"><DishIcon />{venue.special}</span>}
          {venue.evening !== null && <span className={`ve-tag${venue.tonight ? " is-on" : ""}`}><LampIcon />{venue.tonight ? t("city.venue.tonight") : t("city.venue.evening", { day: weekdayName(venue.evening, "long") })}</span>}
        </div>
      )}
      {said ? (
        <blockquote className="ve-said">
          <BubbleIcon />
          <span><b>{said.name}</b> {said.kind === "met" ? said.text : t(`city.venue.said.${said.kind}`, { a: said.about[0] ?? "", b: said.about[1] ?? "" })}</span>
        </blockquote>
      ) : venue.bubble ? (
        <button type="button" className="ve-hear" disabled={busy !== ""} onClick={() => void run("hear", hear)}>
          <BubbleIcon />
          <span>{teller ? t("city.venue.hear", { name: teller.name }) : t("city.venue.hearAny")}</span>
        </button>
      ) : null}
      {venue.regulars.length > 0 && (
        <div className="ve-regs" role="group" aria-label={t("city.venue.regulars")}>
          <h3>{t("city.venue.regulars")}</h3>
          <div>
            {venue.regulars.map((x) => (
              <button key={x.id} type="button" className={`ve-face${x.here ? " is-here" : ""}`} onClick={() => onOpenPerson(x.id)}>
                <Avatar name={x.name} hue={x.hue} size={46} radius={23} picture={x.picture || undefined} />
                <b>{x.name}</b>
                <small>{x.here ? t("city.venue.hereNow") : t(`city.venue.habit.${x.habit}`)}</small>
              </button>
            ))}
          </div>
        </div>
      )}
      {!you && <span className="k">{t("city.actions.nopersona")}</span>}
      {err && <span className="jr-err" role="alert">{err}</span>}
    </section>
  );
}

export interface VenueOpenProps {
  you: YouView | null | undefined;
  /** The quarters it can stand in, with their pictures ("" = none). */
  quarters: { id: string; name: string; picture: string; hue: number }[];
  /** The quarter that was open when the dialog was asked for. */
  start: string;
  /** The picture each kind begins with ("" = none: its mark). */
  pictures: Record<VenueKind, string>;
  phone: boolean;
  onOpened: (r: VenueAnswer, kind: VenueKind) => void;
  onClose: () => void;
}

export function VenueOpenDialog({ you, quarters, start, pictures, phone, onOpened, onClose }: VenueOpenProps) {
  const t = useT();
  const [kind, setKind] = useState<VenueKind>("cafe");
  const [district, setDistrict] = useState(quarters.some((q) => q.id === start) ? start : (quarters[0]?.id ?? ""));
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const { busy, err, run } = useRun((r) => onOpened(r, kind));
  const poor = !!you && you.wallet < OPEN_COST;
  const why = !you ? t("city.actions.nopersona") : poor ? t("city.venue.poor", { n: OPEN_COST - you.wallet }) : !name.trim() ? t("city.venue.needName") : "";
  return (
    <Dialog title={t("city.venue.open.title")} memo="venue-open" width={820} sheet={phone} cross onClose={onClose}>
      <form className={`s-city tl ve ${phone ? "is-phone" : "is-desk"}`} onSubmit={(e) => { e.preventDefault(); if (!why && !busy) void run("open", () => openVenue({ kind, district, name: name.trim(), text: text.trim() })); }}>
        <div className="tl-body">
          <h3 id="ve-what">{t("city.venue.what")}</h3>
          <div className="ve-kinds" role="group" aria-labelledby="ve-what">
            {(Object.keys(VENUE_KINDS) as VenueKind[]).map((k) => (
              <button key={k} type="button" className={kind === k ? "on" : ""} aria-pressed={kind === k} style={pictures[k] ? ({ backgroundImage: `url("${pictures[k]}")` } as CSSProperties) : undefined} onClick={() => setKind(k)}>
                <span>
                  <b>{VENUE_KINDS[k].icon} {t(`city.venue.kind.${k}`)}</b>
                  <small>{t(`city.venue.kind.${k}.text`)}</small>
                  <small>{VENUE_KINDS[k].from * 3}:00{"\u2013"}{VENUE_KINDS[k].to * 3}:00{VENUE_KINDS[k].adult ? ` \u00b7 ${t("city.venue.adults")}` : ""}</small>
                </span>
              </button>
            ))}
          </div>
          <h3 id="ve-where">{t("city.venue.where")}</h3>
          <div className="ve-quarters" role="group" aria-labelledby="ve-where">
            {quarters.map((q) => (
              <button key={q.id} type="button" className={district === q.id ? "on" : ""} aria-pressed={district === q.id} style={{ "--h": q.hue, ...(q.picture ? { backgroundImage: `url("${q.picture}")` } : {}) } as CSSProperties} onClick={() => setDistrict(q.id)}><b>{q.name}</b></button>
            ))}
          </div>
          <h3>{t("city.venue.name")}</h3>
          <input className="inp" aria-label={t("city.venue.name")} maxLength={60} placeholder={t(`city.venue.name.${kind}`)} value={name} onChange={(e) => setName(e.target.value)} />
          <input className="inp" aria-label={t("city.venue.text")} maxLength={160} placeholder={t("city.venue.text")} value={text} onChange={(e) => setText(e.target.value)} />
          <p className="k">{t("city.venue.how")}</p>
        </div>
        <div className="sf-foot">
          <span className="k sf-hint">{why}</span>
          {err && <span className="jr-err" role="alert">{err}</span>}
          <button type="submit" className="btn cta ve-pay" disabled={why !== "" || busy !== ""}>{t("city.venue.open")} <CoinIcon />{OPEN_COST}</button>
        </div>
      </form>
    </Dialog>
  );
}

export interface VenueDialogProps {
  venue: VenueView;
  you: YouView | null | undefined;
  phone: boolean;
  onAnswer: (r: VenueAnswer) => void;
  onClosed: () => void;
  onClose: () => void;
}

/** "Staff and growth": who stands at the counter and when, who can be asked, and three things that make the place better. */
export function VenueDialog({ venue, you, phone, onAnswer, onClosed, onClose }: VenueDialogProps) {
  const t = useT();
  const { openChat } = useNav();
  const [asking, setAsking] = useState("");
  const [answer, setAnswer] = useState<{ name: string; yes: boolean } | null>(null);
  const [special, setSpecial] = useState(venue.special);
  const [day, setDay] = useState<number | null>(venue.evening);
  const { busy, err, run } = useRun((r) => {
    if (r.venue) onAnswer(r);
  });
  const free = venue.places - venue.staff.length;
  const wallet = you?.wallet ?? 0;
  const portrait = (x: VenueFace) => <span className="ve-pic" style={{ "--h": x.hue, ...(x.picture ? { backgroundImage: `url("${x.picture}")` } : {}) } as CSSProperties}>{!x.picture && <Avatar name={x.name} hue={x.hue} size={64} radius={32} />}</span>;
  const toggle = (s: VenueStaff, b: number) => void run(s.id, () => setShifts(s.id, s.bands.includes(b) ? s.bands.filter((x) => x !== b) : [...s.bands, b]));
  const step = (id: VenueStep, icon: ReactNode, have: string, field: ReactNode, can: boolean, go: () => void) => {
    const s = venue.steps[id];
    const lack = s ? s.need - venue.steps.regulars : 0;
    return (
      <div className={`ve-step${s && !s.ready ? " is-far" : ""}${have ? " is-have" : ""}`}>
        <i>{icon}</i>
        <b>{t(`city.venue.step.${id}`)}</b>
        <small>{have || t(`city.venue.step.${id}.text`)}</small>
        {(!s || s.ready) && field}
        {s ? (
          <>
            {!s.ready ? <span className="ve-need">{t("city.venue.need", { n: lack })}</span> : wallet < s.cost ? <span className="ve-need">{t("city.venue.poor", { n: s.cost - wallet })}</span> : null}
            <button type="button" className="btn ve-pay" disabled={!s.ready || wallet < s.cost || !can || busy !== ""} onClick={go}>{t("city.venue.step.do")} <CoinIcon />{s.cost}</button>
          </>
        ) : field ? (
          <button type="button" className="btn" disabled={!can || busy !== ""} onClick={go}>{t("city.venue.step.change")}</button>
        ) : (
          <span className="k">{t("city.venue.step.top")}</span>
        )}
      </div>
    );
  };
  return (
    <Dialog title={`${venue.name}: ${t("city.venue.manage")}`} memo="venue" width={860} sheet={phone} cross onClose={onClose}>
      <div className={`s-city tl ve ${phone ? "is-phone" : "is-desk"}`}>
        <div className="tl-body">
          <h3>{t("city.venue.staff")} {"\u00b7"} {venue.staff.length}/{venue.places}</h3>
          <div className="ve-staff">
            {venue.staff.map((s) => (
              <article key={s.id} className="ve-card" aria-label={s.name}>
                {portrait(s)}
                <div>
                  <b>{s.name}</b>
                  <small>{s.here ? t("city.venue.hereNow") : s.bands.length ? t("city.venue.hours") : t("city.venue.noHours")}</small>
                  <div className="ve-bands" role="group" aria-label={t("city.venue.hours")}>
                    {bandsOf(venue.kind).map((b) => (
                      <button key={b} type="button" className={s.bands.includes(b) ? "on" : ""} aria-pressed={s.bands.includes(b)} disabled={!s.can.includes(b) || busy !== ""} title={s.can.includes(b) ? undefined : t("city.venue.cannot")} onClick={() => toggle(s, b)}>{bandText(b)}</button>
                    ))}
                  </div>
                  {s.word && <button type="button" className="btn ve-word" onClick={() => openChat(s.id)}>{t("city.venue.word")}</button>}
                  {asking === s.id ? (
                    <div className="ct-ask" role="alertdialog" aria-label={t("city.venue.letGo.ask", { name: s.name })}>
                      <span>{t("city.venue.letGo.ask", { name: s.name })}</span>
                      <button type="button" className="btn danger" disabled={busy !== ""} onClick={() => void run(s.id, () => release(s.id), () => setAsking(""))}>{t("city.venue.letGo")}</button>
                      <button type="button" className="btn" onClick={() => setAsking("")}>{t("city.form.keep")}</button>
                    </div>
                  ) : (
                    <button type="button" className="btn ve-quiet" onClick={() => setAsking(s.id)}>{t("city.venue.letGo")}</button>
                  )}
                </div>
              </article>
            ))}
          </div>
          {answer && <p className={`ve-answer${answer.yes ? " is-yes" : ""}`} role="status">{t(answer.yes ? "city.venue.yes" : "city.venue.no", { name: answer.name })}</p>}
          {free > 0 && (
            <>
              <h3>{t("city.venue.ask")}</h3>
              {venue.ask.length === 0 && <p className="k">{t("city.venue.askNobody")}</p>}
              <div className="ve-asks">
                {venue.ask.map((x) => (
                  <button key={x.id} type="button" className="ve-face" disabled={x.wait > 0 || busy !== ""} onClick={() => void run(x.id, () => hire(x.id), (r) => setAnswer({ name: x.name, yes: r.answer === "yes" }))}>
                    <Avatar name={x.name} hue={x.hue} size={56} radius={28} picture={x.picture || undefined} />
                    <b>{x.name}</b>
                    <small>{x.wait > 0 ? t("city.venue.wait", { n: x.wait }) : t("city.venue.askDo")}</small>
                  </button>
                ))}
              </div>
            </>
          )}
          <h3>{t("city.venue.grow")} {"\u00b7"} {t("city.venue.regularsN", { n: venue.steps.regulars })}</h3>
          <div className="ve-steps">
            {step("hands", <HandsIcon />, "", null, true, () => void run("hands", () => grow("hands")))}
            {step("special", <DishIcon />, venue.special, <input className="inp" aria-label={t("city.venue.step.special")} maxLength={60} placeholder={t(`city.venue.special.${venue.kind}`)} value={special} onChange={(e) => setSpecial(e.target.value)} />, special.trim() !== "" && special.trim() !== venue.special, () => void run("special", () => grow("special", { special: special.trim() })))}
            {step(
              "evening",
              <LampIcon />,
              venue.evening === null ? "" : t("city.venue.evening", { day: weekdayName(venue.evening, "long") }),
              <div className="ve-bands" role="group" aria-label={t("city.venue.step.evening")}>
                {[0, 1, 2, 3, 4, 5, 6].map((d) => <button key={d} type="button" className={day === d ? "on" : ""} aria-pressed={day === d} onClick={() => setDay(d)}>{weekdayName(d, "short")}</button>)}
              </div>,
              day !== null && day !== venue.evening,
              () => void run("evening", () => grow("evening", { weekday: day ?? 0 })),
            )}
          </div>
        </div>
        <div className="sf-foot">
          {err && <span className="jr-err" role="alert">{err}</span>}
          {asking === "close" ? (
            <div className="ct-ask" role="alertdialog" aria-label={t("city.venue.close.ask")}>
              <span>{t("city.venue.close.ask")}</span>
              <button type="button" className="btn danger" disabled={busy !== ""} onClick={() => void run("close", closeVenue, onClosed)}>{t("city.venue.close.yes")}</button>
              <button type="button" className="btn" onClick={() => setAsking("")}>{t("city.form.keep")}</button>
            </div>
          ) : (
            <button type="button" className="btn ve-quiet" onClick={() => setAsking("close")}>{t("city.venue.close")}</button>
          )}
        </div>
      </div>
    </Dialog>
  );
}
