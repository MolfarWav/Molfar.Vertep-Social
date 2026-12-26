// The city (issue #445, C1): the map of the whole city with a medallion on every quarter (a district); a medallion opens the quarter as a
// dialog over the map: on the left the quarter (picture, a line about it, who is here), on the right its scenes (the places) as cards with
// who is there right now; a card opens the scene (listen, walk in). Cards or the old drawing of the quarter; the scene form is its own
// dialog; the homes keep their page of doors. The map is tinted by the part of the day. Desktop: a tab. Phone: reached from More (the Settings tab).
//
// Preview parameters (`?screen=city&...`): district=<id> (open a quarter), place=<id> (open a place), state=empty, part=morning|day|evening|night
// (the part of the day), map=none (no map picture; the default is the concept boards' placeholder, when the preview server has it), edit=place|district.
import "../profiles/profiles.css";
import "./city.css";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Dialog } from "../profiles/dialog";
import { PictureDialog } from "../profiles/picture-dialog";
import { Avatar } from "@/components/Avatar";
import { currentLang, useT } from "@/i18n/index";
import { PREVIEW } from "@/lib/api";
import { useIsPhone } from "@/lib/use-phone";
import { useChrome, useNav } from "@/shell/nav";
import { useYou } from "../you/store";
import { APARTMENT, createApartment, loadCity, loadListen, removeDistrict, removeMap, removePlace, resetTown, saveDistrict, setPlacePictures, saveMap, saveDistrictPos, saveLayout, saveMapPicture, savePlace, stopAction, type YouView, type CityDoor, type CityPerson, type DistrictLots, type CityPlace, type CityView, type ListenLine, type MetLine } from "./api";
import { DistrictForm, MapForm, PlaceForm, districtPrompt, draftOf, type PlaceDraft } from "./editors";
import { saveLinked } from "../lore/api";
import { IsoMap, type IsoSpot } from "./iso-map";
import { PlaceScene } from "./place-scene";
import { CalendarChip, CalendarDialog, FestHere, Garland, festPlaces, useFestTitle } from "./calendar";
import { loadCalendar, type CalendarView, type FestEvent } from "./festival-api";
import { TaleCard, TaleDialog, TaleHere, talePlaces, taleRead } from "./tale";
import { loadTales, type Tale, type TalesView } from "./tale-api";
import { listScenes, startScene, type SceneItem } from "./scene-api";
import { HomeDialog, type HomeTarget } from "./home-dialog";
import { WalkInDialog } from "./walk-in";
import { BackIcon, ClockIcon, LockIcon, PlusIcon, SceneCard } from "./scenes";
import { ApartmentCard, apartmentPicture } from "./apartment-card";
import { ROOM_ICONS, addStockPictures, bareRooms, hasStockPictures } from "./stock-pictures";
import { TOWN_ART_KEY, addTownPictures, autoTownKey, autoTownPictures, townArtFresh, townArtOffered, venuePictures } from "./town-pictures";
import { KeyIcon, VenueDialog, VenueHere, VenueOpenDialog } from "./venue";
import type { VenueAnswer } from "./venue-api";
import { VENUE_KINDS, type VenueKind } from "./venue-rules";
import { PlaceActions, WalletChip, useActionLabel } from "./wallet";
import { CityStage, KindIcon, type Quarter } from "./stage";
import { DAY_PARTS, cropStyle, dayPart, hoursNote, kindHue, placeDistricts, sceneBackground, sceneIsLit, type DayPart, type Pos } from "./stage-rules";

const param = (k: string): string => {
  if (!PREVIEW) return "";
  try {
    return new URLSearchParams(location.search).get(k) ?? "";
  } catch {
    return "";
  }
};

/** The first prompt of the city's picture: a wide view of the whole town, seen from a little above, with quarters that can be told apart. */
const CITY_PROMPT = "A wide view of a whole town seen from above at an angle, several quarters that can be told apart (an old centre, a green park, offices, homes), warm daylight. Landscape 16:9, no people, no text.";

const hh = (h: number) => `${String(h % 24).padStart(2, "0")}:00`;
/**
 * An open place (concept board M1, a scene card made large): its picture with the name over it, what the hours say, who is here, what they
 * say to each other (listen) and the scenes played here. One big button walks in: it opens `WalkInDialog` (a script, a wish or the user's own
 * words, and the tone), so a closed place or an empty one still explains itself there instead of locking the button.
 */
