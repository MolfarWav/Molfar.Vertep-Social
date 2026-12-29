// The forum front page, shared by the design preview (mock data) and the real forum: the banner, the autonomy
// strip, the boards (a table on desktop, cards on phone), who is here and the statistics.
import { useState } from "react";
import { useT } from "@/i18n/index";
import { WinActions, useInWindow } from "@/shell/in-window";
import { BarActions } from "@/shell/nav";
import { BoardCards, BoardGrid } from "./Boards";
import { BellIcon, PlusIcon, SearchIcon } from "./Icons";
import { FeaturedGrid } from "./Featured";
import type { FeaturedTopic, ForumCategory, StripData, WriteNotice } from "./model";
import { NoticeLine, Strip, StripMenu } from "./Strip";

export interface HomeStats {
  posts: number;
  topics: number;
  members: number;
  newest: string;
}

export interface HomeProps {
  phone: boolean;
  /** false in the design preview: the search, "Ask Molfar" and the board buttons are mock there. */
  live: boolean;
  categories: ForumCategory[];
  /** The big cards of the desktop front page: the Moderator's topics, the much talked about ones, the newest. */
  featured?: FeaturedTopic[];
  strip: StripData;
  online: string[];
  selfName: string;
  stats: HomeStats;
  writing: boolean;
  notice: WriteNotice | null;
  onCloseNotice: () => void;
  onWriteNow: () => void;
  onSwitchOn: () => void;
  onBoard: (id: string) => void;
  onTopic: (id?: string) => void;
  onNewTopic: () => void;
  onDefaults: () => void;
  /** Adds a board; resolves to an error text, or null when it worked. */
  onAddBoard: (category: string, name: string, desc: string, parent?: string) => Promise<string | null>;
  /** Picks a category's look (#356). */
  onLook?: (category: string, look: string) => void;
  /** Opens the search page with the words typed in the field (real forum only; the preview's search is mock). */
  onSearch?: (q: string) => void;
  /** Replies and reactions to the user's posts that have not been seen, and the button that opens the list (real forum only). */
  notices?: number;
  onNotices?: () => void;
}

