// Pieces shared by the desktop and the phone layouts: contact rows and groups,
// the chat log, the composer and the status words.
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Avatar, themColor } from "@/components/Avatar";
import { Envelope, Flower } from "@/components/Flower";
import { useEmoji } from "@/emoji/use-emoji";
import { MsgPicture } from "@/pictures/MsgPicture";
import { InviteCard } from "./invite-card";
import { AgreedNote } from "./agreements";
import { RichText } from "@/stickers/Render";
import type { Attached, usePicture } from "@/pictures/use-picture";
import { currentLang, useT } from "@/i18n/index";
import { CONTACTS, type Contact, type LogItem } from "@/mock/messenger";
import { Remembered } from "./remembered";
import { STATUS_ORDER, type Status } from "@/mock/status";
import { breakLabel } from "./real";
import { RowMenu, type MenuItem } from "./row-menu";

export const STATUS_KEY: Record<Status, string> = {
  online: "messenger.status.online",
  away: "messenger.status.away",
  dnd: "messenger.status.dnd",
  na: "messenger.status.na",
  off: "messenger.status.off",
};

/** One contact in the list. The row is a button (a tap on phone opens the chat); with a `menu` a "..." button beside it opens ignore and remove. */
export function ContactRow({ c, phone, on, onPick, menu }: { c: Contact; phone: boolean; on: boolean; onPick: () => void; menu?: MenuItem[] }) {
  const t = useT();
  const [menuOpen, setMenuOpen] = useState(false);
  const cls = ["crow", phone && "p", on && "on", c.unread && "unread", (c.ignored || c.removed) && "is-muted"].filter(Boolean).join(" ");
  const row = (
    <button type="button" className={cls} style={{ "--h": c.hue } as CSSProperties} aria-current={on ? "true" : undefined} onClick={onPick}>
      <Avatar name={c.name} hue={c.hue} size={phone ? 40 : 32} dim={c.status === "off" || !!c.ignored || !!c.removed} picture={c.picture} />
      <span className="t">
        <span className="n">{c.name}</span>
        <span className="s">{c.removed ? t("messenger.removed.line") : c.ignored ? t("messenger.ignored.line") : <RichText text={c.line} />}</span>
      </span>
      {c.unread && !c.ignored ? <Envelope size={phone ? 22 : 20} label={t("messenger.newMessage")} /> : <Flower status={c.status} size={phone ? 22 : 20} />}
    </button>
  );
  if (!menu) return row;
  return (
    <div className={`crow-w${on ? " on" : ""}${menuOpen ? " rm-open" : ""}`}>
      {row}
      <RowMenu label={t("messenger.menu.for", { name: c.name })} items={menu} phone={phone} onOpen={setMenuOpen} />
    </div>
  );
}

/** Status groups in board order; a group with no contacts is left out. A folded group keeps its header. */
export function ContactGroups({
  list,
  phone,
  sel,
  folded,
  onToggle,
  onPick,
  menuFor,
}: {
  list: Contact[];
  phone: boolean;
  sel: string;
  folded: Record<string, boolean>;
  onToggle: (s: ListGroup) => void;
  onPick: (id: string) => void;
  /** What the "..." button of a row offers; none = no button. */
  menuFor?: (c: Contact) => MenuItem[];
}) {
  const t = useT();
  const live = list.filter((c) => !c.ignored && !c.removed);
  const groups: { s: ListGroup; rows: Contact[] }[] = [
    ...STATUS_ORDER.map((s) => ({ s: s as ListGroup, rows: live.filter((c) => c.status === s) })),
    { s: "ignored" as const, rows: list.filter((c) => c.ignored && !c.removed) },
    { s: "removed" as const, rows: list.filter((c) => c.removed) },
  ].filter((g) => g.rows.length > 0);
  return (
    <>
      {groups.map(({ s, rows }) => {
        // the removed ones stay out of the way until asked for
        const open = s === "removed" ? folded[s] === false : !folded[s];
        return (
          <div key={s} className="ggroup">
            <button type="button" className={`grp${phone ? " p" : ""}`} aria-expanded={open} onClick={() => onToggle(s)}>
              {open ? "▾" : "▸"} {t(`messenger.group.${s}`)} ({rows.length})
            </button>
            {open &&
              rows.map((c) => <ContactRow key={c.id} c={c} phone={phone} on={!phone && c.id === sel} onPick={() => onPick(c.id)} menu={menuFor?.(c)} />)}
          </div>
        );
      })}
    </>
  );
}