function Detail({ p, apt, own, fest, onCalendar, tale, onTale, onStory, name, text, note, part, hue, you, fromDistrict, onYou, onWalkIn, onWatch, onEnter, onOpenPerson, onEdit, onRemoved }: { p: CityPlace; /** The user's own place: the jar, the regulars and the way to its staff. */ own?: ReactNode; /** The town story that goes on: a trace of it may lie here. */ tale?: Tale | null; onTale: (v: TalesView) => void; onStory: () => void; /** An evening of the town (or your own party) held here, now or in the days ahead. */ fest?: FestEvent; onCalendar: () => void; /** A room of the user's own flat: no hours, no "who is here" and no listening; the button invites guests. */ apt?: boolean; name: string; text: string; /** "Open until 23:00". */ note: string; /** The part of the day in view: the picture follows it. */ part: DayPart; hue: number; /** The resident (null: no persona yet) and the way to hand a new state of it up after an action. */ you: YouView | null | undefined; /** The quarter the resident stands in. */ fromDistrict: string; onYou: (y: YouView) => void; onWalkIn: () => void; /** Set up a scene here that the user only watches. */ onWatch: () => void; /** A scene going on here was picked up again: show it. */ onEnter: (sceneId: string) => void; onOpenPerson: (id: string) => void; onEdit: () => void; onRemoved: () => void }) {
  const t = useT();
  const [lines, setLines] = useState<ListenLine[] | null>(null);
  const [met, setMet] = useState<MetLine[]>([]);
  const [err, setErr] = useState("");
  const [asking, setAsking] = useState(false);
  const drop = async () => {
    try {
      await removePlace(p.id);
      onRemoved();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };
  useEffect(() => {
    let alive = true;
    setLines(null);
    if (apt) return () => { alive = false; };
    setMet([]);
    loadListen(p.id).then((r) => { if (alive) { setLines(r.lines); setMet(r.met ?? []); } }).catch(() => alive && setLines([]));
    return () => { alive = false; };
  }, [p.id, p.people.length, apt]);
  // the scenes played here (a going one can be continued)
  const [scenes, setScenes] = useState<SceneItem[] | null>(null);
  useEffect(() => {
    let alive = true;
    setScenes(null);
    listScenes(p.id).then((r) => alive && setScenes(r)).catch(() => alive && setScenes([]));
    return () => { alive = false; };
  }, [p.id]);
  const going = scenes?.find((s) => s.state === "active") ?? null;
  const earlier = (scenes ?? []).filter((s) => s.state === "ended").slice(0, 3);
  const day = (at: number) => new Intl.DateTimeFormat(currentLang(), { day: "numeric", month: "short" }).format(new Date(at));
  const bd = sceneBackground(p, part);
  return (
    <div className="ct-detail pd" style={{ "--h": hue } as CSSProperties}>
      <div className={`pd-hero${p.open ? "" : " is-closed"}`} style={bd ? ({ backgroundImage: `url("${bd}")` } as CSSProperties) : undefined}>
        {!bd && <span className="pd-big" aria-hidden="true">{p.icon || "\u{1F4CD}"}</span>}
        {fest?.state === "on" && <Garland />}
        {!p.open && <span className="pd-lock"><LockIcon /></span>}
        <span className="pd-ty" aria-hidden="true">{p.icon || "\u{1F4CD}"}</span>
        <div className="pd-cap">
          <h2>{name}</h2>
          <span className="pd-hours"><ClockIcon />{note}</span>
        </div>
      </div>
      {text && <p className="pd-text">{text}</p>}
      {own}
      {fest && <FestHere x={fest} onCalendar={onCalendar} />}
      {!apt && tale && <TaleHere tale={tale} place={p.id} onView={onTale} onStory={onStory} />}
      {!apt && <div className="pd-cols">
        <div className="ct-who" role="group" aria-label={t("city.here")}>
          <h3>{t("city.here")}</h3>
          {p.people.length === 0 && <span className="k">{t("city.walkin.few")}</span>}
          {p.people.map((x) => (
            <button key={x.id} type="button" className="ct-who-row" aria-label={`${x.name}: ${t("city.door.open")}`} onClick={() => onOpenPerson(x.id)}>
              <Avatar name={x.name} hue={x.hue} size={28} picture={x.picture || undefined} />
              {x.waits || x.meets || x.fest || x.doing || x.mood ? (
                <span className="ct-doing">
                  <b>{x.name}</b>
                  {(x.waits || x.meets || x.fest || x.doing) && <span className={x.waits ? "k ct-waits" : "k"}>{x.waits ? t("city.person.waits") : x.meets ? t("city.person.meets", { name: x.meets }) : x.along ? t("city.person.along", { name: x.along }) : x.fest ? t("city.person.fest") : x.doing}</span>}
                  {x.mood && <span className={`k ct-mood is-${x.mood}`}>{t(`city.mood.${x.mood}`)}</span>}
                </span>
              ) : <b>{x.name}</b>}
              {typeof x.coins === "number" && <span className="ct-coins" title={t("city.coins.of", { n: x.coins })}>{x.coins}</span>}
            </button>
          ))}
        </div>
        <div className="ct-who" role="group" aria-label={t("city.listen")}>
          <h3>{t("city.listen")}</h3>
          {lines === null && <span className="k">{t("city.loading")}</span>}
          {lines !== null && lines.length === 0 && <span className="k">{t("city.listen.none")}</span>}
          {lines?.map((l) => (
            <div key={l.id} className="ct-line">
              <Avatar name={l.name} hue={l.hue} size={24} picture={l.picture || undefined} />
              <span><b>{l.name}</b> {l.text}</span>
            </div>
          ))}
        </div>
      </div>}
      {!apt && met.length > 0 && (
        <div className="ct-who" role="group" aria-label={t("city.met")}>
          <h3>{t("city.met")}</h3>
          {met.map((m) => (
            <div key={m.id} className="ct-past">
              <b>{day(m.at)}{" \u00b7 "}{m.names.join(", ")}</b>
              <span>{m.text}</span>
            </div>
          ))}
        </div>
      )}
      {earlier.length > 0 && (
        <div className="ct-who" role="group" aria-label={t("city.scene.earlier")}>
          <h3>{t("city.scene.earlier")}</h3>
          {earlier.map((s) => (
            <div key={s.id} className="ct-past">
              <b>{day(s.ended ?? s.started)}{" \u00b7 "}{s.participants.map((x) => x.name).join(", ")}</b>
              {s.summary && <span>{s.summary}</span>}
            </div>
          ))}
        </div>
      )}
      {!apt && <PlaceActions p={p} you={you} fromDistrict={fromDistrict} onYou={onYou} />}
      <div className="pd-go">
        {going ? (
          <>
            <span className="k">{t("city.scene.going", { names: going.participants.map((x) => x.name).join(", ") })}</span>
            <button type="button" className="btn cta pd-btn" onClick={() => onEnter(going.id)}>{t("city.scene.continue")}</button>
          </>
        ) : (
          <>
            <button type="button" className="btn cta pd-btn" onClick={onWalkIn}>{t(apt ? "city.apt.invite" : "city.walkin")}</button>
            {!p.open && <span className="k">{t("city.walkin.closed")}</span>}
            {!apt && <button type="button" className="btn pd-watch" onClick={onWatch}>{t("city.watch")}</button>}
          </>
        )}
        {err && <span className="jr-err" role="alert">{err}</span>}
      </div>
      {asking ? (
        <div className="ct-ask" role="alertdialog" aria-label={t("city.place.removeAsk")}>
          <span>{t("city.place.removeAsk")}</span>
          <button type="button" className="btn danger" onClick={() => void drop()}>{t("city.form.remove.yes")}</button>
          <button type="button" className="btn" onClick={() => setAsking(false)}>{t("city.form.keep")}</button>
        </div>
      ) : (
        <div className="ct-btns pd-sub">
          <button type="button" className="btn" onClick={onEdit}>{t("city.place.edit")}</button>
          {!p.mine && <button type="button" className="btn" onClick={() => setAsking(true)}>{t("city.place.remove")}</button>}
        </div>
      )}
    </div>
  );
}

export function City() {
  const phone = useIsPhone();
  const t = useT();
  const { tab, go, openProfile, moves, homeFocus, clearHomeFocus, placeFocus, clearPlaceFocus, calendarFocus, clearCalendarFocus, venueFocus, clearVenueFocus, setInScene } = useNav();
  // a phone keeps the City mounted under another page while a scene goes (app-shell), so the top bar is hidden only while the City shows
  useChrome({ bar: tab !== "city" });
  const you = useYou();
  const me = you?.personas.find((p) => p.id === you.active);
  const [view, setView] = useState<CityView | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  // the quarter whose dialog is open ("" = none: only the map shows)
  const [district, setDistrict] = useState(() => param("district"));
  const [arrange, setArrange] = useState(false);
  const [mapPic, setMapPic] = useState(false);
  const [mapId, setMapId] = useState("main");
  const [mapForm, setMapForm] = useState<null | { id: string }>(null);
  const [mapErr, setMapErr] = useState("");
  const [open, setOpen] = useState(() => param("place"));
  // the form that is open: a place (new, or this one), a district (new, or this one), or none
  const [editor, setEditor] = useState<null | { kind: "place"; id: string } | { kind: "district"; id: string }>(() => (param("edit") === "place" ? { kind: "place", id: "" } : param("edit") === "district" ? { kind: "district", id: "" } : null));
  const [qmode, setQmode] = useState<"cards" | "drawing">("cards");
  // the scene the user walked into: its id, the place and the quarter it is in; null = the map shows
  const [home, setHome] = useState<HomeTarget | null>(null);
  const [scene, setScene] = useState<null | { id: string; place: string; district: string; over?: boolean }>(() => (param("scene") ? { id: "sc-demo", place: "cafe", district: "centre" } : null));
  // the place whose "Walk in" dialog is open ("" = none)
  const [walking, setWalking] = useState("");
  // the dialog sets up a scene to watch, not one to walk into
  const [watching, setWatching] = useState(false);
  // the resident: a hand-made state after a button, until the next load brings the plugin's
  const actionLabel = useActionLabel();
  const [stopping, setStopping] = useState(false);
  const onYou = (y: YouView) => {
    setView((v) => (v ? { ...v, you: y } : v));
    // standing behind the counter opens the place
    if (view?.venue) void load();
  };
  const stopNow = async () => {
    setStopping(true);
    try {
      onYou(await stopAction());
    } catch (e) {
      setMapErr(e instanceof Error ? e.message : String(e));
    } finally {
      setStopping(false);
    }
  };
  const [restoring, setRestoring] = useState(false);
  const [restoreErr, setRestoreErr] = useState("");
  // the place or quarter was saved but its lore ("More about this place") was not: said once, under the quarter
  const [loreErr, setLoreErr] = useState("");
  const saveLore = async (kind: "place" | "quarter", target: string, v: { name: string; lore?: string; loreId?: string }) => {
    setLoreErr("");
    if (v.lore === undefined) return;
    try {
      await saveLinked({ kind, target, id: v.loreId, title: v.name, text: v.lore });
    } catch (e) {
      setLoreErr(t("lore.link.failed", { message: e instanceof Error ? e.message : String(e) }));
    }
  };

  // the town story (docs/STORIES.md); a failure only leaves its card out
  const [tales, setTales] = useState<TalesView | null>(null);
  const [taleOpen, setTaleOpen] = useState(() => param("story") === "1");
  const openTale = () => {
    if (tales) taleRead(tales);
    setTaleOpen(true);
  };
  const taleAt = talePlaces(tales);
  // the calendar (docs/FESTIVALS.md); a failure only leaves its chip out
  const [calendar, setCalendar] = useState<CalendarView | null>(null);
  const [calOpen, setCalOpen] = useState(() => param("calendar") !== "");
  // the user's own place (docs/BUSINESS.md): the dialog that opens one, and "Staff and growth"
  const [venueNew, setVenueNew] = useState(() => param("venue") === "new");
  const [venueStaff, setVenueStaff] = useState(() => param("venue") === "staff");
  const festAt = festPlaces(calendar);
  const festTitle = useFestTitle();
  const festWords = (id: string): string | undefined => {
    const x = festAt.get(id);
    return x && `${festTitle(x)}, ${x.state === "on" ? t("city.fest.now") : new Intl.DateTimeFormat(currentLang(), { weekday: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(x.slot))}`;
  };

  const load = useCallback(async () => {
    loadTales().then(setTales).catch(() => undefined);
    loadCalendar().then(setCalendar).catch(() => undefined);
    try {
      const v = await loadCity();
      setView(param("state") === "empty" ? { ...v, empty: true } : v);
      setState("ready");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setState("error");
    }
  }, []);
  // another persona is another apartment: look again when the active one changes
  const personaId = you?.active ?? "";
  useEffect(() => {
    void load();
    if (PREVIEW) return;
    // the town moves on every three hours: look again now and then
    const timer = setInterval(() => void load(), 60000);
    return () => clearInterval(timer);
  }, [load, personaId]);
  const [aptBusy, setAptBusy] = useState(false);
  const [aptErr, setAptErr] = useState("");

  // the stock town is translated by id; a place made later shows the name it was stored with
  const tr = (key: string, fallback: string): string => {
    const v = t(key);
    return v === key ? fallback : v;
  };
  const districtName = (d: { id: string; name: string; by?: string }) => (d.by === "you" ? d.name : tr(`city.district.${d.id}`, d.name));
  const placeName = (p: CityPlace) => (p.by === "stock" ? tr(`city.place.${p.id}`, p.name) : p.name);
  const placeText = (p: CityPlace) => (p.by === "stock" ? tr(`city.place.${p.id}.text`, p.text) : p.text);

  const tabs = view ? [...view.districts.map((d) => ({ id: d.id, name: districtName(d) })), ...(view.homesDistrict ? [{ id: view.homesDistrict, name: districtName({ id: view.homesDistrict, name: view.homesName || "Homes", by: view.homesBy }) }] : [])] : [];
  const current = tabs.some((x) => x.id === district) ? district : "";
  const isHomes = !!view && current === view.homesDistrict;
  const currentDistrict = view?.districts.find((d) => d.id === current);
  const isApt = currentDistrict?.kind === APARTMENT;
  const placeById = new Map((view?.districts ?? []).flatMap((d) => d.places).map((p) => [p.id, p]));
  // the person who can be invited to the flat: every character whose door is not dark
  const toPerson = (d: { id: string; name: string; hue: number; picture: string; adult?: boolean }): CityPerson => ({ id: d.id, name: d.name, hue: d.hue, picture: d.picture, status: "online", ...(d.adult ? { adult: true } : {}) });
  const doors = (view?.homes.buildings ?? []).flatMap((b) => b.doors);
  const guestList: CityPerson[] = doors.filter((d) => d.state !== "dark").map(toPerson);
  const townPeople: CityPerson[] = doors.map(toPerson);
  // the apartment is made once, with the rooms named in the page's language, and then opened
  const setUpApartment = async () => {
    setAptBusy(true);
    setAptErr("");
    try {
      const id = await createApartment(
        [
          { name: t("city.apt.room.living"), text: t("city.apt.room.living.text"), icon: ROOM_ICONS.living },
          { name: t("city.apt.room.kitchen"), icon: ROOM_ICONS.kitchen },
          { name: t("city.apt.room.bedroom"), icon: ROOM_ICONS.bedroom },
          { name: t("city.apt.room.bathroom"), icon: ROOM_ICONS.bathroom },
        ],
        t("city.apt.name", { name: me?.name ?? "" }),
        t("city.apt.text"),
      );
      // the flat opens at once; its pictures follow (the button in it offers the rest if an upload fails)
      await load();
      setDistrict(id);
      setOpen("");
      if (hasStockPictures()) {
        const made = (await loadCity()).districts.find((d) => d.id === id);
        if (made) await addStockPictures(made.places);
        await load();
      }
    } catch (e) {
      await load();
      setAptErr(e instanceof Error ? e.message : String(e));
    } finally {
      setAptBusy(false);
    }
  };

  // the stock pictures of the town (the map, the stock places with none, the market street and the fantasy quarter)
  const [townBusy, setTownBusy] = useState(false);
  const [townErr, setTownErr] = useState("");
  const addTown = async (put = addTownPictures) => {
    if (townBusy || !view) return;
    setTownBusy(true);
    setTownErr("");
    try {
      await put(view);
    } catch (e) {
      setTownErr(e instanceof Error ? e.message : String(e));
    } finally {
      await load();
      setTownBusy(false);
    }
  };

  // a town that has no picture anywhere yet gets the ready one by itself, once; later the pictures drawn since go on the bare stock places
  // by themselves too (a list that failed waits for the next start). The button stays for the map, the quarters and what the user took off
  const autoTown = useRef(false);
  const autoTried = useRef("");
  const firstTown = (): boolean => {
    if (autoTown.current || !townArtFresh(view)) return false;
    autoTown.current = true;
    try {
      if (localStorage.getItem(TOWN_ART_KEY)) return false;
      localStorage.setItem(TOWN_ART_KEY, "1");
    } catch {
      // no storage: a town with no picture is still given it
    }
    return true;
  };
  useEffect(() => {
    if (state !== "ready" || !view || townBusy) return;
    if (firstTown()) {
      void addTown();
      return;
    }
    const key = autoTownKey(view);
    if (!key || key === autoTried.current) return;
    autoTried.current = key;
    void addTown(autoTownPictures);
  }, [state, view, townBusy]);

  const afterSave = async (placeId?: string, districtId?: string) => {
    await load();
    setEditor(null);
    if (districtId) setDistrict(districtId);
    if (placeId) setOpen(placeId);
  };
  // (#458) the user moved a building on the drawing: show it at once, save it, and look again if the save failed
  const moveBuildings = async (lots: DistrictLots | null) => {
    if (!currentDistrict) return;
    const id = currentDistrict.id;
    setView((v) => (v ? { ...v, districts: v.districts.map((d) => { if (d.id !== id) return d; const { lots: _was, ...rest } = d; return lots ? { ...rest, lots } : rest; }) } : v));
    try {
      await saveLayout(id, lots);
    } catch {
      await load();
    }
  };
  const editedPlace = editor?.kind === "place" && editor.id ? view?.districts.flatMap((d) => d.places).find((p) => p.id === editor.id) ?? null : null;
  // the quarter form never offers the flat; a room of the flat stays in it
  const pickDistricts = (view?.districts ?? []).filter((d) => d.kind !== APARTMENT).map((d) => ({ id: d.id, name: districtName(d) }));

  // C5 (#453): the drawn district; a pin opens the place like its tile does (Homes: a building's doors), and the page goes to it
  const mapSpots: IsoSpot[] = !view
    ? []
    : isHomes
      ? view.homes.buildings.map((b) => ({ id: b.id, name: t("city.building", { n: b.n }), kind: "home", icon: "\u{1F3E0}", open: true, count: b.doors.length, doors: b.doors.map((d) => d.state) }))
      : (currentDistrict?.places ?? []).map((p) => ({ id: p.id, name: placeName(p), kind: p.kind, icon: p.icon, open: p.open, count: p.people.length }));
  const pickOnMap = (id: string) => {
    if (isHomes) setTimeout(() => document.getElementById(`ct-b-${id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 0);
    else setOpen(id);
  };

  const doorText = (d: CityDoor): string => {
    if (d.state === "lit") return t("city.state.lit");
    if (d.state === "dark") return t("city.state.dark");
    const where = d.where ? placeById.get(d.where) : undefined;
    return where ? t("city.state.out.where", { place: placeName(where) }) : t("city.state.out");
  };

  const weekday = (new Date().getDay() + 6) % 7;
  const noteOf = (p: CityPlace): string => {
    if (view?.districts.find((d) => d.id === p.district)?.kind === APARTMENT) return t("city.apt.note");
    const n = hoursNote(p.hours, p.open, weekday);
    return t(`city.scene.${n.key}`, { at: n.at ?? "" });
  };
  const districtText = (d: { id: string; text?: string; by?: string }): string => (d.by === "you" ? d.text ?? "" : tr(`city.district.${d.id}.text`, d.text ?? ""));

  // the map: the part of the day tints it, every quarter has a medallion on it
  const partParam = param("part");
  const part: DayPart = (DAY_PARTS as string[]).includes(partParam) ? (partParam as DayPart) : view ? dayPart(view.from) : "day";
  const maps = view?.maps?.length ? view.maps : [{ id: "main", name: "", background: view?.mapBackground ?? "", quarters: 0, scenes: 0 }];
  const curMap = maps.find((m) => m.id === mapId) ?? maps[0];
  const onMapNow = (id?: string) => (id || "main") === curMap.id;
  const mapPicOf = (id?: string) => maps.find((m) => m.id === (id || "main"))?.background ?? "";
  const quarters: Quarter[] = (() => {
    if (!view) return [];
    const homesId = view.homesDistrict && onMapNow(view.homesMapId) ? view.homesDistrict : "";
    const here = view.districts.filter((d) => d.kind !== APARTMENT && onMapNow(d.mapId));
    const at = placeDistricts([...here.map((d) => ({ id: d.id, kind: d.kind, map: d.map })), ...(homesId ? [{ id: homesId, kind: "homes", map: view.homesMap }] : [])]);
    const name = (id: string) => tabs.find((x) => x.id === id)?.name ?? id;
    const out: Quarter[] = here.map((d) => {
      const seen = new Map<string, CityPerson>();
      for (const pl of d.places) for (const x of pl.people) seen.set(x.id, x);
      const people = [...seen.values()];
      return { id: d.id, name: name(d.id), kind: d.kind, pos: at[d.id], people, count: people.length, mark: d.places.some((pl) => taleAt.has(pl.id)), mine: d.places.some((pl) => pl.mine), fest: d.places.map((pl) => festWords(pl.id)).find(Boolean) };
    });
    if (homesId) out.push({ id: homesId, name: name(homesId), kind: "homes", pos: at[homesId], people: [], count: view.homes.buildings.reduce((n, b) => n + b.doors.filter((x) => x.state === "lit").length, 0), homes: true });
    return out;
  })();
  // a medallion was moved: show it at once, save it, and look again if the save failed
  const moveQuarter = async (id: string, pos: Pos) => {
    setView((v) => (v ? { ...v, districts: v.districts.map((d) => (d.id === id ? { ...d, map: pos } : d)), ...(id === v.homesDistrict ? { homesMap: pos } : {}) } : v));
    try {
      await saveDistrictPos(id, pos);
    } catch {
      await load();
    }
  };
  const useMapPicture = async (url: string) => {
    setMapPic(false);
    setMapErr("");
    try {
      await saveMapPicture(url, curMap.id);
      await load();
    } catch (e) {
      setMapErr(t("city.stage.picture.error", { message: e instanceof Error ? e.message : String(e) }));
    }
  };
  const isQuarter = current !== "" && !isHomes;
  const openPlace = isQuarter ? currentDistrict?.places.find((p) => p.id === open) : undefined;
  const quarterPeople = (() => {
    const seen = new Map<string, CityPerson>();
    for (const pl of currentDistrict?.places ?? []) for (const x of pl.people) seen.set(x.id, x);
    return [...seen.values()];
  })();
  // the quarter's picture, else the part of the map it stands on, else a plain tint
  const heroStyle: CSSProperties | undefined = (() => {
    if (!currentDistrict) return undefined;
    // the flat without a picture of its own shows its first room's
    const own = currentDistrict.background || (currentDistrict.kind === APARTMENT ? apartmentPicture(currentDistrict, part) : "");
    if (own) return { backgroundImage: `url("${own}")`, backgroundSize: "cover", backgroundPosition: "center" };
    const pos = quarters.find((q) => q.id === currentDistrict.id)?.pos;
    const pic = mapPicOf(currentDistrict.mapId);
    return pic && pos ? { backgroundImage: `url("${pic}")`, ...cropStyle(pos, 3) } : undefined;
  })();
  // the scene the user is in: its place and quarter names come from the town as it is now
  const scenePlace = scene ? placeById.get(scene.place) : undefined;
  // a scene at a home has no place of the town: its name is the flat's, its quarter is Homes
  const homeOwner = scene && scene.place.startsWith("home:") ? scene.place.slice(5) : "";
  const homeDoor = homeOwner && homeOwner !== "me" && view ? view.homes.buildings.flatMap((b) => b.doors).find((d) => d.id === homeOwner) : undefined;
  const homeLabel = !homeOwner ? "" : homeOwner === "me" ? t("city.home.yours") : t("city.home.of", { name: homeDoor?.name ?? "" });
  const sceneQuarter = scenePlace ? (tabs.find((x) => x.id === scenePlace.district)?.name ?? "") : homeOwner && view ? (tabs.find((x) => x.id === view.homesDistrict)?.name ?? "") : "";
  const closeQuarter = () => {
    setDistrict("");
    setOpen("");
    setEditor(null);
  };
  // a scene shuts some places until the user leaves it; an ended one (its summary on screen) shuts nothing
  const playing = !!scene && !scene.over;
  useEffect(() => {
    setInScene(playing);
    return () => setInScene(false);
  }, [playing, setInScene]);
  // a window was asked for while a dialog is over the map (a door, "Your profile", a rail button): the dialogs close, or it opens behind them
  const seenMoves = useRef(moves);
  useEffect(() => {
    if (seenMoves.current === moves) return;
    seenMoves.current = moves;
    closeQuarter();
    setWalking("");
    setHome(null);
    setTaleOpen(false);
    setCalOpen(false);
    setVenueNew(false);
    setVenueStaff(false);
    setMapPic(false);
    setMapForm(null);
  }, [moves]);
  // the rail's apartment button (and Your profile's card): the flat, or Homes while there is none
  useEffect(() => {
    if (!homeFocus || state !== "ready" || !view) return;
    clearHomeFocus();
    setDistrict(view.apartment || view.homesDistrict);
    setOpen("");
    setEditor(null);
  }, [homeFocus, state]);
  // "Go there" on an invitation: the place it names, freshly read (the character may have come there since the last look)
  useEffect(() => {
    if (!placeFocus || state !== "ready" || !view) return;
    const at = view.districts.find((d) => d.places.some((p) => p.id === placeFocus));
    clearPlaceFocus();
    if (!at) return;
    setDistrict(at.id);
    setOpen(placeFocus);
    setEditor(null);
    void load();
  }, [placeFocus, state]);
  // the Phone's calendar
  useEffect(() => {
    if (!calendarFocus || state !== "ready") return;
    clearCalendarFocus();
    setCalOpen(true);
  }, [calendarFocus, state]);
  // the Phone's "My place": the place, or the dialog that opens one
  useEffect(() => {
    if (!venueFocus || state !== "ready" || !view) return;
    clearVenueFocus();
    if (view.venue) goTo(view.venue.place);
    else setVenueNew(true);
  }, [venueFocus, state]);
  // what a button of the place answered: shown at once, and the town is read again (somebody may have come or gone)
  const onVenue = (r: VenueAnswer) => {
    setView((v) => (v ? { ...v, venue: r.venue, you: r.you ?? v.you } : v));
    void load();
  };
  const [venueErr, setVenueErr] = useState("");
  const onVenueOpened = async (r: VenueAnswer, kind: VenueKind) => {
    setVenueNew(false);
    setVenueErr("");
    if (view && r.id) {
      try {
        await setPlacePictures(r.id, { ...(await venuePictures(view, VENUE_KINDS[kind].art)), stockArt: true });
      } catch (e) {
        // the place is there without a picture; its form takes one
        setVenueErr(e instanceof Error ? e.message : String(e));
      }
    }
    await load();
    const at = r.venue && (await loadCity()).districts.find((d) => d.places.some((p) => p.id === r.venue?.place));
    if (!at || !r.venue) return;
    setEditor(null);
    setDistrict(at.id);
    setOpen(r.venue.place);
  };
  const venueKindPictures = Object.fromEntries((Object.keys(VENUE_KINDS) as VenueKind[]).map((k) => { const pl = placeById.get(VENUE_KINDS[k].art); return [k, pl ? sceneBackground(pl, k === "bar" ? "evening" : "day") : ""]; })) as Record<VenueKind, string>;
  /** Opens a place in its quarter's dialog, from a dialog over the map. */
  const goTo = (id: string) => {
    const pl = placeById.get(id);
    if (!pl) return;
    setEditor(null);
    setDistrict(pl.district);
    setOpen(id);
  };
  const flat = view?.apartment ? view.districts.find((d) => d.id === view.apartment) : undefined;
  const bare = flat && hasStockPictures() ? bareRooms(flat.places) : [];
  const fillPictures = async (rooms: CityPlace[]) => {
    setAptBusy(true);
    setAptErr("");
    try {
      await addStockPictures(rooms);
    } catch (e) {
      setAptErr(e instanceof Error ? e.message : String(e));
    } finally {
      await load();
      setAptBusy(false);
    }
  };
  // guests are invited into the flat's first room; without a flat (or rooms) the old dialog of a visit at home stays
  const invite = () => {
    const room = flat?.places[0];
    if (room) {
      setWatching(false);
      setWalking(room.id);
    }
    else setHome({ owner: "me", ownerName: me?.name ?? "", people: guestList });
  };
  const dialogOpen = state === "ready" && !!view && (current !== "" || (editor?.kind === "district" && !editor.id));
  const dialogTitle = current ? (tabs.find((x) => x.id === current)?.name ?? "") : t("city.form.newDistrict");

  // loading and an error show over a plain map
  const plain = (content: ReactNode) => (
    <div className="cs">
      <div className="cs-view"><div className="cs-map"><div className="cs-pic is-none" /></div></div>
      <div className="cs-state">{content}</div>
    </div>
  );

  return (
    <div className={`s-profiles s-city ${phone ? "is-phone" : "is-desk"}`}>
      {state === "loading" && plain(<p className="k" role="status">{t("city.loading")}</p>)}
      {state === "error" && plain(
        <div className="ct-empty" role="alert">
          <p>{t("city.error", { message: error })}</p>
          <div className="ct-btns"><button type="button" className="btn" onClick={() => { setState("loading"); void load(); }}>{t("city.retry")}</button></div>
        </div>,
      )}
      {state === "ready" && view && (
        <>
          <CityStage
            part={part}
            hours={`${hh(view.from)}–${hh(view.to)}`}
            tale={tales?.on ? <TaleCard view={tales} onOpen={openTale} /> : null}
            calendar={calendar?.on ? <CalendarChip view={calendar} onOpen={() => setCalOpen(true)} /> : null}
            wallet={view.you ? <WalletChip you={view.you} nameOf={(id, stored) => { const pl = placeById.get(id); return pl ? placeName(pl) : stored; }} labelOf={(b) => actionLabel(placeById.get(b.place)?.by ?? "you", { id: b.action, label: b.label })} onStop={() => void stopNow()} stopping={stopping} /> : null}
            inTown={new Set(view.districts.flatMap((d) => d.places.flatMap((pl) => pl.people.map((x) => x.id)))).size}
            picture={curMap.background}
            maps={maps}
            mapId={curMap.id}
            onMap={(id) => { setMapId(id); setDistrict(""); setOpen(""); setEditor(null); }}
            onAddMap={() => setMapForm({ id: "" })}
            onEditMap={() => setMapForm({ id: curMap.id })}
            quarters={quarters}
            arrange={arrange}
            phone={phone}
            selected={current}
            onOpen={(id) => { setDistrict(id); setOpen(""); setEditor(null); }}
            onMove={(id, pos) => void moveQuarter(id, pos)}
            onArrange={() => setArrange((v) => !v)}
            onAdd={() => { setDistrict(""); setOpen(""); setEditor({ kind: "district", id: "" }); }}
            onPicture={() => setMapPic(true)}
            onStock={townArtOffered(view) ? () => void addTown() : undefined}
            stockBusy={townBusy}
          />
          {mapErr && <p className="jr-err cs-hint" role="alert">{mapErr}</p>}
          {townErr && <p className="jr-err cs-hint" role="alert">{townErr}</p>}
          {mapForm && (
            <MapForm
              key={mapForm.id || "new"}
              initial={{ id: mapForm.id, name: mapForm.id ? (maps.find((m) => m.id === mapForm.id)?.name ?? "") : "" }}
              canRemove={mapForm.id !== "main"}
              phone={phone}
              onSave={async (name) => {
                const id = await saveMap({ ...(mapForm.id ? { id: mapForm.id } : {}), name });
                await load();
                setMapForm(null);
                if (!mapForm.id) { setMapId(id); setDistrict(""); setOpen(""); }
              }}
              onRemove={async () => { await removeMap(mapForm.id); setMapId("main"); await load(); setMapForm(null); }}
              onCancel={() => setMapForm(null)}
            />
          )}
          {mapPic && (
            <PictureDialog
              name={curMap.name || t("city.title")}
              title={t("city.stage.picture.title")}
              hue={200}
              about=""
              interests={[]}
              initialPrompt={CITY_PROMPT}
              wide
              current={curMap.background}
              phone={phone}
              onUse={(url) => void useMapPicture(url)}
              onRemove={() => void useMapPicture("")}
              onClose={() => setMapPic(false)}
            />
          )}
        </>
      )}
      {dialogOpen && view && (
        <Dialog
          width={1080}
          hue={current === "" ? undefined : `hsl(${kindHue(isHomes ? "homes" : (currentDistrict?.kind ?? "custom"))} 80% 62%)`}
          sheet={phone}
          onClose={closeQuarter}
          title={
            <>
              {current !== "" && <span className="qd-hi" style={{ "--h": kindHue(isHomes ? "homes" : (currentDistrict?.kind ?? "custom")) } as CSSProperties}><KindIcon kind={isHomes ? "homes" : (currentDistrict?.kind ?? "custom")} size={20} /></span>}
              <span>{dialogTitle}</span>
              {phone && (
                <button type="button" className="ct-dlg-x" aria-label={t("city.stage.close")} onClick={closeQuarter}>
                  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
                </button>
              )}
            </>
          }
        >
          <div className={`s-city ct-dlg-body ${phone ? "is-phone" : "is-desk"}`} aria-label={t("city.stage.dialog", { name: dialogTitle })}>
            {isQuarter && currentDistrict ? (
              <div className="qd" style={{ "--h": kindHue(currentDistrict.kind) } as CSSProperties}>
                <aside className="qd-side">
                  <div className="qd-hero" style={heroStyle}>
                    <h3>{dialogTitle}</h3>
                    <em aria-hidden="true"><KindIcon kind={currentDistrict.kind} size={18} /></em>
                  </div>
                  <div className="qd-body">
                    <p className="qd-text">{districtText(currentDistrict) || t("city.q.noText")}</p>
                    {!isApt && <div className="qd-here" role="group" aria-label={t("city.q.hereNow")}>
                      <span className="lb">{t("city.q.hereNow")}</span>
                      {quarterPeople.length === 0 ? (
                        <span className="k">{t("city.q.nobody")}</span>
                      ) : (
                        <span className="qd-faces">
                          {quarterPeople.slice(0, 6).map((x) => (
                            <button key={x.id} type="button" className="qd-face" aria-label={`${x.name}: ${t("city.door.open")}`} onClick={() => openProfile(x.id)}>
                              <Avatar name={x.name} hue={x.hue} size={30} picture={x.picture || undefined} />
                            </button>
                          ))}
                          <span className="k">{t("city.q.some", { n: quarterPeople.length })}</span>
                        </span>
                      )}
                    </div>}
                    {!phone && !editor && <button type="button" className="btn" onClick={() => setEditor({ kind: "district", id: currentDistrict.id })}>{t(isApt ? "city.apt.change" : "city.q.change")}</button>}
                    {isApt && !editor && bare.length > 0 && <button type="button" className="btn" disabled={aptBusy} onClick={() => void fillPictures(bare)}>{aptBusy ? t("city.apt.pictures.busy") : t("city.apt.pictures")}</button>}
                    {isApt && aptErr && <span className="jr-err" role="alert">{aptErr}</span>}
                  </div>
                </aside>
                <section className="qd-main">
                  {editor?.kind === "district" && editor.id ? (
                    <DistrictForm
                      key={editor.id}
                      initial={{ id: currentDistrict.id, name: districtName(currentDistrict), kind: currentDistrict.kind, background: currentDistrict.background ?? "", text: districtText(currentDistrict), mapId: currentDistrict.mapId ?? "" }}
                      maps={isApt ? undefined : maps}
                      apartment={isApt}
                      phone={phone}
                      canRemove={!isApt && currentDistrict.places.length === 0}
                      onSave={async (v) => { const { lore, loreId, ...rest } = v; const saved = await saveDistrict(rest); if (!isApt) await saveLore("quarter", saved, { name: v.name, lore, loreId }); await afterSave(undefined, v.id); }}
                      onRemove={async () => { await removeDistrict(editor.id); setDistrict(""); await afterSave(); }}
                      onCancel={() => setEditor(null)}
                    />
                  ) : openPlace ? (
                    <>
                      <div className="qd-hd">
                        <button type="button" className="btn" onClick={() => setOpen("")}><BackIcon size={16} /> {t("city.scene.back")}</button>
                      </div>
                      <Detail p={openPlace} apt={isApt} own={openPlace.mine && view.venue ? <><VenueHere venue={view.venue} you={view.you} onAnswer={onVenue} onManage={() => setVenueStaff(true)} onOpenPerson={openProfile} />{venueErr && <span className="jr-err" role="alert">{venueErr}</span>}</> : undefined} fest={festAt.get(openPlace.id)} onCalendar={() => setCalOpen(true)} tale={tales?.now} onTale={setTales} onStory={openTale} name={placeName(openPlace)} text={placeText(openPlace)} note={noteOf(openPlace)} part={part} hue={kindHue(currentDistrict.kind)} you={view.you} fromDistrict={view.you?.at ? (placeById.get(view.you.at)?.district ?? "") : view.homesDistrict} onYou={onYou} onWalkIn={() => { setWatching(false); setWalking(openPlace.id); }} onWatch={() => { setWatching(true); setWalking(openPlace.id); }} onEnter={(id) => { setScene({ id, place: openPlace.id, district: current }); closeQuarter(); }} onOpenPerson={openProfile} onEdit={() => setEditor({ kind: "place", id: openPlace.id })} onRemoved={() => { setOpen(""); void load(); }} />
                    </>
                  ) : (
                    <>
                      <div className="qd-hd">
                        <b>{t(isApt ? "city.apt.rooms" : "city.scene.heading")}</b>
                        <span className="qd-count">{currentDistrict.places.length}</span>
                        {!isApt && <div className="qd-view" role="group" aria-label={t("city.q.view")}>
                          <button type="button" className={qmode === "cards" ? "on" : ""} aria-pressed={qmode === "cards"} onClick={() => setQmode("cards")}>{t("city.q.cards")}</button>
                          <button type="button" className={qmode === "drawing" ? "on" : ""} aria-pressed={qmode === "drawing"} onClick={() => setQmode("drawing")}>{t("city.q.drawing")}</button>
                        </div>}
                        {(!phone || (qmode === "drawing" && !isApt)) && <button type="button" className="btn" onClick={() => setEditor({ kind: "place", id: "" })}><PlusIcon size={16} /> {t("city.scene.new")}</button>}
                      </div>
                      {qmode === "drawing" && !isApt ? (
                        <div className="qd-draw">
                          <IsoMap
                            spots={mapSpots}
                            districtKind={currentDistrict.kind}
                            name={dialogTitle}
                            picture={currentDistrict.stockArt ? undefined : currentDistrict.background || undefined}
                            phone={phone}
                            selected={open}
                            onPick={pickOnMap}
                            saved={currentDistrict.lots}
                            onLayout={moveBuildings}
                          />
                        </div>
                      ) : (
                        <div className="qd-grid">
                          {currentDistrict.places.map((p) => (
                            <SceneCard key={p.id} name={placeName(p)} icon={p.icon} picture={sceneBackground(p, part)} people={p.people} note={noteOf(p)} closed={!p.open} hue={kindHue(currentDistrict.kind)} mark={taleAt.has(p.id) ? t("city.tale.something") : undefined} fest={festWords(p.id)} mine={p.mine ? t("city.venue.mine") : undefined} onOpen={() => setOpen(p.id)} />
                          ))}
                          <button type="button" className="plc-new" onClick={() => setEditor({ kind: "place", id: "" })}>
                            <i><PlusIcon size={22} /></i>
                            <b>{t("city.scene.add")}</b>
                            <span>{t("city.scene.add.hint")}</span>
                          </button>
                          {!isApt && view.you && !view.venue && (
                            <button type="button" className="plc-new ve-new" onClick={() => setVenueNew(true)}>
                              <i><KeyIcon size={22} /></i>
                              <b>{t("city.venue.open.title")}</b>
                              <span>{t("city.venue.open.hint")}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </section>
              </div>
            ) : (
              <div className="ct-page">
                <div className={`ct-body${current === "" ? " is-solo" : ""}${isHomes ? " is-homes" : ""}`}>
                  {current !== "" && !(phone && editor) && (
                    <div className="ct-map-col">
                      <IsoMap
                        spots={mapSpots}
                        districtKind="homes"
                        name={tabs.find((x) => x.id === current)?.name ?? ""}
                        picture={view.homesBackground || undefined}
                        phone={phone}
                        selected=""
                        onPick={pickOnMap}
                      />
                    </div>
                  )}
                  <div className="ct-list-col">
                    {editor?.kind === "district" && (
                      <DistrictForm
                        key={editor.id || "new"}
                        initial={
                          editor.id && isHomes
                            ? { id: view.homesDistrict, name: tabs.find((x) => x.id === view.homesDistrict)?.name ?? view.homesName, kind: "homes", background: view.homesBackground ?? "", mapId: view.homesMapId ?? "" }
                            : { name: "", kind: "custom", background: "", text: "", lore: "", mapId: curMap.id === "main" ? "" : curMap.id }
                        }
                        maps={maps}
                        homes={!!editor.id && isHomes}
                        phone={phone}
                        canRemove={false}
                        onSave={async (v) => { const { lore, loreId, ...rest } = v; const saved = await saveDistrict(rest); await saveLore("quarter", saved, { name: v.name, lore, loreId }); await afterSave(undefined, v.id); }}
                        onCancel={() => setEditor(null)}
                      />
                    )}
                    {current !== "" && isHomes && (
                      <>
                        <p className="k">{t("city.homes.intro")}</p>
                        {!editor && (
                          <div className="ct-btns">
                            <button type="button" className="btn" onClick={() => setEditor({ kind: "district", id: view.homesDistrict })}>{t("city.district.edit")}</button>
                          </div>
                        )}
                        {!me ? (
                          <p className="k">{t("city.apt.needPersona")}</p>
                        ) : flat ? (
                          <ApartmentCard flat={flat} part={part} onOpen={() => { setDistrict(flat.id); setOpen(""); setEditor(null); }} />
                        ) : (
                          <div className="ct-apt-new">
                            <span className="k">{t("city.apt.none")}</span>
                            <button type="button" className="btn cta" disabled={aptBusy} onClick={() => void setUpApartment()}>{aptBusy ? t("city.loading") : t("city.apt.setup")}</button>
                            {aptErr && <span className="jr-err" role="alert">{aptErr}</span>}
                          </div>
                        )}
                        <div className="ct-btns">
                          <button type="button" className="btn cta" onClick={invite}>{t("city.home.invite")}</button>
                          <button type="button" className="btn" onClick={() => go("you")}>{t("city.apt.profile")}</button>
                        </div>
                      </>
                    )}
                  </div>
                  {current !== "" && isHomes && !(phone && editor) && (
                    <div className="ct-bld">
                        {view.homes.buildings.map((b) => (
                          <section key={b.id} id={`ct-b-${b.id}`} className="ct-b" aria-label={t("city.building", { n: b.n })}>
                            <h2>{t("city.building", { n: b.n })}</h2>
                            <div className="ct-doors">
                              {b.doors.map((d) => (
                                <div key={d.id} className="ct-door-wrap">
                                <button type="button" className={`ct-door ${d.state}`} aria-label={`${d.name}, ${t("city.flat", { n: d.flat })}: ${doorText(d)}. ${t("city.door.open")}`} onClick={() => openProfile(d.id)}>
                                  <Avatar name={d.name} hue={d.hue} size={32} picture={d.picture || undefined} dim={d.state !== "lit"} />
                                  <b>{d.name}</b>
                                  <span className="win">{doorText(d)}</span>
                                  <span className="k">{t("city.flat", { n: d.flat })}</span>
                                </button>
                                {d.state === "lit" && <button type="button" className="btn ct-visit" onClick={() => setHome({ owner: d.id, ownerName: d.name, people: [{ id: d.id, name: d.name, hue: d.hue, picture: d.picture, status: "online", ...(d.adult ? { adult: true } : {}) }] })}>{t("city.home.visit")}</button>}
                                </div>
                              ))}
                            </div>
                          </section>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            )}
            {(!isApt || loreErr || (phone && isQuarter)) && <div className="ct-foot qd-foot">
              {phone && isQuarter && currentDistrict && !editor && <button type="button" className="btn" onClick={() => setEditor({ kind: "district", id: currentDistrict.id })}>{t(isApt ? "city.apt.change" : "city.q.change")}</button>}
              {isApt ? null : restoring ? (
                <div className="ct-ask" role="alertdialog" aria-label={t("city.restore.ask")}>
                  <span>{t("city.restore.ask")}</span>
                  <button type="button" className="btn danger" onClick={() => void resetTown().then(() => { setRestoring(false); setDistrict(""); setOpen(""); setEditor(null); return load(); }).catch((e) => setRestoreErr(e instanceof Error ? e.message : String(e)))}>{t("city.restore.yes")}</button>
                  <button type="button" className="btn" onClick={() => setRestoring(false)}>{t("city.form.keep")}</button>
                </div>
              ) : (
                <button type="button" className="btn" onClick={() => setRestoring(true)}>{t("city.restore")}</button>
              )}
              {restoreErr && <span className="jr-err" role="alert">{restoreErr}</span>}
              {loreErr && <span className="jr-err" role="alert">{loreErr}</span>}
            </div>}
          </div>
        </Dialog>
      )}
      {state === "ready" && view && editor?.kind === "place" && (
        <PlaceForm
          key={editor.id || "new"}
          initial={editedPlace ? draftOf(editedPlace, editedPlace.district, placeName(editedPlace), placeText(editedPlace)) : draftOf(null, !isHomes && current ? current : (pickDistricts[0]?.id ?? ""), "", "")}
          existingHours={editedPlace?.hours}
          districts={isApt && currentDistrict ? [{ id: currentDistrict.id, name: districtName(currentDistrict) }] : pickDistricts}
          phone={phone}
          part={part}
          room={isApt}
          mine={editedPlace?.mine}
          hue={kindHue(view.districts.find((d) => d.id === (editedPlace?.district || current))?.kind ?? "custom")}
          onSave={async (v: PlaceDraft) => {
            const { hours, lore, loreId, ...rest } = v;
            const saved = await savePlace({ ...rest, ...(hours && !isApt ? { hours } : {}) });
            await saveLore("place", saved, { name: v.name, lore, loreId });
            await afterSave(v.id, v.district);
          }}
          onCancel={() => setEditor(null)}
        />
      )}
      {walking && view && (() => {
        const wp = placeById.get(walking);
        if (!wp) return null;
        const district = view.districts.find((d) => d.id === wp.district);
        const watch = watching && district?.kind !== APARTMENT;
        // while your party is on, the ones to talk to in the room are the guests who came
        const guests = district?.kind === APARTMENT && !(view.fest?.place === wp.id && wp.people.length > 0);
        // who can be put into a scene to watch: the ones here, then everybody else of the town, asleep or not
        const rest = watch ? townPeople.filter((x) => !wp.people.some((y) => y.id === x.id)) : [];
        const cast = guests ? guestList : [...wp.people, ...rest];
        return (
          <WalkInDialog
            key={wp.id}
            name={placeName(wp)}
            icon={wp.icon}
            picture={sceneBackground(wp, part)}
            hue={kindHue(district?.kind ?? "custom")}
            open={wp.open}
            note={noteOf(wp)}
            people={guests ? guestList : wp.people}
            guests={guests}
            watch={watch}
            rest={rest}
            phone={phone}
            onClose={() => setWalking("")}
            onStart={async (c) => {
              const r = await startScene({ id: wp.id, name: placeName(wp) }, cast.filter((x) => c.cast.includes(x.id)).map((x) => ({ id: x.id, name: x.name, hue: x.hue, picture: x.picture })), c.vibe, { wish: c.wish, script: c.script, watch, whatif: c.whatif });
              if (r.error || !r.scene) return r.error || t("city.wi.failed");
              setWalking("");
              setScene({ id: r.scene.id, place: wp.id, district: wp.district });
              closeQuarter();
              return "";
            }}
          />
        );
      })()}
      {taleOpen && tales && view && (
        <TaleDialog
          view={tales}
          phone={phone}
          placeOf={(id) => { const pl = placeById.get(id); return pl ? { name: placeName(pl), picture: sceneBackground(pl, part) } : { name: "", picture: "" }; }}
          onView={(v) => { taleRead(v); setTales(v); }}
          onGo={(id) => { setTaleOpen(false); goTo(id); }}
          onClose={() => setTaleOpen(false)}
        />
      )}
      {venueNew && view && !view.venue && (
        <VenueOpenDialog
          you={view.you}
          quarters={view.districts.filter((d) => d.kind !== APARTMENT).map((d) => ({ id: d.id, name: districtName(d), picture: d.background || (d.places[0] ? sceneBackground(d.places[0], part) : ""), hue: kindHue(d.kind) }))}
          start={current}
          pictures={venueKindPictures}
          phone={phone}
          onOpened={(r, kind) => void onVenueOpened(r, kind)}
          onClose={() => setVenueNew(false)}
        />
      )}
      {venueStaff && view?.venue && (
        <VenueDialog venue={view.venue} you={view.you} phone={phone} onAnswer={onVenue} onClosed={() => { setVenueStaff(false); setOpen(""); void load(); }} onClose={() => setVenueStaff(false)} />
      )}
      {calOpen && calendar && view && (
        <CalendarDialog
          view={calendar}
          phone={phone}
          start={param("calendar") === "new"}
          placeOf={(p) => { const pl = placeById.get(p.id); return pl ? { name: placeName(pl), picture: sceneBackground(pl, "evening") } : { name: p.by === "stock" ? tr(`city.place.${p.id}`, p.name) : p.name, picture: "" }; }}
          onView={setCalendar}
          onGo={(id) => { setCalOpen(false); goTo(id); void load(); }}
          onClose={() => setCalOpen(false)}
        />
      )}
      {home && (
        <HomeDialog target={home} phone={phone} onClose={() => setHome(null)} onEnter={(id) => { setScene({ id, place: "home:" + home.owner, district: view?.homesDistrict ?? "" }); setHome(null); closeQuarter(); }} />
      )}
      {scene && state === "ready" && view && (
        <PlaceScene
          key={scene.id}
          sceneId={scene.id}
          place={scenePlace ? placeName(scenePlace) : homeLabel}
          quarter={sceneQuarter}
          picture={scenePlace ? sceneBackground(scenePlace, part) : ""}
          lit={!!scenePlace && sceneIsLit(scenePlace, part)}
          part={part}
          phone={phone}
          onMoved={(to) => setScene((s) => (s && s.place !== to && placeById.has(to) ? { ...s, place: to, district: placeById.get(to)?.district ?? s.district } : s))}
          onOver={() => setScene((s) => (s && !s.over ? { ...s, over: true } : s))}
          onExit={() => { setScene(null); void load(); }}
        />
      )}
    </div>
  );
}
