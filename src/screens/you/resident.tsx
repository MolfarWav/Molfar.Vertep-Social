// The persona in use as a resident of the town, shown in Your profile: the flat's card, the wallet with its log, and the skills (a
// popup). The City plugin owns all of it; this screen only reads `GET /city`, so it shows for the persona in use and for no other.
import { useCallback, useEffect, useState } from "react";
import { useT } from "@/i18n/index";
import { PREVIEW } from "@/lib/api";
import { APARTMENT, loadCity, onTownChange, type CityDistrict, type CityPlace, type CityView } from "../city/api";
import { ApartmentCard } from "../city/apartment-card";
import { dayPart } from "../city/stage-rules";
import { YouLog, skillName, useActionLabel } from "../city/wallet";
import { Dialog } from "../profiles/dialog";
import { SKILLS, skillRows, type SkillRow } from "./skills";

/** The town as the persona in use sees it; null until it is read (or when the town cannot be read). */
export function useTown(active: string): CityView | null {
  const [view, setView] = useState<CityView | null>(null);
  const read = useCallback(() => loadCity().then(setView).catch(() => setView(null)), []);
  useEffect(() => {
    setView(null);
    void read();
    const off = onTownChange(() => void read());
    if (PREVIEW) return off;
    // a shift ends and pays while the window is open
    const timer = setInterval(() => void read(), 60000);
    return () => {
      off();
      clearInterval(timer);
    };
  }, [read, active]);
  return view;
}

const places = (view: CityView): CityPlace[] => view.districts.filter((d) => d.kind !== APARTMENT).flatMap((d) => d.places);

function usePlaceWords(view: CityView) {
  const t = useT();
  const byId = new Map(places(view).map((p) => [p.id, p]));
  const name = (id: string, stored: string): string => {
    const p = byId.get(id);
    if (!p) return stored;
    if (p.by !== "stock") return p.name;
    const v = t(`city.place.${p.id}`);
    return v === `city.place.${p.id}` ? p.name : v;
  };
  return { name, by: (id: string) => byId.get(id)?.by ?? "you" };
}

export function ResidentFlat({ view, onOpen }: { view: CityView; onOpen: () => void }) {
  const flat: CityDistrict | undefined = view.apartment ? view.districts.find((d) => d.id === view.apartment) : undefined;
  const t = useT();
  if (flat) return <ApartmentCard flat={flat} part={dayPart(view.from)} onOpen={onOpen} />;
  return (
    <div className="you-flat-none">
      <span className="k">{t("you.flat.none")}</span>
      <button type="button" className="btn" onClick={onOpen}>{t("you.flat.open")}</button>
    </div>
  );
}

export function ResidentWallet({ view }: { view: CityView }) {
  const actionLabel = useActionLabel();
  const words = usePlaceWords(view);
  if (!view.you) return null;
  return (
    <div className="s-city you-wallet">
      <YouLog you={view.you} placeName={words.name} placeBy={words.by} labelOf={actionLabel} />
    </div>
  );
}

export function SkillsDialog({ view, phone, onClose }: { view: CityView; phone: boolean; onClose: () => void }) {
  const t = useT();
  const actionLabel = useActionLabel();
  const words = usePlaceWords(view);
  const rows = skillRows(view.you?.skills ?? {}, places(view));
  // the list shows one card a skill; a press opens that skill in its own popup, over the list
  const [openId, setOpenId] = useState("");
  const r = rows.find((x) => x.id === openId);
  const head = (x: SkillRow) => (
    <>
      <span className="you-skill-hd">
        <b>{skillName(t, x.id)}</b>
        <span>{t("you.skills.level", { n: x.level })}</span>
      </span>
      <progress max={x.span} value={x.into} aria-label={skillName(t, x.id)} />
      <span className="k">{x.next === null ? t("you.skills.max") : t("you.skills.next", { xp: x.xp, next: x.next })}</span>
    </>
  );
  return (
    <>
      <Dialog title={t("you.skills")} width={460} sheet={phone} onClose={onClose}>
        <div className="pf-body you-skills">
          <p className="k">{t("you.skills.intro")}</p>
          {rows.map((x) => (
            <button key={x.id} type="button" className="you-skill you-skill-open" aria-haspopup="dialog" onClick={() => setOpenId(x.id)}>
              {head(x)}
            </button>
          ))}
        </div>
      </Dialog>
      {r && (
        <Dialog title={skillName(t, r.id)} memo="you-skill" width={440} sheet={phone} onClose={() => setOpenId("")}>
          <div className="pf-body you-skills">
            <section className="you-skill" aria-label={skillName(t, r.id)}>
              {head(r)}
              {SKILLS.includes(r.id) && <span className="k">{t(`you.skills.grows.${r.id}`)}</span>}
              {r.jobs.length > 0 && <p>{r.level > 0 ? t("you.skills.bonus", { n: r.level * 10 }) : t("you.skills.nobonus")}</p>}
              {r.id === "business" && <p>{t("you.skills.discount", { n: Math.min(r.level, 5) * 10 })}</p>}
              {r.id === "talk" && <p>{t("you.skills.crossing", { n: r.level * 3 })}</p>}
              {r.unlocks.length > 0 && (
                <>
                  <span className="k">{t("you.skills.opens")}</span>
                  <ul>
                    {r.unlocks.map((u) => (
                      <li key={`${u.place.id}-${u.action.id}`} className={r.level >= u.level ? "is-open" : "is-locked"}>
                        {t("you.skills.at", { n: u.level })}: {actionLabel(u.place.by, u.action)} {"\u00b7"} {words.name(u.place.id, u.place.name)}
                        {r.level >= u.level && <b> {"\u2713"} {t("you.skills.open")}</b>}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {r.jobs.length > 0 ? (
                <>
                  <span className="k">{t("you.skills.trained")}</span>
                  <ul>
                    {r.jobs.map((j) => (
                      <li key={`${j.place.id}-${j.action.id}`}>
                        {actionLabel(j.place.by, j.action)} {"\u00b7"} {words.name(j.place.id, j.place.name)}
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                r.id !== "talk" && <span className="k">{t("you.skills.nojob")}</span>
              )}
            </section>
          </div>
        </Dialog>
      )}
    </>
  );
}
