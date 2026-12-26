// Town stories (docs/STORIES.md) on the page: a card in the corner of the City map, the story's dialog (what the town says, the traces, the
// question, the ending, the earlier stories) and what a place shows when a trace lies there. The rules are the `tales` plugin's.
import { useState, type CSSProperties, type ReactNode } from "react";
import { Avatar } from "@/components/Avatar";
import { currentLang, useT } from "@/i18n/index";
import { Dialog } from "../profiles/dialog";
import { answerTale, dropTale, findClue, startTale, type Tale, type TaleClue, type TalesView } from "./tale-api";

export const GlassIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6" /><path d="M15 15l5 5" /></svg>
);

/** What the card remembers as seen: a new day or an ending lights its dot again. */
const SEEN = "social:tale-seen";
const markOf = (v: TalesView): string => (v.now ? `${v.now.id}:${v.now.day}` : v.past[0] ? `${v.past[0].id}:end` : "");
export function taleUnread(v: TalesView): boolean {
  try {
    return markOf(v) !== "" && localStorage.getItem(SEEN) !== markOf(v);
  } catch {
    return false;
  }
}
export function taleRead(v: TalesView): void {
  try {
    localStorage.setItem(SEEN, markOf(v));
  } catch {
    // no storage: the dot stays
  }
}

/** The places where something can be found now. */
export const talePlaces = (v: TalesView | null): Set<string> => new Set((v?.now?.clues ?? []).filter((c) => c.state === "open").map((c) => c.place));

