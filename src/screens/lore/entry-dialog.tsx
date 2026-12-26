// The entry dialog of the Lore window: title, kind, the text (what is true), always on, keywords, where it applies, active, private.
// Saving goes through the lore plugin; the plugin cleans every field again, so the limits here only help the writer.
import { useState } from "react";
import { useT } from "@/i18n/index";
import { Dialog } from "../profiles/dialog";
import { useLeaveAsk } from "../profiles/leave-ask";
import { AddChip, Chip, Field, Switch, withItem } from "../profiles/ui";
import { KINDS, acceptSuggestion, removeEntry, saveEntry, type EntryInput, type EventState, type Kind, type LoreEntry, type LoreEvent, type LoreSettings, type Suggestion } from "./api";
import type { Spots } from "./use-spots";

/** A datetime-local value (the browser's own time) and back. */
const pad = (n: number) => String(n).padStart(2, "0");
const toLocal = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fromLocal = (s: string) => new Date(s).getTime();
/** A window that starts at the next full hour and lasts a day. */
const newWindow = (): LoreEvent => {
  const from = Math.ceil(Date.now() / 3600000) * 3600000;
  return { from, until: from + 24 * 3600000, state: "planned", manual: false, after: "", witnesses: [] };
};

const BLANK = (book: string): EntryInput => ({ book, title: "", text: "", kind: "other", keys: [], always: false, place: [], district: [], private: book !== "world", on: true });

/** A list of ids shown as removable chips, with a select that adds one more from the options not taken yet. */
export function PickList({ label, addLabel, removeLabel, options, value, nameOf, onChange }: { label: string; addLabel: string; removeLabel: (name: string) => string; options: { id: string; name: string; group?: string }[]; value: string[]; nameOf: (id: string) => string; onChange: (v: string[]) => void }) {
  const free = options.filter((o) => !value.includes(o.id));
  const groups = [...new Set(free.map((o) => o.group ?? ""))];
  return (
    <div className="lo-pick">
      <span className="lb">{label}</span>
      <div className="chips">
        {value.map((id) => (
          <Chip key={id} onRemove={() => onChange(value.filter((x) => x !== id))} removeLabel={removeLabel(nameOf(id))}>
            {nameOf(id)}
          </Chip>
        ))}
        {free.length > 0 && value.length < 8 && (
          <select className="inp lo-add" aria-label={addLabel} value="" onChange={(e) => e.target.value && onChange([...value, e.target.value])}>
            <option value="">{addLabel}</option>
            {groups.map((g) => {
              const rows = free.filter((o) => (o.group ?? "") === g);
              return g ? (
                <optgroup key={g} label={g}>
                  {rows.map((o) => (
                    <option key={o.id} value={o.id}>{o.name}</option>
                  ))}
                </optgroup>
              ) : (
                rows.map((o) => (
                  <option key={o.id} value={o.id}>{o.name}</option>
                ))
              );
            })}
          </select>
        )}
      </div>
    </div>
  );
}

