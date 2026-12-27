// "Книга життя" (Book of life, Molfar.Vertep#747): the third tab of the Life card. The weeks the character remembers (a chapter a week,
// worded by the life plugin from the diary; the user edits, pins and deletes them, saved at once) and what the user wrote about the
// character in the Lore (its own book), with the way to the Lore window. The diary stays on the Life tab.
import { useCallback, useEffect, useRef, useState } from "react";
import { Ask } from "@/components/Ask";
import { useT, currentLang } from "@/i18n/index";
import { useNav } from "@/shell/nav";
import { loadLore, type LoreEntry } from "../../lore/api";
import { openLoreOf } from "../../lore/focus";
import { deleteChapter, loadBook, saveChapter, writeChapter, type Book, type BookDay, type Chapter } from "../book-api";
import { SectionPage, type Section } from "../sections";
import type { TabProps } from "./types";

type Edit = { id: string; title: string; text: string; days: string; thought: string } | null;

const DAY_LINE = /^\s*(\d{4}-\d{2}-\d{2})\s*[:\u2014-]\s*(.+)$/;
/** The dated lines as the user types them, one a line: "2026-12-22: text". Lines without a date of the week are dropped. */
export const parseDays = (raw: string, from: string, to: string): BookDay[] =>
  raw
    .split("\n")
    .map((l) => DAY_LINE.exec(l))
    .filter((m): m is RegExpExecArray => !!m && m[1]! >= from && m[1]! <= to)
    .map((m) => ({ day: m[1]!, text: m[2]!.trim() }))
    .slice(0, 7);
const daysText = (days: BookDay[]) => days.map((d) => `${d.day}: ${d.text}`).join("\n");