/** The three hours of a talk: "Fri, 18:00-21:00". */
const hoursOf = (slot: number): string => {
  const f = (at: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(currentLang(), o).format(new Date(at));
  const hm: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" };
  return `${f(slot, { weekday: "short", ...hm })}\u2013${f(slot + 3 * 3600000, hm)}`;
};

const Days = ({ tale }: { tale: Tale }) => {
  const t = useT();
  return (
    <span className="tl-days" role="img" aria-label={t("city.tale.day", { n: tale.day, of: tale.days })}>
      {Array.from({ length: tale.days }, (_, i) => <i key={i} className={i < tale.day ? "on" : ""} />)}
    </span>
  );
};

/** The card in the corner of the map; a small chip while no story goes on. */
export function TaleCard({ view, onOpen }: { view: TalesView; onOpen: () => void }) {
  const t = useT();
  const tale = view.now;
  const dot = taleUnread(view) && <span className="tl-dot" role="img" aria-label={t("city.tale.new")} />;
  if (!tale) return <button type="button" className="cs-chip tl-chip" onClick={onOpen}><GlassIcon size={16} />{t("city.tale.title")}{dot}</button>;
  return (
    <button type="button" className="tl-card" onClick={onOpen}>
      <span className="tl-faces" aria-hidden="true">{tale.cast.map((x) => <Avatar key={x.id} name={x.name} hue={x.hue} size={34} radius={17} picture={x.picture || undefined} />)}</span>
      <span className="tl-cap"><small>{t("city.tale.one")}</small><b>{tale.title}</b><Days tale={tale} /></span>
      {dot}
    </button>
  );
}

const Lines = ({ c }: { c: TaleClue }) => (
  <span className="tl-lines">
    {c.lines?.map((l, i) => <span key={i} className="ct-line"><Avatar name={l.name} hue={l.hue} size={24} picture={l.picture || undefined} /><span><b>{l.name}</b> {l.text}</span></span>)}
  </span>
);

/** What a place shows of the running story: a trace to look at, a talk to listen to, or what was found here. */
export function TaleHere({ tale, place, onView, onStory }: { tale: Tale; place: string; onView: (v: TalesView) => void; onStory: () => void }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const here = tale.clues.filter((c) => c.place === place && c.state !== "");
  if (!here.length) return null;
  const look = async (c: TaleClue) => {
    setBusy(true);
    setErr("");
    try {
      onView(await findClue(tale.id, c.id));
    } catch (e) {
      setErr(t("city.tale.failed", { message: e instanceof Error ? e.message : String(e) }));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="tl-here" role="group" aria-label={tale.title}>
      <button type="button" className="tl-tag" onClick={onStory}><GlassIcon size={14} />{tale.title}</button>
      {here.map((c) => (
        <div key={c.id} className="tl-found">
          {c.state === "open" && <button type="button" className="btn cta" disabled={busy} onClick={() => void look(c)}>{t(c.kind === "talk" ? "city.tale.listen" : "city.tale.look")}</button>}
          {c.state === "ahead" && c.slot && <span className="k">{t("city.tale.ahead", { when: hoursOf(c.slot) })}</span>}
          {c.state === "seen" && (c.lines ? <Lines c={c} /> : <p>{c.text}</p>)}
        </div>
      ))}
      {err && <span className="jr-err" role="alert">{err}</span>}
    </div>
  );
}

export interface TaleDialogProps {
  view: TalesView;
  phone: boolean;
  /** The name and the picture of a place now ("" = none). */
  placeOf: (id: string) => { name: string; picture: string };
  onView: (v: TalesView) => void;
  onGo: (place: string) => void;
  onClose: () => void;
}

export function TaleDialog({ view, phone, placeOf, onView, onGo, onClose }: TaleDialogProps) {
  const t = useT();
  // an earlier story being read, or the one that has just ended
  const [open, setOpen] = useState("");
  const [option, setOption] = useState<number | null>(null);
  const [tell, setTell] = useState<"a" | "b" | "" | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const past = view.past.find((x) => x.id === open);
  const tale = past ?? view.now;
  const run = async (what: () => Promise<TalesView>, after: (v: TalesView) => void = () => undefined) => {
    setBusy(true);
    setErr("");
    try {
      const v = await what();
      onView(v);
      after(v);
    } catch (e) {
      setErr(t("city.tale.failed", { message: e instanceof Error ? e.message : String(e) }));
    } finally {
      setBusy(false);
    }
  };
  const begin = () => run(startTale, () => { setOpen(""); setOption(null); setTell(null); });
  const date = (at: number) => new Intl.DateTimeFormat(currentLang(), { day: "numeric", month: "long" }).format(new Date(at));

  const clue = (c: TaleClue): ReactNode => {
    const p = c.place ? placeOf(c.place) : { name: "", picture: "" };
    const pic = p.picture ? ({ backgroundImage: `url("${p.picture}")` } as CSSProperties) : undefined;
    if (c.state === "" && (tale?.ending || past)) return null;
    if (c.state === "") return <div key={c.id} className="tl-clue is-later"><span aria-hidden="true">?</span><small>{t("city.tale.later")}</small></div>;
    if (c.state === "seen") {
      return (
        <div key={c.id} className="tl-clue">
          <span className="tl-pic" style={pic}>{p.name && <b>{p.name}</b>}</span>
          {c.lines ? <Lines c={c} /> : <p>{c.text}</p>}
        </div>
      );
    }
    return (
      <button key={c.id} type="button" className={`tl-clue is-${c.state}`} onClick={() => onGo(c.place)}>
        <span className="tl-pic" style={pic}><b>{p.name}</b><i><GlassIcon size={26} /></i></span>
        <span className="tl-go">{c.state === "ahead" && c.slot ? t("city.tale.ahead", { when: hoursOf(c.slot) }) : t(c.kind === "talk" ? "city.tale.talking" : "city.tale.something")}</span>
      </button>
    );
  };

  return (
    <Dialog title={tale ? tale.title : t("city.tale.title")} memo="tale" width={760} sheet={phone} cross onClose={onClose}>
      <div className={`s-city tl ${phone ? "is-phone" : "is-desk"}`}>
        {/* another story, or its ending, is read from the top */}
        <div key={tale ? tale.id + (tale.ending ? "|end" : "") : ""} className="tl-body">
          {tale && (
            <>
              <div className="tl-people">
                {tale.cast.map((x) => <span key={x.id}><Avatar name={x.name} hue={x.hue} size={phone ? 64 : 76} radius={18} picture={x.picture || undefined} /><b>{x.name}</b></span>)}
              </div>
              {tale.ending ? (
                <>
                  <p className="tl-end">{tale.ending.text}</p>
                  <div className="tl-truth">
                    {tale.answer && <span className={tale.right ? "is-right" : "is-wrong"}><b>{t(tale.right ? "city.tale.right" : "city.tale.wrong")}</b> {tale.answer}</span>}
                    <h3>{t("city.tale.truth")}</h3>
                    <p>{tale.truth}</p>
                  </div>
                </>
              ) : (
                <>
                  <Days tale={tale} />
                  <p className="tl-news">{tale.news}</p>
                </>
              )}
              {tale.clues.some((c) => c.state !== "") && <h3>{t("city.tale.clues")}</h3>}
              <div className="tl-clues">{tale.clues.map(clue)}</div>
              {!tale.ending && (tale.left > 0 ? (
                <p className="k tl-wait">{t(tale.left === 1 ? "city.tale.left.one" : "city.tale.left.two")}</p>
              ) : (
                <div className="tl-ask">
                  <h2>{tale.ask}</h2>
                  <div className="tl-opts" role="radiogroup" aria-label={tale.ask}>
                    {tale.options.map((o) => <button key={o.id} type="button" role="radio" aria-checked={option === o.id} className={option === o.id ? "on" : ""} disabled={busy} onClick={() => setOption(o.id)}>{o.text}</button>)}
                  </div>
                  {option !== null && (
                    <>
                      <h3>{t("city.tale.tell")}</h3>
                      <div className="tl-opts is-tell" role="radiogroup" aria-label={t("city.tale.tell")}>
                        {tale.tell.map((x, i) => (
                          <button key={x.id} type="button" role="radio" aria-checked={tell === x.id} className={tell === x.id ? "on" : ""} disabled={busy} onClick={() => setTell(x.id)}>
                            <Avatar name={x.name} hue={tale.cast[i].hue} size={28} picture={tale.cast[i].picture || undefined} />{x.name}
                          </button>
                        ))}
                        <button type="button" role="radio" aria-checked={tell === ""} className={tell === "" ? "on" : ""} disabled={busy} onClick={() => setTell("")}>{t("city.tale.tell.none")}</button>
                      </div>
                    </>
                  )}
                  <span className="k">{t("city.tale.once")}</span>
                </div>
              ))}
            </>
          )}
          {!tale && (
            <div className="tl-quiet">
              <p>{t(!view.on ? "city.tale.off" : view.why === "people" ? "city.tale.few" : view.why === "places" ? "city.tale.places" : view.next ? "city.tale.quiet" : "city.tale.all", { when: view.next ? date(view.next) : "" })}</p>
              {view.on && !view.why && <button type="button" className="btn cta" disabled={busy} onClick={() => void begin()}>{t(view.next ? "city.tale.start" : "city.tale.again")}</button>}
            </div>
          )}
          {!past && view.past.length > 0 && (
            <div className="tl-past">
              <h3>{t("city.tale.past")}</h3>
              {view.past.map((x) => (
                <button key={x.id} type="button" className="btn" onClick={() => { setOpen(x.id); setErr(""); }}>
                  <span className="tl-faces" aria-hidden="true">{x.cast.map((y) => <Avatar key={y.id} name={y.name} hue={y.hue} size={24} radius={12} picture={y.picture || undefined} />)}</span>
                  <b>{x.title}</b>
                  <small>{x.ended ? date(x.ended) : ""}</small>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="sf-foot">
          <span className="sf-hint">{err && <span className="jr-err" role="alert">{err}</span>}</span>
          {past ? (
            <button type="button" className="btn" onClick={() => setOpen("")}>{t(view.now ? "city.tale.back" : "city.tale.list")}</button>
          ) : tale && asking ? (
            <span className="ct-ask" role="alertdialog" aria-label={t("city.tale.drop.ask")}>
              <span>{t("city.tale.drop.ask")}</span>
              <button type="button" className="btn danger" disabled={busy} onClick={() => void run(() => dropTale(tale.id), () => setAsking(false))}>{t("city.tale.drop.yes")}</button>
              <button type="button" className="btn" disabled={busy} onClick={() => setAsking(false)}>{t("city.form.keep")}</button>
            </span>
          ) : tale ? (
            <>
              <button type="button" className="btn" disabled={busy} onClick={() => setAsking(true)}>{t("city.tale.drop")}</button>
              {tale.left === 0 && <button type="button" className="btn cta" disabled={busy || option === null || tell === null} onClick={() => void run(() => answerTale(tale.id, option ?? 0, tell ?? ""), (v) => { setOpen(v.past[0]?.id ?? ""); setOption(null); setTell(null); })}>{t("city.tale.answer")}</button>}
            </>
          ) : null}
          {!phone && <button type="button" className="btn" onClick={onClose}>{t("city.stage.close")}</button>}
        </div>
      </div>
    </Dialog>
  );
}
