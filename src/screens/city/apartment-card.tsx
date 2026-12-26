// The user's flat as a picture card (Homes and Your profile): the picture of its first room that has one, the flat's name over it and the
// number of rooms. Its rules hang off the `.apt-` prefix, not off a screen, so both screens draw it the same.
import "./apartment-card.css";
import { useT } from "@/i18n/index";
import type { CityDistrict } from "./api";
import { sceneBackground, type DayPart } from "./stage-rules";

/** The picture of the card: the first room that has one, at this part of the day ("" = none). */
export function apartmentPicture(flat: Pick<CityDistrict, "places">, part: DayPart): string {
  for (const p of flat.places) {
    const pic = sceneBackground(p, part);
    if (pic) return pic;
  }
  return "";
}

export function ApartmentCard({ flat, part, onOpen }: { flat: CityDistrict; part: DayPart; onOpen: () => void }) {
  const t = useT();
  const picture = apartmentPicture(flat, part);
  return (
    <button type="button" className="apt-card" onClick={onOpen}>
      <span className={`apt-pic${picture ? "" : " is-none"}`} style={picture ? { backgroundImage: `url("${picture}")` } : undefined} aria-hidden="true" />
      <span className="apt-text">
        <b>{flat.name}</b>
        <small>{t("city.apt.count", { n: flat.places.length })}</small>
      </span>
    </button>
  );
}
