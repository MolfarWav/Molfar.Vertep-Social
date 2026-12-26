// "More about this place" in the place form and the quarter form: a longer background kept in the lore (the world book), tied to that place or
// quarter. It is loaded when the form opens on an existing place; saving the form saves it (`saveLinked`), and an empty text removes the entry.
import { useEffect } from "react";
import { useT } from "@/i18n/index";
import { Field } from "../profiles/ui";
import { loadLinked, type LinkKind } from "./api";

export function LoreField({ kind, target, value, onLoad, onChange }: { kind: LinkKind; /** The place's or quarter's id; none while it is new. */ target?: string; /** undefined until the linked entry has been read. */ value: string | undefined; onLoad: (id: string, text: string) => void; onChange: (text: string) => void }) {
  const t = useT();
  useEffect(() => {
    if (!target || value !== undefined) return;
    let alive = true;
    loadLinked(kind, target)
      .then((e) => alive && onLoad(e?.id ?? "", e?.text ?? ""))
      // the lore could not be read: leave it alone (the form saves nothing for it) rather than offer a box that would overwrite it
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [kind, target]);
  const waiting = !!target && value === undefined;
  return (
    <Field label={t("lore.link.label")}>
      {(id) => (
        <>
          <textarea id={id} className="inp inp-area ct-area" maxLength={1000} disabled={waiting} placeholder={t("lore.link.ph")} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />
          <span className="k">{t(kind === "place" ? "lore.link.hint" : "lore.link.hint.quarter")}</span>
        </>
      )}
    </Field>
  );
}
