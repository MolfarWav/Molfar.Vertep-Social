// "Suggest a meeting": pick a scene of the town, and the Messenger opens on the chat with the invitation in its box (you send it yourself).
import { useEffect, useState } from "react";
import { useT } from "@/i18n/index";
import { Dialog } from "../profiles/dialog";
import { loadCity, type CityPlace, type CityView } from "../city/api";

export function MeetDialog({ who, whoId, phone, onPick, onClose }: { who: string; whoId: string; phone: boolean; onPick: (placeName: string) => void; onClose: () => void }) {
  const t = useT();
  const [view, setView] = useState<CityView | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    loadCity().then((v) => alive && setView(v)).catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, []);
  // the stock town is translated by id; a place made later shows the name it was stored with
  const name = (p: CityPlace) => {
    if (p.by !== "stock") return p.name;
    const v = t(`city.place.${p.id}`);
    return v === `city.place.${p.id}` ? p.name : v;
  };
  // a meeting is somewhere in the town: the persona's own flat is not one of its places
  const places = (view?.districts ?? []).filter((d) => d.kind !== "apartment").flatMap((d) => d.places.filter((p) => p.open));
  // where the character is now comes first
  const here = places.filter((p) => p.people.some((x) => x.id === whoId));
  const rest = places.filter((p) => !here.includes(p));
  const row = (p: CityPlace, now: boolean) => (
    <li key={p.id}>
      <button type="button" className="cr-meet-row" onClick={() => onPick(name(p))}>
        <span className="cr-meet-ico" aria-hidden="true">{p.icon || "\u{1F4CD}"}</span>
        <span className="cr-meet-main"><b>{name(p)}</b>{now && <span className="cr-kind">{t("crossings.meet.now", { name: who })}</span>}</span>
      </button>
    </li>
  );
  return (
    <Dialog title={t("crossings.meet.title")} width={480} sheet={phone} onClose={onClose}>
      <div className="s-crossings cr-meet">
        <p className="k">{t("crossings.meet.hint")}</p>
        {failed ? <p className="jr-err" role="alert">{t("crossings.meet.error")}</p> : view === null ? <p className="k" role="status">{t("crossings.loading")}</p> : places.length === 0 ? <p className="k">{t("crossings.meet.none")}</p> : (
          <ul className="cr-meet-list">
            {here.map((p) => row(p, true))}
            {rest.map((p) => row(p, false))}
          </ul>
        )}
      </div>
    </Dialog>
  );
}
