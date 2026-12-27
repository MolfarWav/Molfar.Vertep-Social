// Phone layouts (below 768 px): the contact list under the shell's top bar and
// tabs, and the full-screen chat that hides both and has a back button.
import type { ChangeEvent, ReactNode } from "react";
import { Avatar } from "@/components/Avatar";
import { Flower } from "@/components/Flower";
import { BarActions, useChrome } from "@/shell/nav";
import { useT } from "@/i18n/index";
import type { Contact, LogItem } from "@/mock/messenger";
import type { Status } from "@/mock/status";
import type { Attached, usePicture } from "@/pictures/use-picture";
import { MyStatus } from "./my-status";
import { ChatScene, SceneToggle } from "./scene";
import { ChatVibe } from "./chat-vibe";
import { ChatLog, Composer, ContactGroups, EmptyBlock, STATUS_KEY, type ChatMemory, type ListGroup } from "./parts";
import type { MenuItem } from "./row-menu";

export interface PhoneListProps {
  empty: boolean;
  /** Real mode: the empty block says "No profiles yet". */
  real: boolean;
  /** Real mode, before the contact list has answered: no empty block and no hits. */
  loading: boolean;
  list: Contact[];
  query: string;
  searchOpen: boolean;
  folded: Record<string, boolean>;
  onQuery: (q: string) => void;
  onToggleSearch: () => void;
  onClearSearch: () => void;
  onToggleGroup: (s: ListGroup) => void;
  menuFor?: (c: Contact) => MenuItem[];
  onPick: (id: string) => void;
  onProfiles: () => void;
  /** Under the status bar (the stories) and under the contacts (characters talk). */
  top?: ReactNode;
  bottom?: ReactNode;
  /** The first thing in the contact list (the Clubs group). */
  head?: ReactNode;
}

export function PhoneList(p: PhoneListProps) {
  const t = useT();
  return (
    <div className="pscreen">
      {!p.empty && (
        <BarActions>
          <button
            type="button"
            className="ib big"
            aria-label={t("shell.search")}
            aria-expanded={p.searchOpen}
            aria-controls="messenger-search"
            onClick={p.onToggleSearch}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="6" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M16 16l4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </BarActions>
      )}
      {!p.empty && (
        <div className="mine p">
          <MyStatus phone />
        </div>
      )}
      {!p.empty && p.top}
      {!p.empty && p.searchOpen && (
        <div className="sbar">
          <input
            id="messenger-search"
            className="search"
            type="text"
            aria-label={t("messenger.search.label")}
            placeholder={t("messenger.search.placeholder")}
            value={p.query}
            onChange={(e: ChangeEvent<HTMLInputElement>) => p.onQuery(e.target.value)}
          />
        </div>
      )}
      <div className="plist">
        {!p.empty && !p.loading && p.head}
        {p.empty ? (
          <EmptyBlock
            title={t(p.real ? "messenger.empty.noProfiles" : "messenger.empty.title")}
            text={t(p.real ? "messenger.empty.noProfilesText" : "messenger.empty.text")}
          >
            <button type="button" className="btn cta" onClick={p.onProfiles}>{t("messenger.empty.cta")}</button>
          </EmptyBlock>
        ) : p.loading ? null : p.list.length === 0 ? (
          <EmptyBlock title={t("messenger.nohits", { q: p.query.trim() })}>
            <button type="button" className="btn" onClick={p.onClearSearch}>{t("messenger.nohits.clear")}</button>
          </EmptyBlock>
        ) : (
          <ContactGroups list={p.list} phone sel="" folded={p.folded} onToggle={p.onToggleGroup} onPick={p.onPick} menuFor={p.menuFor} />
        )}
      </div>
      {!p.empty && p.bottom}
    </div>
  );
}

