import "./presets.css";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Ask } from "@/components/Ask";
import { useT, currentLang, pluralForm } from "@/i18n/index";
import { PREVIEW } from "@/lib/api";
import { Dialog } from "@/screens/profiles/dialog";
import { Row, Segmented, type Opt } from "./controls";
import { NarrRow } from "./narr-row";
import { PrSeg } from "./pr-seg";
import { LOOK, TONE_HUE, type Tone } from "./tone";
import {
  KNOWN,
  PRESET_KINDS,
  duplicatePreset,
  exportPreset,
  failText,
  importPreset,
  isForeignPreset,
  loadCharacters,
  loadScenes,
  loadPeek,
  loadPresets,
  locName,
  removePreset,
  resetPreset,
  savePreset,
  setActive,
  setPicks,
  type Character,
  type Imported,
  type Known,
  type Peek,
  type Preset,
  type PresetKind,
  type PresetSection,
  type PresetVariable,
  type PresetsView,
} from "./presets-api";

// Settings > Presets (docs/PRESETS.md, section 10; the look is the concept board docs/concepts/presets.html, figures 1 to 4):
// a list with one row per surface (a select that switches the active preset, an Open button), and a window per preset
// (pickers left, sections in prompt order right, the Prompt peek below). The data is the presets plugin's; this file only draws it.

/** A design-preview parameter (`?screen=settings&open=presets&menu=messenger`); nothing in the real app. */
export function previewParam(name: string): string {
  return PREVIEW ? (new URLSearchParams(window.location.search).get(name) ?? "") : "";
}
const previewKind = (name: string): PresetKind | null => {
  const v = previewParam(name);
  return PRESET_KINDS.find((k) => k === v) ?? null;
};

const KIND_TONE: Record<PresetKind, Tone> = { messenger: LOOK.messenger, forum: LOOK.forum, scene: "violet" };
type T = ReturnType<typeof useT>;

// ---- the store: one list of presets shared by the tile, the list window and the preset windows ----

export interface Store {
  view: PresetsView | null;
  error: string | null;
  notice: string | null;
  /** Counts every reload: the Prompt peek asks again when it changes. */
  rev: number;
  setNotice: (s: string | null) => void;
  reload: () => Promise<void>;
  /** Runs a change and reloads; a failure becomes the notice. */
  run: <R>(fn: () => Promise<R>) => Promise<{ ok: true; value: R } | { ok: false }>;
}

