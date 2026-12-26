// Profiles screen: the list (search, source filter, rows) and the editor
// (About, Voice, Statuses, Forum, Habits). Desktop: list column + editor.
// Phone: the list; a tap opens the editor full screen with a back button.
// With no profiles: the first-run state. Dialogs: the Roleplay import (pick,
// run), the update diff, the unsaved-changes question on leaving, "Fill empty"
// (review of the model's proposals) and "New profile" (choice, short interview).
//
// App mode (no `?screen=`): the profiles load from the plugin on mount, a saved
// change is sent to it (persist.ts), and "Delete profile" removes one. The
// Roleplay import and "Update from Roleplay" go through the plugin (import-api.ts),
// which reads Roleplay only after the user allowed it on Home. Preview mode
// keeps the mock data and the mock model calls.
//
// Preview parameters (`?screen=profiles&...`, read once on load):
//   view=editor   phone only: open the editor of the first profile
//   view=import   no profiles yet, with the import dialog open
//   tab=about|relations|voice|statuses|forum|habits|life|model   open that block of the scene (desktop and phone); no tab = the stage
//   art=bust|portrait|full   open the art card of that type
//   dialog=picture   the picture dialog open in the editor (picture=fail | nomodel: the generation fails)
//   picker=1      with tab=model: the searchable model picker of the installed app, over mock models
//   q=<text>      prefill the search
//   source=all|roleplay|own                 prefill the source filter
//   dirty=1       the first profile starts with a draft (the save bar shows, phone and desktop)
//   state=firstrun      no profiles: the first-run state
//   state=importing     the import run, frozen at 4 of 9
//   state=importfail    the import run, one card failed
//   state=diff          "Оновити з Roleplay: що зміниться" open on Мавка
//   state=updateall     "Update all from Roleplay": the check, then the pick list (two profiles changed)
//   state=habits-empty  Мавка has no habits; the Habits tab shows the empty state
//   state=unsaved       Мавка has an unsaved draft; the leave question is open
//   view=new            "New profile": the choice dialog (bottom sheet on phone)
//   view=interview      "New profile", the interview step 1 (describe the character)
//   view=interview2     "New profile", step 2 with three canned drafts
//   view=questionnaire  "New profile", the five plain questions (no model)
//   state=newfile       "New profile", "From a file" with a sample text cut at 12000 characters
//   seed=<n>            the example ideas of the interview are fixed (default: random)
//   state=newfail       the interview step 1 with "the model did not answer" shown
//   state=newnomodel    the interview step 1 with "No model is chosen" shown
//   state=fill         Ярина (her empty fields) with the "Fill empty" review open
//   state=fillbusy     Ярина, "Fill empty" running (frozen: Stop, no result)
//   state=fillfail     Ярина, "Fill empty" failed (Try again)
//   state=fillnone     Ярина, "Fill empty" returned nothing
//   state=fillnomodel  Ярина, "Fill empty" with no model chosen
//
// For later work. Exports:
//   Profiles              the screen (the shell imports this)
//   ProfileRoster, ProfileListPhone, ListProps        the list (desktop: the roster of cards; phone: rows); `onImport` opens the import dialog
//   ProfileEditor, PhoneEditor, EditorProps, formOf   the editor
//   ActionMenu, MenuItem                              the "⋯" popup (menu.tsx)
//   FillActions, FillReview, FillProps, FillPhase     "Fill empty" (fill-ui.tsx); fill.ts has the rules
//   NewProfileFlow, profileFromDraft, blankProfile    "New profile" (newprofile.tsx)
//   TabId, TAB_IDS, TabProps   the editor tabs (tabs/*.tsx)
//   ImportDialog, ImportRun, FirstRun, createLabel    the import flow (import.tsx)
//   Dialog                                            the modal (dialog.tsx): role=dialog, focus, Escape
//   DiffDialog, UnsavedDialog                         the two question dialogs (states.tsx)
//   filterProfiles, splitMatch, countBySource, SourceFilter   search helpers
//   Seg, Slider, Switch, Chip, Field                  the shared controls (ui.tsx)
import "./profiles.css";
import { useEffect, useRef, useState } from "react";
import { useNav } from "@/shell/nav";
import { useT } from "@/i18n/index";
import { PREVIEW, call, listModels, type ModelChoice } from "@/lib/api";
import { useBackLayer } from "@/lib/back-layers";
import { useIsPhone } from "@/lib/use-phone";
import { PROFILES, type MockProfile, type ProfileForm } from "@/mock/profiles";
import { FAILING_IDS, IMPORT_ENTRIES, UPDATE_DIFF, profileFromEntry, type ImportEntry } from "@/mock/profiles-import";
import { fillEmpty, mockScript, previewFile, previewInterview, previewProposal } from "./model-api";
import { ProfileEditor, PhoneEditor, formOf } from "./editor";
import { ProfileListPhone, ProfileRoster } from "./list";
import { MapScreen, type ProfilesView } from "./MapScreen";
import { ImportDialog, ImportRun, FirstRun, type ImportSource } from "./import";
import { ImportRunner, importOne, makeDiff, refreshOne, scanRoleplay, type Exec, type RunStatus, type UpdateDiff } from "./import-api";
import { DeleteDialog, DiffDialog, UnsavedDialog, type DiffView } from "./states";
import { UpdateAllDialog, type ApplyItem } from "./update-all";
import { FillReview, type FillPhase } from "./fill-ui";
import { applyProposals, emptyKeys, itemsOf, recordOf, type FillItem } from "./fill";
import { errorText, fullProfile, stripStamps, sync } from "./persist";
import { NewProfileFlow, type NewStart } from "./newprofile";
import { filterProfiles, isFilter, neighbour, type SourceFilter } from "./search";
import { isTab, type TabId } from "./tabs/types";
import { normArt } from "./art";

