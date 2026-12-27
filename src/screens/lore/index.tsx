// Lore (local work, branch `city`; design in docs/CITY-UI-DECISIONS.md, "Lorebooks"). The world book and a book per character: short entries that
// scenes and the Messenger read as background. Three tabs (World, Character, Suggestions), a list with a search and a kind filter, an entry dialog;
// the third tab holds what a model proposed at the end of a scene or when a chat folded, until the user accepts, edits or rejects it. On a desktop it is a window
// (rail > More); on a phone a page reached from More.
//
// Preview parameters (`?screen=lore&...`): state=empty, tab=character|suggestions, new=1 (the dialog is open on a new entry), edit=lo-2, review=s-1.
import "../profiles/profiles.css";
import "./lore.css";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Ask } from "@/components/Ask";
import { Avatar } from "@/components/Avatar";
import { useLangPref, useT } from "@/i18n/index";
import { PREVIEW } from "@/lib/api";
import { useIsPhone } from "@/lib/use-phone";
import { WinActions, useInWindow } from "@/shell/in-window";
import { useNav } from "@/shell/nav";
import { LORE_OF_EVENT, takeLoreOf } from "./focus";
import { Seg } from "../profiles/ui";
import { KINDS, acceptSuggestion, eventState, loadCharacters, loadInbox, loadLore, rejectSuggestion, removeEntry, saveEntry, saveLanguages, type Character, type Kind, type LoreEntry, type LoreView, type Suggestion } from "./api";
import { EntryDialog } from "./entry-dialog";
import { RulesDialog } from "./rules-dialog";
import { useSpots } from "./use-spots";

const param = (k: string): string => {
  if (!PREVIEW) return "";
  try {
    return new URLSearchParams(location.search).get(k) ?? "";
  } catch {
    return "";
  }
};

const BackIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

type Tab = "world" | "character" | "suggestions";