export function usePresetsStore(): Store {
  const t = useT();
  const [view, setView] = useState<PresetsView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [rev, setRev] = useState(0);
  const reload = useCallback(async () => {
    try {
      setView(await loadPresets());
      setError(null);
      setRev((n) => n + 1);
    } catch (e) {
      setError(failText(e));
    }
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  const run = useCallback(
    async <R,>(fn: () => Promise<R>) => {
      try {
        const value = await fn();
        setNotice(null);
        await reload();
        return { ok: true as const, value };
      } catch (e) {
        setNotice(t("settings.presets.error", { message: failText(e) }));
        return { ok: false as const };
      }
    },
    [reload, t],
  );
  return { view, error, notice, rev, setNotice, reload, run };
}

/** The state chip of the tile: how many presets are yours, else how many surfaces use stock ones. Null until the list is read. */
export function presetsChip(t: T, view: PresetsView | null): string | null {
  if (!view) return null;
  const yours = view.presets.filter((p) => !p.stock).length;
  return yours ? t("settings.presets.chip.yours", { n: yours }) : t("settings.presets.chip.stock", { n: view.wired.length });
}

const plural = (n: number) => pluralForm(n, currentLang());

function countLine(t: T, kind: PresetKind, view: PresetsView): string {
  const list = view.presets.filter((p) => p.kind === kind);
  const own = list.filter((p) => !p.stock).length;
  const what = t(`settings.presets.n.${plural(list.length)}`, { n: list.length });
  if (own) return t("settings.presets.count.mixed", { what, stock: list.length - own, own });
  return t(list.length === 1 ? "settings.presets.count.one" : list.length === 2 ? "settings.presets.count.both" : "settings.presets.count.all", { what });
}

const fmt = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

// ---- small parts ----

const EYE = (
  <>
    <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z" />
    <circle cx="12" cy="12" r="3" />
  </>
);
const EYE_OFF = <path d="M3 3l18 18M10 5.2A9 9 0 0122 12a13 13 0 01-3 4M6 7a13 13 0 00-4 5s4 7 10 7a9 9 0 004-1" />;
const LOCK = (
  <>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 018 0v3" />
  </>
);
const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
    {children}
  </svg>
);

function Tag({ kind, children }: { kind?: "yours" | "credit" | "warn"; children: ReactNode }) {
  return <span className={`pr-tag${kind === "warn" ? " wn" : kind ? " cr" : ""}`}>{children}</span>;
}

interface MenuItem {
  id: string;
  label: string;
  tag?: "stock" | "yours";
  on?: boolean;
}

/** The list of a select, drawn in the flow under the control as the board's figure 2b does: the active item tinted, a tag per item, an optional last action after a rule. */
function Menu({ items, onPick, onClose, action, label, className = "" }: { items: MenuItem[]; onPick: (id: string) => void; onClose: () => void; action?: { label: string; run: () => void }; label: string; className?: string }) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.querySelector<HTMLElement>(".on, button")?.focus();
  }, []);
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const all = Array.from(box.current?.querySelectorAll<HTMLElement>("button") ?? []);
      const at = all.indexOf(document.activeElement as HTMLElement);
      all[(at + (e.key === "ArrowDown" ? 1 : all.length - 1)) % all.length]?.focus();
    }
  };
  return (
    <div className={`pr-menu ${className}`.trim()} role="listbox" aria-label={label} ref={box} onKeyDown={key}>
      {items.map((it) => (
        <button key={it.id} type="button" role="option" aria-selected={!!it.on} className={it.on ? "on" : ""} onClick={() => onPick(it.id)}>
          <span>{it.label}</span>
          <span className="sp" />
          {it.tag && <Tag kind={it.tag === "yours" ? "yours" : undefined}>{t(`settings.presets.tag.${it.tag}`)}</Tag>}
        </button>
      ))}
      {action && (
        <>
          <hr />
          <button type="button" onClick={action.run}>
            {action.label}
          </button>
        </>
      )}
    </div>
  );
}

/** The board's segmented picker: a radio group, the chosen one tinted in the tone of the window. */
const itemsOf = (view: PresetsView, kind: PresetKind, current: string): MenuItem[] =>
  view.presets.filter((p) => p.kind === kind).map((p) => ({ id: p.id, label: p.name, tag: p.stock ? "stock" : "yours", on: p.id === current }));

/** A file chooser behind a button: gives the text of the chosen file to `onText`. */
function useFilePick(onText: (text: string) => void) {
  const input = useRef<HTMLInputElement>(null);
  const el = (
    <input
      ref={input}
      type="file"
      accept=".json,application/json"
      hidden
      onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) onText(await f.text());
      }}
    />
  );
  return { open: () => input.current?.click(), el };
}

