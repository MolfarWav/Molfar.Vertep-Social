// The city map ("the stage"): the picture of the whole city with a medallion on every quarter (a district), tinted by the part of the day.
// A medallion opens the quarter (the City screen shows its dialog over this stage). With "Move quarters" on, a medallion can be dragged, or
// moved with the arrow keys, to where the quarter stands on the picture; the place is saved by the screen (`onMove`).
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Avatar } from "@/components/Avatar";
import { currentLang, useT } from "@/i18n/index";
import type { CityPerson } from "./api";
import { LanternIcon } from "./calendar";
import { GlassIcon } from "./tale";
import { KeyIcon } from "./venue";
import { DAY_PARTS, clampPct, cropStyle, kindHue, type DayPart, type Pos } from "./stage-rules";

export interface Quarter {
  id: string;
  name: string;
  kind: string;
  pos: Pos;
  /** Who is in the quarter now (the avatars under the name). */
  people: CityPerson[];
  /** The number on the medallion: people here (Homes: lit windows). */
  count: number;
  /** A trace of the town story lies somewhere in the quarter. */
  mark?: boolean;
  /** An evening of the town is held in the quarter, now or in the days ahead: said in words. */
  fest?: string;
  /** The user's own place stands in the quarter. */
  mine?: boolean;
  homes?: boolean;
}

const FACES = 3;

export function KindIcon({ kind, size = 16 }: { kind: string; size?: number }) {
  const p = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
  if (kind === "nature") return <svg {...p}><path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14zM5 19l7-7" /></svg>;
  if (kind === "work") return <svg {...p}><path d="M4 8h16v11H4zM9 8V5h6v3M4 13h16" /></svg>;
  if (kind === "fantasy") return <svg {...p}><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 16l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" /></svg>;
  if (kind === "homes") return <svg {...p}><path d="M4 11l8-7 8 7M6 10v9h12v-9M10 19v-5h4v5" /></svg>;
  if (kind === "apartment") return <svg {...p}><path d="M4 11l8-7 8 7M6 10v9h12v-9M9 19v-4h6v4M10 12h4" /></svg>;
  if (kind === "centre") return <svg {...p}><path d="M4 20V10l5-3v13M9 20V5l6 3v12M15 20v-8l5 2v6M3 20h18" /></svg>;
  return <svg {...p}><path d="M12 21s6-5.5 6-10a6 6 0 0 0-12 0c0 4.5 6 10 6 10zM12 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" /></svg>;
}

export function PartIcon({ part, size = 16 }: { part: DayPart; size?: number }) {
  const p = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
  if (part === "night") return <svg {...p}><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" /></svg>;
  if (part === "evening") return <svg {...p}><path d="M5 18a7 7 0 0 1 14 0M12 5v3M4.5 10.5l2 2M19.5 10.5l-2 2M3 18h18" /></svg>;
  return <svg {...p}><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" /></svg>;
}

export interface StageProps {
  part: DayPart;
  /** "12:00–15:00": the band the town is in. */
  hours: string;
  /** The resident's wallet chip (coins, what it is doing and a Stop button); none with no persona. */
  wallet?: ReactNode;
  /** The card of the town story, in the corner of the map. */
  tale?: ReactNode;
  /** The calendar's chip (docs/FESTIVALS.md). */
  calendar?: ReactNode;
  /** How many characters are out in the town now (the chip on the right). */
  inTown: number;
  /** The picture of the map that is shown ("" = none: a plain map). */
  picture: string;
  /** The maps of the town (the switcher at the top) and the one shown; with one map the switcher is its name. */
  maps: { id: string; name: string }[];
  mapId: string;
  onMap: (id: string) => void;
  onAddMap: () => void;
  onEditMap: () => void;
  quarters: Quarter[];
  arrange: boolean;
  phone: boolean;
  /** The quarter that is open now (kept lit on the map). */
  selected?: string;
  onOpen: (id: string) => void;
  onMove: (id: string, pos: Pos) => void;
  onArrange: () => void;
  onAdd: () => void;
  onPicture: () => void;
  /** The stock pictures of the town (only when there is one to put on; a bare town shows the button). */
  onStock?: () => void;
  stockBusy?: boolean;
}

