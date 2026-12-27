import { useEffect, useState, type ChangeEvent } from "react";
import "./messenger.css";
import { Avatar } from "@/components/Avatar";
import { Flower } from "@/components/Flower";
import { currentLang, useT } from "@/i18n/index";
import { PREVIEW } from "@/lib/api";
import { scenePicture } from "@/mock/cast-art";
import { useBackLayer } from "@/lib/back-layers";
import { useIsPhone } from "@/lib/use-phone";
import { CONTACTS, LOGS, type Contact, type LogItem } from "@/mock/messenger";
import type { Status } from "@/mock/status";
import { imageShown, usePicture, type Attached } from "@/pictures/use-picture";
import { WinActions, useInWindow } from "@/shell/in-window";
import { useNav } from "@/shell/nav";
import { useYou } from "@/screens/you/store";
import { useLiveMessenger } from "./live";
import { MyStatus } from "./my-status";
import { ChatLog, Composer, ContactGroups, EmptyBlock, STATUS_KEY, type ChatMemory, type ListGroup } from "./parts";
import { PhoneChat, PhoneList } from "./phone";
import { MemoryDialog } from "./memory";
import { ChatterEntry, StoriesBar } from "./community";
import { ChatScene, SceneToggle } from "./scene";
import { ChatVibe } from "./chat-vibe";
import { VIBES } from "@/screens/city/scene-rules";
import { loadScene, saveScene } from "./scene-rules";
import { ClubDialog, ClubInfo, ClubView, ClubsGroup, useClubs } from "./clubs";
import type { Club, Pickable } from "./clubs-model";
import { dayLabel, standingInvite, type Agreement, type AgreementAct, type Invite } from "./real";
import { InviteCard } from "./invite-card";
import { editClub, removeClub } from "./clubs-api";
import type { ContactAct } from "./live";
import type { MenuItem } from "./row-menu";
import { loadSides, saveSides, type Sides } from "./sides";

// Real mode (no `?screen=`): the contacts and chats come from the engine (live.ts, real.ts), and the
// "real" flag below picks the real-mode strings and the layout that is not built yet (Profiles, no free schedule).
// Messenger screen. Preview parameters (shot.cjs, reviewers, the Help guide):
//   screen=messenger                  the default: desktop with Мавка open; phone with the contact list
//   view=chat                         phone only: opens the chat with Перелесник (the phone chat board)
//   state=empty                       no profiles yet: "Import your characters" with Open Profiles
//   state=nohits                      search "Русалка" (no contact has that name): "Nobody named" + Clear search
//   state=offline                     the open chat is with Горпина (offline): the "will be delivered" line
//   state=failed                      the open chat ends with a failed reply and a "Try again" button
//   state=nomodel                     the open chat has the "no model chosen" line with a link to Settings
//   view=clubs                        the contact list with the Clubs group open (phone: the list; desktop: the list beside a chat)
//   view=club                         the club "Вишивка і рушники" open: its log, the header with the Active switch, the members column
//   view=room                         the room "Лісові стежки" (walked into at the park) open as a scene: the member who spoke last on the stage
//   state=noclubs                     no clubs yet (the Clubs group explains what a club is)
//   state=clubsoff                    the global switch (Settings > Community > Clubs) is off: the group and an open club say so
//   state=limited                     the open club says the day's answers to you are used up
//   dialog=newclub | editclub         opens the "New club" dialog, or "Edit club" for the open club (use with view=club)
//   agreed=1                          what was agreed on, under the last line and in the Memory dialog (docs/PROMISES.md)
//   invite=asked|now|yes|no|kept|missed|unanswered   an invitation under the last line of the open chat (docs/INVITES.md)
//   dialog=memory | facts             opens the Memory dialog (#446), or its Facts page, with a made-up ledger
// Combine with the theme and language: ?screen=messenger&view=chat&theme=dark&lang=uk
// The state flags are preview only: they show on whichever chat is open, and "Try again" just hides the line.

type State = "empty" | "nohits" | "offline" | "failed" | "nomodel" | "noclubs" | "clubsoff" | "limited";
const STATES: State[] = ["empty", "nohits", "offline", "failed", "nomodel", "noclubs", "clubsoff", "limited"];
const NOHITS_QUERY = "Русалка";

