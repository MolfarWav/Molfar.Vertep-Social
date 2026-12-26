// The front page's big cards (concept boards M1, frames 106 and 107): what the Moderator opened lately and what people talk about most
// come first and large, each with its picture (the topic's own, else its board's colour); a row of chips narrows them to one board.
import { useState, type CSSProperties } from "react";
import { useT } from "@/i18n/index";
import { hueOf } from "@/mock/forum";
import { Ava, bgOf, initial, MY_BG } from "./Ava";
import { boardHue } from "./ForumTree";
import { ChatIcon } from "./Icons";
import type { FeaturedTopic } from "./model";

/** The most cards shown at once. */
export const FEATURED_MAX = 7;

/** The boards the cards come from, once each, in the order they first appear. */
export function featuredBoards(items: FeaturedTopic[]): { id: string; name: string }[] {
  const seen = new Set<string>();
  const out: { id: string; name: string }[] = [];
  for (const f of items) {
    if (seen.has(f.board.id)) continue;
    seen.add(f.board.id);
    out.push(f.board);
  }
  return out;
}

export function FeaturedGrid({ items, onTopic }: { items: FeaturedTopic[]; onTopic: (id: string) => void }) {
  const t = useT();
  const [board, setBoard] = useState("");
  const boards = featuredBoards(items);
  // a chosen board that no card comes from any more (the list changed) shows everything again
  const picked = boards.some((b) => b.id === board) ? board : "";
  const shown = picked ? items.filter((f) => f.board.id === picked) : items;
  if (items.length === 0) return null;
  return (
    <section className="feat" aria-label={t("forum.feat.aria")}>
      {boards.length > 1 && (
        <div className="fchips" role="group" aria-label={t("forum.feat.filter")}>
          <button type="button" className={`fchip${picked === "" ? " on" : ""}`} aria-pressed={picked === ""} onClick={() => setBoard("")}>{t("forum.feat.all")}</button>
          {boards.map((b) => (
            <button key={b.id} type="button" className={`fchip${picked === b.id ? " on" : ""}`} aria-pressed={picked === b.id} onClick={() => setBoard(b.id)}>{b.name}</button>
          ))}
        </div>
      )}
      <div className="fgrid">
        {shown.map((f, i) => (
          <button
            key={f.id}
            type="button"
            className={`fcard k-${f.kind}${i === 0 && f.kind === "event" ? " wide" : ""}`}
            style={{ "--h": boardHue(f.board.name) } as CSSProperties}
            onClick={() => onTopic(f.id)}
          >
            <span className="fc-pic" style={f.picture ? ({ backgroundImage: `url("${f.picture}")` } as CSSProperties) : undefined}>
              {!f.picture && (
                <span className="fc-ph" aria-hidden="true">
                  <ChatIcon color="currentColor" size={34} />
                </span>
              )}
              <span className="fc-tag">{f.board.name}</span>
              {f.kind !== "new" && <span className="fc-kind">{f.event ? t(`forum.event.kind.${f.event}` as never) : t(`forum.feat.${f.kind}` as never)}</span>}
            </span>
            <span className="fc-bd">
              <b>{f.title}</b>
              <span className="fc-meta">
                <span className="fc-who">
                  <Ava who={f.who} text={initial(f.who)} bg={f.hue === undefined && f.me ? MY_BG : bgOf(f.hue ?? hueOf(f.who))} size={22} font={10} />
                  {f.who}
                </span>
                <span className="fc-n">
                  <ChatIcon color="currentColor" size={14} />
                  {f.replies}
                </span>
              </span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
