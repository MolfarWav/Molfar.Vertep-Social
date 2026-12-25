// A window with text in it asks before it throws the text away: the cross, Esc and a phone's Back go through `close`, which asks when the
// form has something unsaved in it. The same question as the profile editor's (states.tsx). `onSave` adds the Save button.
import { useState, type ReactNode } from "react";
import { useT } from "@/i18n/index";
import { Dialog } from "./dialog";

export function useLeaveAsk(dirty: boolean, onClose: () => void, onSave?: () => void): { close: () => void; ask: ReactNode } {
  const t = useT();
  const [asking, setAsking] = useState(false);
  const stay = () => setAsking(false);
  return {
    close: () => (dirty ? setAsking(true) : onClose()),
    ask: asking ? (
      <Dialog title={t(onSave ? "profiles.unsaved.title" : "profiles.unsaved.drop")} memo="leave-ask" width={460} onClose={stay}>
        <div className="pf-body">
          <p>{t("profiles.unsaved.typed")}</p>
        </div>
        <div className="pf-foot stack">
          <span className="grow" />
          <button type="button" className="btn cancel" onClick={onClose}>{t(onSave ? "profiles.unsaved.discard" : "profiles.unsaved.close")}</button>
          <button type="button" className={onSave ? "btn home" : "btn cta"} onClick={stay}>{t("profiles.unsaved.stay")}</button>
          {onSave && <button type="button" className="btn cta" onClick={() => { stay(); onSave(); }}>{t("profiles.save.save")}</button>}
        </div>
      </Dialog>
    ) : null,
  };
}
