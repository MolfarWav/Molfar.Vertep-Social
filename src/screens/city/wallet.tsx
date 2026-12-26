// The resident's wallet on the page (local work): the chip on the city map, the buttons of a place's actions and the log in Your profile.
// The plugin owns every rule (`actRoute` in plugins/city/plugin.js); here a button is dimmed with its reason showing, never hidden or hover-only.
import { useState } from "react";
import { currentLang, useT } from "@/i18n/index";
import { useCoins } from "@/lib/use-coins";
import { useNav } from "@/shell/nav";
import { goTo, startAction, type BusyView, type CityAction, type CityPlace, type YouLogLine, type YouView } from "./api";
import { blockedBy, clockText, coinsText, missingSkill, walkCost } from "./wallet-rules";

/** The label of a stock place's action in the page's language (by action id); an action made later shows the label it was stored with. */
export function useActionLabel(): (by: string, a: { id: string; label: string }) => string {
  const t = useT();
  return (by, a) => {
    if (by !== "stock" && a.id !== "counter") return a.label;
    const v = t(`city.action.${a.id}`);
    return v === `city.action.${a.id}` ? a.label : v;
  };
}

/** "Basket of groceries \u00d72, Toolbox": what a log line or an order is about. */
export const itemsText = (t: (k: string) => string, items: Record<string, number> = {}): string =>
  Object.entries(items)
    .map(([id, n]) => t(`city.item.${id}`) + (n > 1 ? ` \u00d7${n}` : ""))
    .join(", ");

export const CoinIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" />
    <path d="M14.5 9.2c-.5-.8-1.4-1.2-2.5-1.2-1.5 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1.1 0-2-.4-2.5-1.2M12 6.5V8M12 16v1.5" />
  </svg>
);

/** The chip on the map: the coins and, while busy, what the resident is doing, until when, with a Stop button. */
export function WalletChip({ you, labelOf, nameOf, onStop, stopping }: { you: YouView; labelOf: (b: BusyView) => string; nameOf: (placeId: string, stored: string) => string; onStop: () => void; stopping: boolean }) {
  const t = useT();
  const { go } = useNav();
  const coins = useCoins();
  const b = you.busy;
  const doing = b ? (b.kind === "travel" ? t("city.wallet.travel", { place: nameOf(b.place, b.name), time: clockText(b.until) }) : b.kind === "work" ? t("city.wallet.work", { time: clockText(b.until) }) : b.kind === "home" ? t("city.wallet.until", { label: t(`city.action.${b.action}`), time: clockText(b.until) }) : t("city.wallet.until", { label: labelOf(b), time: clockText(b.until) })) : "";
  return (
    <span className="cs-chip cs-wallet" role="group" aria-label={t("city.wallet.label")}>
      <button type="button" className="cs-coins" title={t("city.log.title")} aria-label={`${coins(you.wallet)}. ${t("city.log.title")}`} onClick={() => go("you")}>
        <CoinIcon />
        <b className="cs-w">{coins(you.wallet)}</b>
        <b className="cs-n">{you.wallet}</b>
      </button>
      {b && <small>{doing}</small>}
      {b && (
        <button type="button" className="cs-stop" disabled={stopping} onClick={onStop}>
          {t("city.wallet.stop")}
        </button>
      )}
    </span>
  );
}

