// The profile list: search, source filter, rows, and the empty state with
// "Clear search". Desktop puts it in a 320 px column; the phone is its own
// screen (header, search under it, filter pills, the list, a New button).
import { useState, type CSSProperties, type ReactNode } from "react";
import { useT } from "@/i18n/index";
import { Avatar } from "@/components/Avatar";
import { Flower } from "@/components/Flower";
import { useChrome } from "@/shell/nav";
import { WinActions, useInWindow } from "@/shell/in-window";
import { SOURCE_KEY, type MockProfile } from "@/mock/profiles";
import { FILTERS, countBySource, filterProfiles, splitMatch, type SourceFilter } from "./search";
import { ViewSwitch, type ProfilesView } from "./MapScreen";
import { SourceIcon } from "./source-icon";
import { statusNow } from "./status-now";
import { Seg, hueStyle } from "./ui";

export interface ListProps {
  /** All profiles (the total in "Found N of M" and the title). */
  profiles: MockProfile[];
  query: string;
  onQuery: (q: string) => void;
  source: SourceFilter;
  onSource: (s: SourceFilter) => void;
  selectedId: string;
  /** Desktop: select the profile for the editor beside it. Phone: open its editor. */
  onPick: (id: string) => void;
  /** The Import button (desktop header, phone header icon). */
  onImport?: () => void;
  /** "New profile": the desktop button and the phone button. */
  onNew?: () => void;
  /** "Update all from Roleplay": only given when some profile came from a card. */
  onUpdateAll?: () => void;
  /** The "List | Map" switch (#366): pressing "Map" shows the relationship map instead of the list. */
  onView?: (v: ProfilesView) => void;
}

const FILTER_KEY: Record<SourceFilter, string> = {
  all: "profiles.filter.all",
  roleplay: "profiles.filter.roleplay",
  own: "profiles.filter.own",
};

const RefreshIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const SearchIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
    <path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const ClearIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const ImportIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 4v11M7 10l5 5 5-5M5 20h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** The name with the matched part in the accent colour. */
function Name({ name, query }: { name: string; query: string }) {
  const { before, hit, after } = splitMatch(name, query);
  return (
    <span className="nm">
      {before}
      {hit && <b className="hit">{hit}</b>}
      {after}
    </span>
  );
}

/** Shared model: what is shown, the counts, whether to show "Found N of M". */
function useListModel(props: ListProps) {
  const t = useT();
  const shown = filterProfiles(props.profiles, props.query, props.source);
  const counts = countBySource(props.profiles);
  const filtering = props.query.trim() !== "" || props.source !== "all";
  const found = filtering ? (
    <div className="cnt">{t("profiles.found", { n: shown.length, m: props.profiles.length })}</div>
  ) : null;
  return { t, shown, counts, found };
}

function Rows({ items, query, selectedId, onPick, phone, onClear }: { items: MockProfile[]; query: string; selectedId: string; onPick: (id: string) => void; phone: boolean; onClear: () => void }) {
  const t = useT();
  if (items.length === 0) {
    return (
      <div className="empty">
        <p>{t("profiles.empty.title", { q: query.trim() })}</p>
        <button type="button" className="btn" onClick={onClear}>{t("profiles.empty.clear")}</button>
      </div>
    );
  }
  return (
    <div className="rows">
      {items.map((p) => (
        <button
          key={p.id}
          type="button"
          className={`crow${phone ? " crow-p" : ""}${!phone && p.id === selectedId ? " sel" : ""}`}
          aria-current={!phone && p.id === selectedId ? "true" : undefined}
          onClick={() => onPick(p.id)}
        >
          <Avatar name={p.name} hue={p.hue} size={phone ? 40 : 36} picture={p.picture} />
          <span className="t">
            <Name name={p.name} query={query} />
            <span className="s">
              <SourceIcon source={p.source} size={13} />
              {t(SOURCE_KEY[p.source])}
            </span>
            {p.tags.length > 0 && (
              <span className="tagrow">
                {p.tags.slice(0, 3).map((x) => (
                  <span key={x} className="chip hued tagchip" style={hueStyle(x)}>{x}</span>
                ))}
                {p.tags.length > 3 && <span className="tagmore">+{p.tags.length - 3}</span>}
              </span>
            )}
          </span>
        </button>
      ))}
    </div>
  );
}