const dateOf = (day: string, lang: string, year: boolean) => {
  const d = new Date(`${day}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? day : d.toLocaleDateString(lang, { day: "numeric", month: "long", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" });
};

export function BookTab({ form, profileId }: TabProps) {
  const t = useT();
  const lang = currentLang();
  const { go } = useNav();
  const [book, setBook] = useState<Book | null>(null);
  const [lore, setLore] = useState<LoreEntry[] | null>(null);
  const [failed, setFailed] = useState("");
  const [edit, setEdit] = useState<Edit>(null);
  const [asking, setAsking] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    setBook(null);
    setLore(null);
    setFailed("");
    if (profileId) {
      loadBook(profileId)
        .then((v) => alive.current && setBook(v.book))
        .catch((e: unknown) => alive.current && setFailed(e instanceof Error ? e.message : String(e)));
      loadLore()
        .then((v) => alive.current && setLore(v.entries.filter((e) => e.book === profileId)))
        .catch(() => alive.current && setLore([]));
    }
    return () => {
      alive.current = false;
    };
  }, [profileId]);

  const run = useCallback(async (job: () => Promise<{ book: Book; ok?: boolean; error?: string; code?: string }>) => {
    setBusy(true);
    setNote("");
    try {
      const v = await job();
      if (!alive.current) return;
      setBook(v.book);
      if (v.ok === false) setNote(v.code === "no-model" ? t("profiles.life.noModel") : v.code === "empty" ? t("profiles.book.empty") : v.error || t("profiles.life.writeFailed"));
      else {
        setEdit(null);
        setAsking("");
      }
    } catch (e) {
      if (alive.current) setNote(e instanceof Error ? e.message : String(e));
    } finally {
      if (alive.current) setBusy(false);
    }
  }, [t]);

  const off = !!book && !book.on;
  const range = (c: Chapter) => `${dateOf(c.from, lang, false)} \u2013 ${dateOf(c.to, lang, c.to.slice(0, 4) !== new Date().toISOString().slice(0, 4))}`;

  const editor = (c: Chapter, e: NonNullable<Edit>) => (
    <div className="life-edit">
      <label className="life-f life-f-wide">
        <span className="lb">{t("profiles.book.title")}</span>
        <input className="inp" value={e.title} maxLength={80} onChange={(x) => setEdit({ ...e, title: x.target.value })} />
      </label>
      <label className="life-f life-f-wide">
        <span className="lb">{t("profiles.book.text")}</span>
        <textarea className="inp inp-area" value={e.text} maxLength={1500} rows={5} autoFocus onChange={(x) => setEdit({ ...e, text: x.target.value })} />
      </label>
      <label className="life-f life-f-wide">
        <span className="lb">{t("profiles.book.days")}</span>
        <textarea className="inp inp-area" value={e.days} rows={4} placeholder={`${c.from}: \u2026`} onChange={(x) => setEdit({ ...e, days: x.target.value })} />
        <span className="k">{t("profiles.book.daysHint")}</span>
      </label>
      <label className="life-f life-f-wide">
        <span className="lb">{t("profiles.book.thought")}</span>
        <textarea className="inp inp-area" value={e.thought} maxLength={800} rows={3} onChange={(x) => setEdit({ ...e, thought: x.target.value })} />
        <span className="k">{t("profiles.book.thoughtHint")}</span>
      </label>
      <div className="life-actions">
        <button type="button" className="btn cta" disabled={busy || !e.text.trim()} onClick={() => run(() => saveChapter(profileId!, c.id, { title: e.title, text: e.text, days: parseDays(e.days, c.from, c.to), thought: e.thought }))}>{t("profiles.life.save")}</button>
        <button type="button" className="btn" disabled={busy} onClick={() => setEdit(null)}>{t("profiles.life.cancel")}</button>
      </div>
    </div>
  );

  const weeks = (
    <>
      <div className="k">{t("profiles.book.about")}</div>
      {!profileId && <div className="k">{t("profiles.life.unsaved")}</div>}
      {failed && <div className="k life-bad" role="alert">{t("profiles.life.loadFailed", { message: failed })}</div>}
      {profileId && !book && !failed && <div className="k">{t("profiles.life.loading")}</div>}
      {book && (
        <>
          {off && <div className="k">{t("profiles.book.off")}</div>}
          <div className="life-actions">
            <button type="button" className="btn cta" disabled={busy || off || !form.life.on} onClick={() => run(() => writeChapter(profileId!))}>{busy ? t("profiles.life.writing") : t("profiles.book.writeNow")}</button>
          </div>
          <div className="k">{book.waiting > 0 ? t("profiles.book.waiting", { count: book.waiting }) : t("profiles.book.nothingWaits")}</div>
          {book.reads && book.chapters.length > 0 && (
            <div className="k">
              {t("profiles.book.reads", {
                chat: t("profiles.book.readsPart", { weeks: book.reads.chat.weeks, tokens: book.reads.chat.tokens }),
                forum: t("profiles.book.readsPart", { weeks: book.reads.forum.weeks, tokens: book.reads.forum.tokens }),
                diary: t("profiles.book.readsPart", { weeks: book.reads.diary.weeks, tokens: book.reads.diary.tokens }),
              })}
            </div>
          )}
          {note && <div className="k life-bad" role="alert">{note}</div>}
          {book.chapters.length === 0 && (
            <div className="life-empty">
              <h3 className="empty-h">{t("profiles.book.emptyTitle")}</h3>
              <p className="k empty-text">{t("profiles.book.emptyText")}</p>
            </div>
          )}
          <ul className="life-list">
            {book.chapters.map((c) => (
              <li key={c.id} className="life-entry">
                {edit?.id === c.id ? (
                  editor(c, edit)
                ) : (
                  <>
                    <div className="life-meta">
                      <span>{range(c)}</span>
                      {typeof c.tokens === "number" && <span>{t("profiles.book.tokens", { count: c.tokens })}</span>}
                      {c.pinned && <span className="life-you">{t("profiles.book.pinned")}</span>}
                      {c.by === "you" && <span className="life-you">{t("profiles.life.byYou")}</span>}
                    </div>
                    {c.title && <b className="book-title">{c.title}</b>}
                    <p className="life-text">{c.text}</p>
                    {c.days.length > 0 && (
                      <ul className="book-days">
                        {c.days.map((d) => (
                          <li key={d.day + d.text}>
                            <span className="k">{dateOf(d.day, lang, false)}</span> {d.text}
                          </li>
                        ))}
                      </ul>
                    )}
                    {c.thought && (
                      <div className="book-thought">
                        <span className="lb">{t("profiles.book.thought")}</span>
                        <p className="life-text">{c.thought}</p>
                      </div>
                    )}
                    {asking === c.id ? (
                      <Ask text={t("profiles.book.deleteAsk")} yes={t("profiles.life.delete")} busy={busy} onYes={() => run(() => deleteChapter(profileId!, c.id))} onNo={() => setAsking("")} />
                    ) : (
                      <div className="life-actions">
                        <button type="button" className="btn" disabled={busy} onClick={() => setEdit({ id: c.id, title: c.title, text: c.text, days: daysText(c.days), thought: c.thought })}>{t("profiles.life.edit")}</button>
                        <button type="button" className="btn" disabled={busy} aria-pressed={c.pinned} onClick={() => run(() => saveChapter(profileId!, c.id, { pinned: !c.pinned }))}>{t(c.pinned ? "profiles.book.unpin" : "profiles.book.pin")}</button>
                        <button type="button" data-ask="" className="btn" disabled={busy} onClick={() => setAsking(c.id)}>{t("profiles.life.delete")}</button>
                      </div>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );

  const lorePart = (
    <>
      <div className="k">{t("profiles.book.loreAbout")}</div>
      {lore === null && profileId && <div className="k">{t("profiles.life.loading")}</div>}
      {lore && lore.length === 0 && <div className="k">{t("profiles.book.loreNone")}</div>}
      {lore && lore.length > 0 && (
        <ul className="life-list">
          {lore.map((e) => (
            <li key={e.id} className="life-entry">
              <b className="book-title">{e.title}</b>
              <p className="life-text">{e.text}</p>
            </li>
          ))}
        </ul>
      )}
      {profileId && (
        <div className="life-actions">
          <button
            type="button"
            className="btn"
            onClick={() => {
              openLoreOf(profileId);
              go("lore");
            }}
          >
            {t("profiles.book.openLore")}
          </button>
        </div>
      )}
    </>
  );

  const sections: Section[] = [
    { id: "weeks", title: t("profiles.book.weeks"), icon: "book", tone: "violet", children: weeks },
    { id: "lore", title: t("profiles.book.lore"), icon: "star", tone: "amber", children: lorePart },
  ];
  return <SectionPage tab="book" label={t("profiles.sec.menu")} sections={sections} />;
}
