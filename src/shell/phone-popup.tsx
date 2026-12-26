// The Phone (concept board B1 merged into M1): a phone picture with the talking places and the sites as apps, beside the rail on a desktop and above the
// bottom tabs on a phone. An app opens its place (on a desktop, a window over the map) and the Phone goes away; a stub app (Bank, Work) is
// dimmed and says "coming later". Esc, a press outside or the Phone button puts it away.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useT } from "@/i18n/index";
import { useBackLayer } from "@/lib/back-layers";
import { useIsPhone } from "@/lib/use-phone";
import { RailIcon, TabIcon } from "@/shell/icons";
import { useNav, type Tab } from "@/shell/nav";
import { PHONE_APPS, type PhoneApp } from "@/shell/phone-apps";

const HUE: Record<PhoneApp["id"], string> = {
  messenger: "var(--hue-messenger)",
  forum: "var(--hue-forum)",
  crossings: "var(--hue-crossings)",
  sites: "var(--hue-sites)",
  bank: "var(--hue-own)",
  work: "var(--hue-city)",
  delivery: "var(--hue-profiles)",
  calendar: "var(--hue-roleplay)",
};

function clock(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function AppIcon({ app }: { app: PhoneApp }) {
  if (app.id === "bank" || app.id === "work" || app.id === "delivery" || app.id === "calendar") return <RailIcon name={app.id} size={26} />;
  return <TabIcon tab={app.id} size={26} />;
}

export function PhonePopup({ onClose, go, badgeOf }: { onClose: () => void; go: (t: Tab) => void; badgeOf: (t: Tab) => number }) {
  const t = useT();
  const { openCalendar, openVenue } = useNav();
  const box = useRef<HTMLElement>(null);
  const [time, setTime] = useState(clock);
  useBackLayer(useIsPhone(), onClose, 3);
  useEffect(() => {
    const id = window.setInterval(() => setTime(clock()), 20_000);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>("button:not([aria-disabled])")?.focus({ preventScroll: true });
    const out = (e: MouseEvent) => {
      const el = e.target as Element | null;
      // the Phone button (rail or bottom tab) toggles the phone itself, so a press on it is not "outside"
      if (!box.current?.contains(el) && !el?.closest('[data-tab="phone"]')) onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    document.addEventListener("mousedown", out);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", out);
      document.removeEventListener("keydown", key);
      // focus goes back to the rail's button, unless an app was opened and its window took it
      if (prev && document.activeElement === document.body) prev.focus?.({ preventScroll: true });
    };
  }, [onClose]);

  const open = (app: PhoneApp) => {
    if (!app.tab) return;
    onClose();
    if (app.id === "calendar") openCalendar();
    else if (app.id === "work") openVenue();
    else go(app.tab);
  };

  return (
    <section ref={box} className="phone-pop" role="dialog" aria-label={t("shell.phone")}>
      <div className="phone-sc">
        <div className="phone-notch" aria-hidden="true" />
        <div className="phone-status" aria-hidden="true">
          <b>{time}</b>
          <span>Social</span>
        </div>
        <div className="phone-apps" role="group" aria-label={t("shell.phone.apps")}>
          {PHONE_APPS.map((app) => {
            const label = t((app.tab && !app.shortcut ? `shell.${app.id}` : `shell.phone.${app.id}`) as never);
            const n = app.tab && !app.shortcut ? badgeOf(app.tab) : 0;
            return (
              <button
                key={app.id}
                type="button"
                data-app={app.id}
                className={`phone-app${app.tab ? "" : " is-soon"}`}
                aria-disabled={app.tab ? undefined : true}
                title={app.tab ? label : `${label}: ${t("shell.soon")}`}
                style={{ "--h": HUE[app.id] } as CSSProperties}
                onClick={() => open(app)}
              >
                <i><AppIcon app={app} /></i>
                <span className="phone-lab">{label}{!app.tab && <small>{t("shell.soon")}</small>}</span>
                {n > 0 && <span className="ri-badge phone-badge">{n}</span>}
              </button>
            );
          })}
        </div>
        <button type="button" className="phone-home" aria-label={t("shell.phone.close")} title={t("shell.phone.close")} onClick={onClose}>
          <span aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
