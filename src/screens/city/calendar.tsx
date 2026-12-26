// The calendar of the town (docs/FESTIVALS.md) on the page: a chip on the City map, the dialog (two weeks of days, what stands in them, the form for an
// evening of your own, what has been) and what a place shows when an evening is held there. The rules are the `festivals` plugin's.
import { useState, type CSSProperties, type ReactNode } from "react";
import { Avatar } from "@/components/Avatar";
import { currentLang, useT } from "@/i18n/index";
import { Dialog } from "../profiles/dialog";
import { Seg } from "../profiles/ui";
import { addEvening, cancelEvening, type CalendarItem, type CalendarView, type FestEvent, type FestGuest, type FestKind, type FestPerson, type FestPlace, type NewEvening } from "./festival-api";

const HOURS3 = 3 * 3600000;
export const FEST_HUE: Record<FestKind, number> = { fair: 38, concert: 275, birthday: 330, party: 14 };
const GUESTS_MAX = 8;

export const CalendarIcon = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="5.5" width="16" height="14.5" rx="2.5" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4M8 14h2M14 14h2" /></svg>
);
export const LanternIcon = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 2.5V5M9 5h6M9 19h6M12 19v2.5" /><path d="M9 5c-3 2-4 4.300-4 7s1 5 4 7M15 5c3 2 4 4.300 4 7s-1 5-4 7M12 5v14" /></svg>
);

/** A string of lanterns over a picture: the sign of an evening, drawn, so any place can carry it. */
export const Garland = () => (
  <svg className="fe-garland" viewBox="0 0 320 60" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 6 Q80 44 160 14 T320 6" fill="none" stroke="rgb(20 14 8 / 0.75)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    {([[28, 17], [66, 25], [104, 25], [142, 19], [180, 9], [218, 4], [256, 3], [292, 5]] as const).map(([x, y], i) => <ellipse key={x} cx={x} cy={y + 9} rx="5" ry="7" className={`g${i % 4}`} />)}
  </svg>
);

