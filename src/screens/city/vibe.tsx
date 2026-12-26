// The mood of a scene (or of a chat): a row of chips. "Any" leaves it to the model; the romantic and the explicit one are open only for a
// scene of one character who is marked as an adult. The choice goes to the model as one prompt line and helps it write the script.
import { useT } from "@/i18n/index";
import { VIBES, vibesOpen, type Vibe } from "./scene-rules";

export function VibePick({ value, onChange, people, disabled, label }: { value: Vibe | ""; onChange: (v: Vibe | "") => void; people: { adult?: boolean }[]; disabled?: boolean; label?: string }) {
  const t = useT();
  const open = vibesOpen(people);
  return (
    <div className="ct-vibe" role="radiogroup" aria-label={label ?? t("city.vibe.title")}>
      <h3>{label ?? t("city.vibe.title")}</h3>
      <button type="button" role="radio" aria-checked={value === ""} className="ct-pick vb" disabled={disabled} onClick={() => onChange("")}>{t("city.vibe.auto")}</button>
      {VIBES.map((v) => {
        const ok = open.includes(v);
        return (
          <button key={v} type="button" role="radio" aria-checked={value === v} className="ct-pick vb" disabled={disabled || !ok} title={ok ? undefined : t("city.vibe.adultOnly")} onClick={() => onChange(v)}>
            {t(`city.vibe.${v}`)}
          </button>
        );
      })}
      {open.length < VIBES.length && <p className="k ct-vibe-why">{t("city.vibe.adultOnly")}</p>}
      <p className="k">{t("city.vibe.hint")}</p>
    </div>
  );
}