function download(file: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** What the notice says after a file was imported. */
function importedNotice(t: T, r: Imported): string {
  if (!r.foreign) return r.unknown.length ? t("settings.presets.imported.unknown", { list: r.unknown.join(", ") }) : t("settings.presets.imported");
  return [
    t("settings.presets.imported.foreign", { n: r.copied ?? 0 }),
    r.left ? t("settings.presets.imported.left", { n: r.left }) : "",
    r.unknown.length || r.preset.sections.some((s) => s.broken) ? t("settings.presets.imported.marked") : "",
  ].filter(Boolean).join(" ");
}

// ---- the list window (figure 2) ----

export function PresetsList({ store, onOpen }: { store: Store; onOpen: (kind: PresetKind, id: string) => void }) {
  const t = useT();
  const [menu, setMenu] = useState<PresetKind | null>(() => previewKind("menu"));
  const { view } = store;
  // a preset of another app does not say which surface it is for: from the foot button the list asks
  const [ask, setAsk] = useState<string | null>(null);
  const take = async (text: string, kind?: PresetKind) => {
    const r = await store.run(() => importPreset(text, kind));
    if (!r.ok) return;
    store.setNotice(importedNotice(t, r.value));
    // its texts are all off, so it is opened to be read, not made the one in use
    if (r.value.foreign) onOpen(r.value.preset.kind, r.value.preset.id);
  };
  const file = useFilePick(async (text) => {
    if (isForeignPreset(text)) setAsk(text);
    else await take(text);
  });
  // loading from a row's menu also makes the loaded preset the one that surface uses, when it is for that surface
  const [loadFor, setLoadFor] = useState<PresetKind | null>(null);
  const rowFile = useFilePick(async (text) => {
    if (isForeignPreset(text)) return take(text, loadFor ?? undefined);
    const r = await store.run(async () => {
      const got = await importPreset(text);
      if (loadFor && got.preset.kind === loadFor) await setActive(loadFor, got.preset.id);
      return got;
    });
    if (r.ok) store.setNotice(t("settings.presets.imported"));
  });
  if (!view) {
    return (
      <div className="pr-note" role="status">
        {store.error ? t("settings.presets.failed", { message: store.error }) : t("settings.presets.loading")}
      </div>
    );
  }
  return (
    <>
      {store.notice && (
        <div className="pr-note" role="status">
          {store.notice}
        </div>
      )}
      {PRESET_KINDS.filter((k) => view.wired.includes(k)).map((kind) => {
        const active = view.presets.find((p) => p.id === view.active[kind]);
        const surface = t(`settings.presets.surface.${kind}`);
        return (
          <div key={kind}>
            <div className="pr-row">
              <div className="l">
                <b>{surface}</b>
                <small>{countLine(t, kind, view)}</small>
              </div>
              <button
                type="button"
                className={`pr-sel${menu === kind ? " open" : ""}`}
                aria-haspopup="listbox"
                aria-expanded={menu === kind}
                aria-label={t("settings.presets.select.name", { surface })}
                onClick={() => setMenu(menu === kind ? null : kind)}
              >
                <span>{active?.name ?? ""}</span>
                <span aria-hidden="true">{menu === kind ? "▴" : "▾"}</span>
              </button>
              <button type="button" className="pr-btn go" aria-label={t("settings.presets.open.name", { surface })} disabled={!active} onClick={() => active && onOpen(kind, active.id)}>
                {t("settings.presets.open")}
              </button>
            </div>
            {menu === kind && (
              <Menu
                label={surface}
                items={itemsOf(view, kind, view.active[kind])}
                onClose={() => setMenu(null)}
                onPick={async (id) => {
                  setMenu(null);
                  await store.run(() => setActive(kind, id));
                }}
                action={{
                  label: t("settings.presets.load.menu"),
                  run: () => {
                    setMenu(null);
                    setLoadFor(kind);
                    rowFile.open();
                  },
                }}
              />
            )}
          </div>
        );
      })}
      {view.wired.includes("scene") && <NarrRow open={previewParam("narrpop") === "1"} />}
      <div className="pr-row">
        <div className="l">
          <small>{t("settings.presets.lead")}</small>
        </div>
        <button type="button" className="pr-btn" onClick={file.open}>
          {t("settings.presets.load")}
        </button>
      </div>
      {ask !== null && (
        <div className="pr-row pr-ask" role="group" aria-label={t("settings.presets.foreign.ask")}>
          <div className="l">
            <small>{t("settings.presets.foreign.ask")}</small>
          </div>
          {PRESET_KINDS.filter((k) => view.wired.includes(k)).map((k) => (
            <button
              key={k}
              type="button"
              className="pr-btn"
              onClick={() => {
                setAsk(null);
                void take(ask, k);
              }}
            >
              {t(`settings.presets.surface.${k}`)}
            </button>
          ))}
          <button type="button" className="pr-btn" onClick={() => setAsk(null)}>
            {t("settings.presets.editor.cancel")}
          </button>
        </div>
      )}
      {file.el}
      {rowFile.el}
    </>
  );
}

// ---- the Prompt peek ----

/** The assembled prompt of a preset for a character, asked again when the presets change. */
function usePeek(kind: PresetKind, presetId: string, character: string, known: Known, rev: number): { peek: Peek | null; error: string | null } {
  const [peek, setPeek] = useState<Peek | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!character) return;
    let live = true;
    loadPeek(kind, presetId, character, known).then(
      (p) => {
        if (live) {
          setPeek(p);
          setError(null);
        }
      },
      (e) => {
        if (live) {
          setPeek(null);
          setError(failText(e));
        }
      },
    );
    return () => {
      live = false;
    };
  }, [kind, presetId, character, known, rev]);
  return { peek, error };
}

