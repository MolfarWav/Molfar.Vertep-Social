// A scene at a home: the user's own flat (guests, up to four: a visit or a party) or a character's flat (you are their guest). The mood is chosen
// here too; underwear is a wardrobe only for an explicit scene at a home with an adult character (the scenes plugin decides).
import { useState } from "react";
import { Avatar } from "@/components/Avatar";
import { useT } from "@/i18n/index";
import { Dialog } from "@/screens/profiles/dialog";
import type { CityPerson } from "./api";
import { startScene } from "./scene-api";
import { toggleCast, type Vibe } from "./scene-rules";
import { kindHue } from "./stage-rules";
import { VibePick } from "./vibe";

export interface HomeTarget {
  /** "me": the user's own flat; else the profile whose flat it is. */
  owner: string;
  /** The people the user may take along (for the user's flat: all characters that can come). */
  people: CityPerson[];
  ownerName: string;
}

export function HomeDialog({ target, phone, onClose, onEnter }: { target: HomeTarget; phone: boolean; onClose: () => void; onEnter: (sceneId: string) => void }) {
  const t = useT();
  const mine = target.owner === "me";
  const [cast, setCast] = useState<string[]>(mine ? [] : [target.owner]);
  const [vibe, setVibe] = useState<Vibe | "">("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const chosen = target.people.filter((x) => cast.includes(x.id));
  const title = mine ? t("city.home.yours") : t("city.home.of", { name: target.ownerName });
  const go = async () => {
    setBusy(true);
    setErr("");
    const place = { id: "home:" + target.owner, name: title };
    const r = await startScene(place, chosen.map((x) => ({ id: x.id, name: x.name, hue: x.hue, picture: x.picture })), vibe);
    setBusy(false);
    if (r.error || !r.scene) setErr(r.error);
    else onEnter(r.scene.id);
  };
  return (
    <Dialog width={520} hue={`hsl(${kindHue("homes")} 80% 62%)`} sheet={phone} onClose={onClose} title={<span>{title}</span>}>
      <div className={`s-city ${phone ? "is-phone" : "is-desk"}`}>
      <div className="ct-home">
        <p className="k">{mine ? t("city.home.mineHint") : t("city.home.theirHint", { name: target.ownerName })}</p>
        {mine && (
          <div className="ct-cast" role="group" aria-label={t("city.home.guests")}>
            <h3>{t("city.home.guests")}</h3>
            {target.people.map((x) => (
              <button key={x.id} type="button" className="ct-pick" aria-pressed={cast.includes(x.id)} disabled={busy} onClick={() => setCast((c) => toggleCast(c, x.id))}>
                <Avatar name={x.name} hue={x.hue} size={24} picture={x.picture || undefined} />
                {x.name}
              </button>
            ))}
          </div>
        )}
        <VibePick value={vibe} onChange={setVibe} people={chosen} disabled={busy} label={t("city.vibe.title")} />
        {err && <span className="jr-err" role="alert">{err}</span>}
        <div className="ct-btns">
          <button type="button" className="btn cta" disabled={busy || chosen.length < 1} onClick={() => void go()}>{busy ? t("city.scene.starting") : mine ? t("city.home.invite") : t("city.walkin")}</button>
          <button type="button" className="btn" disabled={busy} onClick={onClose}>{t("city.back")}</button>
        </div>
      </div>
      </div>
    </Dialog>
  );
}