const fmt = (at: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(currentLang(), o).format(new Date(at));
const HM: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" };
const hoursOf = (slot: number) => `${fmt(slot, HM)}\u2013${fmt(slot + HOURS3, HM)}`;

/** What an evening is called. */
export function useFestTitle(): (x: Pick<FestEvent, "kind" | "host">) => string {
  const t = useT();
  return (x) => t(`city.fest.kind.${x.kind}`, { name: x.host?.name ?? "" });
}

export const nextEvening = (v: CalendarView | null): FestEvent | null => (v?.items.find((x) => x.type === "event") as FestEvent | undefined) ?? null;
/** The evenings that are on now or stand ahead, by the place they are held at (the nearest one of each). */
export function festPlaces(v: CalendarView | null): Map<string, FestEvent> {
  const out = new Map<string, FestEvent>();
  for (const x of v?.items ?? []) if (x.type === "event" && !out.has(x.place.id)) out.set(x.place.id, x);
  return out;
}

/** The chip on the map: the nearest evening, or only the word. */
export function CalendarChip({ view, onOpen }: { view: CalendarView; onOpen: () => void }) {
  const t = useT();
  const title = useFestTitle();
  const x = nextEvening(view);
  return (
    <button type="button" className={`cs-chip fe-chip${x?.state === "on" ? " is-on" : ""}`} aria-label={t("city.cal.open")} title={t("city.cal.open")} onClick={onOpen}>
      <CalendarIcon />
      {x ? <><b>{title(x)}</b><small>{x.state === "on" ? t("city.fest.now") : fmt(x.slot, { weekday: "short", ...HM })}</small></> : <b>{t("city.cal.title")}</b>}
    </button>
  );
}

const Faces = ({ people, size = 28 }: { people: FestPerson[]; size?: number }) => (
  <span className="fe-faces" aria-hidden="true">
    {people.slice(0, 6).map((x) => <Avatar key={x.id} name={x.name} hue={x.hue} size={size} radius={size / 2} picture={x.picture || undefined} />)}
    {people.length > 6 && <span className="plc-more">+{people.length - 6}</span>}
  </span>
);

/** Who comes and with whom, and who does not and why. */
function Guests({ x }: { x: FestEvent }) {
  const t = useT();
  if (!x.drawn) return <p className="k">{t("city.fest.asking")}</p>;
  const yes = x.people.filter((p) => p.answer === "yes");
  const no = x.people.filter((p) => p.answer === "no");
  const seen = new Set<string>();
  // the two who come together stand together
  const names: string[] = [];
  for (const p of yes) {
    if (seen.has(p.name)) continue;
    seen.add(p.name);
    if (p.with) seen.add(p.with);
    names.push(p.with ? t("city.fest.pair", { a: p.name, b: p.with }) : p.name);
  }
  const reason = (p: FestGuest) => `${p.name} (${t(`city.fest.no.${p.why}`)})`;
  return (
    <div className="fe-guests">
      {yes.length > 0 ? <><Faces people={yes} /><p><b>{t(x.state === "held" ? "city.fest.came" : x.state === "on" ? "city.fest.here" : "city.fest.coming")}</b> {names.join(", ")}</p></> : <p className="k">{t("city.fest.nobody")}</p>}
      {/* the whole town is not told on: only the guests who were asked by name answer to the user */}
      {x.kind === "party" && no.length > 0 && <p className="k">{t("city.fest.notComing", { names: no.map(reason).join(", ") })}</p>}
    </div>
  );
}

/** What a place shows of an evening held there, now or in the days ahead. */
export function FestHere({ x, onCalendar }: { x: FestEvent; onCalendar: () => void }) {
  const t = useT();
  const title = useFestTitle();
  return (
    <div className="fe-here" role="group" aria-label={title(x)} style={{ "--k": FEST_HUE[x.kind] } as CSSProperties}>
      <button type="button" className="tl-tag" onClick={onCalendar}><LanternIcon size={14} />{title(x)}</button>
      <b>{x.state === "on" ? t("city.fest.until", { time: fmt(x.slot + HOURS3, HM) }) : `${fmt(x.slot, { weekday: "long", day: "numeric", month: "long" })}, ${hoursOf(x.slot)}`}</b>
      <Guests x={x} />
    </div>
  );
}

export interface CalendarDialogProps {
  view: CalendarView;
  phone: boolean;
  /** The name and the evening picture of a place as it is now ("" = none). */
  placeOf: (p: FestPlace) => { name: string; picture: string };
  /** Open on the form. */
  start?: boolean;
  onView: (v: CalendarView) => void;
  onGo: (place: string) => void;
  onClose: () => void;
}

export function CalendarDialog({ view, phone, placeOf, start, onView, onGo, onClose }: CalendarDialogProps) {
  const t = useT();
  const title = useFestTitle();
  // the day in view; "" = everything ahead
  const [day, setDay] = useState("");
  const [form, setForm] = useState<NewEvening | null>(() => (start ? { kind: "fair", day: view.days.find((d) => d.free)?.day ?? "", place: view.spots.fair[0]?.id ?? "", people: [] } : null));
  // the evening the user is about to cancel
  const [drop, setDrop] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const run = async (what: () => Promise<CalendarView>) => {
    setBusy(true);
    setErr("");
    try {
      onView(await what());
      setForm(null);
      setDrop("");
      // the new evening may stand on another day than the one that was in view
      setDay("");
    } catch (e) {
      setErr(t("city.cal.failed", { message: e instanceof Error ? e.message : String(e) }));
    } finally {
      setBusy(false);
    }
  };
  const slotDay = (d: string) => view.days.find((x) => x.day === d)?.slot ?? 0;
  const longDay = (slot: number) => fmt(slot, { weekday: "long", day: "numeric", month: "long" });
  const begin = (d: string) => {
    setErr("");
    setForm({ kind: "fair", day: d || (view.days.find((x) => x.free)?.day ?? ""), place: view.spots.fair[0]?.id ?? "", people: [] });
  };
  const pictureStyle = (p: FestPlace): CSSProperties | undefined => (placeOf(p).picture ? { backgroundImage: `url("${placeOf(p).picture}")` } : undefined);

  const eventCard = (x: FestEvent): ReactNode => (
    <article key={x.id} className={`fe-card is-${x.state}`} style={{ "--k": FEST_HUE[x.kind] } as CSSProperties} aria-label={title(x)}>
      <div className="fe-pic" style={pictureStyle(x.place)}>
        <Garland />
        {x.state === "on" && <span className="fe-now">{t("city.fest.now")}</span>}
        <div className="fe-cap"><h3>{title(x)}</h3><span>{placeOf(x.place).name}</span></div>
      </div>
      <div className="fe-bd">
        <b>{longDay(x.slot)}, {hoursOf(x.slot)}</b>
        <Guests x={x} />
        {x.said.map((s, i) => <p key={i} className="fe-said">{s}</p>)}
        {x.state !== "held" && (drop === x.id ? (
          <div className="fe-btns" role="group" aria-label={t("city.fest.dropSure")}>
            <span>{t("city.fest.dropSure")}</span>
            <button type="button" className="btn cta" disabled={busy} onClick={() => void run(() => cancelEvening(x.id))}>{t("city.fest.dropYes")}</button>
            <button type="button" className="btn" disabled={busy} onClick={() => setDrop("")}>{t("city.fest.dropNo")}</button>
          </div>
        ) : (
          <div className="fe-btns">
            <button type="button" className={`btn${x.state === "on" ? " cta" : ""}`} onClick={() => onGo(x.place.id)}>{t(x.state === "on" ? "city.fest.go" : "city.fest.place")}</button>
            {x.state === "ahead" && <button type="button" className="btn" onClick={() => setDrop(x.id)}>{t("city.fest.drop")}</button>}
          </div>
        ))}
      </div>
    </article>
  );
  const row = (x: Exclude<CalendarItem, FestEvent>): ReactNode => {
    const people = x.type === "birthday" ? [x.host] : x.people;
    const names = people.map((p) => p.name);
    const text = x.type === "birthday" ? t("city.fest.kind.birthday", { name: names[0] }) : x.type === "invite" ? t(x.state === "yes" ? "city.cal.inviteYes" : "city.cal.invite", { name: names[0] }) : t("city.cal.meeting", { a: names[0], b: names[1] });
    const inner = (
      <>
        <Faces people={people} size={30} />
        <span><b>{text}</b><small>{fmt(x.slot, { weekday: "short", day: "numeric", month: "short" })}{x.type === "birthday" ? "" : `, ${hoursOf(x.slot)} \u00b7 ${placeOf(x.place).name}`}</small></span>
      </>
    );
    return x.type === "birthday" ? <div key={x.id} className="fe-row">{inner}</div> : <button key={x.id} type="button" className="fe-row" onClick={() => onGo(x.place.id)}>{inner}</button>;
  };

  const shown = day ? view.items.filter((x) => x.day === day) : view.items;
  const free = view.days.find((x) => x.day === day)?.free ?? true;
  const strip = (
    <div className="fe-days" role="group" aria-label={t("city.cal.days")}>
      {view.days.map((d) => {
        const here = view.items.filter((x) => x.day === d.day);
        const event = here.find((x) => x.type === "event") as FestEvent | undefined;
        const label = [longDay(d.slot), ...here.map((x) => (x.type === "event" ? title(x) : t(`city.cal.mark.${x.type}`)))].join(", ");
        return (
          <button key={d.day} type="button" className={`fe-day${d.day === day ? " on" : ""}${d.day === view.today ? " is-today" : ""}`} aria-pressed={d.day === day} aria-label={label} title={label} style={event ? ({ "--k": FEST_HUE[event.kind] } as CSSProperties) : undefined} onClick={() => setDay(d.day === day ? "" : d.day)}>
            <small>{fmt(d.slot, { weekday: "short" })}</small>
            <b>{fmt(d.slot, { day: "numeric" })}</b>
            <span className="fe-marks">{event && <LanternIcon size={14} />}{here.filter((x) => x.type !== "event").slice(0, 3).map((x) => <i key={x.type + x.id} />)}</span>
          </button>
        );
      })}
    </div>
  );

  const spots = form ? view.spots[form.kind] : [];
  const noParty = form?.kind === "party" ? view.noParty : "";
  const can = !!form && !busy && !noParty && !!form.day && spots.some((p) => p.id === form.place) && (form.kind !== "party" || (form.people?.length ?? 0) > 0);
  const picker = form && (
    <div className="fe-form">
      <Seg label={t("city.cal.what")} full value={form.kind} options={(["fair", "concert", "party"] as const).map((k) => ({ value: k, label: t(`city.cal.kind.${k}`) }))} onChange={(kind) => setForm({ ...form, kind, place: view.spots[kind][0]?.id ?? "" })} />
      <p className="k">{t(`city.cal.about.${form.kind}`)}</p>
      <h3>{t("city.cal.when")}</h3>
      <div className="fe-days is-pick" role="radiogroup" aria-label={t("city.cal.when")}>
        {view.days.filter((d) => d.free).map((d) => <button key={d.day} type="button" role="radio" aria-checked={form.day === d.day} aria-label={longDay(d.slot)} className={`fe-day${form.day === d.day ? " on" : ""}`} onClick={() => setForm({ ...form, day: d.day })}><small>{fmt(d.slot, { weekday: "short" })}</small><b>{fmt(d.slot, { day: "numeric" })}</b></button>)}
      </div>
      {form.day && view.items.some((x) => x.type === "event" && x.day === form.day) && <p className="k">{t("city.cal.moves")}</p>}
      {noParty ? <p className="fe-no" role="status">{t(`city.cal.no.${noParty}`)}</p> : (
        <>
          <h3>{t("city.cal.where")}</h3>
          {spots.length === 0 && <p className="fe-no" role="status">{t("city.cal.no.place")}</p>}
          <div className="fe-spots" role="radiogroup" aria-label={t("city.cal.where")}>
            {spots.map((p) => <button key={p.id} type="button" role="radio" aria-checked={form.place === p.id} className={`fe-spot${form.place === p.id ? " on" : ""}`} style={pictureStyle(p)} onClick={() => setForm({ ...form, place: p.id })}><b>{placeOf(p).name}</b></button>)}
          </div>
          {form.kind === "party" && (
            <>
              <h3>{t("city.cal.guests", { n: form.people?.length ?? 0, max: GUESTS_MAX })}</h3>
              <div className="fe-pick" role="group" aria-label={t("city.cal.guests", { n: form.people?.length ?? 0, max: GUESTS_MAX })}>
                {view.guests.map((p) => {
                  const on = form.people?.includes(p.id) ?? false;
                  return (
                    <button key={p.id} type="button" className={on ? "on" : ""} aria-pressed={on} disabled={!on && (form.people?.length ?? 0) >= GUESTS_MAX} onClick={() => setForm({ ...form, people: on ? form.people!.filter((x) => x !== p.id) : [...(form.people ?? []), p.id] })}>
                      <Avatar name={p.name} hue={p.hue} size={34} radius={17} picture={p.picture || undefined} />{p.name}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );

  return (
    <Dialog title={t(form ? "city.cal.new" : "city.cal.title")} memo="calendar" width={820} sheet={phone} cross onClose={onClose}>
      <div className={`s-city fe ${phone ? "is-phone" : "is-desk"}`}>
        <div key={form ? "form" : "list"} className="fe-body">
          {!view.on ? <p className="k">{t("city.cal.off")}</p> : form ? picker : (
            <>
              {strip}
              {day && <h2>{longDay(slotDay(day))}</h2>}
              {shown.length === 0 && <p className="fe-none">{t(day ? "city.cal.freeDay" : "city.cal.none")}</p>}
              <div className="fe-cards">{shown.map((x) => x.type === "event" && eventCard(x))}</div>
              <div className="fe-rows">{shown.map((x) => x.type !== "event" && row(x))}</div>
              {!day && view.past.length > 0 && (
                <>
                  <h3>{t("city.cal.past")}</h3>
                  <div className="fe-cards is-past">{view.past.map(eventCard)}</div>
                </>
              )}
            </>
          )}
        </div>
        <div className="sf-foot">
          <span className="sf-hint">{err && <span className="jr-err" role="alert">{err}</span>}</span>
          {view.on && (form ? (
            <>
              <button type="button" className="btn" disabled={busy} onClick={() => { setForm(null); setErr(""); }}>{t("city.cal.back")}</button>
              <button type="button" className="btn cta" disabled={!can} onClick={() => void run(() => addEvening(form.kind === "party" ? form : { ...form, people: undefined }))}>{t(form.kind === "party" ? "city.cal.invite.send" : "city.cal.save")}</button>
            </>
          ) : (
            <button type="button" className="btn cta" disabled={!free || !view.days.some((d) => d.free)} onClick={() => begin(free ? day : "")}>{t("city.cal.add")}</button>
          ))}
        </div>
      </div>
    </Dialog>
  );
}