export function EntryDialog({ entry, suggestion, book, bookName, settings, spots, characters = [], phone, onClose, onDone }: { entry: LoreEntry | null; /** The characters that may be named as witnesses of an event. */ characters?: { id: string; name: string }[]; /** A model's proposal under review: saving accepts it. */ suggestion?: Suggestion | null; book: string; bookName: string; settings: LoreSettings; spots: Spots; phone: boolean; onClose: () => void; onDone: () => void }) {
  const t = useT();
  const editing = entry !== null;
  const [v, setV] = useState<EntryInput>(() => (entry ? { ...entry } : suggestion ? { ...BLANK(suggestion.book), title: suggestion.title, text: suggestion.text, kind: suggestion.kind, keys: [...suggestion.keys] } : BLANK(book)));
  const [start] = useState(() => JSON.stringify(v));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ask, setAsk] = useState(false);
  const set = (patch: Partial<EntryInput>) => setV((x) => ({ ...x, ...patch }));
  const world = v.book === "world";
  const langs = ["English", ...(settings.languages ?? []).map((l) => (l === "uk" ? "Українська" : l === "ru" ? "Русский" : l))].join(", ");

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setErr("");
    try {
      await fn();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };
  const save = () => {
    if (!v.book) return setErr(t("lore.form.needWho"));
    if (!v.title.trim()) return setErr(t("lore.form.needTitle"));
    if (!v.text.trim()) return setErr(t("lore.form.needText"));
    if (v.kind === "event" && v.event && !(v.event.until >= v.event.from)) return setErr(t("lore.form.event.order"));
    void run(async () => {
      if (suggestion) await acceptSuggestion(suggestion.id, { ...v, title: v.title.trim(), text: v.text.trim() });
      else await saveEntry({ ...v, title: v.title.trim(), text: v.text.trim() });
      onDone();
    });
  };
  const leaving = useLeaveAsk(!busy && JSON.stringify(v) !== start, onClose, () => save());
  const title = t(suggestion ? "lore.form.suggestion" : editing ? "lore.form.edit" : "lore.form.new");
  return (
    <Dialog
      title={
        <>
          <span>{title}</span>
          <small className="lo-in">{world ? t("lore.form.book.world") : t("lore.form.book.character", { name: bookName })}</small>
        </>
      }
      memo="lore-entry"
      width={640}
      sheet={phone}
      onClose={leaving.close}
    >
      <form className={`s-profiles s-lore lo-form ${phone ? "is-phone" : "is-desk"}`} onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="lo-form-body">
        <div className="lo-two">
          <Field label={t("lore.form.title")}>{(id) => <input id={id} className="inp" maxLength={60} placeholder={t("lore.form.title.ph")} value={v.title} onChange={(e) => set({ title: e.target.value })} />}</Field>
          <Field label={t("lore.form.kind")}>
            {(id) => (
              <select id={id} className="inp" value={v.kind} onChange={(e) => set({ kind: e.target.value as Kind })}>
                {KINDS.map((k) => (
                  <option key={k} value={k}>{t(`lore.kind.${k}`)}</option>
                ))}
              </select>
            )}
          </Field>
        </div>
        {v.kind === "event" && (
          <div className="lo-event">
            <p className="k">{t("lore.form.event")}</p>
            {!v.event ? (
              <button type="button" className="btn" onClick={() => set({ event: newWindow() })}>{t("lore.form.event.add")}</button>
            ) : (
              <>
                <div className="lo-two">
                  <Field label={t("lore.form.event.from")}>
                    {(id) => <input id={id} className="inp" type="datetime-local" value={Number.isFinite(v.event!.from) ? toLocal(v.event!.from) : ""} onChange={(e) => { const ms = fromLocal(e.target.value); if (Number.isFinite(ms)) set({ event: { ...v.event!, from: ms } }); }} />}
                  </Field>
                  <Field label={t("lore.form.event.to")}>
                    {(id) => <input id={id} className="inp" type="datetime-local" value={Number.isFinite(v.event!.until) ? toLocal(v.event!.until) : ""} onChange={(e) => { const ms = fromLocal(e.target.value); if (Number.isFinite(ms)) set({ event: { ...v.event!, until: ms } }); }} />}
                  </Field>
                </div>
                <Field label={t("lore.form.event.state")}>
                  {(id) => (
                    <select id={id} className="inp" value={v.event!.manual ? v.event!.state : "auto"} onChange={(e) => set({ event: e.target.value === "auto" ? { ...v.event!, manual: false } : { ...v.event!, manual: true, state: e.target.value as EventState } })}>
                      <option value="auto">{t("lore.form.event.state.auto")}</option>
                      {(["planned", "active", "over"] as const).map((s) => (
                        <option key={s} value={s}>{t(`lore.event.state.${s}`)}</option>
                      ))}
                    </select>
                  )}
                </Field>
                <Field label={t("lore.form.event.after")} wide>
                  {(id) => (
                    <>
                      <input id={id} className="inp" maxLength={200} value={v.event!.after} onChange={(e) => set({ event: { ...v.event!, after: e.target.value } })} />
                      <span className="k">{t("lore.form.event.after.hint")}</span>
                    </>
                  )}
                </Field>
                <div className="f">
                  <PickList label={t("lore.form.event.witnesses")} addLabel={t("lore.form.event.witnesses.add")} removeLabel={(name) => t("lore.form.where.remove", { name })} options={characters} value={v.event.witnesses} nameOf={(id) => characters.find((c) => c.id === id)?.name ?? id} onChange={(witnesses) => set({ event: { ...v.event!, witnesses } })} />
                  <span className="k">{t("lore.form.event.witnesses.hint")}</span>
                </div>
              </>
            )}
          </div>
        )}
        <Field label={t("lore.form.text")} wide>
          {(id) => (
            <>
              <textarea id={id} className="inp inp-area lo-area" maxLength={settings.entry} placeholder={t("lore.form.text.ph")} value={v.text} onChange={(e) => set({ text: e.target.value })} />
              <span className="k lo-count">{t("lore.form.text.hint")} {t("lore.form.count", { n: v.text.length, max: settings.entry })}</span>
            </>
          )}
        </Field>

        <div className="f">
          <span className="lb">{t("lore.form.keys")}</span>
          <div className="chips">
            {v.keys.map((k) => (
              <Chip key={k} onRemove={() => set({ keys: v.keys.filter((x) => x !== k) })} removeLabel={t("lore.form.keys.remove", { key: k })}>
                {k}
              </Chip>
            ))}
            {v.keys.length < 12 ? <AddChip label={t("lore.form.keys.add")} inputLabel={t("lore.form.keys.add.label")} onAdd={(x) => set({ keys: withItem(v.keys, x, 12) })} /> : <span className="k">{t("lore.form.keys.max")}</span>}
          </div>
          <span className="k">{t("lore.form.keys.hint", { langs })}</span>
        </div>

        <div className="f">
          <PickList label={t("lore.form.where")} addLabel={t("lore.form.district.add")} removeLabel={(name) => t("lore.form.where.remove", { name })} options={spots.districts} value={v.district} nameOf={spots.districtName} onChange={(district) => set({ district })} />
          <PickList label="" addLabel={t("lore.form.place.add")} removeLabel={(name) => t("lore.form.where.remove", { name })} options={spots.places} value={v.place} nameOf={spots.placeName} onChange={(place) => set({ place })} />
          <span className="k">{t("lore.form.where.hint")}</span>
        </div>

        {suggestion && suggestion.book !== "world" && (
          <div className="f">
            <Switch on={v.book === "world"} onChange={(w) => set({ book: w ? "world" : suggestion.book, private: !w })}>{t("lore.form.toWorld")}</Switch>
            <span className="k">{t("lore.form.toWorld.hint")}</span>
          </div>
        )}

        <div className="lo-switches">
          <div className="f">
            <Switch on={v.always} onChange={(always) => set({ always })}>{t("lore.form.always")}</Switch>
            <span className="k">{t("lore.form.always.hint")}</span>
          </div>
          <div className="f">
            <Switch on={v.on} onChange={(on) => set({ on })}>{t("lore.form.on")}</Switch>
            <span className="k">{t("lore.form.on.hint")}</span>
          </div>
          {world && (
            <div className="f">
              <Switch on={v.private} onChange={(p) => set({ private: p })}>{t("lore.form.private")}</Switch>
              <span className="k">{t("lore.form.private.hint")}</span>
            </div>
          )}
        </div>

        </div>
        <div className="lo-form-foot">
        {err && <div className="lo-err" role="alert">{err}</div>}
        <div className="lo-btns">
          {editing && !ask && <button type="button" className="btn" disabled={busy} onClick={() => setAsk(true)}>{t("lore.form.remove")}</button>}
          <span className="grow" />
          <button type="button" className="btn" disabled={busy} onClick={onClose}>{t("lore.form.cancel")}</button>
          <button type="submit" className="btn cta" disabled={busy}>{t(suggestion ? "lore.inbox.accept" : "lore.form.save")}</button>
        </div>
        {ask && entry && (
          <div className="lo-ask" role="alertdialog" aria-label={t("lore.form.remove.ask")}>
            <span>{t("lore.form.remove.ask")}</span>
            <button type="button" className="btn danger" disabled={busy} onClick={() => void run(async () => { await removeEntry(entry.id); onDone(); })}>{t("lore.form.remove.yes")}</button>
            <button type="button" className="btn" onClick={() => setAsk(false)}>{t("lore.form.keep")}</button>
          </div>
        )}
        </div>
      </form>
      {leaving.ask}
    </Dialog>
  );
}