function SearchBox({ value, onChange, phone, children }: { value: string; onChange: (v: string) => void; phone: boolean; children?: ReactNode }) {
  const t = useT();
  return (
    <div className={phone ? "srch-p" : "srch"}>
      <SearchIcon />
      <input
        type="search"
        aria-label={t("profiles.search.label")}
        placeholder={t("profiles.search.placeholder")}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {children}
    </div>
  );
}

/** How the roster is laid out: a grid of cards or one row per profile (kept in this browser). */
type Density = "cards" | "rows";
const DENSITY_KEY = "social:profiles-density";
const readDensity = (): Density => {
  try {
    return localStorage.getItem(DENSITY_KEY) === "rows" ? "rows" : "cards";
  } catch {
    return "cards";
  }
};

/** At most three tags and a "+N". */
function Tags({ tags }: { tags: string[] }) {
  if (tags.length === 0) return null;
  return (
    <span className="tagrow">
      {tags.slice(0, 3).map((x) => (
        <span key={x} className="chip hued tagchip" style={hueStyle(x)}>{x}</span>
      ))}
      {tags.length > 3 && <span className="tagmore">+{tags.length - 3}</span>}
    </span>
  );
}

/** The status by the weekly schedule, now: the flower and its word. Nothing when the profile has no usable schedule. */
function StatusNow({ p }: { p: MockProfile }) {
  const t = useT();
  const st = statusNow(p.schedule);
  if (!st) return null;
  const word = t(("profiles.status." + st) as never);
  return (
    <span className={`ro-st st-${st}`} title={t("profiles.roster.statusTip", { status: word })}>
      <Flower status={st} size={16} />
      {word}
    </span>
  );
}

/** The source as a small icon with its name for a screen reader; the filter above says it in words. */
function Source({ p }: { p: MockProfile }) {
  const t = useT();
  const label = t(SOURCE_KEY[p.source]);
  return (
    <span className="ro-src" role="img" aria-label={label} title={label}>
      <SourceIcon source={p.source} size={14} />
    </span>
  );
}

/**
 * Desktop: the roster. It fills the window with the characters as cards (or rows), so the list is the page and not a narrow column beside an
 * empty pane. A card opens the editor in the same window. The buttons for a new profile, an import and the update sit in the window's title bar.
 */