export { ProfileListPhone, ProfileRoster, type ListProps } from "./list";
export { ProfileEditor, PhoneEditor, formOf, type EditorProps } from "./editor";
export { TAB_IDS, isTab, type TabId, type TabProps } from "./tabs/types";
export { ImportDialog, ImportRun, FirstRun, createLabel } from "./import";
export { Dialog } from "./dialog";
export { DiffDialog, UnsavedDialog } from "./states";
export { ActionMenu, type MenuItem } from "./menu";
export { FillActions, FillReview, type FillProps, type FillPhase } from "./fill-ui";
export { NewProfileFlow, profileFromDraft, blankProfile, type NewStart } from "./newprofile";
export { filterProfiles, splitMatch, countBySource, FILTERS, type SourceFilter } from "./search";
export { Seg, Slider, Switch, Chip, Field } from "./ui";

interface Preview {
  view: string | null;
  tab: string | null;
  art: string | null;
  q: string;
  source: string | null;
  dirty: boolean;
  state: string | null;
  /** Seeds the example ideas of the interview (preview only). */
  seed: number | undefined;
  /** `view=map`: the relationship map, `view=family`: the family tree; `select` is a person picked on it (a key, "c:mavka"); `maplist=1` starts it as the list. */
  select: string | null;
  maplist: boolean;
}

/** "Fill empty" run: the profile it belongs to, its phase, and the proposals to review. */
interface FillRun {
  id: string;
  phase: FillPhase | "review";
  items: FillItem[];
}

const YARYNA = "yaryna";

function readPreview(): Preview {
  try {
    const p = new URLSearchParams(location.search);
    return {
      view: p.get("view"),
      tab: p.get("tab"),
      art: p.get("art"),
      q: p.get("q") ?? "",
      source: p.get("source"),
      dirty: p.get("dirty") === "1",
      state: p.get("state"),
      seed: p.get("seed") === null || p.get("seed") === "" ? undefined : Number(p.get("seed")),
      select: p.get("select"),
      maplist: p.get("maplist") === "1",
    };
  } catch {
    return { view: null, tab: null, art: null, q: "", source: null, dirty: false, state: null, seed: undefined, select: null, maplist: false };
  }
}


/** The profiles, the saved form of each, and the drafts not saved yet. */
interface Store {
  all: MockProfile[];
  saved: Record<string, ProfileForm>;
  drafts: Record<string, ProfileForm>;
}

function makeStore(pv: Preview): Store {
  // The app starts empty and loads the profiles from the plugin.
  if (!PREVIEW) return { all: [], saved: {}, drafts: {} };
  const none = pv.state === "firstrun" || pv.view === "import";
  const all = none ? [] : PROFILES.map((p) => (pv.state === "habits-empty" && p.id === "mavka" ? { ...p, habits: [] } : p));
  const saved = Object.fromEntries(all.map((p) => [p.id, formOf(p)]));
  const drafts: Record<string, ProfileForm> = {};
  const first = all[0];
  if (first && (pv.state === "unsaved" || pv.dirty)) {
    const base = saved[first.id];
    drafts[first.id] =
      pv.state === "unsaved"
        ? { ...base, about: `${base.about}.`, interests: [...base.interests, "тини"] }
        : { ...base, about: `${base.about} ` };
  }
  return { all, saved, drafts };
}