/** The groups of the contact list: a status, the ignored ones, the removed ones. */
export type ListGroup = Status | "ignored" | "removed";

/** A centred block for the list: no profiles yet, or a search with no hits. */
export function EmptyBlock({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <div className="etitle">{title}</div>
      {text && <p className="etext">{text}</p>}
      {children}
    </div>
  );
}

/**
 * The chat log: day line, messages, then the system lines (failure, no model, typing, queued or offline).
 * `real` is the engine's chat: `contacts` are the real contacts, `queued` shows the neutral line for a reply
 * that waits, and the gendered offline line is not used.
 */
/** (#446) What the log needs to pin a message and to show what a reply remembered (real mode and the preview). */
export interface ChatMemory {
  chatId: string;
  name: string;
  onPin: (mid: string, pinned: boolean) => void;
  /** Opens the Memory dialog on its facts page. */
  onFacts: () => void;
  /** A line above the log when pinning did not work, and how to dismiss it. */
  notice?: string;
  onNotice: () => void;
}

export function ChatLog({
  c,
  contacts,
  items,
  dayLine,
  typing,
  failed,
  failError,
  noModel,
  queued,
  real,
  loading = false,
  phone,
  onRetry,
  onSettings,
  backdrop,
  memory,
  onInvite,
}: {
  /** The answer to an invitation under a message. */
  onInvite?: (inviteId: string, answer: "yes" | "no") => void;
  memory?: ChatMemory;
  /** (#452) The picture of the place the character is at (Settings > Messenger > "Tell the character where it is"); "" = none. */
  backdrop?: string;
  c: Contact;
  contacts: Contact[];
  items: LogItem[];
  dayLine: string;
  typing: boolean;
  failed: boolean;
  failError?: string;
  noModel: boolean;
  queued: boolean;
  real: boolean;
  phone: boolean;
  /** The chat has not answered yet (#741): "Loading…" instead of "No messages yet". */
  loading?: boolean;
  onRetry: () => void;
  onSettings: () => void;
}) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const n = items.length;
  // Keep the newest line in view when a message is sent or the chat changes.
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [c.id, n, failed, noModel, typing, queued]);

  const name = c.name;
  return (
    <div className={`log${phone ? " p" : ""}${backdrop ? " has-bd" : ""}`} style={backdrop ? ({ "--bd": `url("${backdrop}")` } as CSSProperties) : undefined} ref={ref} role="log">
      {n > 0 ? <div className="sys">{dayLine}</div> : <div className="sys" role={loading ? "status" : undefined}>{t(loading ? "messenger.chatter.loading" : "messenger.emptyLog")}</div>}
      {items.map((m, i) => {
        if (m.kind === "sys") return <div key={i} className="sys">{t(m.key, { name })}</div>;
        if (m.kind === "break") return <div key={i} className="sys brk">{t("messenger.break", { date: breakLabel(m.at, currentLang()) })}</div>;
        const mine = m.who === "me";
        const from = contacts.find((x) => x.id === m.who);
        const who = mine ? t("shell.me") : from?.name ?? m.who;
        const color = mine ? "var(--acct)" : themColor(from?.hue ?? 0);
        return (
          <div key={i} className={`msg${mine ? " is-mine" : ""}`} style={{ "--sp": color } as CSSProperties}>
            <div className="who" style={{ color }}>
              {who}
              <span className="time">{m.time}</span>
              {memory && m.mid && m.text && (
                <button
                  type="button"
                  className={`pin${m.pinned ? " on" : ""}`}
                  aria-label={m.pinned ? t("messenger.pin.unpin") : t("messenger.pin.pin", { name })}
                  title={m.pinned ? t("messenger.pin.unpin") : t("messenger.pin.pin", { name })}
                  onClick={() => memory.onPin(m.mid!, !m.pinned)}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M9 4h6l-1 6 3 3v2h-4v5l-1 1-1-1v-5H7v-2l3-3-1-6z" fill={m.pinned ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                  </svg>
                  {m.pinned && <span>{t("messenger.pin.pinned")}</span>}
                </button>
              )}
            </div>
            {m.text && <div><RichText text={m.text} /></div>}
            {m.image && <MsgPicture image={m.image} />}
            {m.invite && <InviteCard x={m.invite} name={name} onAnswer={onInvite} />}
            {m.agreed && <AgreedNote items={m.agreed} name={name} />}
            {memory && !mine && m.used && <Remembered used={m.used} chatId={memory.chatId} name={name} items={items} onFacts={memory.onFacts} />}
          </div>
        );
      })}
      {memory?.notice && (
        <div className="note" role="alert">
          <span>{memory.notice}</span>
          <button type="button" className="btn" onClick={memory.onNotice}>{t("messenger.memory.close")}</button>
        </div>
      )}
      {failed && (
        <div className="note">
          <span>{t("messenger.failed")}</span>
          {failError && <span className="err">{failError}</span>}
          <button type="button" className="btn" onClick={onRetry}>{t("messenger.retry")}</button>
        </div>
      )}
      {noModel && (
        <div className="note">
          <span>{t("messenger.nomodel")}</span>
          <button type="button" className="btn" onClick={onSettings}>{t("messenger.nomodel.link")}</button>
        </div>
      )}
      {typing && !failed && !noModel && <div className="sys">{t("messenger.typing", { name })}</div>}
      {real ? queued && <div className="sys">{t("messenger.queued", { name })}</div> : c.status === "off" && <div className="sys">{t("messenger.offline", { name })}</div>}
    </div>
  );
}

