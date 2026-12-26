import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { PREVIEW } from "@/lib/api";
import { useIsPhone } from "@/lib/use-phone";

/** "you" (Your profile) has no tab of its own: the "You" chip opens it, and on a phone the More page does. "city", "messenger", "forum" and "crossings" are the phone's bottom tabs; "lore" is a window opened from the rail's More menu; on a phone the More page opens it, Profiles, the Journal, Sites, the flat and Settings. "more" is that page (phone only: desktop has the rail). */
export type Tab = "messenger" | "forum" | "profiles" | "journal" | "city" | "crossings" | "sites" | "lore" | "settings" | "you" | "more";
export const TABS: Tab[] = ["messenger", "forum", "profiles", "journal", "city", "crossings", "sites", "lore", "settings", "you", "more"];
export interface Chrome { bar: boolean; tabs: boolean }
const FULL: Chrome = { bar: true, tabs: true };

/** What a City scene closes until the user has said goodbye and left it; the flat is closed too (`openApartment`). The Phone and its apps, the replies, Lore, Your profile and Settings stay open over the scene. */
export const sceneAllows = (x: Tab): boolean => x !== "profiles" && x !== "journal";

interface Nav {
  /** A City scene is going: the places `sceneAllows` refuses stay shut. The City sets it. */
  inScene: boolean;
  setInScene: (v: boolean) => void;
  /** Grows each time a shut place is asked for, so the shell can say why nothing opened. */
  refused: number;
  /** What is in front: the front window on a desktop ("city" when none shows), the page on a phone. */
  tab: Tab;
  /** Opens a place: a desktop window (brought to the front, or restored from the dock), a phone's page. "city" tucks every window into the dock. */
  go: (tab: Tab) => void;
  /** Grows with every `go`: a dialog over the map closes when it changes, so the place asked for is never opened behind it. */
  moves: number;
  /** The rail's apartment button (desktop): the City opens the flat (Homes while there is none) and clears `homeFocus`. */
  openApartment: () => void;
  homeFocus: boolean;
  clearHomeFocus: () => void;
  /** Opens the City on one place of the town (an invitation's "Go there"); the City takes `placeFocus` once and clears it. */
  openPlace: (id: string) => void;
  placeFocus: string;
  clearPlaceFocus: () => void;
  /** Opens the City with its calendar (the Phone's app); the City takes `calendarFocus` once and clears it. */
  openCalendar: () => void;
  calendarFocus: boolean;
  clearCalendarFocus: () => void;
  /** Opens the City on the user's own place, or on the dialog that opens one (the Phone's app); the City takes `venueFocus` once and clears it. */
  openVenue: () => void;
  venueFocus: boolean;
  clearVenueFocus: () => void;
  /** Desktop windows, the last one in front, and the ones tucked into the dock. */
  windows: Tab[];
  minimised: Tab[];
  closeWindow: (tab: Tab) => void;
  minimiseWindow: (tab: Tab) => void;
  /** Open Profiles on one character's own profile (the messenger's "Open profile"). */
  openProfile: (id: string) => void;
  /** The profile Profiles should show when it opens; it is cleared once taken. */
  profileFocus: string | null;
  clearProfileFocus: () => void;
  /** Open the Messenger on one club (the City's room); it is cleared once taken. */
  openClub: (id: string) => void;
  /** Opens the Messenger on the chat with this profile; the Messenger takes `chatFocus` once and clears it. */
  openChat: (id: string, draft?: string) => void;
  chatFocus: string | null;
  /** Text the Messenger puts in the box of that chat (never sent for you). */
  chatDraft: string;
  clearChatFocus: () => void;
  clubFocus: string | null;
  clearClubFocus: () => void;
  /** Open the Forum on its "Replies to you" page (the rail's Mail); it is cleared once taken. */
  openNotices: () => void;
  noticesFocus: boolean;
  clearNoticesFocus: () => void;
  /** Unread counts shown as badges on the tabs (the design preview shows fixed ones). */
  badges: { messenger: number; forum: number; journal: number; notices: number };
  setBadges: (patch: Partial<{ messenger: number; forum: number; journal: number; notices: number }>) => void;
  chrome: Chrome;
  setChrome: (c: Chrome) => void;
  slot: HTMLElement | null;
  setSlot: (el: HTMLElement | null) => void;
}

const Ctx = createContext<Nav | null>(null);

export function useNav(): Nav {
  const n = useContext(Ctx);
  if (!n) throw new Error("useNav outside NavProvider");
  return n;
}

/** Phone only: hide the top bar and/or the bottom tabs while a screen needs the whole height (an open chat). */
export function useChrome(c: Partial<Chrome>): void {
  const { setChrome } = useNav();
  const bar = c.bar ?? true;
  const tabs = c.tabs ?? true;
  useEffect(() => {
    setChrome({ bar, tabs });
    return () => setChrome(FULL);
  }, [bar, tabs, setChrome]);
}

/** Phone only: buttons for the right end of the top bar. Renders nothing on desktop. */
export function BarActions({ children }: { children: ReactNode }) {
  const { slot } = useNav();
  return slot ? createPortal(children, slot) : null;
}

function initialTab(): Tab {
  try {
    const s = new URLSearchParams(location.search).get("screen");
    if (s && (TABS as string[]).includes(s)) return s as Tab;
  } catch {
    // ignore
  }
  // both start on the City: the map on a wide screen (the other places are windows over it), the first tab on a phone
  return "city";
}

