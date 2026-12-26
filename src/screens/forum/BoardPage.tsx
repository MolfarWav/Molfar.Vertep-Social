// A board's page: its topics, latest activity first (a new topic and a topic with a new reply rise to the top,
// like on phpBB). A table on desktop, cards on phone.
import { useState, type CSSProperties } from "react";
import { useT } from "@/i18n/index";
import { hueOf } from "@/mock/forum";
import { Ava, bgOf, initial, MY_BG } from "./Ava";
import { BackIcon, ChatIcon, LockIcon, PlusIcon, SearchIcon } from "./Icons";
import { countLabel } from "./labels";
import type { TopicRow, WriteNotice } from "./model";
import { NoticeLine, WriteNowButton } from "./Strip";
import { boardHue } from "./ForumTree";
import { WinActions, useInWindow } from "@/shell/in-window";

export interface BoardInfo {
  id: string;
  name: string;
  desc: string;
  category: string;
  /** A sub-forum: the board it sits in. */
  parent?: { id: string; name: string };
  /** The board's own sub-forums. */
  subs?: { id: string; name: string; desc: string; topics: number; posts: number; unread: boolean }[];
}

export interface BoardPageProps {
  phone: boolean;
  board: BoardInfo;
  /** null while the topics load. */
  rows: TopicRow[] | null;
  error: string;
  writing: boolean;
  notice: WriteNotice | null;
  onCloseNotice: () => void;
  onWriteNow: () => void;
  onHome: () => void;
  /** A topic was picked; `unread` says it has posts the user has not seen (the live forum opens such a topic on its last page). */
  onTopic: (id: string, unread: boolean) => void;
  onNew: () => void;
  /** Opens the forum search (real forum only). */
  onSearch?: () => void;
  onRetry: () => void;
  /** Opens another board (a sub-forum or the parent). */
  onBoard?: (id: string) => void;
  /** Deletes the board with its topics (real forum only); resolves to an error text, or null when it worked (the screen then leaves). */
  onDelete?: () => Promise<string | null>;
}

/** "Delete this board": a quiet button at the foot of the page that asks first, naming what goes. */
function DeleteBoard({ name, topics, onDelete }: { name: string; topics: number; onDelete: () => Promise<string | null> }) {
  const t = useT();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    const err = await onDelete();
    setBusy(false);
    if (err) setError(err);
  };
  return (
    <div className="board-del">
      {asking ? (
        <div className="post-ask" role="alertdialog" aria-label={t("forum.board.deleteAsk", { name, n: topics })}>
          <span>{t("forum.board.deleteAsk", { name, n: topics })}</span>
          <span className="post-ask-btns">
            <button type="button" className="btn sm danger" onClick={() => void run()} disabled={busy} aria-busy={busy}>{t("forum.board.deleteYes")}</button>
            <button type="button" className="btn sm" onClick={() => setAsking(false)} disabled={busy}>{t("forum.post.keep")}</button>
          </span>
        </div>
      ) : (
        <button type="button" className="btn sm danger" onClick={() => setAsking(true)}>{t("forum.board.delete")}</button>
      )}
      {error && <div className="form-err" role="alert">{t("forum.board.deleteFailed", { error })}</div>}
    </div>
  );
}

function Who({ who, hue, size }: { who: string; hue?: number; size: number }) {
  return <Ava who={who} text={initial(who)} bg={hue === undefined && who === "" ? MY_BG : bgOf(hue ?? hueOf(who))} size={size} font={Math.round(size * 0.46)} />;
}

function Name({ r }: { r: TopicRow }) {
  const t = useT();
  return (
    <>
      {r.locked && <LockIcon size={14} />}
      {r.event && <span className="evmark">{t(`forum.event.kind.${r.event}` as never)}</span>}
      <span className="trow-title">{r.title}</span>
      {r.unread && <span className="newmark">{t("forum.board.newMark")}</span>}
    </>
  );
}

/** The board's sub-forums as tiles above its topics (nothing when it has none). */
function SubTiles({ board, onBoard }: { board: BoardInfo; onBoard?: (id: string) => void }) {
  const t = useT();
  if (!board.subs || board.subs.length === 0 || !onBoard) return null;
  return (
    <div className="subtiles" role="group" aria-label={t("forum.subs")}>
      {board.subs.map((s) => (
        <button key={s.id} type="button" className={`subtile${s.unread ? " is-new" : ""}`} style={{ "--h": boardHue(s.name) } as CSSProperties} title={s.desc || undefined} onClick={() => onBoard(s.id)}>
          <i aria-hidden="true">
            <ChatIcon color="currentColor" size={16} />
          </i>
          <span className="st-t">
            <b>{s.name}</b>
            <small>{countLabel(t, "topics", s.topics)}</small>
          </span>
        </button>
      ))}
    </div>
  );
}

