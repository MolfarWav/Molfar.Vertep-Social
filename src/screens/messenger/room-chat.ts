// The state of one open club or room: its chat (loaded now and every 15 s), the user's draft, sending, and leaving. Shared by the Messenger's
// `ClubView` and the City's place scene, so a room behaves the same wherever it is shown. The calls are in clubs-api.ts (a fake in the preview).
import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { PREVIEW } from "@/lib/api";
import { loadClubChat, removeClub, sendToClub } from "./clubs-api";
import type { ClubChat, ClubMessage } from "./clubs-model";

const CHAT_POLL_MS = 15000;

export interface RoomChat {
  chat: ClubChat | null;
  setChat: Dispatch<SetStateAction<ClubChat | null>>;
  draft: string;
  setDraft: (v: string) => void;
  busy: boolean;
  queued: boolean;
  err: string;
  setErr: (v: string) => void;
  load: () => Promise<void>;
  send: () => Promise<void>;
  /** Ends a room (or removes a club): true when it is gone. */
  leave: () => Promise<boolean>;
}

/** `onChanged` is called after a message is sent or the club is left (the list should be asked again). */
export function useRoomChat(id: string, onChanged: () => void): RoomChat {
  const [chat, setChat] = useState<ClubChat | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [queued, setQueued] = useState(false);
  const [err, setErr] = useState("");
  const inFlight = useRef(false);
  const alive = useRef(true);

  const load = useCallback(async () => {
    if (inFlight.current) return;
    const c = await loadClubChat(id);
    if (alive.current && c && !inFlight.current) setChat(c);
  }, [id]);

  useEffect(() => {
    alive.current = true;
    setChat(null);
    setDraft("");
    setQueued(false);
    setErr("");
    void load();
    const timer = setInterval(() => void load(), CHAT_POLL_MS);
    return () => {
      alive.current = false;
      clearInterval(timer);
    };
  }, [id, load]);

  const send = async () => {
    const text = draft.trim();
    if (!text || inFlight.current || !chat) return;
    inFlight.current = true;
    setBusy(true);
    setErr("");
    setQueued(false);
    setDraft("");
    const mine: ClubMessage = { id: `tmp-${Date.now()}`, by: "me", name: "", hue: 210, picture: "", at: Date.now(), text, mine: true };
    setChat((c) => (c ? { ...c, messages: [...c.messages, mine] } : c));
    const r = await sendToClub(id, text);
    inFlight.current = false;
    if (!alive.current) return;
    setBusy(false);
    if (r.chat) setChat(r.chat);
    else if (!PREVIEW) await load();
    setErr(r.error);
    setQueued(r.queued);
    onChanged();
  };

  const leave = async (): Promise<boolean> => {
    const e = await removeClub(id);
    if (e) {
      setErr(e);
      return false;
    }
    onChanged();
    return true;
  };

  return { chat, setChat, draft, setDraft, busy, queued, err, setErr, load, send, leave };
}