/** The window in front: the last one that is not tucked away, or "city" (the map) when none shows. */
export function frontOf(win: Tab[], min: Tab[]): Tab {
  return [...win].reverse().find((k) => !min.includes(k)) ?? "city";
}

/** What `go` does to the windows: "city" tucks them all away; a place goes to the front and out of the dock; "more" is a phone page and has no window. */
export function goWindows(s: { win: Tab[]; min: Tab[] }, x: Tab): { win: Tab[]; min: Tab[] } {
  if (x === "city") return { win: s.win, min: s.win };
  if (x === "more") return s;
  return { win: [...s.win.filter((k) => k !== x), x], min: s.min.filter((k) => k !== x) };
}

export function NavProvider({ children }: { children: ReactNode }) {
  const phone = useIsPhone();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [page, setPage] = useState<Tab>(initialTab);
  const [wm, setWm] = useState<{ win: Tab[]; min: Tab[] }>(() => {
    const first = initialTab();
    return { win: first === "city" || first === "more" ? [] : [first], min: [] };
  });
  const tab: Tab = phone ? page : frontOf(wm.win, wm.min);
  const [moves, setMoves] = useState(0);
  const [homeFocus, setHomeFocus] = useState(false);
  const clearHomeFocus = useCallback(() => setHomeFocus(false), []);
  const [inScene, setInSceneState] = useState(false);
  const [refused, setRefused] = useState(0);
  const locked = useRef(false);
  const refuse = useCallback(() => setRefused((n) => n + 1), []);
  const setInScene = useCallback((v: boolean) => {
    locked.current = v;
    setInSceneState(v);
    // walking in tucks every window into the dock, so the scene is what shows
    if (v) setWm((s) => ({ win: s.win, min: s.win }));
  }, []);
  const go = useCallback((x: Tab) => {
    if (locked.current && !sceneAllows(x)) return refuse();
    setMoves((m) => m + 1);
    setPage(x);
    setWm((s) => goWindows(s, x));
  }, [refuse]);
  // a phone has no map under its pages: go to the City first
  const openApartment = useCallback(() => {
    if (locked.current) return refuse();
    if (phone) go("city");
    setHomeFocus(true);
  }, [phone, go, refuse]);
  const [placeFocus, setPlaceFocus] = useState("");
  const openPlace = (id: string) => {
    if (locked.current) return refuse();
    go("city");
    setPlaceFocus(id);
  };
  const clearPlaceFocus = () => setPlaceFocus("");
  const [calendarFocus, setCalendarFocus] = useState(false);
  const openCalendar = () => {
    if (locked.current) return refuse();
    go("city");
    setCalendarFocus(true);
  };
  const clearCalendarFocus = () => setCalendarFocus(false);
  const [venueFocus, setVenueFocus] = useState(false);
  const openVenue = () => {
    if (locked.current) return refuse();
    go("city");
    setVenueFocus(true);
  };
  const clearVenueFocus = () => setVenueFocus(false);
  const closeWindow = useCallback((x: Tab) => setWm((s) => ({ win: s.win.filter((k) => k !== x), min: s.min.filter((k) => k !== x) })), []);
  const minimiseWindow = useCallback((x: Tab) => setWm((s) => (s.min.includes(x) ? s : { ...s, min: [...s.min, x] })), []);
  const [chrome, setChrome] = useState<Chrome>(FULL);
  const [profileFocus, setProfileFocus] = useState<string | null>(null);
  const [clubFocus, setClubFocus] = useState<string | null>(null);
  const [noticesFocus, setNoticesFocus] = useState(false);
  const [badges, setBadgeState] = useState(PREVIEW ? { messenger: 1, forum: 3, journal: 1, notices: 1 } : { messenger: 0, forum: 0, journal: 0, notices: 0 });
  const setBadges = (patch: Partial<{ messenger: number; forum: number; journal: number; notices: number }>) =>
    setBadgeState((b) => (Object.entries(patch).every(([k, v]) => b[k as "messenger" | "forum" | "journal" | "notices"] === v) ? b : { ...b, ...patch }));
  const openProfile = (id: string) => {
    if (locked.current) return refuse();
    setProfileFocus(id);
    go("profiles");
  };
  const clearProfileFocus = () => setProfileFocus(null);
  const openClub = (id: string) => {
    setClubFocus(id);
    go("messenger");
  };
  const clearClubFocus = () => setClubFocus(null);
  const [chatFocus, setChatFocus] = useState<string | null>(null);
  const [chatDraft, setChatDraft] = useState("");
  const openChat = (id: string, draft = "") => {
    setChatDraft(draft);
    setChatFocus(id);
    go("messenger");
  };
  const clearChatFocus = () => setChatFocus(null);
  const openNotices = () => {
    setNoticesFocus(true);
    go("forum");
  };
  const clearNoticesFocus = () => setNoticesFocus(false);
  const value: Nav = { inScene, setInScene, refused, tab, go, moves, openApartment, homeFocus, clearHomeFocus, openPlace, placeFocus, clearPlaceFocus, openCalendar, calendarFocus, clearCalendarFocus, openVenue, venueFocus, clearVenueFocus, windows: wm.win, minimised: wm.min, closeWindow, minimiseWindow, openProfile, profileFocus, clearProfileFocus, openClub, clubFocus, clearClubFocus, openChat, chatFocus, chatDraft, clearChatFocus, openNotices, noticesFocus, clearNoticesFocus, badges, setBadges, chrome, setChrome, slot, setSlot };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