export function Home(p: HomeProps) {
  const t = useT();
  const inWin = useInWindow();
  const has = p.categories.length > 0;
  const strip = <Strip data={p.strip} phone={p.phone} onSwitch={p.onSwitchOn} onWriteNow={p.onWriteNow} writing={p.writing} />;
  const stripMenu = <StripMenu data={p.strip} onSwitch={p.onSwitchOn} onWriteNow={p.onWriteNow} writing={p.writing} />;
  const notice = <NoticeLine notice={p.notice} onClose={p.onCloseNotice} />;
  const boards = has ? (
    <>
      {p.phone ? <BoardCards categories={p.categories} onBoard={p.onBoard} onTopic={p.onTopic} onLook={p.onLook} /> : <BoardGrid categories={p.categories} onBoard={p.onBoard} onTopic={p.onTopic} onLook={p.onLook} />}
      {p.live && <NewBoard categories={p.categories.map((c) => c.name)} tops={p.categories.flatMap((c) => c.boards.map((b) => ({ category: c.name, id: b.id, name: b.name })))} onAdd={p.onAddBoard} />}
    </>
  ) : (
    <Empty live={p.live} onDefaults={p.onDefaults} onAdd={p.onAddBoard} />
  );
  const count = p.notices ?? 0;
  const bell = p.onNotices && (
    <button type="button" className="btn nbell" onClick={p.onNotices} aria-label={count > 0 ? t("forum.notices.open.new", { n: count }) : t("forum.notices.open")}>
      <BellIcon size={18} />
      <span className="nb-t">{t("forum.notices.open")}</span>
      {count > 0 && <span className="nbadge">{count}</span>}
    </button>
  );
  const newTopic = (has || !p.live) && (
    <button type="button" className="btn cta" onClick={p.onNewTopic}>
      <PlusIcon />
      {t("forum.newTopic")}
    </button>
  );

  if (p.phone) {
    return (
      <div className="s-forum is-phone">
        {(!p.live || p.onSearch || p.onNotices) && (
          <BarActions>
            {p.onNotices && (
              <button type="button" className="ib nbell-ib" style={{ width: 44, height: 44 }} aria-label={count > 0 ? t("forum.notices.open.new", { n: count }) : t("forum.notices.open")} onClick={p.onNotices}>
                <BellIcon size={20} />
                {count > 0 && <span className="nbadge" aria-hidden="true">{count}</span>}
              </button>
            )}
            <button type="button" className="ib" style={{ width: 44, height: 44 }} aria-label={t("forum.search")} onClick={() => p.onSearch?.("")}>
              <SearchIcon size={20} />
            </button>
          </BarActions>
        )}
        <div key="home" className="fscroll pg">
          <div className="ban">
            <div className="ban-text">
              <div className="ban-title">{t("forum.title")}</div>
            </div>
            {has && stripMenu}
            {newTopic}
          </div>
          {!has && strip}
          {notice}
          {has && p.featured && p.featured.length > 0 && <FeaturedGrid items={p.featured} onTopic={(id) => p.onTopic(id)} />}
          {boards}
        </div>
      </div>
    );
  }
  const actions = (
    <>
      {!p.live && <input className="search" aria-label={t("forum.search")} placeholder={t("forum.search.placeholder")} />}
      {p.live && p.onSearch && <HomeSearch onSearch={p.onSearch} />}
      {has && stripMenu}
      {bell}
      {newTopic}
    </>
  );
  return (
    <div className="s-forum">
      <div key="home" className="fscroll">
        <div className="wrap">
          {inWin ? (
            <WinActions scope="s-forum">{actions}</WinActions>
          ) : (
            <div className="ban">
              <div className="ban-text">
                <div className="ban-title">{t("forum.title")}</div>
              </div>
              {actions}
            </div>
          )}
          {notice}
          {has && p.featured && p.featured.length > 0 && <FeaturedGrid items={p.featured} onTopic={(id) => p.onTopic(id)} />}
          {!has && strip}
          {boards}
          {has && (
            <div className="two">
              <div className="box">
                <div className="h">{t("forum.online.title")}</div>
                <div className="b">
                  <div>
                    {t("forum.online.here")}{" "}
                    {p.online.map((n, i) => (
                      <span key={`${n}-${i}`}>
                        {i > 0 && ", "}
                        {i === 0 ? <b className="self">{p.selfName}</b> : n}
                      </span>
                    ))}
                  </div>
                  <div className="mut">{t("forum.online.note")}</div>
                </div>
              </div>
              <div className="box">
                <div className="h">{t("forum.stats.title")}</div>
                <div className="b">
                  <div>
                    {t("forum.stats.posts")}: <b>{p.stats.posts}</b> · {t("forum.stats.topics")}: <b>{p.stats.topics}</b> · {t("forum.stats.members")}: <b>{p.stats.members}</b>
                  </div>
                  {p.stats.newest && <div className="mut">{t("forum.stats.newest", { name: p.stats.newest })}</div>}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** A small form that adds one board; closed it is a quiet button under the boards. */
export function NewBoard({ categories, tops = [], onAdd, open: initial = false, onClose }: { categories: string[]; /** The top-level boards a new one can sit in. */ tops?: { category: string; id: string; name: string }[]; onAdd: HomeProps["onAddBoard"]; open?: boolean; /** In a dialog: called when the form is cancelled or has added the board. */ onClose?: () => void }) {
  const t = useT();
  const [open, setOpen] = useState(initial);
  const [category, setCategory] = useState(categories[0] ?? t("forum.board.new.defaultCategory"));
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [parent, setParent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const parents = tops.filter((x) => x.category.toLowerCase() === category.trim().toLowerCase());
  const parentNow = parents.some((x) => x.id === parent) ? parent : "";
  if (!open) {
    return (
      <div>
        <button type="button" className="btn" onClick={() => setOpen(true)}>
          <PlusIcon />
          {t("forum.board.new")}
        </button>
      </div>
    );
  }
  const add = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    const err = await onAdd(category.trim() || t("forum.board.new.defaultCategory"), name.trim(), desc.trim(), parentNow || undefined);
    setBusy(false);
    if (err) setError(err);
    else {
      setName("");
      setDesc("");
      setParent("");
      setError("");
      setOpen(false);
      onClose?.();
    }
  };
  return (
    <form
      className="newboard"
      onSubmit={(e) => {
        e.preventDefault();
        void add();
      }}
    >
      <div className="field">
        <label htmlFor="nb-cat">{t("forum.board.new.category")}</label>
        <input id="nb-cat" className="line" list="nb-cats" value={category} onChange={(e) => setCategory(e.target.value)} maxLength={60} />
        <datalist id="nb-cats">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </div>
      {parents.length > 0 && (
        <div className="field">
          <label htmlFor="nb-parent">{t("forum.board.new.parent")}</label>
          <select id="nb-parent" className="line" value={parentNow} onChange={(e) => setParent(e.target.value)}>
            <option value="">{t("forum.board.new.parent.none")}</option>
            {parents.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </div>
      )}
      <div className="field">
        <label htmlFor="nb-name">{t("forum.board.new.name")}</label>
        <input id="nb-name" className="line" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus />
      </div>
      <div className="field">
        <label htmlFor="nb-desc">{t("forum.board.new.desc")}</label>
        <input id="nb-desc" className="line" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={160} />
      </div>
      {error && <div className="form-err" role="alert">{error}</div>}
      <div className="form-acts">
        <button type="button" className="btn" onClick={() => (onClose ? onClose() : setOpen(false))}>{t("forum.new.cancel")}</button>
        <button type="submit" className="btn cta" disabled={!name.trim() || busy}>{t("forum.board.new.add")}</button>
      </div>
    </form>
  );
}

/** Home with no boards yet: say what boards are, offer the defaults, or one board of your own. */
function Empty({ live, onDefaults, onAdd }: { live: boolean; onDefaults: () => void; onAdd: HomeProps["onAddBoard"] }) {
  const t = useT();
  const [form, setForm] = useState(false);
  return (
    <div className="empty">
      <div className="empty-title">{t("forum.empty.title")}</div>
      <div className="empty-text">{live ? t("forum.empty.textLive") : t("forum.empty.text")}</div>
      {form ? (
        <NewBoard categories={[]} onAdd={onAdd} open />
      ) : (
        <div className="empty-acts">
          {live && (
            <button type="button" className="btn cta" onClick={onDefaults}>
              {t("forum.empty.defaults")}
            </button>
          )}
          <button type="button" className={live ? "btn" : "btn cta"} onClick={() => (live ? setForm(true) : undefined)}>
            <PlusIcon />
            {t("forum.empty.newBoard")}
          </button>
          {!live && <button type="button" className="btn">{t("forum.empty.ask")}</button>}
        </div>
      )}
    </div>
  );
}

/** The banner's search field: Enter (or the icon) opens the search page with the words. */
function HomeSearch({ onSearch }: { onSearch: (q: string) => void }) {
  const t = useT();
  const [q, setQ] = useState("");
  return (
    <form
      className="home-search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(q.trim());
      }}
    >
      <input className="search" type="search" enterKeyHint="search" maxLength={80} aria-label={t("forum.search")} placeholder={t("forum.search.placeholder")} value={q} onChange={(e) => setQ(e.target.value)} />
      <button type="submit" className="ib" aria-label={t("forum.search.go")} title={t("forum.search.go")}>
        <SearchIcon size={20} />
      </button>
    </form>
  );
}