function readPreview(): { view: string | null; state: State | null; dialog: string | null } {
  try {
    const q = new URLSearchParams(location.search);
    const s = q.get("state");
    return { view: q.get("view"), state: STATES.includes(s as State) ? (s as State) : null, dialog: q.get("dialog") };
  } catch {
    return { view: null, state: null, dialog: null };
  }
}

/** The made-up invitation of the preview: tomorrow evening, right now, or two days ago once it is over. */
function previewInvite(): Invite | null {
  if (!PREVIEW) return null;
  const v = new URLSearchParams(location.search).get("invite") ?? "";
  if (!["asked", "now", "yes", "no", "kept", "missed", "unanswered"].includes(v)) return null;
  const d = new Date();
  d.setMinutes(0, 0, 0);
  if (v === "now") d.setHours(d.getHours() - 1);
  else {
    d.setDate(d.getDate() + (["asked", "yes", "no"].includes(v) ? 1 : -2));
    d.setHours(18);
  }
  return { id: "inv-1", msg: "pm9", place: "cafe", name: "The cafe by the park", stock: true, from: d.getTime(), to: d.getTime() + 3 * 3600000, state: (v === "now" ? "asked" : v) as Invite["state"] };
}

/** The made-up agreements of the preview. */
function previewAgreements(): Agreement[] {
  if (!PREVIEW || !new URLSearchParams(location.search).get("agreed")) return [];
  const uk = currentLang() === "uk";
  const day = (n: number, h: number) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    d.setHours(h, 0, 0, 0);
    return d.getTime();
  };
  return [
    { id: "pm-1", msg: "x", who: "me", kind: "plan", text: uk ? "Олена складає іспит з водіння" : "Olena takes her driving test", due: day(1, 10), hour: true, state: "open" },
    { id: "pm-2", msg: "x", who: "them", kind: "promise", text: uk ? "Записати рецепт чаю з чебрецем" : "Write down the recipe for thyme tea", state: "open" },
    { id: "pm-3", msg: "x", who: "me", kind: "promise", text: uk ? "Розповісти, чим закінчилася книжка" : "Tell how the book ended", due: day(-1, 18), state: "kept" },
  ];
}