/** The buttons of an opened place: one per action, with its minutes and coins; dimmed with the reason in words. */
export function PlaceActions({ p, you, fromDistrict, onYou }: { p: CityPlace; you: YouView | null | undefined; /** The quarter the resident stands in (Homes at home). */ fromDistrict: string; onYou: (y: YouView) => void }) {
  const t = useT();
  const labelOf = useActionLabel();
  const { go } = useNav();
  const coins = useCoins();
  // "+28" or "-4" with its unit: "+28 coins"
  const coinWords = (s: string) => s.slice(0, 1) + coins(Number(s.slice(1)));
  const [err, setErr] = useState("");
  const [asking, setAsking] = useState("");
  const list: CityAction[] = p.actions ?? [];
  const goes = async (mode: "walk" | "teleport") => {
    setErr("");
    setAsking(mode);
    try {
      onYou(await goTo(p.id, mode));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setAsking("");
    }
  };
  const whySkill = (a: CityAction, who: YouView): string => {
    const lack = missingSkill(a, who.skills);
    return lack ? t("city.action.why.skill", { skill: skillName(t, lack.id), n: lack.level }) : "";
  };
  // a place with nothing to do still has the way to it, for the one who has a wallet
  if (!list.length && !you) return null;
  const run = async (a: CityAction) => {
    setErr("");
    setAsking(a.id);
    try {
      onYou(await startAction(p.id, a.id));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setAsking("");
    }
  };
  // "you are not here" and "you are busy" stop the whole group: they are said once over it, in full colour
  const whole = you ? (["busy", "away"] as const).find((r) => list.some((a) => blockedBy(p, a, you) === r)) : undefined;
  return (
    <div className="ct-who pd-acts" role="group" aria-label={t("city.actions")}>
      <h3>{t("city.actions")}</h3>
      {!you && <span className="k">{t("city.actions.nopersona")}</span>}
      {you && you.at === p.id && <span className="k pd-here">{t("city.go.here")}</span>}
      {you && you.at !== p.id && (
        <div className="pd-go-row">
          {(() => {
            const w = walkCost(fromDistrict, p.district, you.costs);
            const lack = w.coins > you.wallet;
            const tele = you.costs.teleportCost > you.wallet;
            return (
              <>
                <button type="button" className="btn pd-act" disabled={!!you.busy || lack || asking !== ""} onClick={() => void goes("walk")}>
                  <b>{t("city.go.walk")}</b>
                  <span className="pd-act-meta">{w.coins > 0 ? t("city.go.cost", { coins: coins(w.coins), min: w.minutes }) : w.minutes > 0 ? t("city.go.freeWalk", { min: w.minutes }) : t("city.go.free")}</span>
                  {(you.busy || lack) && <span className="pd-why">{t(you.busy ? "city.action.why.busy" : "city.action.why.coins")}</span>}
                </button>
                <button type="button" className="btn pd-act" disabled={!!you.busy || tele || asking !== ""} onClick={() => void goes("teleport")}>
                  <b>{t("city.go.teleport")}</b>
                  <span className="pd-act-meta">{t("city.go.teleportCost", { coins: coins(you.costs.teleportCost) })}</span>
                  {(you.busy || tele) && <span className="pd-why">{t(you.busy ? "city.action.why.busy" : "city.action.why.coins")}</span>}
                </button>
              </>
            );
          })()}
        </div>
      )}
      {whole && <span id="pd-why-all" className="pd-why-all" role="note">{t(`city.action.why.${whole}`)}</span>}
      {list.map((a) => {
        const why = you ? blockedBy(p, a, you) : "none";
        const off = why !== "";
        const label = labelOf(p.by, a);
        return (
          <button key={a.id} type="button" className={`btn pd-act${a.kind === "work" ? " is-work" : ""}`} disabled={off || asking === a.id} aria-describedby={off ? (why === whole ? "pd-why-all" : `pd-why-${a.id}`) : undefined} onClick={() => void run(a)}>
            <b>{label}</b>
            <span className="pd-act-meta">
              {t("city.action.min", { n: a.minutes })} {"\u00b7"} {coinWords(coinsText(a, you?.skills, you?.bag))}
            </span>
            {off && why !== whole && why !== "none" && <span id={`pd-why-${a.id}`} className="pd-why">{why === "skill" && you ? whySkill(a, you) : t(`city.action.why.${why}`)}</span>}
          </button>
        );
      })}
      {you && you.at === p.id && p.kind === "shop" && p.open && (
        <button type="button" className="btn pd-act" onClick={() => go("sites")}>
          <b>{t("city.shop.here")}</b>
          <span className="pd-act-meta">{t("city.shop.hereHint")}</span>
        </button>
      )}
      {you && you.shiftsLeft < 3 && list.some((a) => a.kind === "work") && <span className="k">{t("city.action.shifts", { n: you.shiftsLeft })}</span>}
      {err && <span className="jr-err" role="alert">{err}</span>}
    </div>
  );
}

/** A skill's name in the page's language (the stock ones are translated by id); another shows its id. */
export const skillName = (t: (k: string) => string, id: string): string => {
  const v = t(`city.skill.${id}`);
  return v === `city.skill.${id}` ? id : v;
};

const stamp = (at: number): string => new Intl.DateTimeFormat(currentLang(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(at));

/** The wallet's log in Your profile: the newest lines first, worded again in the page's language from the fields the plugin keeps. */
export function YouLog({ you, placeName, placeBy, labelOf }: { you: YouView; placeName: (id: string, stored: string) => string; placeBy: (id: string) => string; labelOf: (by: string, a: { id: string; label: string }) => string }) {
  const t = useT();
  const line = (l: YouLogLine): string => {
    const items = itemsText(t, l.items);
    if (l.kind === "order") return t("city.log.order", { items, n: Math.abs(l.coins) });
    if (l.kind === "delivered") return t("city.log.delivered", { items });
    if (l.kind === "use") return t(`city.log.use.${Object.keys(l.items ?? {})[0] ?? ""}`);
    if (l.kind === "stop" && (l.action === "cook" || l.action === "tinker")) return t("city.log.stop.home", { label: t(`city.action.${l.action}`) });
    const where = l.place ? placeName(l.place, l.name ?? "") : (l.name ?? "");
    const what = l.label ? labelOf(l.place ? placeBy(l.place) : "you", { id: l.action ?? "", label: l.label }) : "";
    if (l.kind === "shop") return t("city.log.shop", { items, place: where, n: Math.abs(l.coins) });
    if (l.kind === "travel") return t(l.action === "teleport" ? "city.log.teleport" : "city.log.walk", { place: where, n: Math.abs(l.coins) });
    if (l.kind === "level") return t("city.log.level", { skill: skillName(t, l.skill ?? ""), n: l.level ?? 0 });
    if (l.kind === "venue") return t("city.log.venue", { place: where, n: Math.abs(l.coins) });
    if (l.kind === "till") return t("city.log.till", { place: where, n: l.coins });
    if (l.kind === "work") return t("city.log.work", { place: where, n: l.coins });
    if (l.kind === "buy") return t("city.log.buy", { label: what, place: where, n: Math.abs(l.coins) });
    return t("city.log.stop", { label: what, place: where });
  };
  return (
    <section className="ct-who ct-log" aria-label={t("city.log.title")}>
      <h3>
        {t("city.log.title")} {"\u00b7"} {t("city.wallet.coins", { n: you.wallet })}
      </h3>
      {you.log.length === 0 && <span className="k">{t("city.log.none")}</span>}
      <ul>
        {you.log.slice(0, 8).map((l, i) => (
          <li key={`${l.at}-${i}`}>
            <span className="k">{stamp(l.at)}</span> <span>{line(l)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
