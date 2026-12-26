// What the two promised, agreed on, or that is ahead in the user's life (docs/PROMISES.md): a quiet note under the message that closed the
// conversation, and the list in the Memory dialog, where the user marks one done, calls it off or deletes it.
import { useState } from "react";
import { Ask } from "@/components/Ask";
import { currentLang, useT } from "@/i18n/index";
import { agreementWhen, type Agreement, type AgreementAct } from "./real";

function useWords(name: string) {
  const t = useT();
  return (x: Agreement) => ({
    whose: t(`messenger.agree.${x.kind === "plan" ? "plan" : x.who}`, { name }),
    when: agreementWhen(x, Date.now(), currentLang(), t),
    state: x.state === "open" ? "" : t(`messenger.agree.${x.state}`),
  });
}

export function AgreedNote({ items, name }: { items: Agreement[]; name: string }) {
  const t = useT();
  const words = useWords(name);
  return (
    <ul className="agr" aria-label={t("messenger.agree.title")}>
      {items.map((x) => {
        const w = words(x);
        return (
          <li key={x.id} className={`is-${x.state}`}>
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 3h12v18l-6-4.5L6 21z" fill={x.state === "kept" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
            <span>
              {x.text}
              <span className="agr-k">{[w.whose, w.when, w.state].filter(Boolean).join(" · ")}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function AgreementList({ items, name, onAct }: { items: Agreement[]; name: string; /** "" when it worked. */ onAct: (id: string, act: AgreementAct) => Promise<string> }) {
  const t = useT();
  const words = useWords(name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [asking, setAsking] = useState("");
  const run = async (id: string, act: AgreementAct) => {
    setBusy(true);
    setError(!!(await onAct(id, act)));
    setBusy(false);
  };
  return (
    <div className="mem-pins">
      <div className="lb">{t("messenger.agree.title")}</div>
      {items.length === 0 ? (
        <div className="k">{t("messenger.agree.none")}</div>
      ) : (
        <ul className="pins agr-list">
          {items.map((x) => {
            const w = words(x);
            return (
              <li key={x.id}>
                <span className="pin-text">
                  {x.text}
                  <span className="k agr-k">{[w.whose, w.when, w.state].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="agr-btns">
                  {x.state === "open" && <button type="button" className="btn" disabled={busy} onClick={() => void run(x.id, "kept")}>{t("messenger.agree.done")}</button>}
                  {x.state === "open" && <button type="button" className="btn" disabled={busy} onClick={() => void run(x.id, "off")}>{t("messenger.agree.off")}</button>}
                  {x.state !== "open" && asking !== x.id && <button type="button" data-ask="" className="btn" disabled={busy} onClick={() => setAsking(x.id)}>{t("messenger.facts.delete")}</button>}
                </span>
                {asking === x.id && <Ask text={t("messenger.agree.deleteAsk")} yes={t("messenger.facts.delete")} busy={busy} onYes={() => void run(x.id, "delete").then(() => setAsking(""))} onNo={() => setAsking("")} />}
              </li>
            );
          })}
        </ul>
      )}
      {error && <div className="form-err" role="alert">{t("messenger.memory.failed")}</div>}
      <div className="k">{t("messenger.agree.hint", { name })}</div>
    </div>
  );
}