/**
 * The message box. Enter sends, Shift+Enter adds a line; the send button does nothing on an empty draft.
 * `busy`: a send is in flight, so the button is off (Enter is ignored by the screen).
 */
export function Composer({
  c,
  value,
  phone,
  real,
  busy,
  onChange,
  onSend,
  pic,
  onSticker,
  ignored,
}: {
  /** Set for an ignored contact: the box is replaced by a line and the button that stops ignoring. */
  ignored?: { text: string; button: string; onUndo: () => void };
  /** Who is written to: only the name is used in real mode (a club passes its own name). */
  c: { name: string; of?: string; to?: string };
  value: string;
  phone: boolean;
  real: boolean;
  busy: boolean;
  /** The attach control (button, chip, dialog) of this text box; a club has none (no pictures in clubs). */
  pic?: ReturnType<typeof usePicture>;
  onChange: (v: string) => void;
  onSend: () => void;
  /** A sticker was tapped in the picker (real mode only): it is sent at once. */
  onSticker?: (sticker: Attached) => void;
}) {
  const t = useT();
  const box = useRef<HTMLTextAreaElement>(null);
  const emoji = useEmoji({ target: box, value, onChange, phone, onSticker });
  // The real-mode strings use the plain name: the Ukrainian ones of the preview decline it.
  const label = real ? t("messenger.composer.labelPlain", { name: c.name }) : t("messenger.composer.label", { of: c.of ?? c.name, name: c.name });
  const placeholder = real ? t("messenger.composer.placeholderPlain", { name: c.name }) : t("messenger.composer.placeholder", { to: c.to ?? c.name, name: c.name });
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      onSend();
    }
  };
  if (ignored) {
    return (
      <div className={`comp ign${phone ? " p" : ""}`}>
        <span>{ignored.text}</span>
        <button type="button" className="btn" onClick={ignored.onUndo}>{ignored.button}</button>
      </div>
    );
  }
  if (phone) {
    return (
      <>
        {pic?.chip && <div className="comp-chip">{pic.chip}</div>}
        <div className="comp p">
          {pic?.button}
          {emoji.button}
          <textarea ref={box} className="inp p" rows={1} aria-label={label} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={onKey} />
          <button type="button" className="btn cta" disabled={busy} onClick={onSend}>{t("messenger.composer.send")}</button>
        </div>
        {emoji.tray}
        {pic?.dialog}
      </>
    );
  }
  return (
    <div className="comp">
      {pic?.chip}
      <textarea ref={box} className="inp" aria-label={label} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={onKey} />
      <div className="comp-row">
        {pic?.button}
        {emoji.button}
        <span className="hint">{t("messenger.composer.hint")}</span>
        <button type="button" className="btn cta" disabled={busy} onClick={onSend}>{t("messenger.composer.send")}</button>
      </div>
      {pic?.dialog}
    </div>
  );
}