/** What the peek can be shown for: characters (Messenger, Forum) or scenes (Scenes). */
function useCharacters(kind: PresetKind = "messenger"): Character[] {
  const [list, setList] = useState<Character[]>([]);
  useEffect(() => {
    let live = true;
    (kind === "scene" ? loadScenes() : loadCharacters()).then(
      (l) => live && setList(l),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [kind]);
  return list;
}

/** The chips of the peek: what each part of the prompt is, in order; the chat history sits before the closing parts, then the locked lines. */
function Flow({ p, peek, kind }: { p: Preset; peek: Peek; kind: PresetKind }) {
  const t = useT();
  const chips: { key: string; label: string; cls: string }[] = [];
  let history = false;
  const addHistory = () => {
    // a scene's log is one of its own parts, so there is no separate chat-history chip
    if (kind === "scene") return;
    if (!history) chips.push({ key: "history", label: t(kind === "forum" ? "settings.presets.peek.history.forum" : "settings.presets.peek.history"), cls: "" });
    history = true;
  };
  for (const x of peek.parts) {
    if (!x.shown) continue;
    if (x.where === "tail") addHistory();
    chips.push({ key: x.id, label: locName(p, "f:" + x.id, x.short || x.name), cls: x.data ? "" : "p" });
  }
  addHistory();
  chips.push({ key: "locked", label: t("settings.presets.peek.locked"), cls: "lk" });
  return (
    <div className="pr-flow">
      {chips.map((c) => (
        <span key={c.key} className={c.cls}>
          {c.label}
        </span>
      ))}
    </div>
  );
}

function PeekBar({ kind, p, rev }: { kind: PresetKind; p: Preset; rev: number }) {
  const t = useT();
  const characters = useCharacters(kind);
  const [character, setCharacter] = useState("");
  const [known, setKnown] = useState<Known>("stranger");
  const [menu, setMenu] = useState<"character" | "known" | null>(() => (previewParam("peekmenu") as "character" | "known") || null);
  const [text, setText] = useState(() => previewParam("peektext") === "1");
  useEffect(() => {
    if (!character && characters[0]) setCharacter(characters[0].id);
  }, [characters, character]);
  const { peek, error } = usePeek(kind, p.id, character, known, rev);
  const who = characters.find((c) => c.id === character)?.name ?? "";
  const how = t(`settings.presets.known.${known}`);
  return (
    <div className="pr-peek">
      <div className="pr-bar">
        <b>{t("settings.presets.peek")}</b>
        <button type="button" className="pr-btn" aria-haspopup="listbox" aria-expanded={menu === "character"} disabled={!characters.length} onClick={() => setMenu(menu === "character" ? null : "character")}>
          {characters.length ? t(kind === "scene" ? "settings.presets.peek.scene" : "settings.presets.peek.character", { name: who }) : t(kind === "scene" ? "settings.presets.peek.noscene" : "settings.presets.peek.none")}
        </button>
        {kind === "messenger" && (
          <button type="button" className="pr-btn" aria-haspopup="listbox" aria-expanded={menu === "known"} onClick={() => setMenu(menu === "known" ? null : "known")}>
            {t("settings.presets.peek.known", { how })}
          </button>
        )}
        <span className="sp" />
        {peek && (
          <button type="button" className="m" aria-expanded={text} title={t(text ? "settings.presets.peek.hide" : "settings.presets.peek.read")} onClick={() => setText(!text)}>
            {t(`settings.presets.peek.tokens.${kind}`, { n: fmt(peek.tokens) })}
          </button>
        )}
      </div>
      {menu === "character" && (
        <Menu
          label={t("settings.presets.peek")}
          className="in-peek"
          items={characters.map((c) => ({ id: c.id, label: c.name, on: c.id === character }))}
          onClose={() => setMenu(null)}
          onPick={(id) => {
            setCharacter(id);
            setMenu(null);
          }}
        />
      )}
      {menu === "known" && (
        <Menu
          label={t("settings.presets.peek")}
          className="in-peek"
          items={KNOWN.map((k) => ({ id: k, label: t(`settings.presets.known.${k}`), on: k === known }))}
          onClose={() => setMenu(null)}
          onPick={(id) => {
            setKnown(id as Known);
            setMenu(null);
          }}
        />
      )}
      {peek && <Flow p={p} peek={peek} kind={kind} />}
      {error && (
        <div className="pr-note" role="status">
          {t("settings.presets.peek.failed", { message: error })}
        </div>
      )}
      {peek && text && <pre className="pr-text">{peek.text}</pre>}
    </div>
  );
}

// ---- the preset window (figures 3 and 4) ----

const valueOf = (v: PresetVariable, picks: Record<string, string>) => picks[v.id] ?? v.default;

function groupsOf(vars: PresetVariable[]): { group: string; vars: PresetVariable[] }[] {
  const out: { group: string; vars: PresetVariable[] }[] = [];
  for (const v of vars) {
    const g = out.find((x) => x.group === v.group);
    if (g) g.vars.push(v);
    else out.push({ group: v.group, vars: [v] });
  }
  return out;
}

function Pickers({ p, picks, onPick }: { p: Preset; picks: Record<string, string>; onPick: (v: PresetVariable, value: string) => void }) {
  const t = useT();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const id = useId();
  if (!p.variables.length) return <div className="pr-quiet">{t("settings.presets.nopickers")}</div>;
  return (
    <>
      {groupsOf(p.variables).map((g, gi) => (
        <div key={g.group || gi}>
          <div className="pr-h">{locName(p, "g:" + g.group, g.group)}</div>
          {g.vars.map((v) => {
            const label = locName(p, "v:" + v.id, v.label);
            if (v.type === "text") {
              const cur = notes[v.id] ?? valueOf(v, picks);
              return (
                <textarea
                  key={v.id}
                  className="pr-notes"
                  aria-label={label}
                  rows={1}
                  value={cur}
                  onChange={(e) => setNotes({ ...notes, [v.id]: e.target.value })}
                  onBlur={() => cur !== valueOf(v, picks) && onPick(v, cur)}
                />
              );
            }
            const opts: Opt<string>[] =
              v.type === "toggle"
                ? [
                    { value: "off", label: t("settings.presets.tag.off") },
                    { value: "on", label: "On" },
                  ]
                : (v.choices ?? []).map((c) => ({ value: c.id, label: locName(p, `c:${v.id}.${c.id}`, c.label) }));
            return (
              <div key={v.id} className="pr-pk">
                <span className="l" id={`${id}-${v.id}`}>
                  {label}
                </span>
                <PrSeg labelledBy={`${id}-${v.id}`} options={opts} value={valueOf(v, picks)} onChange={(val) => onPick(v, val)} />
              </div>
            );
          })}
        </div>
      ))}
    </>
  );
}

function SectionRow({ p, s, editable, onToggle, onEdit }: { p: Preset; s: PresetSection; editable: boolean; onToggle: () => void; onEdit: () => void }) {
  const t = useT();
  const name = locName(p, "s:" + s.id, s.name);
  return (
    <div className={`pr-sec${s.on ? "" : " off"}`}>
      {s.locked ? (
        <Icon>{LOCK}</Icon>
      ) : (
        <button
          type="button"
          className="eye"
          aria-pressed={s.on}
          aria-label={t(s.on ? "settings.presets.eye.off" : "settings.presets.eye.on", { name })}
          title={editable ? undefined : t("settings.presets.eye.stock")}
          disabled={!editable}
          onClick={onToggle}
        >
          <Icon>{s.on ? EYE : EYE_OFF}</Icon>
        </button>
      )}
      <button type="button" className="n" aria-label={t("settings.presets.edit", { name })} style={s.locked ? { color: "var(--faint)" } : undefined} onClick={onEdit}>
        {name}
      </button>
      {s.credit && <Tag kind="credit">{s.credit}</Tag>}
      {(s.broken || s.unknown) && <Tag kind="warn">{t(s.broken ? "settings.presets.tag.broken" : "settings.presets.tag.unknown")}</Tag>}
      {!s.on && <Tag>{t("settings.presets.tag.off")}</Tag>}
      {s.on && !s.locked && <small>{s.tokens}</small>}
      {s.locked && <small>{t("settings.presets.tag.locked")}</small>}
    </div>
  );
}

export function PresetWindow({ store, kind, startId, onClose }: { store: Store; kind: PresetKind; startId: string; onClose: () => void }) {
  const t = useT();
  const view = store.view;
  const [id, setId] = useState(startId);
  const [menu, setMenu] = useState(() => previewParam("headmenu") === "1");
  const [editing, setEditing] = useState<string | null>(null);
  const [ask, setAsk] = useState(false);
  const file = useFilePick(async (text) => {
    // in a preset's window a preset of another app is copied for this surface
    const r = await store.run(() => importPreset(text, kind));
    if (r.ok) {
      store.setNotice(importedNotice(t, r.value));
      if (r.value.preset.kind === kind) setId(r.value.preset.id);
    }
  });
  const p = view?.presets.find((x) => x.id === id) ?? null;
  useEffect(() => {
    if (view && !p) onClose();
  }, [view, p, onClose]);
  if (!view || !p) return null;
  const picks = view.picks[p.id] ?? {};
  const editable = !p.stock;
  const all = Object.fromEntries(p.variables.map((v) => [v.id, valueOf(v, picks)]));
  const tone = KIND_TONE[kind];

  const dup = async () => {
    const r = await store.run(() => duplicatePreset(p.id));
    if (r.ok) setId(r.value.id);
    return r.ok ? r.value : null;
  };
  const toggle = (s: PresetSection) => void store.run(() => savePreset({ ...p, sections: p.sections.map((x) => (x.id === s.id ? { ...x, on: !x.on } : x)) }));
  const exportIt = async () => {
    const r = await store.run(() => exportPreset(p.id));
    if (r.ok) download(r.value.file, JSON.stringify(r.value.preset, null, 2));
  };

  const head = (
    <div className="pr-head">
      <span>{t("settings.presets.window")}</span>
      <button
        type="button"
        className={`pr-sel${menu ? " open" : ""}`}
        style={{ minWidth: 200 }}
        aria-haspopup="listbox"
        aria-expanded={menu}
        aria-label={t("settings.presets.select.name", { surface: t(`settings.presets.surface.${kind}`) })}
        onClick={() => setMenu(!menu)}
      >
        <span>{p.name}</span>
        <span aria-hidden="true">{menu ? "▴" : "▾"}</span>
      </button>
      <Tag kind={p.stock ? undefined : "yours"}>{t(p.stock ? "settings.presets.tag.stock" : "settings.presets.tag.yours")}</Tag>
      <span className="sp" />
      <button type="button" className="pr-btn" onClick={() => void dup()}>
        {t("settings.presets.duplicate")}
      </button>
      <button type="button" className="pr-btn" onClick={file.open}>
        {t("settings.presets.import")}
      </button>
      <button type="button" className="pr-btn" onClick={() => void exportIt()}>
        {t("settings.presets.export")}
      </button>
    </div>
  );

  return (
    <Dialog title={head} width={1040} hue={TONE_HUE[tone]} memo="Preset" onClose={onClose}>
      <div className="s-settings sd pr-window" data-kind={kind}>
        <div className="pr" data-tone={tone}>
          {menu && (
            <Menu
              label={t("settings.presets.window")}
              className="in-head"
              items={itemsOf(view, kind, p.id)}
              onClose={() => setMenu(false)}
              onPick={(pid) => {
                setId(pid);
                setMenu(false);
                setAsk(false);
              }}
            />
          )}
          {store.notice && (
            <div className="pr-note" role="status">
              {store.notice}
            </div>
          )}
          <div className="pr-cols">
            <div className="pr-col">
              <Pickers p={p} picks={picks} onPick={(v, value) => void store.run(() => setPicks(p.id, { ...all, [v.id]: value }))} />
              <div className="pr-foot">
                <button type="button" className="pr-btn" title={t("settings.presets.reset.hint")} onClick={() => void store.run(() => resetPreset(p.id))}>
                  {t("settings.presets.reset")}
                </button>
                {editable && !ask && (
                  <button type="button" data-ask="" className="pr-btn" onClick={() => setAsk(true)}>
                    {t("settings.presets.delete")}
                  </button>
                )}
                {editable && ask && <Ask text={t("settings.presets.delete.ask")} yes={t("settings.presets.delete")} onYes={() => void store.run(() => removePreset(p.id))} onNo={() => setAsk(false)} />}
              </div>
            </div>
            <div className="pr-col">
              <div className="pr-h">{t("settings.presets.sections")}</div>
              {p.sections
                .filter((s) => !s.data)
                .map((s) => (
                  <SectionRow key={s.id} p={p} s={s} editable={editable} onToggle={() => toggle(s)} onEdit={() => setEditing(s.id)} />
                ))}
              <div className="pr-sec">
                <Icon>{LOCK}</Icon>
                <span className="n" style={{ color: "var(--faint)" }}>
                  {t(`settings.presets.fixed.${kind}`)}
                </span>
                <small>{t("settings.presets.tag.locked")}</small>
              </div>
            </div>
          </div>
          <PeekBar kind={kind} p={p} rev={store.rev} />
        </div>
      </div>
      {file.el}
      {editing && <SectionEditor store={store} p={p} section={p.sections.find((s) => s.id === editing)!} onClose={() => setEditing(null)} onDuplicate={dup} />}
    </Dialog>
  );
}

/** The text of one section, in a window of its own: editable in a preset of yours, read only in a stock one (which offers a copy first). */
function SectionEditor({ store, p, section, onClose, onDuplicate }: { store: Store; p: Preset; section: PresetSection; onClose: () => void; onDuplicate: () => Promise<Preset | null> }) {
  const t = useT();
  const [target, setTarget] = useState(p);
  const cur = target.sections.find((s) => s.id === section.id) ?? section;
  const [name, setName] = useState(cur.name);
  const [when, setWhen] = useState(cur.when);
  const [text, setText] = useState(cur.text);
  const readOnly = target.stock || cur.data === true;
  const save = async () => {
    const r = await store.run(() => savePreset({ ...target, sections: target.sections.map((s) => (s.id === cur.id ? { ...s, name: name.trim() || s.name, when: when.trim(), text } : s)) }));
    if (r.ok) onClose();
  };
  return (
    <Dialog title={`${t("settings.presets.editor")}: ${locName(p, "s:" + section.id, section.name)}`} width={680} hue={TONE_HUE[KIND_TONE[p.kind]]} onClose={onClose}>
      <div className="s-settings sd pr-window" data-kind={p.kind}>
        <div className="pr pr-editor" data-tone={KIND_TONE[p.kind]}>
          {store.notice && (
            <div className="pr-note" role="status">
              {store.notice}
            </div>
          )}
          {readOnly && target.stock && <div className="pr-note">{t("settings.presets.editor.stock")}</div>}
          {cur.unknown && <div className="pr-note">{t("settings.presets.editor.unknown", { list: cur.unknown.map((x) => `{{${x}}}`).join(", ") })}</div>}
          {cur.broken && <div className="pr-note">{t("settings.presets.editor.broken")}</div>}
          <label className="pr-field">
            <span className="pr-h">{t("settings.presets.editor.name")}</span>
            <input className="pr-input" value={name} readOnly={readOnly} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="pr-field">
            <span className="pr-h">{t("settings.presets.editor.when")}</span>
            <input className="pr-input" value={when} readOnly={readOnly} onChange={(e) => setWhen(e.target.value)} />
          </label>
          <label className="pr-field">
            <span className="pr-h">{t("settings.presets.editor.text")}</span>
            <textarea className="pr-notes pr-big" rows={12} value={text} readOnly={readOnly} onChange={(e) => setText(e.target.value)} />
          </label>
          <div className="pr-quiet">{t("settings.presets.editor.macros")}</div>
          <div className="pr-actions">
            <small>{t("settings.presets.editor.tokens", { n: Math.ceil(text.length / 4) })}</small>
            <span className="sp" />
            {target.stock && !cur.data && (
              <button
                type="button"
                className="pr-btn go"
                onClick={async () => {
                  const copy = await onDuplicate();
                  if (copy) setTarget(copy);
                }}
              >
                {t("settings.presets.editor.dup")}
              </button>
            )}
            {!readOnly && (
              <button type="button" className="pr-btn go" onClick={() => void save()}>
                {t("settings.presets.editor.save")}
              </button>
            )}
            <button type="button" className="pr-btn" onClick={onClose}>
              {t(readOnly ? "settings.presets.editor.close" : "settings.presets.editor.cancel")}
            </button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}

// ---- the block: the list window's content, and the preset window above it ----

export function PresetsBlock({ store }: { store: Store }) {
  const [win, setWin] = useState<{ kind: PresetKind; id: string } | null>(() => {
    const kind = previewKind("preset");
    return kind ? { kind, id: "" } : null;
  });
  const startId = win ? win.id || store.view?.active[win.kind] || "" : "";
  return (
    <div className="pr" data-tone={LOOK.presets}>
      <PresetsList store={store} onOpen={(kind, id) => setWin({ kind, id })} />
      {win && store.view && <PresetWindow store={store} kind={win.kind} startId={startId} onClose={() => setWin(null)} />}
    </div>
  );
}

// ---- the phone: a group with the pickers of each surface's preset and a read-only peek ----

export function PresetsPhone({ store }: { store: Store }) {
  const t = useT();
  const { view } = store;
  const characters = useCharacters();
  if (!view) return <div className="k hint">{store.error ? t("settings.presets.failed", { message: store.error }) : t("settings.presets.loading")}</div>;
  return (
    <div className="pr-phone">
      {store.notice && (
        <div className="pr-note" role="status">
          {store.notice}
        </div>
      )}
      {PRESET_KINDS.filter((k) => view.wired.includes(k)).map((kind) => {
        const p = view.presets.find((x) => x.id === view.active[kind]);
        return p ? <PhoneSurface key={kind} store={store} kind={kind} p={p} character={characters[0]?.id ?? ""} /> : null;
      })}
      {view.wired.includes("scene") && <NarrRow open={previewParam("narrpop") === "1"} />}
      <div className="k hint">{t("settings.presets.phone.note")}</div>
    </div>
  );
}

function PhoneSurface({ store, kind, p, character }: { store: Store; kind: PresetKind; p: Preset; character: string }) {
  const t = useT();
  const view = store.view!;
  const picks = view.picks[p.id] ?? {};
  const surface = t(`settings.presets.surface.${kind}`);
  const all = Object.fromEntries(p.variables.map((v) => [v.id, valueOf(v, picks)]));
  const { peek } = usePeek(kind, p.id, character, "stranger", store.rev);
  const options: Opt<string>[] = view.presets.filter((x) => x.kind === kind).map((x) => ({ value: x.id, label: x.name }));
  return (
    <div className="pr-surface" data-tone={KIND_TONE[kind]}>
      <Row title={t("settings.presets.phone.surface", { surface })}>
        {(lid) => (
          <div className="sel">
            <select aria-labelledby={lid} value={p.id} onChange={(e) => void store.run(() => setActive(kind, e.target.value))}>
              {options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <span aria-hidden="true">▾</span>
          </div>
        )}
      </Row>
      {p.variables
        .filter((v) => v.type === "choice")
        .map((v) => (
          <Row key={v.id} className="stack" title={locName(p, "v:" + v.id, v.label)}>
            {(lid) => (
              <Segmented
                labelledBy={lid}
                options={(v.choices ?? []).map((c) => ({ value: c.id, label: locName(p, `c:${v.id}.${c.id}`, c.label) }))}
                value={valueOf(v, picks)}
                onChange={(val) => void store.run(() => setPicks(p.id, { ...all, [v.id]: val }))}
              />
            )}
          </Row>
        ))}
      {peek && (
        <div className="pr-peek in-phone">
          <div className="pr-bar">
            <b>{t("settings.presets.peek")}</b>
            <span className="sp" />
            <span className="m">{t(`settings.presets.peek.tokens.${kind}`, { n: fmt(peek.tokens) })}</span>
          </div>
          <Flow p={p} peek={peek} kind={kind} />
        </div>
      )}
    </div>
  );
}