export function BoardPage(p: BoardPageProps) {
  const t = useT();
  const inWin = useInWindow();
  const rows = p.rows;
  const tools = (
    <>
      <WriteNowButton busy={p.writing} onClick={p.onWriteNow} />
      {p.onSearch && (
        <button type="button" className="btn icon-btn" onClick={p.onSearch} aria-label={t("forum.search")} title={t("forum.search")}>
          <SearchIcon size={18} />
        </button>
      )}
      <button type="button" className="btn cta" onClick={p.onNew}>
        <PlusIcon />
        {t("forum.newTopic")}
      </button>
    </>
  );
  const state = p.error ? (
    <div className="empty">
      <div className="empty-text">{t("forum.error.load", { error: p.error })}</div>
      <button type="button" className="btn" onClick={p.onRetry}>{t("forum.retry")}</button>
    </div>
  ) : rows === null ? (
    <div className="mut pad">{t("forum.loading")}</div>
  ) : rows.length === 0 ? (
    <div className="empty">
      <div className="empty-title">{t("forum.board.empty.title")}</div>
      <div className="empty-text">{t("forum.board.empty.text")}</div>
    </div>
  ) : null;

  if (p.phone) {
    return (
      <div className="s-forum is-phone is-topic">
        <header className="hd">
          <button type="button" className="hd-btn" aria-label={t("forum.board.back")} onClick={p.onHome}>
            <BackIcon />
          </button>
          <div className="hd-text">
            <div className="hd-title">{p.board.name}</div>
            <div className="hd-sub">{p.board.category}</div>
          </div>
        </header>
        <div key="board" className="fscroll pg">
          <div className="tools">{tools}</div>
          <NoticeLine notice={p.notice} onClose={p.onCloseNotice} />
          <SubTiles board={p.board} onBoard={p.onBoard} />
          {state}
          {rows && rows.length > 0 && (
            <div className="ptps">
              {rows.map((r) => (
                <div className={`ptp${r.unread ? " is-new" : ""}`} key={r.id} style={{ "--h": boardHue(p.board.name) } as CSSProperties}>
                  <i className={`ptp-pic${r.picture ? " has-pic" : ""}`} aria-hidden="true" style={r.picture ? ({ backgroundImage: `url("${r.picture}")` } as CSSProperties) : undefined}>
                    {!r.picture && <ChatIcon color="currentColor" size={26} />}
                  </i>
                  <div className="ptp-bd">
                    <button type="button" className="linkbtn ft trow-name" onClick={() => p.onTopic(r.id, r.unread)}>
                      <Name r={r} />
                    </button>
                    <div className="ptp-meta">
                      <Who who={r.who} hue={r.hue} size={26} />
                      <span className="ptp-who">{r.who}</span>
                      <span className="ptp-n" aria-label={countLabel(t, "replies", r.replies)}>
                        <ChatIcon color="currentColor" size={15} />
                        {r.replies}
                      </span>
                    </div>
                    <div className="ptp-last">{t("forum.byPhone", { who: r.last.who, when: r.last.whenShort })}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
          {p.onDelete && rows && !p.error && <DeleteBoard name={p.board.name} topics={rows.length} onDelete={p.onDelete} />}
        </div>
      </div>
    );
  }

  return (
    <div className="s-forum">
      <div key="board" className="fscroll">
        <div className="wrap tpage">
          <nav className="crumbs" aria-label="Breadcrumb">
            <button type="button" className="linkbtn" onClick={p.onHome}>{t("forum.crumb.forum")}</button>
            <span aria-hidden="true">›</span>
            <span>{p.board.category}</span>
            <span aria-hidden="true">›</span>
            {p.board.parent && p.onBoard && (
              <>
                <button type="button" className="linkbtn" onClick={() => p.onBoard?.(p.board.parent!.id)}>{p.board.parent.name}</button>
                <span aria-hidden="true">›</span>
              </>
            )}
            <span className="here">{p.board.name}</span>
          </nav>
          {inWin ? (
            <WinActions scope="s-forum">{tools}</WinActions>
          ) : (
            <div className="btools">{tools}</div>
          )}
          {p.board.desc && <div className="bdesc">{p.board.desc}</div>}
          <NoticeLine notice={p.notice} onClose={p.onCloseNotice} />
          <SubTiles board={p.board} onBoard={p.onBoard} />
          {state}
          {rows && rows.length > 0 && (
            <div className="tps">
              {rows.map((r) => (
                <div className={`tp${r.unread ? " is-new" : ""}`} key={r.id} style={{ "--h": boardHue(p.board.name) } as CSSProperties}>
                  <i className={`tp-th${r.picture ? " has-pic" : ""}`} aria-hidden="true" style={r.picture ? ({ backgroundImage: `url("${r.picture}")` } as CSSProperties) : undefined}>
                    {!r.picture && <ChatIcon color="currentColor" size={22} />}
                  </i>
                  <div className="tp-body">
                    <button type="button" className="linkbtn ft trow-name" onClick={() => p.onTopic(r.id, r.unread)}>
                      <Name r={r} />
                    </button>
                    <div className="tp-sub">
                      <Who who={r.who} hue={r.hue} size={22} />
                      <span>{r.who}</span>
                    </div>
                  </div>
                  <div className="tp-rt">
                    <b>
                      <ChatIcon color="currentColor" size={15} />
                      {r.replies}
                    </b>
                    <span title={t("forum.byPhone", { who: r.last.who, when: r.last.when })}>{r.last.when}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
          {p.onDelete && rows && !p.error && <DeleteBoard name={p.board.name} topics={rows.length} onDelete={p.onDelete} />}
        </div>
      </div>
    </div>
  );
}
