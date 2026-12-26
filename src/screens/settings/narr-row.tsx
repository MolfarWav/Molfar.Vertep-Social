// Settings > Presets: where a scene's narration is drawn (see screens/city/narr-view.ts), chosen apart for a computer and for a phone.
// One row with what is chosen and a button that opens the choice; it saves at once, like the pickers of a preset.
import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n/index";
import { DEFAULT_NARR_VIEW, NARR_MODES, loadNarrView, saveNarrView, type NarrMode, type NarrView } from "@/screens/city/narr-view";
import { Dialog } from "@/screens/profiles/dialog";
import { failText } from "./presets-api";
import { PrSeg } from "./pr-seg";
import { TONE_HUE } from "./tone";

export function NarrRow({ open: startOpen = false }: { open?: boolean }) {
  const t = useT();
  const [view, setView] = useState<NarrView>(DEFAULT_NARR_VIEW);
  const [open, setOpen] = useState(startOpen);
  const [error, setError] = useState("");
  useEffect(() => {
    loadNarrView().then(setView).catch(() => {});
  }, []);
  // the dialog focuses its first control; the choice in force is the better place to start (this effect runs after the dialog's own)
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) body.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
  }, [open, view.desk, view.phone]);
  const label = (m: NarrMode) => t(`settings.presets.narr.${m}`);
  const choose = async (side: keyof NarrView, m: NarrMode) => {
    const before = view;
    setView({ ...view, [side]: m });
    setError("");
    try {
      setView(await saveNarrView({ [side]: m }));
    } catch (e) {
      setView(before);
      setError(t("settings.presets.failed", { message: failText(e) }));
    }
  };
  return (
    <>
      <div className="pr-row pr-narr-row">
        <div className="l">
          <b>{t("settings.presets.narr.row")}</b>
          <small>{t("settings.presets.narr.state", { desk: label(view.desk), phone: label(view.phone) })}</small>
        </div>
        <button type="button" className="pr-btn" onClick={() => setOpen(true)}>
          {t("settings.presets.narr.choose")}
        </button>
      </div>
      {open && (
        <Dialog title={t("settings.presets.narr.title")} width={460} hue={TONE_HUE.violet} onClose={() => setOpen(false)}>
          <div className="s-settings sd pr-window">
            <div className="pr" data-tone="violet">
              <div className="pr-narr" ref={body}>
                {(["desk", "phone"] as const).map((side) => (
                  <div key={side}>
                    <span className="pr-h" id={`pr-narr-${side}`}>
                      {t(`settings.presets.narr.${side}`)}
                    </span>
                    <PrSeg labelledBy={`pr-narr-${side}`} options={NARR_MODES.map((m) => ({ value: m, label: label(m) }))} value={view[side]} onChange={(v) => void choose(side, v as NarrMode)} />
                    <p className="pr-quiet">{t(`settings.presets.narr.${view[side]}.hint`)}</p>
                  </div>
                ))}
                {error && (
                  <div className="pr-note" role="alert">
                    {error}
                  </div>
                )}
                <p className="pr-quiet">{t("settings.presets.narr.note")}</p>
              </div>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
