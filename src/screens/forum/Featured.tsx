// The front page's top topics (concept boards M1, frames 106 and 107; the owner's pick of 2026-12-26): one big card for the first topic, with
// its picture, and the others as rows beside it, in the order the engine gave them. A topic with no picture is never a big empty rectangle.
import type { CSSProperties } from "react";
import { useT } from "@/i18n/index";
import { hueOf } from "@/mock/forum";
import { Ava, bgOf, initial, MY_BG } from "./Ava";
import { boardHue } from "./ForumTree";
import { ChatIcon } from "./Icons";
import type { FeaturedTopic } from "./model";

/** The most topics shown at once: the big one and the rows. */
export const FEATURED_MAX = 7;

/** The big topic and the rows: the engine's order is kept. */
export function splitFeatured(items: FeaturedTopic[]): { lead: FeaturedTopic | null; rows: FeaturedTopic[] } {
  return { lead: items[0] ?? null, rows: items.slice(1, FEATURED_MAX) };
}

export function FeaturedGrid({ items, onTopic }: { items: FeaturedTopic[]; onTopic: (id: string) => void }) {
  const t = useT();
  const { lead, rows } = splitFeatured(items);
  if (!lead) return null;
  const hue = (f: FeaturedTopic) => ({ "--h": boardHue(f.board.name) }) as CSSProperties;
  const kind = (f: FeaturedTopic) => (f.kind === "new" ? null : <span className="fc-kind">{f.event ? t(`forum.event.kind.${f.event}` as never) : t(`forum.feat.${f.kind}` as never)}</span>);
  const face = (f: FeaturedTopic, size: number) => <Ava who={f.who} text={initial(f.who)} bg={f.hue === undefined && f.me ? MY_BG : bgOf(f.hue ?? hueOf(f.who))} size={size} font={Math.round(size * 0.45)} />;
  const replies = (f: FeaturedTopic) => (
    <span className="fc-n">
      <ChatIcon color="currentColor" size={14} />
      {f.replies}
    </span>
  );
  return (
    <section className={`feat${rows.length ? "" : " is-one"}`} aria-label={t("forum.feat.aria")}>
      <button type="button" className={`fcard k-${lead.kind}${lead.picture ? "" : " no-pic"}`} style={hue(lead)} onClick={() => onTopic(lead.id)}>
        <span className="fc-pic" style={lead.picture ? ({ backgroundImage: `url("${lead.picture}")` } as CSSProperties) : undefined}>
          <span className="fc-tag">{lead.board.name}</span>
          {kind(lead)}
        </span>
        <span className="fc-bd">
          <b>{lead.title}</b>
          <span className="fc-meta">
            <span className="fc-who">
              {face(lead, 22)}
              {lead.who}
            </span>
            {replies(lead)}
          </span>
        </span>
      </button>
      {rows.length > 0 && (
        <div className="frows">
          {rows.map((f) => (
            <button key={f.id} type="button" className={`frow k-${f.kind}`} style={hue(f)} onClick={() => onTopic(f.id)}>
              {face(f, 30)}
              <span className="fr-t">
                <b title={f.title}>{f.title}</b>
                <small>{f.board.name} · {f.who}</small>
              </span>
              {kind(f)}
              {replies(f)}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
