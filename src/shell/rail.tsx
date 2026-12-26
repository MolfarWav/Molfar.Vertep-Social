// The desktop rail (concept board M1): the places of the app in groups down the left side, each with a square in its own hue (the same hues
// as the phone's tab icons). The Phone icon opens a phone picture whose apps (Messenger, Forum, Crossings, Sites) open those places' windows.
// At the foot: the bell (replies to you, it opens the Forum on them) and "More", a small
// menu with Your profile, Lore and Settings. The phone keeps its bottom tabs.
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { Logo } from "@/components/Logo";
import { useT } from "@/i18n/index";
import { sceneAllows, useNav, type Tab } from "@/shell/nav";
import { Gear, RailIcon, TabIcon } from "@/shell/icons";
import { inPhone, phoneBadge } from "@/shell/phone-apps";

/** "phone" is no place: it opens the Phone popup, whose apps (Messenger, Forum, Crossings, Sites) open the places' windows. */
/** "apartment" is no place either: it opens the user's flat over the map. */
type Entry = Tab | "phone" | "apartment";

/** The groups of the rail, top to bottom: the city, the phone (the talking places and the sites), the people and their writing, the user's flat. */
export const RAIL_GROUPS: Entry[][] = [["city"], ["phone"], ["journal", "profiles"], ["apartment"]];

export function Rail({ tab, go, badgeOf, mail, onMail, name, hue, picture, phoneOpen, onPhone, onApartment }: { tab: Tab; go: (t: Tab) => void; badgeOf: (t: Tab) => number; mail: number; onMail: () => void; name: string; hue: number; picture?: string; phoneOpen: boolean; onPhone: () => void; onApartment: () => void }) {
  const t = useT();
  // while a City scene goes, the shut places are dimmed; pressing one still says why
  const { inScene } = useNav();
  const shut = (off: boolean) => (off ? { "aria-disabled": true, title: t("shell.sceneLock") } : {});
  const [menu, setMenu] = useState<{ left: number; bottom: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menu) return;
    const shut = () => setMenu(null);
    const out = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) shut();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      shut();
      opener.current?.focus();
    };
    box.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    document.addEventListener("mousedown", out);
    document.addEventListener("keydown", key);
    window.addEventListener("resize", shut);
    return () => {
      document.removeEventListener("mousedown", out);
      document.removeEventListener("keydown", key);
      window.removeEventListener("resize", shut);
    };
  }, [menu !== null]);
  const item = (x: Entry) => {
    if (x === "phone") {
      const n = phoneBadge(badgeOf);
      // lit while it is open and while one of its apps is the front window
      const lit = phoneOpen || inPhone(tab);
      return (
        <button key={x} type="button" data-tab="phone" className={`ri${lit ? " on" : ""}`} aria-haspopup="dialog" aria-expanded={phoneOpen} onClick={onPhone}>
          <i><RailIcon name="phone" size={20} /></i>
          <span className="ri-lab">{t("shell.phone")}</span>
          {n > 0 && <span className="ri-badge">{n}</span>}
        </button>
      );
    }
    if (x === "apartment") {
      return (
        <button key={x} type="button" data-tab={x} className="ri" onClick={onApartment} {...shut(inScene)}>
          <i><RailIcon name="apartment" size={20} /></i>
          <span className="ri-lab">{t("shell.apartment")}</span>
        </button>
      );
    }
    return (
      <button key={x} type="button" data-tab={x} className={`ri${tab === x ? " on" : ""}`} aria-current={tab === x ? "page" : undefined} onClick={() => go(x)} {...shut(inScene && !sceneAllows(x))}>
        <i><TabIcon tab={x} size={20} /></i>
        <span className="ri-lab">{t(`shell.${x}`)}</span>
        {badgeOf(x) > 0 && <span className="ri-badge">{badgeOf(x)}</span>}
      </button>
    );
  };
  const pick = (to: Tab) => {
    setMenu(null);
    go(to);
  };
  return (
    <nav className="rail" aria-label="Social">
      <div className="rail-logo" aria-hidden="true"><Logo /></div>
      {RAIL_GROUPS.map((g, i) => (
        <div key={i} className="rail-group">
          {i > 0 && <span className="rail-sep" aria-hidden="true" />}
          {g.map(item)}
        </div>
      ))}
      <div className="rail-sp" />
      <div className="rail-group">
        <button type="button" data-tab="mail" className="ri ri-mail" onClick={onMail}>
          <i><RailIcon name="mail" size={20} /></i>
          <span className="ri-lab">{t("shell.mail")}</span>
          {mail > 0 && <span className="ri-badge">{mail}</span>}
        </button>
        <div className="ri-menu-wrap" ref={box}>
          <button ref={opener} type="button" data-tab="more" className={`ri ri-more${tab === "you" || tab === "lore" || tab === "settings" ? " on" : ""}`} aria-haspopup="menu" aria-expanded={menu !== null} onClick={() => {
            // the rail scrolls and clips, so the menu is placed against the window, beside the button
            const r = opener.current?.getBoundingClientRect();
            setMenu((x) => (x || !r ? null : { left: r.right + 6, bottom: Math.max(8, window.innerHeight - r.bottom) }));
          }}>
            <i><TabIcon tab="more" size={20} /></i>
            <span className="ri-lab">{t("shell.more")}</span>
          </button>
          {menu && (
            <div className="ri-menu" role="menu" aria-label={t("shell.more")} style={{ left: menu.left, bottom: menu.bottom }}>
              <button type="button" role="menuitem" className={tab === "you" ? "on" : ""} onClick={() => pick("you")}>
                <Avatar name={name} hue={hue} size={28} radius={8} picture={picture} />
                <span><b>{name}</b><small>{t("shell.you")}</small></span>
              </button>
              <button type="button" role="menuitem" className={tab === "lore" ? "on" : ""} onClick={() => pick("lore")}>
                <i><TabIcon tab="lore" size={18} /></i>
                <span><b>{t("shell.lore")}</b></span>
              </button>
              <button type="button" role="menuitem" className={tab === "settings" ? "on" : ""} onClick={() => pick("settings")}>
                <i><Gear size={18} /></i>
                <span><b>{t("shell.settings")}</b></span>
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
