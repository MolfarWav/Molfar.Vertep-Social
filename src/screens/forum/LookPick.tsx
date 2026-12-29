// The small select beside a category's heading that picks its look (#356). Only the real forum shows it with a
// handler that saves; the preview keeps the choice in memory.
import { useT } from "@/i18n/index";
import { FORUM_LOOKS, lookOf } from "./looks";

export function LookPick({ name, look, onLook }: { name: string; look?: string; onLook: (look: string) => void }) {
  const t = useT();
  return (
    <select className="fl-pick" aria-label={t("forum.look.label", { name })} title={t("forum.look.label", { name })} value={lookOf(look)} onChange={(e) => onLook(e.target.value)}>
      <option value="">{t("forum.look.none")}</option>
      {FORUM_LOOKS.map((l) => (
        <option key={l} value={l}>
          {t(`forum.look.${l}`)}
        </option>
      ))}
    </select>
  );
}