const withDraft = (s: Store, id: string, patch: Partial<ProfileForm>): Store => ({
  ...s,
  drafts: { ...s.drafts, [id]: { ...(s.drafts[id] ?? s.saved[id]), ...patch } },
});
const saveDraft = (s: Store, id: string): Store => {
  const drafts = { ...s.drafts };
  const v = drafts[id];
  delete drafts[id];
  return { ...s, drafts, saved: v ? { ...s.saved, [id]: v } : s.saved };
};
const dropDraft = (s: Store, id: string): Store => {
  const drafts = { ...s.drafts };
  delete drafts[id];
  return { ...s, drafts };
};
/** The profile removed: its saved form and its draft go with it. */
const dropProfile = (s: Store, id: string): Store => {
  const saved = { ...s.saved };
  delete saved[id];
  return { ...dropDraft(s, id), all: s.all.filter((p) => p.id !== id), saved };
};

/** Which editor sections differ from the saved form, as translation keys. */
function changedKeys(a: ProfileForm, b: ProfileForm): string[] {
  const out: string[] = [];
  const same = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);
  if (a.nick !== b.nick || a.about !== b.about || (a.adult ?? false) !== (b.adult ?? false) || (a.birthday ?? "") !== (b.birthday ?? "")) out.push("profiles.tab.about");
  if (!same(a.interests, b.interests)) out.push("profiles.about.interests");
  if (!same(a.inner ?? null, b.inner ?? null)) out.push("profiles.sec.inner");
  if (!same(a.tags, b.tags)) out.push("profiles.about.tags");
  if (!same(a.habits, b.habits) || a.habitsAuto !== b.habitsAuto) out.push("profiles.tab.habits");
  if (!same(a.life, b.life) || (a.rpNews ?? false) !== (b.rpNews ?? false)) out.push("profiles.tab.life");
  if (!same(a.voice, b.voice) || (a.knows ?? "") !== (b.knows ?? "") || !same(a.stickerPacks ?? [], b.stickerPacks ?? [])) out.push("profiles.tab.voice");
  if (!same(a.schedule, b.schedule) || (a.workplace ?? "") !== (b.workplace ?? "")) out.push("profiles.tab.statuses");
  if (!same(a.forum, b.forum)) out.push("profiles.tab.forum");
  if (a.model !== b.model || a.imageModel !== b.imageModel) out.push("profiles.tab.model");
  if (a.picture !== b.picture || !same(normArt(a.art) ?? null, normArt(b.art) ?? null)) out.push("profiles.art.title");
  return out;
}

const RUN_ENTRIES = IMPORT_ENTRIES.filter((e) => e.kind !== "narrator");
const PREVIEW_SOURCE: ImportSource = { phase: "ready", entries: IMPORT_ENTRIES, hidden: { group: 1, assistant: 1, unreadable: 0 }, truncated: false };

/** The design preview's run: 700 ms a card, and the card in FAILING_IDS fails once. */
function previewExec(): Exec {
  const failed = new Set<string>();
  return (e) =>
    new Promise((resolve, reject) => {
      window.setTimeout(() => {
        if (FAILING_IDS.has(e.id) && !failed.has(e.id)) {
          failed.add(e.id);
          reject(new Error(""));
        } else resolve(profileFromEntry(e));
      }, 700);
    });
}

/** The frozen runs of the preview states `importing` (4 of 9) and `importfail` (one card failed). */
function frozenRun(state: "importing" | "importfail"): Record<string, RunStatus> {
  return Object.fromEntries(
    RUN_ENTRIES.map((e, i): [string, RunStatus] => [e.id, state === "importing" ? (i < 3 ? "done" : i === 3 ? "reading" : "queued") : FAILING_IDS.has(e.id) ? "failed" : "done"]),
  );
}

/** "Update from Roleplay" on the design preview: Мавка has a change, the others have none. */
function previewDiff(id: string): UpdateDiff | null {
  if (id !== "mavka") return null;
  return {
    rows: [{ field: "about", removed: UPDATE_DIFF.removed, added: UPDATE_DIFF.added }],
    patch: {},
  };
}

const MODE_KEY = "social:profiles-view";
const readMode = (): ProfilesView => {
  try {
    const v = localStorage.getItem(MODE_KEY);
    return v === "map" || v === "family" ? v : "list";
  } catch {
    return "list";
  }
};
const saveMode = (v: ProfilesView) => {
  try {
    localStorage.setItem(MODE_KEY, v);
  } catch {
    // not remembered
  }
};

type ImportMode = "pick" | "run" | null;
type Unsaved = { id: string; pending: (() => void) | null } | null;

