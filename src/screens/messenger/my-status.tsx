// Your own status in the Messenger (the flower and the word at the foot of the contact list, and the strip on a phone). Pressing it
// opens a small menu of the five statuses. The messenger plugin keeps the choice (POST /messenger/status, mystatus.json) and reads it: with
// "Do not disturb", "Unavailable" or "Offline" no character opens a conversation. This browser keeps a copy so the next start has no flash.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { useT } from "@/i18n/index";
import { PREVIEW, call } from "@/lib/api";
import { Flower } from "@/components/Flower";
import { STATUS_ORDER, type Status } from "@/mock/status";
import { STATUS_KEY } from "./parts";

export const STATUS_STORE = "social:my-status";

export function parseStatus(raw: string | null): Status {
  return (STATUS_ORDER as string[]).includes(raw ?? "") ? (raw as Status) : "online";
}

const listeners = new Set<() => void>();
let current: Status | null = null;
function read(): Status {
  if (current === null) {
    try {
      current = parseStatus(localStorage.getItem(STATUS_STORE));
    } catch {
      current = "online";
    }
  }
  return current;
}
function write(s: Status, save = true) {
  current = s;
  if (save && !PREVIEW) void call("POST", "/messenger/status", { status: s }).catch(() => undefined);
  try {
    if (s === "online") localStorage.removeItem(STATUS_STORE);
    else localStorage.setItem(STATUS_STORE, s);
  } catch {
    /* kept until the page closes */
  }
  listeners.forEach((f) => f());
}
let synced = false;
/** Once per page: the plugin's status wins over the copy in this browser (another device may have changed it). */
function syncOnce() {
  if (synced || PREVIEW) return;
  synced = true;
  void call<{ status: string }>("GET", "/messenger/status")
    .then((r) => {
      const s = parseStatus(r.status);
      if (s !== read()) write(s, false);
    })
    .catch(() => {
      synced = false;
    });
}
export function useMyStatus(): [Status, (s: Status) => void] {
  useEffect(syncOnce, []);
  const s = useSyncExternalStore((f) => (listeners.add(f), () => void listeners.delete(f)), read, () => "online" as Status);
  return [s, write];
}

const WIDTH = 220;

/** The flower and the word; `phone` writes "My status: ..." and makes the menu items 44 px tall. */
export function MyStatus({ phone }: { phone: boolean }) {
  const t = useT();
  const [status, setStatus] = useMyStatus();
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ x: number; y: number; top: number; flipped: boolean } | null>(null);

  const close = (back = true) => {
    setAt(null);
    if (back) btn.current?.focus();
  };
  const open = () => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    setAt({ x: Math.max(8, Math.min(r.left, window.innerWidth - WIDTH - 8)), y: r.bottom + 4, top: r.top, flipped: false });
  };
  // the status sits at the foot of the list on a desktop: the menu goes above it when the screen ends
  useLayoutEffect(() => {
    if (!at || at.flipped || !menu.current) return;
    const h = menu.current.offsetHeight;
    if (at.y + h > window.innerHeight - 8) setAt({ ...at, y: Math.max(8, at.top - 4 - h), flipped: true });
  }, [at]);
  useEffect(() => {
    if (!at) return;
    (menu.current?.querySelector<HTMLElement>('[aria-checked="true"]') ?? menu.current)?.focus();
    const away = (e: PointerEvent) => {
      if (e.target instanceof Node && (menu.current?.contains(e.target) || btn.current?.contains(e.target))) return;
      close(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    };
    window.addEventListener("pointerdown", away, true);
    window.addEventListener("keydown", key, true);
    window.addEventListener("resize", () => close(false), { once: true });
    return () => {
      window.removeEventListener("pointerdown", away, true);
      window.removeEventListener("keydown", key, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);

  const word = t(STATUS_KEY[status] as never);
  return (
    <>
      <Flower status={status} size={22} />
      <button ref={btn} type="button" className="mystat b" aria-haspopup="menu" aria-expanded={at !== null} onClick={() => (at ? close() : open())}>
        {phone ? t("messenger.myStatus" as never, { status: word } as never) : word} ▾
      </button>
      {at && (
        <div ref={menu} className={`rm-menu${phone ? " p" : ""}`} role="menu" aria-label={t("messenger.myStatus.pick" as never)} tabIndex={-1} style={{ left: at.x, top: at.y, width: WIDTH }}>
          {STATUS_ORDER.map((s) => (
            <button
              key={s}
              type="button"
              role="menuitemradio"
              aria-checked={s === status}
              className={`rm-item st-opt${s === status ? " is-on" : ""}`}
              onClick={() => {
                close();
                setStatus(s);
              }}
            >
              <Flower status={s} size={18} />
              {t(STATUS_KEY[s] as never)}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
