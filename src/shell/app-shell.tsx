import { useCallback, useEffect, useState } from "react";
import { PREVIEW } from "@/lib/api";
import { PhonePopup } from "@/shell/phone-popup";
import { inPhone, PHONE_BAR, phoneBadge } from "@/shell/phone-apps";
import { Logo } from "@/components/Logo";
import { useT } from "@/i18n/index";
import { useBackLayer } from "@/lib/back-layers";
import { useIsPhone } from "@/lib/use-phone";
import { NavProvider, sceneAllows, useNav, type Tab } from "@/shell/nav";
import { RailIcon, TabIcon } from "@/shell/icons";
import { Rail } from "@/shell/rail";
import { Window, WindowDock } from "@/shell/window";
import { Messenger } from "@/screens/messenger";
import { Forum } from "@/screens/forum";
import { useBadgePoll } from "@/lib/badges";
import { onShellView } from "@/lib/shell-view";
import { useImageWorker } from "@/pictures/worker";
import { City } from "@/screens/city";
import { Crossings } from "@/screens/crossings";
import { Journal } from "@/screens/journal";
import { Lore } from "@/screens/lore";
import { More } from "@/screens/more";
import { Profiles } from "@/screens/profiles";
import { Settings } from "@/screens/settings";
import { Sites } from "@/screens/sites";
import { You } from "@/screens/you";
import { ensureYou, useYou } from "@/screens/you/store";
import { syncRoleplayNews } from "@/screens/profiles/import-api";

function Screen({ tab }: { tab: Tab }) {
  if (tab === "forum") return <Forum />;
  if (tab === "profiles") return <Profiles />;
  if (tab === "journal") return <Journal />;
  if (tab === "lore") return <Lore />;
  if (tab === "city") return <City />;
  if (tab === "crossings") return <Crossings />;
  if (tab === "sites") return <Sites />;
  if (tab === "settings") return <Settings />;
  if (tab === "you") return <You />;
  if (tab === "more") return <More />;
  return <Messenger />;
}

