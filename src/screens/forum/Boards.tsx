// The board list: a table per category on desktop (topics, posts, last post
// columns), cards per category on phone. Both open a topic on click (mock).
import type { CSSProperties } from "react";
import { useT } from "@/i18n/index";
import { hueOf } from "@/mock/forum";
import type { ForumBoard, ForumCategory } from "./model";
import { Ava, bgOf, initial } from "./Ava";
import { ChatIcon } from "./Icons";
import { boardHue } from "./ForumTree";
import { countLabel } from "./labels";
import { lookClass } from "./looks";
import { LookPick } from "./LookPick";

function iconColor(b: ForumBoard): string {
  return b.unread ? "var(--accent)" : "var(--muted)";
}

export function BoardTable({ categories, onBoard, onTopic }: { categories: ForumCategory[]; onBoard: (id: string) => void; onTopic: (id?: string) => void }) {
  const t = useT();
  return (
    <>
      {categories.map((c) => (
        <div className="cat" key={c.id}>
          <div className="catbar">
            <span />
            <span>{c.name}</span>
            <span className="c">{t("forum.cat.topics")}</span>
            <span className="c">{t("forum.cat.posts")}</span>
            <span>{t("forum.cat.last")}</span>
          </div>
          {c.boards.map((b) => (
            <div className="frow" key={b.id}>
              <div className="ico">
                <ChatIcon color={iconColor(b)} />
              </div>
              <div style={{ minWidth: 0 }}>
                <button type="button" className="linkbtn ft" onClick={() => onBoard(b.id)}>{b.name}</button>
                <div className="fd">{b.desc}</div>
                {b.subList ? (
                  <div className="fs">
                    {t("forum.subs")}{" "}
                    {b.subList.map((s, i) => (
                      <span key={s.id}>
                        {i > 0 && ", "}
                        <button type="button" className={`linkbtn sublink${s.unread ? " is-new" : ""}`} onClick={() => onBoard(s.id)}>{s.name}</button>
                      </span>
                    ))}
                  </div>
                ) : (
                  b.subs && (
                    <div className="fs">
                      {t("forum.subs")} <b>{b.subs}</b>
                    </div>
                  )
                )}
              </div>
              <div className="num">{b.topics}</div>
              <div className="num">{b.posts}</div>
              <div className="last">
                {b.last ? (
                  <>
                    <Ava who={b.last.who} text={initial(b.last.who)} bg={bgOf((b.last.hue ?? hueOf(b.last.who)))} size={28} font={13} />
                    <div className="t">
                      <button type="button" className="linkbtn lt" onClick={() => onTopic(b.last?.topicId)}>{b.last.title}</button>
                      <span className="lw">{t("forum.byDesk", { who: b.last.who, when: b.last.when })}</span>
                    </div>
                  </>
                ) : (
                  <>
                    <Ava text="–" bg="transparent" size={28} font={13} />
                    <div className="t">
                      <span className="lt">{t("forum.noPosts")}</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

/** Desktop: each category is a label and a grid of board tiles (a coloured square, the name, what it is about, the counts, the last post). */
export function BoardGrid({ categories, onBoard, onTopic, onLook }: { categories: ForumCategory[]; onBoard: (id: string) => void; onTopic: (id?: string) => void; onLook?: (category: string, look: string) => void }) {
  const t = useT();
  return (
    <>
      {categories.map((c) => (
        <section className={`bg-cat${lookClass(c.look)}`} key={c.id} aria-label={c.name}>
          <div className="bg-hrow">
            <h3 className="bg-h">{c.name}</h3>
            {onLook && <LookPick name={c.name} look={c.look} onLook={(l) => onLook(c.id, l)} />}
          </div>
          <div className="bg-grid">
            {c.boards.map((b) => (
              <div className={`bg-tile${b.unread ? " is-new" : ""}`} key={b.id} style={{ "--h": boardHue(b.name) } as CSSProperties}>
                <button type="button" className="bg-main" onClick={() => onBoard(b.id)}>
                  <i aria-hidden="true">
                    <ChatIcon color="currentColor" size={18} />
                  </i>
                  <span className="bg-t">
                    <b>{b.name}</b>
                    <small>{b.desc}</small>
                  </span>
                </button>
                <div className="bg-meta">{countLabel(t, "topics", b.topics)} · {countLabel(t, "posts", b.posts)}</div>
                {(b.subList || b.subs) && (
                  <div className="bg-subs">
                    {t("forum.subs")}{" "}
                    {b.subList ? (
                      b.subList.map((s, i) => (
                        <span key={s.id}>
                          {i > 0 && ", "}
                          <button type="button" className={`linkbtn sublink${s.unread ? " is-new" : ""}`} onClick={() => onBoard(s.id)}>{s.name}</button>
                        </span>
                      ))
                    ) : (
                      <b>{b.subs}</b>
                    )}
                  </div>
                )}
                <div className="bg-last">
                  {b.last ? (
                    <>
                      <Ava who={b.last.who} text={initial(b.last.who)} bg={bgOf(b.last.hue ?? hueOf(b.last.who))} size={22} font={11} />
                      <button type="button" className="linkbtn lt" onClick={() => onTopic(b.last?.topicId)}>{b.last.title}</button>
                      <span className="lw">{b.last.when}</span>
                    </>
                  ) : (
                    <span className="lw">{t("forum.noPosts")}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

export function BoardCards({ categories, onBoard, onTopic, onLook }: { categories: ForumCategory[]; onBoard: (id: string) => void; onTopic: (id?: string) => void; onLook?: (category: string, look: string) => void }) {
  const t = useT();
  return (
    <>
      {categories.map((c) => (
        <div className={`pcat${lookClass(c.look)}`} key={c.id}>
          <div className="pbar">
            <span>{c.name}</span>
            {onLook && <LookPick name={c.name} look={c.look} onLook={(l) => onLook(c.id, l)} />}
          </div>
          {c.boards
            .filter((b) => b.onPhone !== false)
            .map((b) => (
              <div className="pcard" key={b.id} style={{ "--h": boardHue(b.name) } as CSSProperties}>
                <div className="phead">
                  <div className="ico">
                    <ChatIcon color={iconColor(b)} />
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <button type="button" className="linkbtn ft" onClick={() => onBoard(b.id)}>{b.name}</button>
                    <div className="fd">{b.descPhone ?? b.desc}</div>
                    {b.subList && (
                      <div className="fs">
                        {t("forum.subs")}{" "}
                        {b.subList.map((s, i) => (
                          <span key={s.id}>
                            {i > 0 && ", "}
                            <button type="button" className={`linkbtn sublink${s.unread ? " is-new" : ""}`} onClick={() => onBoard(s.id)}>{s.name}</button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="pcnt">
                  {countLabel(t, "topics", b.topics)} · {countLabel(t, "posts", b.posts)}
                </div>
                <div className="plast">
                  {b.last ? (
                    <>
                      <Ava who={b.last.who} text={initial(b.last.who)} bg={bgOf((b.last.hue ?? hueOf(b.last.who)))} size={24} font={12} />
                      <span className="plast-text">
                        <button type="button" className="linkbtn lt" onClick={() => onTopic(b.last?.topicId)}>{b.last.title}</button>
                        {" · "}
                        {t("forum.byPhone", { who: b.last.who, when: b.last.whenShort })}
                      </span>
                    </>
                  ) : (
                    <>
                      <Ava text="–" bg="transparent" size={24} font={12} />
                      <span className="plast-text">
                        <span className="lt">{t("forum.noPosts")}</span>
                      </span>
                    </>
                  )}
                </div>
              </div>
            ))}
        </div>
      ))}
    </>
  );
}