export function Lore() {
  const t = useT();
  const phone = useIsPhone();
  const inWin = useInWindow();
  const { go } = useNav();
  const { lang } = useLangPref();
  const spots = useSpots();
  // a profile's Book of life may have asked for one character's book (#747)
  const [focus] = useState(takeLoreOf);
  const [tab, setTab] = useState<Tab>(focus || param("tab") === "character" ? "character" : param("tab") === "suggestions" ? "suggestions" : "world");
  const [data, setData] = useState<LoreView | null>(null);
  const [chars, setChars] = useState<Character[]>([]);
  const [who, setWho] = useState("");
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<"" | Kind>("");
  const [error, setError] = useState("");
  const [edit, setEdit] = useState<LoreEntry | "new" | null>(null);
  const [inbox, setInbox] = useState<Suggestion[]>([]);
  const [review, setReview] = useState<Suggestion | null>(null);
  const [busy, setBusy] = useState(false);
  const [rules, setRules] = useState(false);
  const [opened, setOpened] = useState<Set<string>>(new Set());
  const [asking, setAsking] = useState("");
  // the lines "what happened" the user is editing before accepting them
  const [lines, setLines] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setError("");
    try {
      // an older engine has no inbox: the tab is then just empty
      const [view, people, waiting] = await Promise.all([loadLore(), loadCharacters(), loadInbox().catch(() => [] as Suggestion[])]);
      setData(view);
      setChars(people);
      setInbox(waiting);
      setWho((w) => (focus && people.some((p) => p.id === focus) && !w ? focus : people.some((p) => p.id === w) ? w : (people[0]?.id ?? "")));
      // the languages besides English are not chosen yet: the page's own language is the first guess, saved once (English needs nothing)
      if (view.settings.languages === null && !PREVIEW) void saveLanguages(lang === "uk" ? ["uk"] : []).catch(() => undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [lang, focus]);
  useEffect(() => {
    void load();
  }, [load]);
  // the window is already open and a profile asks for its character's book
  useEffect(() => {
    const on = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      takeLoreOf();
      if (typeof id !== "string" || !id) return;
      setTab("character");
      setWho(id);
    };
    window.addEventListener(LORE_OF_EVENT, on);
    return () => window.removeEventListener(LORE_OF_EVENT, on);
  }, []);
  // the design preview can open the dialog by itself
  useEffect(() => {
    if (!data) return;
    if (param("new") === "1") setEdit("new");
    const id = param("edit");
    if (id) setEdit(data.entries.find((e) => e.id === id) ?? null);
    const rv = param("review");
    if (rv) setReview(inbox.find((x) => x.id === rv) ?? null);
  }, [data !== null]);

  /** Accept or reject one suggestion as it stands; a failure is said above the list. */
  const decide = async (s: Suggestion, how: "accept" | "reject") => {
    setBusy(true);
    setError("");
    try {
      if (how === "accept") await acceptSuggestion(s.id, s.after && lines[s.id] !== undefined ? { text: lines[s.id] } : undefined);
      else await rejectSuggestion(s.id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const book = tab === "world" ? "world" : who;
  const all = data?.entries ?? [];
  const worldCount = all.filter((e) => e.book === "world").length;
  const charCount = all.filter((e) => e.book !== "world").length;
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return all.filter((e) => e.book === book && (!kind || e.kind === kind) && (!needle || (e.title + " " + e.text + " " + e.keys.join(" ")).toLowerCase().includes(needle)));
  }, [all, book, kind, q]);
  // what a world runner logged: read only, shown under the world book's list
  const logged = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (data?.logged ?? []).filter((e) => !needle || (e.title + " " + e.text).toLowerCase().includes(needle));
  }, [data, q]);
  const inBook = all.filter((e) => e.book === book).length;
  const kindCounts = useMemo(() => {
    const n: Partial<Record<Kind, number>> = {};
    for (const e of all) if (e.book === book) n[e.kind] = (n[e.kind] ?? 0) + 1;
    return n;
  }, [all, book]);
  /** One quick change on a card (switch off, pin, delete): runs it, then reloads the list. */
  const quick = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const whoName = chars.find((c) => c.id === who)?.name ?? "";
  const canWrite = tab === "world" || (tab === "character" && !!who);
  const nameOfBook = (id: string) => (id === "world" ? "" : (chars.find((c) => c.id === id)?.name ?? id));

  const newButton = (
    <button type="button" className="btn cta" disabled={!canWrite} onClick={() => setEdit("new")}>
      {t("lore.new")}
    </button>
  );

  const header = phone ? (
    <header className="hd">
      <button type="button" className="hbtn" aria-label={t("lore.back")} onClick={() => go("more")}>
        <BackIcon />
      </button>
      <h1 className="hd-title lo-title">{t("lore.title")}</h1>
    </header>
  ) : (
    <div className="lo-head">
      {!inWin && <h1 className="lo-h">{t("lore.title")}</h1>}
      <p className="k">{t("lore.intro")}</p>
    </div>
  );

  return (
    <div className={`s-profiles s-lore ${phone ? "is-phone" : "is-desk"}`}>
      {header}
      <div className="lo-scroll">
        <div className="lo-page">
          {phone && <p className="k">{t("lore.intro")}</p>}
          {data && !data.settings.on && <p className="lo-off" role="status">{t("lore.off")}</p>}
          <div className="lo-bar">
            <Seg
              label={t("lore.title")}
              options={[
                { value: "world" as Tab, label: t("lore.tab.world.n", { n: worldCount }) },
                { value: "character" as Tab, label: t("lore.tab.character.n", { n: charCount }) },
                { value: "suggestions" as Tab, label: t("lore.tab.inbox.n", { n: inbox.length }) },
              ]}
              value={tab}
              onChange={(v) => setTab(v)}
            />
            {tab !== "suggestions" && (inWin ? <WinActions scope="s-profiles s-lore">{newButton}</WinActions> : newButton)}
          </div>
          <p className="k">{t(tab === "world" ? "lore.book.world" : tab === "character" ? "lore.book.character" : "lore.inbox.intro")}</p>
          {tab === "suggestions" && data && !data.settings.suggest && <p className="lo-off" role="status">{t("lore.inbox.off")}</p>}

          {tab === "suggestions" && data && (
            inbox.length === 0 ? (
              <div className="lo-empty">
                <h2>{t("lore.inbox.empty")}</h2>
                <p className="k">{t("lore.inbox.empty.text")}</p>
              </div>
            ) : (
              <ul className="lo-list">
                {inbox.map((s) => (
                  <li key={s.id} className="lo-sug">
                    <span className="lo-top">
                      <span className="lo-kind" data-kind={s.kind}>{t(`lore.kind.${s.kind}`)}</span>
                      <b className="lo-name">{s.title}</b>
                    </span>
                    {s.after ? (
                      <input className="inp" maxLength={200} aria-label={t("lore.inbox.after.line")} value={lines[s.id] ?? s.text} onChange={(e) => setLines((m) => ({ ...m, [s.id]: e.target.value }))} />
                    ) : (
                      <span className="lo-text lo-full">{s.text}</span>
                    )}
                    <span className="lo-tags">
                      <span className="chip on">{s.book === "world" ? t("lore.inbox.for.world") : t("lore.inbox.for", { name: nameOfBook(s.book) })}</span>
                      <span className="chip">{t(s.source === "scenes" ? "lore.inbox.from.scene" : s.source === "lore" ? "lore.inbox.from.lore" : "lore.inbox.from.chat")}</span>
                      {s.after ? <span className="chip">{t("lore.inbox.after", { title: s.replacesTitle || s.replaces })}</span> : s.replaces && <span className="chip">{t("lore.inbox.replaces", { title: s.replacesTitle || s.replaces })}</span>}
                      {s.keys.length > 0 && <span className="chip">{t("lore.row.keys", { n: s.keys.length })}</span>}
                    </span>
                    <span className="lo-btns">
                      <button type="button" className="btn cta" disabled={busy} onClick={() => void decide(s, "accept")}>{t("lore.inbox.accept")}</button>
                      {!s.after && <button type="button" className="btn" disabled={busy} onClick={() => setReview(s)}>{t("lore.inbox.edit")}</button>}
                      <button type="button" className="btn" disabled={busy} onClick={() => void decide(s, "reject")}>{t("lore.inbox.reject")}</button>
                    </span>
                  </li>
                ))}
              </ul>
            )
          )}

          {tab === "character" && (
            chars.length === 0 && data ? (
              <p className="lo-note">{t("lore.who.none")}</p>
            ) : (
              <div className="lo-who">
                <label className="lb" htmlFor="lo-who">{t("lore.who")}</label>
                <div className="lo-who-row">
                  {chars.find((c) => c.id === who) && <Avatar name={whoName} hue={chars.find((c) => c.id === who)?.hue ?? 200} size={32} picture={chars.find((c) => c.id === who)?.picture || undefined} />}
                  <select id="lo-who" className="inp" value={who} onChange={(e) => setWho(e.target.value)}>
                    {chars.length === 0 && <option value="">{t("lore.who.pick")}</option>}
                    {chars.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            )
          )}

          {error && (
            <div className="lo-note" role="alert">
              <span>{t("lore.error", { message: error })}</span>
              <button type="button" className="btn" onClick={() => void load()}>{t("lore.retry")}</button>
            </div>
          )}
          {!data && !error && <p className="k">{t("lore.loading")}</p>}

          {data && canWrite && (
            <>
              <div className="lo-tools">
                <input className="inp" type="search" aria-label={t("lore.search")} placeholder={t("lore.search.ph")} value={q} onChange={(e) => setQ(e.target.value)} />
                {tab === "world" && <button type="button" className="btn" onClick={() => setRules(true)}>{t("lore.rules.open")}</button>}
              </div>
              <div className="lo-pills" role="group" aria-label={t("lore.kind")}>
                <button type="button" className={`lo-pill${kind === "" ? " on" : ""}`} aria-pressed={kind === ""} onClick={() => setKind("")}>
                  {t("lore.kind.all")} <b>{inBook}</b>
                </button>
                {KINDS.map((k) => (
                  <button key={k} type="button" className={`lo-pill${kind === k ? " on" : ""}${kindCounts[k] ? "" : " is-zero"}`} data-kind={k} aria-pressed={kind === k} onClick={() => setKind(kind === k ? "" : k)}>
                    {t(`lore.kind.${k}`)} <b>{kindCounts[k] ?? 0}</b>
                  </button>
                ))}
              </div>
              <p className="k">{t("lore.count", { n: all.length, max: data.max })}</p>

              {inBook === 0 ? (
                <div className="lo-empty">
                  <h2>{t(tab === "world" ? "lore.empty.world" : "lore.empty.character")}</h2>
                  <p className="k">{t(tab === "world" ? "lore.empty.world.text" : "lore.empty.character.text")}</p>
                </div>
              ) : shown.length === 0 ? (
                <p className="lo-note">{t("lore.empty.search")}</p>
              ) : (
                <ul className="lo-list">
                  {shown.map((e) => {
                    const st = eventState(e, Date.now());
                    const long = e.text.length > 200;
                    const open = opened.has(e.id);
                    return (
                      <li key={e.id} className={`lo-card${e.on ? "" : " is-off"}`} data-kind={e.kind}>
                        <span className="lo-top">
                          <b className="lo-name">{e.title}</b>
                          <span className="lo-kind" data-kind={e.kind}>{t(`lore.kind.${e.kind}`)}</span>
                          {e.always && <span className="chip on">{t("lore.row.always")}</span>}
                          {st && <span className={`chip${st === "active" ? " on" : ""}`}>{t(`lore.event.state.${st}`)}</span>}
                          {!e.on && <span className="chip">{t("lore.row.off")}</span>}
                          {e.book === "world" && e.private && <span className="chip">{t("lore.row.private")}</span>}
                        </span>
                        {e.keys.length > 0 && (
                          <span className="lo-keys">
                            <span className="k">{t("lore.card.keys")}</span>
                            {e.keys.map((k) => (
                              <span key={k} className="chip lo-key">{k}</span>
                            ))}
                          </span>
                        )}
                        <span className={`lo-text lo-body${open ? " lo-full" : ""}`}>{e.text}</span>
                        {long && (
                          <button type="button" className="lo-more" aria-expanded={open} onClick={() => setOpened((o) => { const n = new Set(o); if (n.has(e.id)) n.delete(e.id); else n.add(e.id); return n; })}>
                            {t(open ? "lore.card.less" : "lore.card.more")}
                          </button>
                        )}
                        {(e.place.length > 0 || e.district.length > 0) && (
                          <span className="lo-tags">
                            {e.district.length > 0 && <span className="chip">{t("lore.row.quarter")}: {e.district.map((id) => spots.districtName(id)).join(", ")}</span>}
                            {e.place.length > 0 && <span className="chip">{t("lore.row.place")}: {e.place.map((id) => spots.placeName(id)).join(", ")}</span>}
                          </span>
                        )}
                        {asking === e.id ? (
                          <Ask text={t("lore.form.remove.ask")} yes={t("lore.form.remove.yes")} busy={busy} onYes={() => void quick(async () => { await removeEntry(e.id); setAsking(""); })} onNo={() => setAsking("")} />
                        ) : (
                          <span className="lo-btns lo-acts">
                            <button type="button" className="btn" disabled={busy} onClick={() => setEdit(e)}>{t("lore.card.edit")}</button>
                            <button type="button" className="btn" disabled={busy} onClick={() => void quick(() => saveEntry({ ...e, on: !e.on }).then(() => undefined))}>{t(e.on ? "lore.card.retire" : "lore.card.revive")}</button>
                            <button type="button" className={`btn${e.always ? " is-on" : ""}`} aria-pressed={e.always} disabled={busy} onClick={() => void quick(() => saveEntry({ ...e, always: !e.always }).then(() => undefined))}>{t("lore.card.pin")}</button>
                            <button type="button" data-ask="" className="btn lo-del" disabled={busy} onClick={() => setAsking(e.id)}>{t("lore.card.delete")}</button>
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              {tab === "world" && logged.length > 0 && (!kind || kind === "event") && (
                <section className="lo-logged" aria-labelledby="lo-logged-h">
                  <h2 id="lo-logged-h" className="lo-sub">{t("lore.logged", { n: logged.length })}</h2>
                  <p className="k">{t("lore.logged.hint")}</p>
                  <ul className="lo-list">
                    {logged.map((e) => (
                      <li key={e.id} className="lo-sug">
                        <span className="lo-top">
                          <span className="lo-kind" data-kind="event">{t("lore.kind.event")}</span>
                          <b className="lo-name">{e.title}</b>
                        </span>
                        <span className="lo-text lo-full">{e.text}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      </div>
      {rules && (
        <RulesDialog spots={spots} characters={chars} phone={phone} onClose={() => setRules(false)} onChanged={() => void load()} />
      )}
      {review && data && (
        <EntryDialog
          entry={null}
          suggestion={review}
          book={review.book}
          bookName={nameOfBook(review.book)}
          settings={data.settings}
          spots={spots}
          characters={chars}
          phone={phone}
          onClose={() => setReview(null)}
          onDone={() => {
            setReview(null);
            void load();
          }}
        />
      )}
      {edit && data && (
        <EntryDialog
          entry={edit === "new" ? null : edit}
          book={edit === "new" ? book : edit.book}
          bookName={(edit === "new" ? book : edit.book) === "world" ? "" : (chars.find((c) => c.id === (edit === "new" ? book : edit.book))?.name ?? "")}
          settings={data.settings}
          spots={spots}
          characters={chars}
          phone={phone}
          onClose={() => setEdit(null)}
          onDone={() => {
            setEdit(null);
            void load();
          }}
        />
      )}
    </div>
  );
}