/** A finger scrolls a wide strip by itself; this lets a mouse drag it the same way (the phone layout in a narrow window). A press that
 *  turned into a drag opens nothing. `skip` keeps a press that means something else, such as moving a quarter. */
function useDragScroll(on: boolean, skip?: (el: Element) => boolean) {
  const from = useRef<{ id: number; x: number; left: number } | null>(null);
  const dragged = useRef(false);
  const stop = () => {
    from.current = null;
  };
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      dragged.current = false;
      if (!on || e.pointerType !== "mouse" || e.button !== 0 || skip?.(e.target as Element)) return;
      from.current = { id: e.pointerId, x: e.clientX, left: e.currentTarget.scrollLeft };
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const f = from.current;
      if (!f || f.id !== e.pointerId) return;
      if (!(e.buttons & 1)) return stop();
      const dx = e.clientX - f.x;
      if (!dragged.current) {
        if (Math.abs(dx) < 5) return;
        dragged.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      e.currentTarget.scrollLeft = f.left - dx;
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onClickCapture: (e: { preventDefault(): void; stopPropagation(): void }) => {
      if (!dragged.current) return;
      dragged.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
    onDragStart: (e: { preventDefault(): void }) => e.preventDefault(),
  };
}

/** The user's own time: the town lives by the same clock. It ticks by itself, so it does not wait for the town to be read again. */
function Clock({ part }: { part: DayPart }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 5000);
    return () => clearInterval(id);
  }, []);
  return (
    <time className="cs-chip cs-time" dateTime={now.toISOString()} title={now.toLocaleDateString(currentLang())}>
      <PartIcon part={part} />
      <b>{now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</b>
    </time>
  );
}

