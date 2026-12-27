// Real mode of the Messenger screen: the contact list (polled every 20 s), the open chat, sends and
// retries. Preview mode (`?screen=`) never calls the engine: every effect here returns early there.
import { useCallback, useEffect, useRef, useState } from "react";
import { PREVIEW, call } from "@/lib/api";
import { currentLang, useT } from "@/i18n/index";
import type { Contact, LogItem } from "@/mock/messenger";
import { imageBody, imageShown, type Attached } from "@/pictures/use-picture";
import { refreshImages } from "@/pictures/worker";
import { useNav } from "@/shell/nav";
import { ensureYou, useYou } from "@/screens/you/store";
import {
  EMPTY_CHAT,
  type AgreementAct,
  chatView,
  clock,
  contactFromEngine,
  type ChatView,
  type EngineAnswer,
  type EngineChat,
  type EngineContact,
  type EngineFailure,
} from "./real";

const POLL_MS = 20000;

export interface LiveMessenger {
  /** The engine's contact list has answered at least once. */
  loaded: boolean;
  contacts: Contact[];
  /** The chat of a contact (an empty view until it is loaded). */
  chat: (id: string) => ChatView;
  send: (id: string, text: string, image?: Attached) => void;
  retry: (id: string) => void;
  /** Memory and conversation (issue #333): each resolves with "" when it worked, or the error text. */
  saveNote: (id: string, text: string) => Promise<string>;
  /** A new conversation; `keepNote` folds what is not in the note yet into it first (a model call). `warn` = the note could not be updated. */
  startNew: (id: string, keepNote: boolean) => Promise<{ error: string; warn: boolean }>;
  /** The mood of the chat ("" = none): one prompt line for the character. */
  setVibe: (id: string, vibe: string) => Promise<string>;
  /** The answer to an invitation of the character: "" when it was taken, else "failed" (it is over). */
  /** The user's hand on an agreement: done, called off, deleted. */
  setAgreement: (id: string, promise: string, act: AgreementAct) => Promise<string>;
  answerInvite: (id: string, invite: string, answer: "yes" | "no") => Promise<string>;
  clearChat: (id: string) => Promise<string>;
  /** (#446) Pins or unpins a message: "" when it worked, "limit" at 20 pinned, else "failed". */
  pin: (id: string, messageId: string, pinned: boolean) => Promise<string>;
  /** Ignores or removes a contact, or undoes it: "" when it worked, else "failed". Removing deletes the chats. */
  setContact: (id: string, act: ContactAct) => Promise<string>;
}

export type ContactAct = "ignore" | "unignore" | "remove" | "restore";

/**
 * `sel` is the selected contact (the first one when none is selected); `open` is whether its chat is shown
 * (always on desktop, only the chat screen on phone). The chat of the shown contact is loaded, and marked read
 * when it was unread. The tab badge counts the unread contacts.
 */