export interface PhoneChatProps {
  /** Set when the contact is ignored or removed: the message box becomes a line with a way back. */
  ignored?: { text: string; button: string; onUndo: () => void };
  c: Contact;
  /** The active persona's name when there is more than one: whose chat this is. */
  asName?: string;
  contacts: Contact[];
  items: LogItem[];
  dayLine: string;
  /** (#452) The picture of the place the character is at ("" = none). */
  backdrop?: string;
  draft: string;
  failed: boolean;
  failError?: string;
  noModel: boolean;
  queued: boolean;
  real: boolean;
  /** The chat has not answered yet (#741). */
  loading?: boolean;
  busy: boolean;
  onDraft: (v: string) => void;
  onSend: () => void;
  /** A sticker tapped in the picker: sent at once (real mode). */
  onSticker?: (sticker: Attached) => void;
  /** The attach control of the message box. */
  pic: ReturnType<typeof usePicture>;
  onBack: () => void;
  onRetry: () => void;
  onSettings: () => void;
  /** Real mode: the profile button goes to Profiles. */
  onProfile?: () => void;
  /** The chat as a scene: on or off, and the switch. */
  scene?: boolean;
  onScene?: () => void;
  /** The mood of the chat, the moods the character allows, and the change. */
  vibe?: string;
  vibes?: readonly string[];
  onVibe?: (v: string) => void;
  /** Real mode: opens the memory and conversation dialog. */
  onMemory?: () => void;
  /** The answer to an invitation, and the card that stands over the message box when the chat is a scene. */
  onInvite?: (inviteId: string, answer: "yes" | "no") => void;
  invite?: ReactNode;
  /** (#446) Pinning and "Remembered" in the log. */
  memory?: ChatMemory;
}

/** The chat on phone. Mounting it hides the top bar and the tabs; unmounting (back) shows them again. */
export function PhoneChat(p: PhoneChatProps) {
  useChrome({ bar: false, tabs: false });
  const t = useT();
  const c = p.c;
  const statusWord = t(STATUS_KEY[c.status]);
  const log = (
    <ChatLog
      c={c}
      contacts={p.contacts}
      items={p.items}
      dayLine={p.dayLine}
      backdrop={p.backdrop}
      typing={c.typing || p.busy}
      failed={p.failed}
      failError={p.failError}
      noModel={p.noModel}
      queued={p.queued}
      real={p.real}
      phone
      loading={p.loading}
      memory={p.memory}
      onInvite={p.onInvite}
      onRetry={p.onRetry}
      onSettings={p.onSettings}
    />
  );
  const composer = <Composer c={c} value={p.draft} phone real={p.real} busy={p.busy} onChange={p.onDraft} onSend={p.onSend} pic={p.pic} onSticker={p.onSticker} ignored={p.ignored} />;
  return (
    <div className="pscreen">
      <div className="hd">
        <button type="button" className="ib flat" aria-label={t("messenger.back")} onClick={p.onBack}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <Avatar name={c.name} hue={c.hue} size={36} dim={c.status === "off"} picture={c.picture} />
        <div className="hcol">
          <span className="hname">{c.name}</span>
          <span className="hsub">
            <Flower status={c.status} size={14} />
            {statusWord}
            {p.asName && <> · {t("messenger.head.as", { name: p.asName })}</>}
          </span>
        </div>
        {p.onScene && <SceneToggle on={!!p.scene} onToggle={p.onScene} />}
        {p.onMemory && (
          <button type="button" className="ib flat" aria-label={t("messenger.memory.open")} title={t("messenger.memory.open")} onClick={p.onMemory}>
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 4h10a2 2 0 0 1 2 2v14H8a2 2 0 0 1-2-2zM6 18a2 2 0 0 1 2-2h10M10 8h5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
        <button
          type="button"
          className="ib flat"
          aria-label={p.real ? t("messenger.profile.labelPlain", { name: c.name }) : t("messenger.profile.label", { of: c.of, name: c.name })}
          onClick={p.onProfile}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <path d="M12 11v6M12 7.5h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      {(c.note || p.onVibe) && (
        <div className="subrow">
          <span className="subrow-note">{c.note}</span>
          {p.onVibe && <ChatVibe value={p.vibe ?? ""} open={p.vibes ?? []} onChange={p.onVibe} />}
        </div>
      )}
      {p.scene ? (
        <ChatScene c={c} items={p.items} backdrop={p.backdrop ?? ""} typing={c.typing || p.busy} failed={p.failed} failError={p.failError} noModel={p.noModel} queued={p.queued} real={p.real} phone onRetry={p.onRetry} onSettings={p.onSettings} history={log} composer={<>{p.invite}{composer}</>} />
      ) : (
        <>
          {log}
          {composer}
        </>
      )}
    </div>
  );
}
