// An invitation from a character (docs/INVITES.md), under the message that made it: where, when, the two answers, and what came of it.
import { currentLang, useT } from "@/i18n/index";
import { useNav } from "@/shell/nav";
import { inviteDay, inviteHours, type Invite } from "./real";

export function InviteCard({ x, name, onAnswer }: { x: Invite; /** The character's name. */ name: string; onAnswer?: (inviteId: string, answer: "yes" | "no") => void }) {
  const t = useT();
  const { openPlace } = useNav();
  const now = Date.now();
  // the stock town is translated by id; a place made later shows the name it was stored with
  const key = `city.place.${x.place}`;
  const place = x.stock && t(key) !== key ? t(key) : x.name;
  const over = now >= x.to;
  const here = now >= x.from && !over;
  const standing = !over && (x.state === "asked" || x.state === "yes" || x.state === "no");
  const line = standing
    ? x.state === "yes" ? t(here ? "messenger.invite.yesNow" : "messenger.invite.yes", { name }) : x.state === "no" ? t("messenger.invite.no") : here ? t("messenger.invite.now", { name }) : t("messenger.invite.asked")
    : t(`messenger.invite.${x.state === "asked" ? "unanswered" : x.state === "yes" ? "missed" : x.state}`, { name });
  return (
    <div className={`inv is-${x.state}${over ? " is-over" : ""}`} role="group" aria-label={t("messenger.invite.title")}>
      <svg className="inv-pin" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="12" cy="10" r="2.4" fill="currentColor" />
      </svg>
      <div className="inv-main">
        <b>{place}</b>
        {x.event && <span className="inv-when">{t(`city.fest.kind.${x.event}`, { name })}</span>}
        <span className="inv-when">{inviteDay(x.from, now, currentLang(), t)} · {inviteHours(x)}</span>
        <span className="inv-state">{line}</span>
      </div>
      {standing && (onAnswer || here) && (
        <div className="inv-btns">
          {here && x.state !== "no" && <button type="button" className="btn cta" onClick={() => openPlace(x.place)}>{t("messenger.invite.go")}</button>}
          {onAnswer && x.state !== "yes" && !here && <button type="button" className="btn cta" onClick={() => onAnswer(x.id, "yes")}>{t("messenger.invite.come")}</button>}
          {onAnswer && x.state !== "no" && <button type="button" className="btn" onClick={() => onAnswer(x.id, "no")}>{t("messenger.invite.cannot")}</button>}
        </div>
      )}
    </div>
  );
}
