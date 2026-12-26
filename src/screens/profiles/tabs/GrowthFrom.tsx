import { useT } from "@/i18n/index";
import type { GrowthFrom } from "../growth-api";

/** Where it came from: a chip per corner of the town, with the others who were in it. */
export function From({ from }: { from?: GrowthFrom }) {
  const t = useT();
  if (!from?.length) return null;
  return (
    <ul className="gr-nums gr-from" aria-label={t("profiles.growth.from")}>
      {from.map((f) => (
        <li key={f.src} className="chip">{t(`profiles.growth.from.${f.src}`)}{f.who.length > 0 && `: ${f.who.join(", ")}`}</li>
      ))}
    </ul>
  );
}
