// The desktop forum's left side (concept board M1, "Форум — підфоруми"): every board in a tree, one coloured square each, the sub-forums
// nested under their board, a count of topics, and a button that adds a board. The page beside it shows the board in front.
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useT } from "@/i18n/index";
import { Dialog } from "@/screens/profiles/dialog";
import { NewBoard, type HomeProps } from "./Home";
import { ChatIcon, PlusIcon } from "./Icons";
import type { ForumCategory } from "./model";

/** A board keeps one colour: from its name, so the tree, the tiles and the rows agree. */
export function boardHue(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h} 70% 62%)`;
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style={{ transform: open ? "rotate(90deg)" : undefined, transition: "transform 0.15s" }}>
      <path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ForumTree({ categories, current, home, onHome, onBoard, onAdd }: { categories: ForumCategory[]; current: string; home: boolean; onHome: () => void; onBoard: (id: string) => void; onAdd: HomeProps["onAddBoard"] }) {
  const t = useT();
  // the board the page shows is opened; the others stay as the user left them
  const parentOf = categories.flatMap((c) => c.boards).find((b) => b.subList?.some((s) => s.id === current))?.id;
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const [adding, setAdding] = useState(false);
  useEffect(() => {
    if (parentOf) setOpen((o) => (o.has(parentOf) ? o : new Set(o).add(parentOf)));
  }, [parentOf]);
  const toggle = (id: string) =>
    setOpen((o) => {
      const n = new Set(o);
      if (!n.delete(id)) n.add(id);
      return n;
    });
  const tops = categories.flatMap((c) => c.boards.map((b) => ({ category: c.name, id: b.id, name: b.name })));

  const node = (key: string, level: number, name: string, id: string, count: number | null, on: boolean, unread: boolean, chev: ReactNode) => (
    <div key={key} className={`ft-n l${level}${on ? " on" : ""}`} style={{ "--h": boardHue(name) } as CSSProperties}>
      <span className="ft-ch">{chev}</span>
      <button type="button" className="ft-b" aria-current={on ? "page" : undefined} onClick={() => onBoard(id)}>
        <i aria-hidden="true">
          <ChatIcon color="currentColor" size={16} />
        </i>
        <span className="ft-name">{name}</span>
        {unread && <span className="ft-dot" aria-label={t("forum.board.newMark")} />}
        {count !== null && <small>{count}</small>}
      </button>
    </div>
  );

  return (
    <aside className="ftree" aria-label={t("forum.tree.title")}>
      <button type="button" className={`ft-head${home ? " on" : ""}`} onClick={onHome}>
        {t("forum.tree.title")}
      </button>
      <div className="ft-list">
        {categories.map((c) => (
          <div key={c.id} className="ft-group">
            {categories.length > 1 && <div className="ft-cat">{c.name}</div>}
            {c.boards.map((b) => {
              const subs = b.subList ?? [];
              const isOpen = open.has(b.id);
              return (
                <div key={b.id}>
                  {node(
                    b.id,
                    0,
                    b.name,
                    b.id,
                    b.topics,
                    current === b.id,
                    b.unread,
                    subs.length > 0 ? (
                      <button type="button" className="ft-tg" aria-expanded={isOpen} aria-label={t("forum.tree.toggle", { name: b.name })} onClick={() => toggle(b.id)}>
                        <Chevron open={isOpen} />
                      </button>
                    ) : null,
                  )}
                  {isOpen && subs.map((s) => node(s.id, 1, s.name, s.id, null, current === s.id, s.unread, null))}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <button type="button" className="ft-add" onClick={() => setAdding(true)}>
        <PlusIcon size={15} />
        {t("forum.board.new")}
      </button>
      {adding && (
        <Dialog title={t("forum.board.new")} width={480} onClose={() => setAdding(false)}>
          <div className="s-forum ft-dlg">
            <NewBoard open categories={categories.map((c) => c.name)} tops={tops} onAdd={onAdd} onClose={() => setAdding(false)} />
          </div>
        </Dialog>
      )}
    </aside>
  );
}

/** The window's body on a desktop: the tree on the left, the page on the right. */
export function ForumFrame({ tree, children }: { tree: ReactNode; children: ReactNode }) {
  return (
    <div className="s-forum fx">
      {tree}
      <div className="fx-main">{children}</div>
    </div>
  );
}