function Chrome() {
  const t = useT();
  const phone = useIsPhone();
  const nav = useNav();
  const { tab, go, badges, chrome, windows, minimised, inScene, refused } = nav;
  const [toldShut, setToldShut] = useState(false);
  useEffect(() => {
    if (!refused) return;
    setToldShut(true);
    const id = window.setTimeout(() => setToldShut(false), 3500);
    return () => window.clearTimeout(id);
  }, [refused]);
  // a phone's Back: from any page to the City, from a page opened in More back to More; only the City lets it leave the app
  const parent: Tab = tab === "more" || PHONE_BAR.includes(tab) || inPhone(tab) ? "city" : "more";
  useBackLayer(phone && tab !== "city", () => go(parent));
  useBadgePoll();
  useImageWorker();
  useEffect(ensureYou, []);
  // dialogs are drawn into the page body, outside .soc: they leave the rail visible (the concept keeps it), so they need its width
  useEffect(() => {
    document.documentElement.style.setProperty("--rail-w", phone ? "0px" : "88px");
    return () => {
      document.documentElement.style.removeProperty("--rail-w");
    };
  }, [phone]);
  // (#449 M4) Roleplay's off-screen news for the profiles that hear it: copied when Social opens and every half hour while it is open
  useEffect(() => {
    void syncRoleplayNews();
    const id = window.setInterval(() => void syncRoleplayNews(), 30 * 60 * 1000);
    return () => window.clearInterval(id);
  }, []);
  // the shell's Settings lists Social under "App settings" (manifest `settingsView`) and opens it on Settings
  useEffect(() => onShellView((v) => { if (v === "settings") go("settings"); }), [go]);
  // the Phone popup (from the rail, or from a phone's bottom tab): the design preview can open it with `?phone=open`
  const [phoneOpen, setPhoneOpen] = useState(() => PREVIEW && new URLSearchParams(location.search).get("phone") === "open");
  const closePhone = useCallback(() => setPhoneOpen(false), []);
  const goFromRail = (x: Tab) => {
    setPhoneOpen(false);
    go(x);
  };
  const you = useYou();
  const me = you?.personas.find((p) => p.id === you.active);
  // a phone's tabs: the Messenger, the Forum and Crossings are in the Phone, so it stays lit in them; More opens what has no tab
  const lit: Tab | "phone" = phoneOpen || inPhone(tab) ? "phone" : PHONE_BAR.includes(tab) ? tab : "more";
  // (#453) the journal's new comments: on its item of the rail and on its tab
  const badgeOf = (x: Tab) => (x === "messenger" ? badges.messenger : x === "forum" ? badges.forum : x === "journal" ? badges.journal : 0);

  return (
    <div className={`soc${phone ? "" : " has-rail"}`}>
      {!phone && <Rail tab={tab} go={goFromRail} badgeOf={badgeOf} mail={badges.notices} onMail={() => { setPhoneOpen(false); nav.openNotices(); }} name={me?.name ?? t("shell.me")} hue={me?.hue ?? 210} picture={me?.picture || undefined} phoneOpen={phoneOpen} onPhone={() => setPhoneOpen((x) => !x)} onApartment={() => { setPhoneOpen(false); nav.openApartment(); }} />}
      {phone && phoneOpen && <div className="phone-shade" aria-hidden="true" />}
      {phoneOpen && <PhonePopup onClose={closePhone} go={go} badgeOf={badgeOf} />}
      <div className="soc-col">
      {phone && chrome.bar && (
        <header className="bar bar-phone">
          <div className="brand"><Logo />Social</div>
          <div ref={nav.setSlot} style={{ display: "contents" }} />
        </header>
      )}
      <main className="main">
        {phone ? (
          <>
            {/* a scene stays mounted under the pages opened from it, so coming back to the City finds it as it was */}
            {(tab === "city" || inScene) && <div style={{ display: tab === "city" ? "contents" : "none" }}><City /></div>}
            {tab !== "city" && <Screen tab={tab} />}
          </>
        ) : (
          <>
            {/* the map stays under every place; a place is a window over it, and several can be open (src/shell/window.tsx) */}
            <div className="stage-wrap"><City /></div>
            {windows.some((k) => !minimised.includes(k)) && <div className="win-dim" aria-hidden="true" />}
            {/* a fixed DOM order: bringing a window to the front must never remount what is in it */}
            {[...windows].sort().map((k) => (
              <Window key={k} tab={k} order={windows.indexOf(k)} front={k === tab} hidden={minimised.includes(k)} onFocus={() => go(k)} onClose={() => nav.closeWindow(k)} onMinimise={() => nav.minimiseWindow(k)}>
                <Screen tab={k} />
              </Window>
            ))}
            <WindowDock items={windows.filter((k) => minimised.includes(k)).map((k) => ({ tab: k, label: t(k === "you" ? "shell.you" : `shell.${k}`) }))} onRestore={go} onClose={nav.closeWindow} />
          </>
        )}
      </main>
      {toldShut && inScene && <div className="scene-toast" role="status">{t("shell.sceneLock")}</div>}
      {phone && chrome.tabs && (
        <nav className="ptabs" aria-label="Social">
          {PHONE_BAR.map((x) => {
            const n = x === "phone" ? phoneBadge(badgeOf) : badgeOf(x);
            return (
              <button key={x} data-tab={x} className={`ptab${lit === x ? " on" : ""}`} aria-current={lit === x ? "page" : undefined} aria-haspopup={x === "phone" ? "dialog" : undefined} aria-expanded={x === "phone" ? phoneOpen : undefined} aria-disabled={inScene && x !== "phone" && !sceneAllows(x) ? true : undefined} onClick={() => (x === "phone" ? setPhoneOpen((v) => !v) : goFromRail(x))}>
                {x === "phone" ? <RailIcon name="phone" size={22} /> : <TabIcon tab={x} />}
                {t(`shell.${x}`)}
                {n > 0 && <span className="pbadge">{n}</span>}
              </button>
            );
          })}
        </nav>
      )}
      </div>
    </div>
  );
}

export function AppShell() {
  return (
    <NavProvider>
      <Chrome />
    </NavProvider>
  );
}