export function useLiveMessenger(sel: string, open: boolean): LiveMessenger {
  const t = useT();
  const { setBadges } = useNav();
  const [raw, setRaw] = useState<EngineContact[] | null>(null);
  const [chats, setChats] = useState<Record<string, ChatView>>({});
  // Guards against a second send while one is in flight, and keeps a chat load from replacing the optimistic log.
  const busy = useRef<Record<string, boolean>>({});
  const alive = useRef(true);
  const rawRef = useRef<EngineContact[] | null>(null);
  const shownRef = useRef<string | undefined>(undefined);

  const shown = open && raw ? (raw.find((c) => c.id === sel) ?? raw[0])?.id : undefined;

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    rawRef.current = raw;
  }, [raw]);
  useEffect(() => {
    shownRef.current = shown;
  }, [shown]);

  const loadContacts = useCallback(async () => {
    try {
      const r = await call<{ contacts: EngineContact[] }>("GET", "/messenger/contacts");
      if (alive.current) setRaw(r.contacts);
    } catch {
      // keep the last list; the next poll asks again
    }
  }, []);

  const loadChat = useCallback(async (id: string) => {
    if (busy.current[id]) return;
    try {
      const r = await call<{ chat: EngineChat }>("GET", `/messenger/chat?id=${encodeURIComponent(id)}`);
      if (alive.current && !busy.current[id]) setChats((c) => ({ ...c, [id]: chatView(r.chat, id) }));
      // a picture a character asked for waits for the page to draw it: wake the worker
      if (r.chat.messages.some((m) => m.image?.state === "pending")) refreshImages();
    } catch {
      // keep what the chat shows; a chat that never loaded stops saying "Loading…"
      if (alive.current) setChats((c) => (c[id] ? c : { ...c, [id]: { ...EMPTY_CHAT, loaded: true } }));
    }
  }, []);

  // Every chat belongs to a pair (the character and the active persona): another persona is another set of chats, so what was loaded goes
  // and the lists are asked again at once.
  const you = useYou();
  const persona = you?.active ?? "";
  const lastPersona = useRef(persona);
  useEffect(() => {
    if (!PREVIEW) ensureYou();
  }, []);
  useEffect(() => {
    if (PREVIEW || lastPersona.current === persona) return;
    lastPersona.current = persona;
    setChats({});
    void loadContacts();
    const id = shownRef.current;
    if (id) void loadChat(id);
  }, [persona, loadContacts, loadChat]);

  // Contacts every 20 s while the screen is mounted; the shown chat comes along, so a reply that arrives
  // in the background shows without a reselect.
  useEffect(() => {
    if (PREVIEW) return;
    const tick = () => {
      void loadContacts();
      const id = shownRef.current;
      if (id) void loadChat(id);
    };
    tick();
    const timer = setInterval(tick, POLL_MS);
    return () => clearInterval(timer);
  }, [loadContacts, loadChat]);

  // The shown contact: load its chat, and mark it read when it was unread.
  useEffect(() => {
    if (PREVIEW || !shown) return;
    void loadChat(shown);
    if (rawRef.current?.find((c) => c.id === shown)?.unread) {
      setRaw((r) => r?.map((c) => (c.id === shown ? { ...c, unread: false } : c)) ?? r);
      void call("POST", "/messenger/read", { id: shown }).catch(() => undefined);
    }
  }, [shown, loadChat]);

  const unread = raw?.filter((c) => c.unread).length ?? 0;
  useEffect(() => {
    if (!PREVIEW) setBadges({ messenger: unread });
  }, [unread, setBadges]);

  const settle = useCallback(
    (id: string, request: Promise<EngineAnswer>) => {
      request
        .catch((e: unknown): EngineAnswer => ({ ok: false, error: e instanceof Error ? e.message : String(e) }))
        .then((ans) => {
          busy.current[id] = false;
          if (!alive.current) return;
          setChats((c) => {
            const prev = c[id] ?? EMPTY_CHAT;
            const base = ans.chat ? chatView(ans.chat, id, prev?.backdrop) : prev;
            const failed: EngineFailure | null = ans.ok
              ? base.failed
              : { error: ans.error ?? "", ...(ans.code === "no-model" ? { code: "no-model" as const } : {}) };
            return { ...c, [id]: { ...base, failed, busy: false, loaded: true } };
          });
          void loadContacts();
        });
    },
    [loadContacts],
  );

  const send = useCallback(
    (id: string, text: string, image?: Attached) => {
      if (busy.current[id]) return;
      busy.current[id] = true;
      const at = Date.now();
      setChats((c) => {
        const prev = c[id] ?? EMPTY_CHAT;
        const mine: LogItem = { kind: "msg", who: "me", time: clock(at), text, ...(image ? { image: imageShown(image) } : {}) };
        return { ...c, [id]: { ...prev, items: [...prev.items, mine], firstAt: prev.firstAt ?? at, failed: null, busy: true } };
      });
      settle(id, call<EngineAnswer>("POST", "/messenger/send", { id, text, ...(image ? { image: imageBody(image) } : {}) }));
    },
    [settle],
  );

  const retry = useCallback(
    (id: string) => {
      if (busy.current[id]) return;
      busy.current[id] = true;
      setChats((c) => ({ ...c, [id]: { ...(c[id] ?? EMPTY_CHAT), failed: null, busy: true } }));
      settle(id, call<EngineAnswer>("POST", "/messenger/retry", { id }));
    },
    [settle],
  );

  /** Runs a call that answers with a whole chat, and shows that chat. */
  const chatCall = useCallback(
    async (id: string, path: string, body: object): Promise<EngineAnswer> => {
      try {
        const ans = await call<EngineAnswer>("POST", path, { id, ...body });
        if (ans.chat && alive.current) setChats((c) => ({ ...c, [id]: chatView(ans.chat as EngineChat, id, c[id]?.backdrop) }));
        void loadContacts();
        return ans;
      } catch (e) {
        return { ok: false, error: e instanceof Error ? e.message : String(e) };
      }
    },
    [loadContacts],
  );
  const saveNote = useCallback(async (id: string, text: string) => ((await chatCall(id, "/messenger/summary", { text })).ok ? "" : "failed"), [chatCall]);
  const startNew = useCallback(
    async (id: string, keepNote: boolean) => {
      const ans = await chatCall(id, "/messenger/new", { keepNote });
      return { error: ans.ok ? "" : ans.error || "failed", warn: ans.warn === "note" };
    },
    [chatCall],
  );
  const setVibe = useCallback(async (id: string, vibe: string) => ((await chatCall(id, "/messenger/vibe", { vibe })).ok ? "" : "failed"), [chatCall]);
  const answerInvite = useCallback(async (id: string, invite: string, answer: "yes" | "no") => ((await chatCall(id, "/messenger/invite", { invite, answer })).ok ? "" : "failed"), [chatCall]);
  const setAgreement = useCallback(async (id: string, promise: string, act: AgreementAct) => ((await chatCall(id, "/messenger/promise", { promise, act })).ok ? "" : "failed"), [chatCall]);
  const clearChat = useCallback(async (id: string) => ((await chatCall(id, "/messenger/clear", {})).ok ? "" : "failed"), [chatCall]);
  const pin = useCallback(
    async (id: string, messageId: string, pinned: boolean) => {
      const ans = await chatCall(id, "/messenger/pin", { messageId, pinned });
      return ans.ok ? "" : /too many/.test(ans.error ?? "") ? "limit" : "failed";
    },
    [chatCall],
  );

  const setContact = useCallback(
    async (id: string, act: ContactAct) => {
      try {
        await call("POST", "/messenger/contact", { id, act });
        // a removed contact's chat is gone: the screen forgets what it loaded
        if (act === "remove" && alive.current) setChats((c) => {
          const { [id]: _gone, ...rest } = c;
          return rest;
        });
        await loadContacts();
        return "";
      } catch {
        return "failed";
      }
    },
    [loadContacts],
  );

  const lang = currentLang();
  const contacts = raw ? raw.map((e) => contactFromEngine(e, lang, t)) : [];

  return {
    loaded: raw !== null,
    contacts,
    chat: (id: string) => chats[id] ?? EMPTY_CHAT,
    send,
    retry,
    saveNote,
    startNew,
    setVibe,
    answerInvite,
    setAgreement,
    clearChat,
    pin,
    setContact,
  };
}
