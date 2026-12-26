import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import "./more.css";
import { Avatar } from "@/components/Avatar";
import { useT } from "@/i18n/index";
import { useNav, type Tab } from "@/shell/nav";
import { Gear, RailIcon, TabIcon } from "@/shell/icons";
import { useYou } from "@/screens/you/store";
import { useLivingRoom } from "@/screens/city/stock-pictures";

// The phone's "More" tab: what has no tab of its own and is not in the Phone, as picture tiles with a name only.
// Desktop has all of these on its rail, so this page is for phones.
//
// Preview: ?screen=more

interface Tile {
  id: Tab | "apartment";
  tone: "violet" | "amber" | "sky" | "teal" | "rose";
  icon: ReactNode;
  title: string;
  hint: string;
  /** A picture behind the tile; without one the tile glows in its tone. */
  picture?: string;
  open: () => void;
}

export function More() {
  const t = useT();
  const { go, openApartment, inScene } = useNav();
  const you = useYou();
  const me = you?.personas.find((p) => p.id === you.active);
  const living = useLivingRoom();
  const to = (id: Tab) => ({ id, open: () => go(id) });
  const tiles: Tile[] = [
    {
      ...to("you"),
      tone: "violet",
      icon: <Avatar name={me?.name ?? t("shell.me")} hue={me?.hue ?? 210} size={56} radius={28} picture={me?.picture || undefined} />,
      title: t("you.title"),
      hint: me ? me.name : t("you.subtitle"),
    },
    { id: "apartment", open: openApartment, picture: living, tone: "amber", icon: <RailIcon name="apartment" size={22} />, title: t("shell.apartment"), hint: t("more.apartment.hint") },
    { ...to("lore"), tone: "violet", icon: <TabIcon tab="lore" />, title: t("lore.title"), hint: t("lore.hint") },
    { ...to("settings"), tone: "sky", icon: <Gear size={22} />, title: t("settings.title"), hint: t("more.settings.hint") },
  ];
  return (
    <div className="s-more">
      <h1 className="mh">{t("shell.more")}</h1>
      <div className="mg">
        {tiles.map((x) => (
          <button key={x.id} type="button" className={`mt${x.picture ? " has-pic" : ""}`} data-tone={x.tone} data-tile={x.id} title={inScene && x.id === "apartment" ? t("shell.sceneLock") : x.hint} aria-disabled={inScene && x.id === "apartment" ? true : undefined} onClick={x.open} style={x.picture ? ({ backgroundImage: `linear-gradient(0deg, rgba(8, 10, 16, 0.9), rgba(8, 10, 16, 0.1) 70%), url("${x.picture}")` } as CSSProperties) : undefined}>
            {!x.picture && <span className="mi" aria-hidden="true">{x.icon}</span>}
            <b>{x.title}</b>
          </button>
        ))}
      </div>
    </div>
  );
}
