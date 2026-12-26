// "Inner life" (About tab): what goes on inside the character, for the presets that write it into a prompt (docs/PRESETS.md, section 5).
// Traits and spectra are 0 to 100 sliders under the keys of a card's Soul tab; wants, fears and what matters are chips, coping is a sentence,
// and how they think is four short texts (a Roleplay card's Cognition).
import { useT } from "@/i18n/index";
import { INNER_MIND, INNER_SPECTRA, INNER_TRAITS, type InnerForm, type ProfileForm } from "@/mock/profiles";
import { AddChip, Chip, Field, Slider, withItem } from "../ui";

const BLANK: InnerForm = { traits: {}, spectra: {}, wants: [], fears: [], coping: "", soft: [] };

export function InnerLife({ form, set }: { form: ProfileForm; set: (patch: Partial<ProfileForm>) => void }) {
  const t = useT();
  const n = form.inner ?? BLANK;
  // an inner life with nothing in it is no inner life, so clearing the last value leaves the profile as it was before
  const put = (patch: Partial<InnerForm>) => {
    const next = { ...n, ...patch };
    const some = Object.keys(next.traits).length || Object.keys(next.spectra).length || next.wants.length || next.fears.length || next.coping || next.soft.length || INNER_MIND.some((k) => next[k]);
    set({ inner: some ? next : undefined });
  };
  // "Name|low end|high end" in one string per key
  const parts = (key: string) => {
    const [name = key, lo = "", hi = ""] = t(`profiles.inner.k.${key}`).split("|");
    return { name, lo, hi };
  };
  // a slider nobody touched is "not set": it is not saved and says nothing, unlike one the user left in the middle
  const slider = (group: "traits" | "spectra", k: string) => {
    const { name, lo, hi } = parts(k);
    const values = n[group] as Record<string, number>;
    const value = values[k];
    const clear = () => {
      const { [k]: _, ...rest } = values;
      put({ [group]: rest });
    };
    return (
      <div className="f" key={k}>
        <div className="inner-head">
          <span className="lb">{name}</span>
          {value === undefined ? (
            <span className="k">{t("profiles.inner.unset")}</span>
          ) : (
            <button type="button" className="ib inner-clear" aria-label={t("profiles.inner.clear", { name })} title={t("profiles.inner.clear", { name })} onClick={clear}>
              ×
            </button>
          )}
        </div>
        <Slider label={name} value={value ?? 50} unset={value === undefined} onChange={(v) => put({ [group]: { ...values, [k]: v } })} left={lo} right={hi} />
      </div>
    );
  };
  const chips = (field: "wants" | "fears" | "soft", max: number) => (
    <div className="chips">
      {n[field].map((x) => (
        <Chip key={x} onRemove={() => put({ [field]: n[field].filter((y) => y !== x) })} removeLabel={t("profiles.chip.remove", { name: x })}>{x}</Chip>
      ))}
      <AddChip label={t("profiles.about.addChip")} inputLabel={t("profiles.chip.new")} onAdd={(x) => put({ [field]: withItem(n[field], x.slice(0, 120), max) })} />
    </div>
  );
  return (
    <>
      <p className="note">{t("profiles.inner.note")}</p>
      <div className="inner-sliders">
        {INNER_TRAITS.map((k) => slider("traits", k))}
        {INNER_SPECTRA.map((k) => slider("spectra", k))}
      </div>
      <p className="k">{t("profiles.inner.slidersHint")}</p>
      <div className="f">
        <span className="lb">{t("profiles.inner.wants")}</span>
        {chips("wants", 5)}
      </div>
      <div className="f">
        <span className="lb">{t("profiles.inner.fears")}</span>
        {chips("fears", 5)}
      </div>
      <Field label={t("profiles.inner.coping")}>
        {(id) => <textarea id={id} className="inp inp-area" rows={2} maxLength={300} value={n.coping} onChange={(e) => put({ coping: e.target.value })} />}
      </Field>
      <div className="f">
        <span className="lb">{t("profiles.inner.soft")}</span>
        {chips("soft", 6)}
        <p className="k">{t("profiles.inner.softHint")}</p>
      </div>
      <h4 className="inner-h">{t("profiles.inner.mind")}</h4>
      <p className="k">{t("profiles.inner.mindHint")}</p>
      {INNER_MIND.map((k) => (
        <Field key={k} label={t(`profiles.inner.${k}`)}>
          {(id) => <textarea id={id} className="inp inp-area" rows={2} maxLength={400} value={n[k] ?? ""} placeholder={t(`profiles.inner.${k}Hint`)} onChange={(e) => put({ [k]: e.target.value || undefined })} />}
        </Field>
      ))}
    </>
  );
}