export function Profiles() {
  const phone = useIsPhone();
  const { profileFocus, clearProfileFocus, go } = useNav();
  const t = useT();
  const unnamed = t("profiles.new.unnamed");
  const [pv] = useState(() => {
    const v = readPreview();
    mockScript(v.state);
    return v;
  });
  const [store, setStore] = useState(() => makeStore(pv));
  // The list or the relationship map (#366); the choice is kept in this browser, the design preview takes it from `view=map`.
  const [mode, setMode] = useState<ProfilesView>(() => (PREVIEW ? (pv.view === "map" || pv.view === "family" ? pv.view : "list") : readMode()));
  const changeMode = (v: ProfilesView) => {
    setMode(v);
    if (!PREVIEW) saveMode(v);
  };
  const fillPreview = pv.state?.startsWith("fill") === true;
  const [query, setQuery] = useState(pv.q);
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>(isFilter(pv.source) ? pv.source : "all");
  const [selectedId, setSelectedId] = useState(() => (fillPreview ? YARYNA : store.all[0]?.id ?? ""));
  const [openId, setOpenId] = useState<string | null>(() => (pv.view === "editor" ? store.all[0]?.id ?? null : fillPreview ? YARYNA : null));
  // desktop: the profile whose editor window is open (the editor is a window over the list, not a pane of it)
  const [deskOpen, setDeskOpen] = useState<string | null>(() => (PREVIEW && (pv.tab !== null || pv.art !== null || pv.state !== null || pv.dirty || pv.view === "editor") ? (fillPreview ? YARYNA : store.all[0]?.id ?? null) : null));
  // the open block of the scene; null = the stage only
  const [tab, setTab] = useState<TabId | null>(() => (isTab(pv.tab) ? pv.tab : pv.state === "habits-empty" ? "habits" : null));
  // "Update from Roleplay": the profile it belongs to and what the dialog shows (reading, failed, the diff).
  const [refresh, setRefresh] = useState<{ id: string; view: DiffView } | null>(() => (pv.state === "diff" ? { id: "mavka", view: { phase: "diff", diff: previewDiff("mavka") } } : null));
  const refreshCount = useRef(0);
  // "Update all from Roleplay": the dialog is open.
  const [updateAll, setUpdateAll] = useState(pv.state === "updateall");
  // The card date and fingerprint a refresh will set once its draft is saved (they move with the text, not before it).
  const [pendingDate, setPendingDate] = useState<Record<string, { date: string; hash: string }>>({});
  const [unsaved, setUnsaved] = useState<Unsaved>(() => (pv.state === "unsaved" && store.all[0] ? { id: store.all[0].id, pending: null } : null));
  const [fill, setFill] = useState<FillRun | null>(() => {
    const p = store.all.find((x) => x.id === YARYNA);
    if (!fillPreview || !p) return null;
    const id = p.id;
    switch (pv.state) {
      case "fillbusy":
        return { id, phase: "busy", items: [] };
      case "fillfail":
        return { id, phase: "fail", items: [] };
      case "fillnone":
        return { id, phase: "none", items: [] };
      case "fillnomodel":
        return { id, phase: "nomodel", items: [] };
      default:
        return { id, phase: "review", items: itemsOf(previewProposal(emptyKeys(formOf(p)))) };
    }
  });
  // Each fill call takes a number; Stop and unmount move the count on, so a late answer is ignored.
  const fillCount = useRef(0);
  useEffect(() => () => {
    fillCount.current += 1;
  }, []);
  // App mode: the profiles are loaded once (Try again loads them again); a failed save or delete shows a notice.
  const [loaded, setLoaded] = useState(PREVIEW);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadTry, setLoadTry] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [newMode, setNewMode] = useState<{ start: NewStart } | null>(() => {
    if (pv.view === "new") return { start: { stage: "choose" } };
    if (pv.view === "interview") return { start: { stage: "ask" } };
    if (pv.view === "interview2") return { start: { stage: "drafts", ...previewInterview() } };
    if (pv.view === "questionnaire") return { start: { stage: "questions" } };
    if (pv.state === "newfile") return { start: { stage: "file", file: previewFile() } };
    if (pv.state === "newfail") return { start: { stage: "ask", phase: "fail" } };
    if (pv.state === "newnomodel") return { start: { stage: "ask", phase: "nomodel" } };
    return null;
  });
  const [importMode, setImportMode] = useState<ImportMode>(() => {
    if (pv.view === "import") return "pick";
    if (pv.state === "importing" || pv.state === "importfail") return "run";
    return null;
  });
  // The list the pick dialog shows (the plugin's scan of Roleplay; the mock in the design preview) and the models to choose from.
  const [source, setSource] = useState<ImportSource>(PREVIEW ? PREVIEW_SOURCE : { phase: "loading" });
  const [models, setModels] = useState<ModelChoice[] | null>(null);
  const scanCount = useRef(0);
  // The run lives in a runner outside the dialog: closing the window does not stop it.
  const [runner, setRunner] = useState<ImportRunner | null>(() =>
    pv.state === "importing" || pv.state === "importfail" ? new ImportRunner(RUN_ENTRIES, previewExec(), () => undefined, frozenRun(pv.state)) : null,
  );
  const importOpen = useRef(false);
  importOpen.current = importMode !== null;
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // App mode: load the profiles once; the copies the server returns are the saved ones, so nothing is sent back.
  useEffect(() => {
    if (PREVIEW) return;
    let live = true;
    setLoadError(null);
    call<{ profiles: (MockProfile & { createdAt?: string; updatedAt?: string })[] }>("GET", "/profiles").then(
      (res) => {
        if (!live) return;
        const all = res.profiles.map(stripStamps);
        for (const p of all) sync.seed(fullProfile(p, formOf(p)));
        setStore({ all, saved: Object.fromEntries(all.map((p) => [p.id, formOf(p)])), drafts: {} });
        setLoaded(true);
      },
      (e: unknown) => {
        if (live) setLoadError(errorText(e));
      },
    );
    return () => {
      live = false;
    };
  }, [loadTry]);

  // App mode: a profile whose saved form differs from the copy the server has is sent. Drafts are not saved forms.
  useEffect(() => {
    if (PREVIEW || !loaded) return;
    for (const p of store.all) {
      const full = fullProfile(p, store.saved[p.id]);
      sync.track(full);
      if (sync.isConfirmed(full)) continue;
      sync.save(full).then(
        () => setNotice(null),
        (e: unknown) => setNotice(t("profiles.saveFailed", { message: errorText(e) })),
      );
    }
  }, [store.all, store.saved, loaded]);

  /** Delete profile, confirmed: removed on the engine first; then the next profile is selected (phone: the list). */
  const confirmDelete = (id: string) => {
    const at = store.all.findIndex((p) => p.id === id);
    const rest = store.all.filter((p) => p.id !== id);
    const next = rest[at] ?? rest[0];
    setDeleting(null);
    sync.remove(id).then(
      () => {
        setStore((s) => dropProfile(s, id));
        setSelectedId(next?.id ?? "");
        setOpenId(null);
        setDeskOpen(null);
        setUnsaved((u) => (u?.id === id ? null : u));
        setFill((f) => (f?.id === id ? null : f));
      },
      (e: unknown) => setNotice(t("profiles.deleteFailed", { message: errorText(e) })),
    );
  };

  const byId = (id: string | null) => (id ? store.all.find((p) => p.id === id) : undefined);

  // The messenger's "Open profile": once the profiles are loaded, show that character's own profile (phone: its editor).
  // A profile that is gone by now just leaves the list as it is.
  useEffect(() => {
    if (!loaded || !profileFocus) return;
    if (byId(profileFocus)) {
      setSelectedId(profileFocus);
      setOpenId(profileFocus);
      setDeskOpen(profileFocus);
      setMode("list");
    }
    clearProfileFocus();
  }, [loaded, profileFocus]);
  const deskProfile = byId(selectedId) ?? store.all[0];
  const phoneProfile = phone ? byId(openId) : undefined;
  const editing = phone ? phoneProfile : deskProfile;
  const formFor = (id: string) => store.drafts[id] ?? store.saved[id];
  const dirtyOf = (id: string) => !!store.drafts[id] && JSON.stringify(store.drafts[id]) !== JSON.stringify(store.saved[id]);

  /** Runs `action` now, or asks first when the open profile has unsaved changes. */
  const leave = (action: () => void) => {
    if (editing && dirtyOf(editing.id)) setUnsaved({ id: editing.id, pending: action });
    else action();
  };

  useBackLayer(!!phoneProfile, () => leave(() => setOpenId(null)), 1);

  const resolveUnsaved = (how: "discard" | "save" | "stay") => {
    if (!unsaved) return;
    if (how === "stay") {
      setUnsaved(null);
      return;
    }
    const id = unsaved.id;
    const pending = unsaved.pending;
    setStore((s) => (how === "save" ? saveWithDate(s, id) : dropDraft(s, id)));
    clearPending(id);
    setUnsaved(null);
    pending?.();
  };

  /** A saved draft; if an "Update from Roleplay" was accepted into it, the profile's card date moves with the text. */
  const saveWithDate = (s: Store, id: string): Store => {
    const next = saveDraft(s, id);
    const card = pendingDate[id];
    return card ? { ...next, all: next.all.map((x) => (x.id === id ? { ...x, cardDate: card.date, ...(card.hash ? { cardHash: card.hash } : {}) } : x)) } : next;
  };
  const clearPending = (id: string) =>
    setPendingDate((d) => {
      if (!(id in d)) return d;
      const { [id]: _gone, ...rest } = d;
      return rest;
    });

  /** A profile the import made joins the list. The plugin already filed it, so nothing is sent back. */
  const addImported = (p: MockProfile) => {
    if (!mounted.current) return;
    if (!PREVIEW) sync.seed(fullProfile(p, formOf(p)));
    setStore((s) => (s.all.some((x) => x.id === p.id) ? s : { ...s, all: [...s.all, p], saved: { ...s.saved, [p.id]: formOf(p) } }));
  };

  /** The pick dialog's list: the plugin reads Roleplay (names and kinds only). */
  const loadSource = () => {
    if (PREVIEW) {
      setSource(PREVIEW_SOURCE);
      return;
    }
    const mine = ++scanCount.current;
    setSource({ phase: "loading" });
    scanRoleplay().then(
      (res) => {
        if (scanCount.current !== mine || !mounted.current) return;
        setSource(res.state === "closed" ? { phase: "closed" } : { phase: "ready", entries: res.entries, hidden: res.hidden, truncated: res.truncated });
      },
      (e: unknown) => {
        if (scanCount.current === mine && mounted.current) setSource({ phase: "error", message: errorText(e) });
      },
    );
  };

  const openImport = () => {
    if (runner && !runner.finished) {
      setImportMode("run");
      return;
    }
    setImportMode("pick");
    loadSource();
    if (!PREVIEW && models === null) listModels().then((m) => mounted.current && setModels(m));
  };

  /** Create: one card at a time, a failing card stops only itself. */
  const startImport = (entries: ImportEntry[], model: string) => {
    const picked = entries.filter((e) => e.kind !== "narrator");
    const r = new ImportRunner(picked, PREVIEW ? previewExec() : (e) => importOne(e, model), addImported);
    setRunner(r);
    setImportMode("run");
    // closed while it runs: say so when it ends
    const off = r.subscribe(() => {
      if (!r.finished || importOpen.current || !mounted.current) return;
      off();
      setNotice(t("profiles.import.doneTitle", { n: r.doneIds().length, m: picked.length }));
      setRunner((cur) => (cur === r ? null : cur));
    });
    r.start();
  };

  /** The run window closed (To profiles, Skip, Escape, Stop): a finished run is put away, a running one goes on. */
  const closeRun = () => {
    if (runner) {
      if (PREVIEW) for (const id of runner.doneIds()) {
        const e = RUN_ENTRIES.find((x) => x.id === id);
        if (e) addImported(profileFromEntry(e));
      }
      const first = runner.doneIds().map((id) => runner.profileOf(id)).find((p) => !!p);
      if (first && !PREVIEW) setSelectedId(first.id);
      if (runner.finished) setRunner(null);
    }
    setImportMode(null);
  };

  /** "Update from Roleplay": the plugin reads the card again and the dialog shows what would change. */
  const startRefresh = (id: string) => {
    const mine = ++refreshCount.current;
    if (PREVIEW) {
      setRefresh({ id, view: { phase: "diff", diff: previewDiff(id) } });
      return;
    }
    setRefresh({ id, view: { phase: "busy" } });
    refreshOne(id).then(
      ({ digest, cardDate, cardHash }) => {
        if (refreshCount.current === mine) setRefresh({ id, view: { phase: "diff", diff: makeDiff(formFor(id), digest), cardDate, cardHash } });
      },
      (e: unknown) => {
        if (refreshCount.current === mine) setRefresh({ id, view: { phase: "fail", message: errorText(e) } });
      },
    );
  };

  /** "Update all from Roleplay", applied: the ticked changes are written into the profiles and saved at once. */
  const applyUpdates = (items: ApplyItem[]) => {
    setStore((s) => {
      let next = s;
      for (const it of items) {
        if (Object.keys(it.patch).length) next = saveDraft(withDraft(next, it.id, it.patch), it.id);
        next = { ...next, all: next.all.map((x) => (x.id === it.id ? { ...x, ...(it.cardDate ? { cardDate: it.cardDate } : {}), ...(it.cardHash ? { cardHash: it.cardHash } : {}) } : x)) };
      }
      return next;
    });
  };

  const closeRefresh = () => {
    refreshCount.current += 1;
    setRefresh(null);
  };

  const acceptDiff = (id: string) => {
    const view = refresh?.view;
    if (PREVIEW) {
      setStore((s) => {
        const base = s.drafts[id] ?? s.saved[id];
        const interests = base.interests.includes(UPDATE_DIFF.interest) ? base.interests : [...base.interests, UPDATE_DIFF.interest];
        return withDraft(s, id, { about: UPDATE_DIFF.about, interests });
      });
    } else if (view?.phase === "diff" && view.diff) {
      const { patch } = view.diff;
      setStore((s) => withDraft(s, id, patch));
      if (view.cardDate) setPendingDate((d) => ({ ...d, [id]: { date: view.cardDate as string, hash: view.cardHash ?? "" } }));
    }
    setRefresh(null);
  };

  /** Fill empty: asks the model for the empty fields, then opens the review. */
  const runFill = (id: string) => {
    const keys = emptyKeys(formFor(id));
    if (keys.length === 0) return;
    const mine = fillCount.current + 1;
    fillCount.current = mine;
    setFill({ id, phase: "busy", items: [] });
    const failed = (phase: FillPhase) => {
      if (fillCount.current === mine) setFill({ id, phase, items: [] });
    };
    fillEmpty({ profileId: id, fields: keys }).then(
      (res) => {
        if (fillCount.current !== mine) return;
        if (!res.ok) {
          failed(res.code === "no-model" ? "nomodel" : "fail");
          return;
        }
        const items = itemsOf(res.proposal);
        setFill(items.length > 0 ? { id, phase: "review", items } : { id, phase: "none", items: [] });
      },
      () => failed("fail"),
    );
  };

  /** Stop: the answer of the running call is ignored when it comes. */
  const stopFill = () => {
    fillCount.current += 1;
    setFill(null);
  };

  const applyFill = (id: string, chosen: FillItem[]) => {
    setStore((s) => withDraft(s, id, applyProposals(s.drafts[id] ?? s.saved[id], recordOf(chosen))));
    setFill(null);
  };

  /** A new profile from "New profile": added, selected, and opened on About. */
  const finishCreate = (p: MockProfile) => {
    setStore((s) => ({ ...s, all: [...s.all, p], saved: { ...s.saved, [p.id]: formOf(p) } }));
    setSelectedId(p.id);
    setOpenId(p.id);
    setDeskOpen(p.id);
    setTab(null);
    setNewMode(null);
  };

  const fillPropsFor = (id: string) => ({
    empty: emptyKeys(formFor(id)).length,
    phase: fill && fill.id === id && fill.phase !== "review" ? fill.phase : null,
    onStart: () => runFill(id),
    onStop: stopFill,
  });

  const list = { profiles: store.all, query, onQuery: setQuery, source: sourceFilter, onSource: setSourceFilter, onImport: openImport, onNew: () => setNewMode({ start: { stage: "choose" } }), onView: changeMode, onUpdateAll: store.all.some((p) => p.source === "roleplay") ? () => setUpdateAll(true) : undefined };

  const editorFor = (p: MockProfile) => ({
    profile: p,
    form: formFor(p.id),
    dirty: dirtyOf(p.id),
    tab,
    onTab: setTab,
    onSet: (patch: Partial<ProfileForm>) => setStore((s) => withDraft(s, p.id, patch)),
    onSave: () => {
      setStore((s) => {
        const next = saveWithDate(s, p.id);
        const cur = s.all.find((x) => x.id === p.id);
        // An own profile made without a name takes its nick as its name on the first save.
        if (cur?.source !== "own" || cur.name !== unnamed) return next;
        const nick = next.saved[p.id].nick.trim();
        return { ...next, all: next.all.map((x) => (x.id === p.id ? { ...x, name: nick || unnamed } : x)) };
      });
      clearPending(p.id);
    },
    onDiscard: () => {
      setStore((s) => dropDraft(s, p.id));
      clearPending(p.id);
    },
    onRefresh: () => startRefresh(p.id),
    fill: fillPropsFor(p.id),
    onDelete: PREVIEW ? undefined : () => setDeleting(p.id),
    onView: (v: "map" | "family") => leave(() => changeMode(v)),
    onClose: () => leave(() => setDeskOpen(null)),
    onDone: () => setDeskOpen(null),
  });

  const unsavedProfile = unsaved ? byId(unsaved.id) : undefined;
  const deletingProfile = deleting ? byId(deleting) : undefined;

  let body;
  if (!loaded) {
    body = loadError ? (
      <section className={`first${phone ? " first-p" : ""}`} role="alert">
        <p className="k first-text">{t("profiles.loadFailed", { message: loadError })}</p>
        <button type="button" className="btn cta" onClick={() => setLoadTry((n) => n + 1)}>{t("profiles.retry")}</button>
      </section>
    ) : null;
  } else if (store.all.length === 0) {
    body = PREVIEW ? <FirstRun phone={phone} onImport={openImport} /> : <FirstRun phone={phone} onImport={openImport} onNew={() => setNewMode({ start: { stage: "choose" } })} />;
  } else if (mode !== "list") {
    body = (
      <MapScreen
        mode={mode}
        phone={phone}
        profiles={store.all.map((p) => ({ id: p.id, name: p.name, hue: p.hue, picture: p.picture }))}
        onView={changeMode}
        onOpen={(id, to) => {
          setSelectedId(id);
          setOpenId(id);
          setDeskOpen(id);
          setTab(to);
          changeMode("list");
        }}
        onOpenYou={() => go("you")}
        onNew={() => setNewMode({ start: { stage: "choose" } })}
        initial={PREVIEW ? pv.select ?? undefined : undefined}
        initialList={PREVIEW && pv.maplist}
      />
    );
  } else if (phone) {
    body = phoneProfile ? (
      <PhoneEditor key={phoneProfile.id} {...editorFor(phoneProfile)} phone onBack={() => leave(() => setOpenId(null))} />
    ) : (
      <ProfileListPhone {...list} selectedId={selectedId} onPick={(id) => { setSelectedId(id); setOpenId(id); }} />
    );
  } else if (deskOpen && deskProfile) {
    // the editor takes the window's page; "All profiles" goes back to the roster, the arrows step along the roster as it is filtered now
    const ids = filterProfiles(store.all, query, sourceFilter).map((p) => p.id);
    const at = ids.indexOf(deskProfile.id);
    const step = (dir: -1 | 1) => {
      const to = neighbour(ids, deskProfile.id, dir);
      if (to) leave(() => { setSelectedId(to); setDeskOpen(to); });
    };
    body = (
      <ProfileEditor
        key={deskProfile.id}
        {...editorFor(deskProfile)}
        phone={false}
        onStep={step}
        pos={{ index: at < 0 ? 0 : at + 1, total: ids.length, prev: at > 0, next: at >= 0 && at < ids.length - 1 }}
      />
    );
  } else {
    body = <ProfileRoster {...list} selectedId={deskProfile?.id ?? ""} onPick={(id) => leave(() => { setSelectedId(id); setDeskOpen(id); })} />;
  }

  return (
    <div className={`s-profiles ${phone ? "is-phone" : "is-desk"}`}>
      {body}
      {notice && (
        <div className="pf-banner" role="alert">
          <span className="t">{notice}</span>
          <button type="button" className="btn" onClick={() => setNotice(null)}>{t("profiles.dismiss")}</button>
        </div>
      )}
      {importMode === "pick" && (
        <ImportDialog
          source={source}
          taken={new Set(store.all.map((p) => p.id))}
          models={PREVIEW ? null : models ?? []}
          preview={PREVIEW}
          onClose={() => setImportMode(null)}
          onCreate={startImport}
          onRetry={loadSource}
        />
      )}
      {importMode === "run" && runner && <ImportRun runner={runner} preview={PREVIEW} onClose={closeRun} />}
      {fill && fill.phase === "review" && editing && fill.id === editing.id && (
        <FillReview items={fill.items} onDiscard={() => setFill(null)} onApply={(chosen) => applyFill(editing.id, chosen)} />
      )}
      {newMode && (
        <NewProfileFlow
          phone={phone}
          start={newMode.start}
          unnamed={unnamed}
          seed={pv.seed}
          onClose={() => setNewMode(null)}
          onRoleplay={() => {
            setNewMode(null);
            openImport();
          }}
          onCreate={(p) => {
            setNewMode(null);
            leave(() => finishCreate(p));
          }}
        />
      )}
      {deletingProfile && (
        <DeleteDialog name={deletingProfile.name} onCancel={() => setDeleting(null)} onConfirm={() => confirmDelete(deletingProfile.id)} />
      )}
      {refresh && editing && refresh.id === editing.id && (
        <DiffDialog name={editing.name} view={refresh.view} labels={!PREVIEW} onClose={closeRefresh} onAccept={() => acceptDiff(editing.id)} onRetry={() => startRefresh(editing.id)} />
      )}
      {updateAll && (
        <UpdateAllDialog
          profiles={store.all}
          formFor={formFor}
          dirty={new Set(store.all.filter((p) => dirtyOf(p.id)).map((p) => p.id))}
          preview={PREVIEW}
          onApply={applyUpdates}
          onClose={() => setUpdateAll(false)}
        />
      )}
      {unsaved && unsavedProfile && (
        <UnsavedDialog
          name={unsavedProfile.name}
          sections={changedKeys(store.saved[unsaved.id], formFor(unsaved.id))}
          onDiscard={() => resolveUnsaved("discard")}
          onStay={() => resolveUnsaved("stay")}
          onSave={() => resolveUnsaved("save")}
        />
      )}
    </div>
  );
}