export function ProfileRoster(props: ListProps) {
  const { t, shown, counts, found } = useListModel(props);
  const inWin = useInWindow();
  const [density, setDensity] = useState<Density>(readDensity);
  const chooseDensity = (d: Density) => {
    setDensity(d);
    try {
      localStorage.setItem(DENSITY_KEY, d);
    } catch {
      // not remembered
    }
  };
  const clear = () => props.onQuery("");
  const filtering = props.query.trim() !== "" || props.source !== "all";
  const actions = (
    <>
      {props.onUpdateAll && (
        <button type="button" className="btn" onClick={props.onUpdateAll}><RefreshIcon />{t("profiles.updateAll")}</button>
      )}
      {props.onImport && <button type="button" className="btn" onClick={props.onImport}>{t("profiles.import")}</button>}
      <button type="button" className="btn cta" onClick={props.onNew}>{t("profiles.new")}</button>
    </>
  );
  return (
    <section className="roster" aria-label={t("profiles.title")}>
      <header className="ro-bar">
        <SearchBox value={props.query} onChange={props.onQuery} phone={false} />
        <div className="seg ro-filter" role="radiogroup" aria-label={t("profiles.filter.label")}>
          {FILTERS.map((f) => (
            <button key={f} type="button" role="radio" aria-checked={props.source === f} className={props.source === f ? "on" : ""} onClick={() => props.onSource(f)}>
              {f !== "all" && <SourceIcon source={f} size={14} />}
              <span>{t(FILTER_KEY[f])}</span>
              <span className="fn">{counts[f]}</span>
            </button>
          ))}
        </div>
        <Seg
          label={t("profiles.roster.layout")}
          options={[
            { value: "cards" as const, label: t("profiles.roster.cards") },
            { value: "rows" as const, label: t("profiles.roster.rows") },
          ]}
          value={density}
          onChange={chooseDensity}
        />
        {props.onView && <div className="ro-view"><ViewSwitch value="list" onChange={props.onView} /></div>}
        {/* outside a window (a phone-sized preview of the desktop layout) the buttons stay in the bar */}
        {!inWin && <div className="ro-acts">{actions}</div>}
      </header>
      {inWin && <WinActions scope="s-profiles">{actions}</WinActions>}
      {found}
      <div className="ro-scroll">
        {shown.length === 0 ? (
          <div className="empty">
            <p>{t("profiles.empty.title", { q: props.query.trim() })}</p>
            <button type="button" className="btn" onClick={clear}>{t("profiles.empty.clear")}</button>
          </div>
        ) : density === "cards" ? (
          <div className="ro-grid">
            {shown.map((p) => (
              <button key={p.id} type="button" className="ro-card" style={{ "--h": p.hue } as CSSProperties} onClick={() => props.onPick(p.id)}>
                <Avatar name={p.name} hue={p.hue} size={64} radius={12} picture={p.picture} />
                <span className="ro-t">
                  <span className="ro-nm"><Name name={p.name} query={props.query} /><Source p={p} /></span>
                  <StatusNow p={p} />
                  {p.about && <span className="ro-about">{p.about}</span>}
                  <Tags tags={p.tags} />
                </span>
              </button>
            ))}
            {!filtering && props.onNew && (
              <button type="button" className="ro-card ro-new" onClick={props.onNew}>
                <span aria-hidden="true" className="ro-plus">+</span>
                {t("profiles.new")}
              </button>
            )}
          </div>
        ) : (
          <div className="ro-rows">
            {shown.map((p) => (
              <button key={p.id} type="button" className="ro-row" onClick={() => props.onPick(p.id)}>
                <Avatar name={p.name} hue={p.hue} size={40} radius={8} picture={p.picture} />
                <span className="ro-nm"><Name name={p.name} query={props.query} /><Source p={p} /></span>
                <StatusNow p={p} />
                <span className="ro-about">{p.about}</span>
                <Tags tags={p.tags} />
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/** Phone: the whole screen. The shell's top bar is hidden; this header replaces it. */
export function ProfileListPhone(props: ListProps) {
  useChrome({ bar: false });
  const { t, shown, found } = useListModel(props);
  const clear = () => props.onQuery("");
  return (
    <div className="pl-phone">
      <header className="hd-list">
        <h1 className="title">{t("profiles.title")}</h1>
        {props.onUpdateAll && (
          <button type="button" className="hbtn" aria-label={t("profiles.updateAll")} title={t("profiles.updateAll")} onClick={props.onUpdateAll}>
            <RefreshIcon />
          </button>
        )}
        {props.onImport && (
          <button type="button" className="hbtn" aria-label={t("profiles.import")} onClick={props.onImport}>
            <ImportIcon />
          </button>
        )}
      </header>
      {props.onView && (
        <div className="pm-phone-switch">
          <ViewSwitch value="list" onChange={props.onView} />
        </div>
      )}
      <SearchBox value={props.query} onChange={props.onQuery} phone>
        {props.query !== "" && (
          <button type="button" className="hbtn x" aria-label={t("profiles.search.clear")} onClick={clear}>
            <ClearIcon />
          </button>
        )}
      </SearchBox>
      <div className="pills" role="radiogroup" aria-label={t("profiles.filter.label")}>
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            role="radio"
            aria-checked={props.source === f}
            className={`pill${props.source === f ? " on" : ""}`}
            onClick={() => props.onSource(f)}
          >
            {f !== "all" && <SourceIcon source={f} size={14} />}
            {t(FILTER_KEY[f])}
          </button>
        ))}
      </div>
      {found}
      <Rows items={shown} query={props.query} selectedId={props.selectedId} onPick={props.onPick} phone onClear={clear} />
      <button type="button" className="fab" onClick={props.onNew}>{t("profiles.fab")}</button>
    </div>
  );
}