function hhmm(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function Messenger() {
  const t = useT();
  const phone = useIsPhone();
  const inWin = useInWindow();
  const { go, openProfile, clubFocus, clearClubFocus, chatFocus, chatDraft, clearChatFocus } = useNav();
  const [pv] = useState(readPreview);
  const real = !PREVIEW;
  // with more than one persona every chat is one persona's: say whose
  const you = useYou();
  const asName = real && you && you.personas.length > 1 ? (you.personas.find((x) => x.id === you.active)?.name ?? "") : "";

  const [query, setQuery] = useState(pv.state === "nohits" ? NOHITS_QUERY : "");
  const [sel, setSel] = useState(() => (PREVIEW ? (pv.state === "offline" ? "horpyna" : pv.view === "chat" ? "pereles" : "mavka") : ""));
  const [open, setOpen] = useState(() => pv.view === "chat" || pv.view === "club" || pv.view === "room"); // phone: is the chat screen showing
  useBackLayer(phone && open, () => setOpen(false), 1);
  const [searchOpen, setSearchOpen] = useState(() => pv.state === "nohits"); // phone: the search row
  const [folded, setFolded] = useState<Record<string, boolean>>({});
  const [sides, setSides] = useState<Sides>(loadSides); // desktop: the list and the card fold away
  const toggleSide = (k: keyof Sides) =>
    setSides((s) => {
      const next = { ...s, [k]: !s[k] };
      saveSides(next);
      return next;
    });
  // a chat as a scene (off by default, the browser keeps the choice); `?scene=1` opens it in the preview
  const [scene, setScene] = useState(() => (PREVIEW ? new URLSearchParams(location.search).get("scene") === "1" : loadScene()));
  const toggleScene = () =>
    setScene((on) => {
      saveScene(!on);
      return !on;
    });
  const [logs, setLogs] = useState<Record<string, LogItem[]>>(LOGS);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(pv.state === "failed");
  const [memOpen, setMemOpen] = useState(() => PREVIEW && (pv.dialog === "memory" || pv.dialog === "facts"));
  // (#446) the Memory dialog opens on its facts page from "Remembered" under a reply; a pin that did not work says why above the log
  const [memStart, setMemStart] = useState<"facts" | undefined>(undefined);
  const [pinNotice, setPinNotice] = useState("");
  // clubs (#368): the open club, and the "New club" / "Edit club" dialog
  const [clubId, setClubId] = useState(() => (PREVIEW && pv.view === "room" ? "cl-2" : PREVIEW && (pv.view === "club" || pv.dialog === "editclub") ? "cl-1" : ""));
  const [clubDlg, setClubDlg] = useState<"new" | "edit" | null>(() => (PREVIEW ? (pv.dialog === "newclub" ? "new" : pv.dialog === "editclub" ? "edit" : null) : null));
  const { list: clubList, reload: reloadClubs } = useClubs();

  // Real mode: the engine's contacts and the open chat (inert in preview, where the mock is used).
  const live = useLiveMessenger(sel, phone ? open : true);
  // the preview keeps ignore and remove in the page; the engine keeps them in real mode
  const [marks, setMarks] = useState<Record<string, "ignored" | "removed">>({});
  const contacts: Contact[] = real ? live.contacts : CONTACTS.map((c) => (marks[c.id] ? { ...c, [marks[c.id]]: true } : c));
  const loading = real && !live.loaded;
  const empty = real ? live.loaded && contacts.length === 0 : pv.state === "empty";
  const noModel = pv.state === "nomodel";

  const cur: Contact | undefined = contacts.find((c) => c.id === sel) ?? contacts.find((c) => !c.removed) ?? contacts[0];
  const curId = cur?.id ?? "";
  const view = live.chat(curId);
  // the mood of the chat: from the engine (with the moods the character allows); in the design preview kept in the page
  const [previewVibes, setPreviewVibes] = useState<Record<string, string>>({});
  const vibe = real ? view.vibe : (previewVibes[curId] ?? "");
  const vibesOpen = real ? view.vibes : VIBES;
  const setVibe = (v: string) => (real ? void live.setVibe(curId, v) : setPreviewVibes((m) => ({ ...m, [curId]: v })));
  const needle = query.trim().toLowerCase();
  const list = empty || loading ? [] : contacts.filter((c) => c.name.toLowerCase().includes(needle));
  // the preview shows an invitation under the last line of the open chat (`invite=`), and keeps the answer in the page
  const [fakeInvite, setFakeInvite] = useState<Invite | null>(previewInvite);
  const [fakeAgreed, setFakeAgreed] = useState<Agreement[]>(previewAgreements);
  const onAgreement = (id: string, act: AgreementAct): Promise<string> => {
    if (real) return live.setAgreement(curId, id, act);
    setFakeAgreed((l) => l.flatMap((x) => (x.id !== id ? [x] : act === "kept" ? [{ ...x, state: "kept" as const }] : [])));
    return Promise.resolve("");
  };
  const mockItems = logs[curId] ?? [];
  const items = real ? view.items : fakeInvite && curId ? [...mockItems, { kind: "msg" as const, who: curId, time: hhmm(), text: currentLang() === "uk" ? "Приходь до кав'ярні біля парку. Я займу стіл біля вікна й чекатиму." : "Come to the cafe by the park. I will take the table by the window and wait.", invite: fakeInvite }] : fakeAgreed.length && mockItems.length ? mockItems.map((x, i) => (i === mockItems.length - 1 && x.kind === "msg" ? { ...x, agreed: fakeAgreed } : x)) : mockItems;
  const onInvite = (inviteId: string, answer: "yes" | "no") => (real ? void live.answerInvite(curId, inviteId, answer) : setFakeInvite((v) => (v ? { ...v, state: answer } : v)));
  const standing = standingInvite(items, Date.now());
  const inviteCard = standing && cur ? <InviteCard x={standing} name={cur.name} onAnswer={onInvite} /> : null;
  const draft = drafts[curId] ?? "";
  // the attach control of the message box; a picture waits for its own chat only
  const pic = usePicture({ phone });
  const clearPic = pic.clear;
  useEffect(() => clearPic(), [curId]);
  const busy = real && view.busy;
  // the place the character is at, blurred behind the scene (the preview stands in the cafe)
  const bd = real ? view.backdrop : scenePicture("cafe");
  const realFailed = view.failed && view.failed.code !== "no-model" ? view.failed : null;
  const failedNote = real ? realFailed !== null && !view.busy : failed;
  const failError = realFailed?.error || undefined;
  const noModelNote = real ? view.failed?.code === "no-model" && !view.busy : noModel;
  // a reply that waits for the contact to come back online (not while a send is in flight)
  const queued = real && view.pending && view.failed === null && !view.busy;
  const dayLine = real ? dayLabel(view.firstAt, Date.now(), currentLang(), t) : t("messenger.today");

  const pick = (id: string) => {
    setSel(id);
    setClubId("");
    setOpen(true);
  };
  const pickClub = (id: string) => {
    setClubId(id);
    setOpen(true);
  };
  const openClub = clubId ? clubList?.clubs.find((c) => c.id === clubId) : undefined;
  // the City's "Walk in" opens the room it made
  useEffect(() => {
    if (!clubFocus) return;
    pickClub(clubFocus);
    clearClubFocus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clubFocus]);
  // Crossings' "Write first" opens the chat with that character
  useEffect(() => {
    if (!chatFocus) return;
    pick(chatFocus);
    if (chatDraft) setDrafts((d) => ({ ...d, [chatFocus]: chatDraft }));
    clearChatFocus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatFocus]);
  // a club that was deleted (here or elsewhere) is not shown any more
  useEffect(() => {
    if (clubId && clubList && !clubList.clubs.some((c) => c.id === clubId)) setClubId("");
  }, [clubId, clubList]);
  const people: Pickable[] = contacts.map((c) => ({ id: c.id, name: c.name, hue: c.hue, picture: c.picture, status: c.status }));
  const clubsGroup = (ph: boolean) => (
    <ClubsGroup list={clubList} phone={ph} selId={ph ? "" : clubId} people={people.length} needle={needle} onPick={pickClub} onNew={() => setClubDlg("new")} onSettings={() => go("settings")} menuFor={clubMenuFor} />
  );
  const clubDialog =
    clubDlg && (clubDlg === "new" || openClub) ? (
      <ClubDialog
        club={clubDlg === "edit" ? openClub : undefined}
        people={people}
        phone={phone}
        onClose={() => setClubDlg(null)}
        onDone={(made) => {
          setClubDlg(null);
          if (made === "removed") setClubId("");
          else if (made) pickClub(made);
          reloadClubs();
        }}
      />
    ) : null;
  // the removed ones are folded until asked for (open = false), the other groups are open until folded
  const toggleGroup = (s: ListGroup) => setFolded((f) => ({ ...f, [s]: s === "removed" ? f[s] === false : !f[s] }));
  const contactAct = (id: string, act: ContactAct) => {
    if (act === "remove" && id === curId) setSel("");
    if (real) {
      void live.setContact(id, act);
      return;
    }
    setMarks((m) => {
      const n = { ...m };
      if (act === "ignore") n[id] = "ignored";
      else if (act === "remove") n[id] = "removed";
      else delete n[id];
      return n;
    });
  };
  const menuFor = (c: Contact): MenuItem[] =>
    c.removed
      ? [{ key: "restore", label: t("messenger.menu.restore"), run: () => contactAct(c.id, "restore") }]
      : [
          c.ignored
            ? { key: "unignore", label: t("messenger.menu.unignore"), run: () => contactAct(c.id, "unignore") }
            : { key: "ignore", label: t("messenger.menu.ignore"), run: () => contactAct(c.id, "ignore") },
          { key: "remove", label: t("messenger.menu.remove"), danger: true, ask: { text: t("messenger.menu.removeAsk", { name: c.name }), confirm: t("messenger.menu.removeYes") }, run: () => contactAct(c.id, "remove") },
        ];
  // a club's menu: mute (it stays, nobody talks) or delete; a room made by the City has none, it ends by itself
  const clubAct = (c: Club, act: "mute" | "unmute" | "delete") => {
    const done = act === "delete" ? removeClub(c.id) : editClub(c.id, { on: act === "unmute" });
    void done.then(() => {
      if (act === "delete" && c.id === clubId) setClubId("");
      reloadClubs();
    });
  };
  const clubMenuFor = (c: Club): MenuItem[] =>
    c.room
      ? []
      : [
          { key: "mute", label: t(c.on ? "messenger.menu.muteClub" : "messenger.menu.unmuteClub"), run: () => clubAct(c, c.on ? "mute" : "unmute") },
          { key: "delete", label: t("messenger.menu.deleteClub"), danger: true, ask: { text: t("messenger.menu.deleteClubAsk", { name: c.name }), confirm: t("messenger.menu.deleteClubYes") }, run: () => clubAct(c, "delete") },
        ];
  // an ignored or removed contact cannot be written to: the message box says so and offers the way back
  const muted = cur && (cur.removed || cur.ignored)
    ? {
        text: t(cur.removed ? "messenger.removed.composer" : "messenger.ignored.composer", { name: cur.name }),
        button: t(cur.removed ? "messenger.menu.restore" : "messenger.menu.unignore"),
        onUndo: () => contactAct(cur.id, cur.removed ? "restore" : "unignore"),
      }
    : undefined;
  const setDraft = (v: string) => setDrafts((d) => ({ ...d, [curId]: v }));
  const send = () => {
    const text = draft.trim();
    const image = pic.attached;
    if ((!text && !image) || !cur) return;
    if (real) {
      if (busy) return; // one message at a time: the composer waits for the answer
      live.send(cur.id, text, image ?? undefined);
    } else {
      setLogs((l) => ({ ...l, [cur.id]: [...(l[cur.id] ?? []), { kind: "msg", who: "me", time: hhmm(), text, ...(image ? { image: imageShown(image) } : {}) }] }));
    }
    setDraft("");
    pic.clear();
  };
  const sendSticker = (sticker: Attached) => {
    if (!cur) return;
    if (real) {
      if (busy) return; // a sticker is a message of its own: one at a time, like text
      live.send(cur.id, "", sticker);
    } else setLogs((l) => ({ ...l, [cur.id]: [...(l[cur.id] ?? []), { kind: "msg", who: "me", time: hhmm(), text: "", image: imageShown(sticker) }] }));
  };
  const retry = () => {
    if (real) live.retry(curId);
    else setFailed(false);
  };
  useEffect(() => {
    if (!PREVIEW) setMemOpen(false);
  }, [curId]);
  const chatMemory: ChatMemory | undefined = cur
    ? {
        chatId: cur.id,
        name: cur.name,
        onPin: (mid, pinned) => {
          setPinNotice("");
          if (PREVIEW) return;
          void live.pin(cur.id, mid, pinned).then((err) => setPinNotice(err === "limit" ? t("messenger.pin.limit") : err ? t("messenger.pin.failed") : ""));
        },
        onFacts: () => {
          setMemStart("facts");
          setMemOpen(true);
        },
        notice: pinNotice,
        onNotice: () => setPinNotice(""),
      }
    : undefined;
  const pinnedList = items
    .filter((x): x is Extract<LogItem, { kind: "msg" }> => x.kind === "msg" && !!x.pinned && !!x.mid)
    .map((x) => ({ id: x.mid!, text: x.text, time: x.time }));
  const memory = cur ? (
    // in the preview the dialog opens from ?dialog=memory or ?dialog=facts, with fake answers
    memOpen && (
      <MemoryDialog
        id={cur.id}
        name={cur.name}
        agreements={real ? view.promises : fakeAgreed}
        onAgreement={onAgreement}
        factCount={view.factCount}
        factPinned={view.factPinned}
        note={view.note}
        edited={view.noteEdited}
        count={view.count}
        phone={phone}
        startAt={PREVIEW && pv.dialog === "facts" ? "facts" : memStart}
        pinned={pinnedList}
        onUnpin={(mid) => (PREVIEW ? Promise.resolve("") : live.pin(cur.id, mid, false))}
        onClose={() => {
          setMemOpen(false);
          setMemStart(undefined);
        }}
        onSave={(text) => (PREVIEW ? Promise.resolve("") : live.saveNote(cur.id, text))}
        onNew={(keep) => (PREVIEW ? Promise.resolve({ error: "", warn: false }) : live.startNew(cur.id, keep))}
        onClear={() => (PREVIEW ? Promise.resolve("") : live.clearChat(cur.id))}
      />
    )
  ) : null;
  const toSettings = () => go("settings");
  const toProfiles = () => go("profiles");
  // Real mode: what is not built yet goes to Profiles (the "+", the profile buttons).
  const toProfilesReal = real ? toProfiles : undefined;
  // "Open profile" goes to this character's own profile, not to the list.
  const toProfileOfCur = real && cur ? () => openProfile(cur.id) : undefined;

  if (phone) {
    const chat = open && !empty && !openClub ? cur : undefined;
    if (open && openClub) {
      return (
        <div className="s-messenger">
          <ClubView id={openClub.id} phone globalOn={clubList?.on ?? false} onBack={() => setOpen(false)} onEdit={() => setClubDlg("edit")} onSettings={toSettings} onChanged={reloadClubs} />
          {clubDialog}
        </div>
      );
    }
    return (
      <div className="s-messenger">
        {chat ? (
          <PhoneChat
            c={chat}
            loading={real && !view.loaded}
            contacts={contacts}
            items={items}
            dayLine={dayLine}
            backdrop={bd}
            draft={draft}
            failed={failedNote}
            failError={failError}
            noModel={noModelNote}
            queued={queued}
            real={real}
            asName={asName}
            busy={busy}
            onDraft={setDraft}
            onSend={send}
            onSticker={sendSticker}
            pic={pic}
            onBack={() => setOpen(false)}
            onRetry={retry}
            onSettings={toSettings}
            scene={scene}
            onScene={toggleScene}
            vibe={vibe}
            vibes={vibesOpen}
            onVibe={setVibe}
            onProfile={toProfileOfCur}
            onMemory={real ? () => setMemOpen(true) : undefined}
            memory={chatMemory}
            onInvite={onInvite}
            invite={inviteCard}
            ignored={muted}
          />
        ) : (
          <PhoneList
            empty={empty}
            real={real}
            loading={loading}
            list={list}
            query={query}
            searchOpen={searchOpen}
            folded={folded}
            onQuery={setQuery}
            onToggleSearch={() => setSearchOpen((o) => !o)}
            onClearSearch={() => setQuery("")}
            onToggleGroup={toggleGroup}
            menuFor={menuFor}
            onPick={pick}
            onProfiles={toProfiles}
            head={clubsGroup(true)}
            top={real || PREVIEW ? <StoriesBar phone /> : null}
            bottom={real || PREVIEW ? <ChatterEntry contacts={contacts} phone /> : null}
          />
        )}
        {memory}
        {clubDialog}
      </div>
    );
  }

  const chatLog = cur ? (
    <ChatLog
      c={cur}
      contacts={contacts}
      items={items}
      dayLine={dayLine}
      backdrop={bd}
      typing={cur.typing || busy}
      failed={failedNote}
      failError={failError}
      noModel={noModelNote}
      queued={queued}
      real={real}
      phone={false}
      loading={real && !view.loaded}
      memory={chatMemory}
      onInvite={onInvite}
      onRetry={retry}
      onSettings={toSettings}
    />
  ) : null;
  const chatComposer = cur ? <Composer c={cur} value={draft} phone={false} real={real} busy={busy} onChange={setDraft} onSend={send} pic={pic} onSticker={sendSticker} ignored={muted} /> : null;
  const search = (
    <input
      className="search"
      type="text"
      aria-label={t("messenger.search.label")}
      placeholder={t("messenger.search.placeholder")}
      value={query}
      onChange={(e: ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
    />
  );

  return (
    <div className="s-messenger">
      {memory}
      {clubDialog}
      <div className={`desk${sides.list ? "" : " list-off"}${sides.info ? "" : " info-off"}`}>
        <aside className="col list">
          {/* in a window the title bar already says "Messenger", so the column's bar carries the search instead */}
          <div className={`tbar${inWin ? " list-tbar" : ""}`}>{inWin ? null : t("messenger.title")}{inWin && !empty && search}</div>
          {!inWin && !empty && search}
          {inWin && !empty && (
            <WinActions scope="s-messenger">
              <button type="button" className="btn" onClick={toProfilesReal} disabled={!toProfilesReal}>+ {t("messenger.addContact")}</button>
            </WinActions>
          )}
          {!empty && <StoriesBar phone={false} />}
          <div className="plist">
            {!empty && !loading && clubsGroup(false)}
            {empty ? (
              <EmptyBlock
                title={t(real ? "messenger.empty.noProfiles" : "messenger.empty.title")}
                text={t(real ? "messenger.empty.noProfilesText" : "messenger.empty.text")}
              >
                <button type="button" className="btn cta" onClick={toProfiles}>{t("messenger.empty.cta")}</button>
              </EmptyBlock>
            ) : loading ? null : list.length === 0 ? (
              <EmptyBlock title={t("messenger.nohits", { q: query.trim() })}>
                <button type="button" className="btn" onClick={() => setQuery("")}>{t("messenger.nohits.clear")}</button>
              </EmptyBlock>
            ) : (
              <ContactGroups list={list} phone={false} sel={clubId ? "" : curId} folded={folded} onToggle={toggleGroup} onPick={pick} menuFor={menuFor} />
            )}
          </div>
          {!empty && <ChatterEntry contacts={contacts} phone={false} />}
          {!empty && (
            <div className="mine">
              <MyStatus phone={false} />
              {!inWin && (
                <button type="button" className="ib" aria-label={t("messenger.addContact")} onClick={toProfilesReal}>
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </button>
              )}
            </div>
          )}
        </aside>

        {openClub ? (
          <>
            <section className="col chat">
              <ClubView id={openClub.id} phone={false} globalOn={clubList?.on ?? false} onBack={() => setClubId("")} onEdit={() => setClubDlg("edit")} onSettings={toSettings} onChanged={reloadClubs} />
            </section>
            <ClubInfo club={openClub} statusOf={(id) => contacts.find((c) => c.id === id)?.status} onEdit={() => setClubDlg("edit")} />
          </>
        ) : empty || !cur ? (
          <>
            <section className="col chat" />
            <aside className="col info" />
          </>
        ) : (
          <>
            <section className="col chat">
              <div className="tbar chat-tbar">
                <Avatar name={cur.name} hue={cur.hue} size={36} dim={cur.status === "off"} picture={cur.picture} />
                <div className="hcol">
                  <span className="hname">{cur.name}</span>
                  <span className="hsub">
                    {t(STATUS_KEY[cur.status])}
                    {cur.note && <> · {cur.note}</>}
                    {asName && <> · {t("messenger.head.as", { name: asName })}</>}
                  </span>
                </div>
                <ChatVibe value={vibe} open={vibesOpen} onChange={setVibe} />
                <SceneToggle on={scene} onToggle={toggleScene} />
              </div>
              {scene ? (
                <ChatScene c={cur} items={items} backdrop={bd} typing={cur.typing || busy} failed={failedNote} failError={failError} noModel={noModelNote} queued={queued} real={real} phone={false} onRetry={retry} onSettings={toSettings} history={chatLog} composer={<>{inviteCard}{chatComposer}</>} />
              ) : (
                <>
                  {chatLog}
                  {chatComposer}
                </>
              )}
            </section>

            <aside className="col info">
              <Avatar name={cur.name} hue={cur.hue} size={112} radius={10} dim={cur.status === "off"} picture={cur.picture} />
              <div className="nm">{cur.name}</div>
              <div className="st">
                <Flower status={cur.status} size={20} />
                {t(STATUS_KEY[cur.status])}
              </div>
              <div>
                <div className="k">{t("messenger.info.schedule")}</div>
                <p>{cur.schedule}</p>
              </div>
              <div>
                <div className="k">{t("messenger.info.reply")}</div>
                <p>{cur.reply}</p>
              </div>
              {!real && (
                <div>
                  <div className="k">{t("messenger.info.first")}</div>
                  <p>{cur.first}</p>
                </div>
              )}
              {real && (
                <div>
                  <div className="k">{t("messenger.info.memory")}</div>
                  <p className={view.note ? "mem-note" : "mem-none"}>{view.note || t("messenger.memory.none")}</p>
                  <button type="button" className="btn wide mem-open" onClick={() => setMemOpen(true)}>{t("messenger.memory.open")}</button>
                </div>
              )}
              <button type="button" className="btn wide" onClick={toProfileOfCur}>{t("messenger.info.open")}</button>
            </aside>
          </>
        )}
        <SideHandle side="list" open={sides.list} onToggle={() => toggleSide("list")} />
        <SideHandle side="info" open={sides.info} onToggle={() => toggleSide("info")} />
      </div>
    </div>
  );
}

/** The tab on the edge of a side that folds it away or brings it back; it rides the edge while the side slides. */
function SideHandle({ side, open, onToggle }: { side: keyof Sides; open: boolean; onToggle: () => void }) {
  const t = useT();
  const label = t(`messenger.side.${open ? "hide" : "show"}.${side}`);
  // the arrow points where the side goes (open) or where it comes from (folded)
  const left = (side === "list") === open;
  return (
    <button type="button" className={`side-h is-${side}`} aria-expanded={open} aria-label={label} title={label} onClick={onToggle}>
      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
        <path d={left ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
