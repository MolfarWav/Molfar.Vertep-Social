// The event rules of the world runner: a list of rules, the latest events it wrote, and a form for one rule.
import { useEffect, useState } from "react";
import { Ask } from "@/components/Ask";
import { currentLang, useT } from "@/i18n/index";
import { Dialog } from "../profiles/dialog";
import { Field, Switch } from "../profiles/ui";
import { PickList } from "./entry-dialog";
import { fireRule, loadRules, removeHappened, removeRule, saveRule, type Happened, type Rule, type RuleInput, type RulesView } from "./rules-api";
import type { Character } from "./api";
import type { Spots } from "./use-spots";

const BLANK: RuleInput = { title: "", text: "", on: true, chance: 10, from: 0, to: 24, place: "", district: "", witnesses: [] };
const HOURS = Array.from({ length: 25 }, (_, h) => h);
const when = (ms: number) => new Date(ms).toLocaleString(currentLang(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function RulesDialog({ spots, characters, phone, onClose, onChanged }: { spots: Spots; characters: Character[]; phone: boolean; onClose: () => void; /** The log changed: the window behind reloads it. */ onChanged: () => void }) {
  const t = useT();
  const [data, setData] = useState<RulesView | null>(null);
  const [edit, setEdit] = useState<RuleInput | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ask, setAsk] = useState(false);
  /** The happened event the question is about. */
  const [gone, setGone] = useState("");
  const [note, setNote] = useState("");

  const load = () =>
    loadRules()
      .then(setData)
      .catch((e) => setErr(e instanceof Error ? e.message : String(e)));
  useEffect(() => {
    void load();
  }, []);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setErr("");
    setNote("");
    try {
      await fn();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
    setBusy(false);
  };
  const back = () => {
    setEdit(null);
    setAsk(false);
    setErr("");
    setNote("");
  };
  const set = (patch: Partial<RuleInput>) => setEdit((x) => (x ? { ...x, ...patch } : x));
  const save = () => {
    if (!edit) return;
    if (!edit.title.trim()) return setErr(t("lore.form.needTitle"));
    if (!edit.text.trim()) return setErr(t("lore.form.needText"));
    void run(async () => {
      await saveRule({ ...edit, title: edit.title.trim(), text: edit.text.trim() });
      await load();
      back();
    });
  };
  const detail = (r: Rule) => [t("lore.rules.chance", { n: r.chance, from: r.from, to: r.to }), r.district && spots.districtName(r.district), r.place && spots.placeName(r.place)].filter(Boolean).join(" · ");

  return (
    <Dialog title={t("lore.rules.title")} memo="lore-rules" width={640} sheet={phone} onClose={onClose}>
      <div className={`s-profiles s-lore lo-form ${phone ? "is-phone" : "is-desk"}`}>
        {!edit ? (
          <>
            <p className="k">{t("lore.rules.intro")}</p>
            <div className="lo-btns">
              <button type="button" className="btn cta" disabled={!data || data.rules.length >= data.max.rules} onClick={() => setEdit({ ...BLANK })}>{t("lore.rules.new")}</button>
            </div>
            {data && data.rules.length === 0 && <p className="lo-note">{t("lore.rules.empty")}</p>}
            <ul className="lo-list">
              {data?.rules.map((r) => (
                <li key={r.id}>
                  <button type="button" className={`lo-row${r.on ? "" : " is-off"}`} onClick={() => setEdit({ ...r })}>
                    <span className="lo-top">
                      <span className="lo-kind" data-kind="event">{t("lore.kind.event")}</span>
                      <b className="lo-name">{r.title}</b>
                    </span>
                    <span className="lo-text">{r.text}</span>
                    <span className="lo-tags">
                      <span className="chip">{detail(r)}</span>
                      {!r.on && <span className="chip">{t("lore.row.off")}</span>}
                      {r.witnesses.length > 0 && <span className="chip">{t("lore.rules.witnesses", { n: r.witnesses.length })}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {data && (
              <section className="lo-logged" aria-labelledby="lo-rules-log">
                <h2 id="lo-rules-log" className="lo-sub">{t("lore.rules.recent")}</h2>
                {data.log.length === 0 ? (
                  <p className="k">{t("lore.rules.recent.empty")}</p>
                ) : (
                  <ul className="lo-list">
                    {data.log.slice(0, 8).map((e: Happened) => (
                      <li key={e.id} className="lo-sug">
                        <span className="lo-top">
                          <b className="lo-name">{e.title}</b>
                          <span className="k">{when(e.at)}{e.manual ? " · " + t("lore.rules.manual") : ""}</span>
                        </span>
                        {gone === e.id ? (
                          <Ask text={t("lore.rules.recent.removeAsk")} yes={t("lore.rules.recent.remove")} busy={busy} onYes={() => void run(async () => { await removeHappened(e.id); setGone(""); await load(); onChanged(); })} onNo={() => setGone("")} />
                        ) : (
                          <span className="lo-btns">
                            <button type="button" data-ask="" className="btn" disabled={busy} onClick={() => setGone(e.id)}>{t("lore.rules.recent.remove")}</button>
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
            {err && <div className="lo-err" role="alert">{err}</div>}
          </>
        ) : (
          <form className="lo-form-inner" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <Field label={t("lore.form.title")}>{(id) => <input id={id} className="inp" maxLength={60} placeholder={t("lore.rules.title.ph")} value={edit.title} onChange={(e) => set({ title: e.target.value })} />}</Field>
            <Field label={t("lore.form.text")} wide>
              {(id) => (
                <>
                  <textarea id={id} className="inp inp-area lo-area" maxLength={600} placeholder={t("lore.rules.text.ph")} value={edit.text} onChange={(e) => set({ text: e.target.value })} />
                  <span className="k">{t("lore.rules.text.hint")}</span>
                </>
              )}
            </Field>
            <div className="lo-three">
              <Field label={t("lore.rules.chance.label")}>{(id) => <input id={id} className="inp" type="number" min={1} max={100} value={edit.chance} onChange={(e) => set({ chance: Math.min(100, Math.max(1, Math.round(Number(e.target.value) || 1))) })} />}</Field>
              <Field label={t("lore.rules.from")}>
                {(id) => (
                  <select id={id} className="inp" value={edit.from} onChange={(e) => { const from = Number(e.target.value); set({ from, to: Math.max(edit.to, from + 1) }); }}>
                    {HOURS.slice(0, 24).map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
                  </select>
                )}
              </Field>
              <Field label={t("lore.rules.to")}>
                {(id) => (
                  <select id={id} className="inp" value={edit.to} onChange={(e) => set({ to: Number(e.target.value) })}>
                    {HOURS.filter((h) => h > edit.from).map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
                  </select>
                )}
              </Field>
            </div>
            <span className="k">{t("lore.rules.chance.hint")}</span>
            <div className="lo-two lo-even">
              <Field label={t("lore.rules.district")}>
                {(id) => (
                  <select id={id} className="inp" value={edit.district} onChange={(e) => set({ district: e.target.value })}>
                    <option value="">{t("lore.rules.anywhere")}</option>
                    {spots.districts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                )}
              </Field>
              <Field label={t("lore.rules.place")}>
                {(id) => (
                  <select id={id} className="inp" value={edit.place} onChange={(e) => set({ place: e.target.value })}>
                    <option value="">{t("lore.rules.anywhere")}</option>
                    {spots.places.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.group})</option>)}
                  </select>
                )}
              </Field>
            </div>
            <div className="f">
              <PickList label={t("lore.form.event.witnesses")} addLabel={t("lore.form.event.witnesses.add")} removeLabel={(name) => t("lore.form.where.remove", { name })} options={characters} value={edit.witnesses} nameOf={(id) => characters.find((c) => c.id === id)?.name ?? id} onChange={(witnesses) => set({ witnesses })} />
              <span className="k">{t("lore.form.event.witnesses.hint")}</span>
            </div>
            <div className="f">
              <Switch on={edit.on} onChange={(on) => set({ on })}>{t("lore.rules.on")}</Switch>
              <span className="k">{t("lore.rules.on.hint")}</span>
            </div>
            {err && <div className="lo-err" role="alert">{err}</div>}
            {note && <div className="k" role="status">{note}</div>}
            <div className="lo-btns">
              <button type="submit" className="btn cta" disabled={busy}>{t("lore.form.save")}</button>
              <button type="button" className="btn" disabled={busy} onClick={back}>{t("lore.form.cancel")}</button>
              {edit.id && <button type="button" className="btn" disabled={busy} onClick={() => void run(async () => { await fireRule(edit.id!); await load(); onChanged(); setNote(t("lore.rules.fired")); })}>{t("lore.rules.fire")}</button>}
              {edit.id && !ask && <button type="button" data-ask="" className="btn" disabled={busy} onClick={() => setAsk(true)}>{t("lore.form.remove")}</button>}
            </div>
            {ask && edit.id && (
              <Ask text={t("lore.rules.remove.ask")} yes={t("lore.form.remove.yes")} busy={busy} onYes={() => void run(async () => { await removeRule(edit.id!); await load(); back(); })} onNo={() => setAsk(false)} />
            )}
          </form>
        )}
      </div>
    </Dialog>
  );
}