export function CityStage(p: StageProps) {
  const t = useT();
  const map = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ id: string; pos: Pos; grab: Pos } | null>(null);
  const [said, setSaid] = useState("");
  // a chip of another part of the day shows how the map looks then; the real part stays marked "now"
  const [look, setLook] = useState<DayPart | null>(null);
  const shown = look ?? p.part;
  // phone: the tools of the map are behind one button, the picture starts in the middle of the quarters
  const [tools, setTools] = useState(false);
  const view = useRef<HTMLDivElement>(null);
  // Esc is "Done" while the quarters are being moved
  const doneArranging = useRef(p.onArrange);
  doneArranging.current = p.onArrange;
  useEffect(() => {
    if (!p.arrange) return;
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) doneArranging.current();
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [p.arrange]);
  const panMap = useDragScroll(p.phone, (el) => p.arrange && !!el.closest(".cs-mk"));
  const panStrip = useDragScroll(p.phone);
  useEffect(() => {
    const v = view.current;
    if (!p.phone || !v || !map.current || p.quarters.length === 0) return;
    const mid = p.quarters.reduce((n, q) => n + q.pos.x, 0) / p.quarters.length;
    v.scrollLeft = (map.current.offsetWidth * mid) / 100 - v.clientWidth / 2;
  }, [p.phone, p.mapId, p.quarters.length]);
  /** A quarter of the phone's strip: bring its medallion into view, then open it. */
  const show = (q: Quarter) => {
    const v = view.current;
    if (v && map.current) v.scrollTo({ left: (map.current.offsetWidth * q.pos.x) / 100 - v.clientWidth / 2, behavior: "smooth" });
    p.onOpen(q.id);
  };
  const tool = (label: string, run: () => void) => (
    <button type="button" role="menuitem" className="cs-item" onClick={() => { setTools(false); run(); }}>{label}</button>
  );

  const at = (e: { clientX: number; clientY: number }): Pos => {
    const r = map.current?.getBoundingClientRect();
    if (!r || r.width === 0 || r.height === 0) return { x: 50, y: 50 };
    return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
  };
  const down = (q: Quarter, e: PointerEvent<HTMLButtonElement>) => {
    if (!p.arrange) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const now = at(e);
    setDrag({ id: q.id, pos: q.pos, grab: { x: now.x - q.pos.x, y: now.y - q.pos.y } });
  };
  const move = (q: Quarter, e: PointerEvent<HTMLButtonElement>) => {
    if (!drag || drag.id !== q.id) return;
    const now = at(e);
    setDrag({ ...drag, pos: { x: clampPct(now.x - drag.grab.x), y: clampPct(now.y - drag.grab.y) } });
  };
  const up = (q: Quarter) => {
    if (!drag || drag.id !== q.id) return;
    const moved = Math.abs(drag.pos.x - q.pos.x) > 0.2 || Math.abs(drag.pos.y - q.pos.y) > 0.2;
    if (moved) p.onMove(q.id, drag.pos);
    setDrag(null);
  };
  const key = (q: Quarter, e: KeyboardEvent<HTMLButtonElement>) => {
    if (!p.arrange) return;
    const step = e.shiftKey ? 5 : 1;
    const d = e.key === "ArrowLeft" ? [-step, 0] : e.key === "ArrowRight" ? [step, 0] : e.key === "ArrowUp" ? [0, -step] : e.key === "ArrowDown" ? [0, step] : null;
    if (!d) return;
    e.preventDefault();
    const from = drag && drag.id === q.id ? drag.pos : q.pos;
    setDrag({ id: q.id, pos: { x: clampPct(from.x + d[0]), y: clampPct(from.y + d[1]) }, grab: { x: 0, y: 0 } });
  };
  const keyUp = (q: Quarter, e: KeyboardEvent<HTMLButtonElement>) => {
    if (!p.arrange || !drag || drag.id !== q.id || !e.key.startsWith("Arrow")) return;
    p.onMove(q.id, drag.pos);
    setSaid(t("city.stage.arrangeMoved", { name: q.name }));
    setDrag(null);
  };

  return (
    <div className={`cs is-${shown}${p.arrange ? " is-arranging" : ""}${p.phone ? " is-phone" : ""}`} data-part={shown}>
      <div className="cs-view" ref={view} {...panMap}>
        <div className="cs-map" ref={map} role="group" aria-label={t("city.stage.label")}>
          <div className={`cs-pic${p.picture ? "" : " is-none"}`} style={p.picture ? ({ backgroundImage: `url("${p.picture}")` } as CSSProperties) : undefined} />
          <div className="cs-tint" />
          {p.quarters.map((q) => {
            const pos = drag && drag.id === q.id ? drag.pos : q.pos;
            const h = kindHue(q.kind);
            const faces = q.people.slice(0, FACES);
            return (
              <button
                key={q.id}
                type="button"
                data-quarter={q.id}
                className={`cs-mk${p.arrange ? " is-arrange" : ""}${drag?.id === q.id ? " is-drag" : ""}${p.selected === q.id ? " on" : ""}`}
                style={{ left: `${pos.x}%`, top: `${pos.y}%`, "--h": h } as CSSProperties}
                aria-label={p.arrange ? q.name : t("city.stage.open", { name: q.name })}
                onClick={() => { if (!p.arrange) p.onOpen(q.id); }}
                onPointerDown={(e) => down(q, e)}
                onPointerMove={(e) => move(q, e)}
                onPointerUp={() => up(q)}
                onPointerCancel={() => setDrag(null)}
                onKeyDown={(e) => key(q, e)}
                onKeyUp={(e) => keyUp(q, e)}
              >
                <span className="cs-md" style={p.picture ? ({ backgroundImage: `url("${p.picture}")`, ...cropStyle(pos) } as CSSProperties) : undefined}>
                  <span className="cs-kind"><KindIcon kind={q.kind} /></span>
                  {q.mark && <span className="tl-mark" role="img" aria-label={t("city.tale.something")} title={t("city.tale.something")}><GlassIcon size={14} /></span>}
                  {q.fest && <span className="fe-mark" role="img" aria-label={q.fest} title={q.fest}><LanternIcon size={15} /></span>}
                  {q.mine && <span className="ve-mark" role="img" aria-label={t("city.venue.mine")} title={t("city.venue.mine")}><KeyIcon size={15} /></span>}
                  {q.count > 0 && <span className="cs-cnt" title={q.homes ? t("city.stage.lit", { n: q.count }) : t("city.stage.here", { n: q.count })}><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="7.5" r="4.5" /><path d="M3.5 21c0-4.7 3.8-7.5 8.5-7.5s8.5 2.8 8.5 7.5z" /></svg>{q.count}</span>}
                </span>
                <span className="cs-nm">{q.name}</span>
                {faces.length > 0 && (
                  <span className="cs-faces" aria-hidden="true">
                    {faces.map((x) => <Avatar key={x.id} name={x.name} hue={x.hue} size={22} radius={11} picture={x.picture || undefined} />)}
                  </span>
                )}
              </button>
            );
          })}
          {!p.picture && (
            <div className="cs-nopic">
              <p>{t("city.stage.nopic")}</p>
              <button type="button" className="btn cta" onClick={p.onPicture}>{t("city.stage.picture")}</button>
            </div>
          )}
        </div>
      </div>
      <div className="cs-top">
      <div className="cs-hud cs-hud-l">
        <div className="cs-maps" role="group" aria-label={t("city.maps.label")}>
          {p.maps.map((m) => (
            <button key={m.id} type="button" className={`cs-chip cs-mapname${m.id === p.mapId ? " on" : ""}`} aria-pressed={m.id === p.mapId} onClick={() => p.onMap(m.id)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4l8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4" /></svg>
              <b>{m.name || t("city.title")}</b>
            </button>
          ))}
          {!p.arrange && (
            <>
              {!p.phone && <button type="button" className="cs-chip cs-mapname cs-mapedit" aria-label={t("city.maps.edit")} title={t("city.maps.edit")} onClick={p.onEditMap}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" /></svg>
              </button>}
              {!p.phone && <button type="button" className="cs-chip cs-mapname cs-mapedit" aria-label={t("city.maps.add")} title={t("city.maps.add")} onClick={p.onAddMap}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
              </button>}
            </>
          )}
        </div>
        {!p.phone && <div className="cs-parts" role="group" aria-label={t("city.stage.partsLabel")}>
          {DAY_PARTS.map((k) => (
            <button key={k} type="button" className={`cs-part${shown === k ? " on" : ""}`} aria-pressed={shown === k} onClick={() => setLook(k === p.part ? null : k)}>
              {shown === k && <PartIcon part={k} />}
              <span>{t(`city.stage.part.${k}`)}</span>
              {k === p.part && <small>{shown === k ? p.hours : t("city.stage.partNow")}</small>}
            </button>
          ))}
        </div>}
      </div>
      {p.phone ? (
        <>
          <div className="cs-hud cs-hud-r">
            <Clock part={p.part} />
            {p.wallet}
            {p.arrange ? (
              <button type="button" className="cs-btn on" onClick={p.onArrange}>{t("city.stage.arrangeDone")}</button>
            ) : (
              <button type="button" className={`cs-btn${tools ? " on" : ""}`} aria-label={t("city.stage.tools")} aria-haspopup="menu" aria-expanded={tools} onClick={() => setTools((v) => !v)}>
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.5" cy="12" r="1.7" fill="currentColor" /><circle cx="12" cy="12" r="1.7" fill="currentColor" /><circle cx="18.5" cy="12" r="1.7" fill="currentColor" /></svg>
              </button>
            )}
          </div>
          {tools && !p.arrange && (
            <>
              <button type="button" className="cs-shade" aria-label={t("city.stage.close")} onClick={() => setTools(false)} />
              <div className="cs-menu" role="menu" aria-label={t("city.stage.tools")} onKeyDown={(e) => { if (e.key === "Escape") setTools(false); }}>
                {tool(t("city.stage.arrange"), p.onArrange)}
                {tool(t("city.stage.addQuarter"), p.onAdd)}
                {tool(t("city.stage.picture"), p.onPicture)}
                {p.onStock && tool(p.stockBusy ? t("city.stock.busy") : t("city.stock.button"), p.onStock)}
                {tool(t("city.maps.add"), p.onAddMap)}
                {tool(t("city.maps.edit"), p.onEditMap)}
                <span className="cs-menu-lb">{t("city.stage.look")}</span>
                <div className="cs-menu-parts" role="group" aria-label={t("city.stage.partsLabel")}>
                  {DAY_PARTS.map((k) => (
                    <button key={k} type="button" className={`cs-part${shown === k ? " on" : ""}`} aria-pressed={shown === k} onClick={() => setLook(k === p.part ? null : k)}>
                      <PartIcon part={k} />
                      {t(`city.stage.part.${k}`)}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
          {!p.arrange && p.quarters.length > 0 && (
            <nav className="cs-strip" aria-label={t("city.stage.quarters")} {...panStrip}>
              {p.quarters.map((q) => (
                <button key={q.id} type="button" className="cs-q" style={{ "--h": kindHue(q.kind) } as CSSProperties} onClick={() => show(q)}>
                  <i aria-hidden="true" style={p.picture ? ({ backgroundImage: `url("${p.picture}")`, ...cropStyle(q.pos) } as CSSProperties) : undefined}>{!p.picture && <KindIcon kind={q.kind} />}</i>
                  {q.mark && <em className="tl-mark" role="img" aria-label={t("city.tale.something")}><GlassIcon size={14} /></em>}
                  {q.fest && <em className="fe-mark" role="img" aria-label={q.fest}><LanternIcon size={14} /></em>}
                  {q.mine && <em className="ve-mark" role="img" aria-label={t("city.venue.mine")}><KeyIcon size={14} /></em>}
                  <span>
                    <b>{q.name}</b>
                    <small>{q.homes ? t("city.stage.lit", { n: q.count }) : t("city.stage.here", { n: q.count })}</small>
                  </span>
                </button>
              ))}
            </nav>
          )}
        </>
      ) : (
        <>
          <div className="cs-hud cs-hud-w"><Clock part={p.part} />{p.calendar}{p.wallet}</div>
      <div className="cs-hud cs-hud-r">
        <span className="cs-chip cs-town">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="9" cy="9" r="3" /><path d="M3.5 19c.6-3 2.6-4.5 5.5-4.5s4.9 1.5 5.5 4.5M16 6.5a3 3 0 0 1 0 5.5M17.5 14.7c1.8.5 2.9 1.9 3.2 4.3" /></svg>
          {t("city.stage.inTown", { n: p.inTown })}
        </span>
        <button type="button" className={`cs-btn${p.arrange ? " on" : ""}`} aria-pressed={p.arrange} onClick={p.onArrange}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" /></svg>
          <span className="cs-lab">{t(p.arrange ? "city.stage.arrangeDone" : "city.stage.arrange")}</span>
        </button>
        {!p.arrange && (
          <>
            <button type="button" className="cs-btn" onClick={p.onAdd}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
              <span className="cs-lab">{t("city.stage.addQuarter")}</span>
            </button>
            <button type="button" className="cs-btn" onClick={p.onPicture}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5" /></svg>
              <span className="cs-lab">{t("city.stage.picture")}</span>
            </button>
            {p.onStock && (
              <button type="button" className="cs-btn" disabled={p.stockBusy} onClick={p.onStock}>
                <span className="cs-lab">{p.stockBusy ? t("city.stock.busy") : t("city.stock.button")}</span>
              </button>
            )}
          </>
        )}
      </div>
        </>
      )}
      </div>
      {!p.arrange && (p.tale || (p.phone && p.calendar)) && <div className="tl-corner">{p.phone && p.calendar}{p.tale}</div>}
      {p.arrange && <p className="cs-hint" role="status">{t("city.stage.arrangeHint")}</p>}
      <span className="cs-sr" role="status" aria-live="polite">{said}</span>
    </div>
  );
}
