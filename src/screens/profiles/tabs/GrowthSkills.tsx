// "Skills" in "How they changed" (docs/GROWTH.md): what the character has learned by doing it. The level follows the practice; the user can set
// it, rename a skill, add one or take one away. Saved at once.
import { useState } from "react";
import { currentLang, useT } from "@/i18n/index";
import { SKILLS_MAX, SKILL_LEVELS, addSkill, editSkill, removeSkill, type GrowthAnswer, type GrowthSkill } from "../growth-api";
import { From } from "./GrowthFrom";

type Form = { id: string; name: string; level: number } | null;

export function GrowthSkills({ profileId, skills, busy, run }: { profileId: string; skills: GrowthSkill[]; busy: boolean; run: (job: () => Promise<GrowthAnswer>) => Promise<void> }) {
  const t = useT();
  const lang = currentLang();
  const [form, setForm] = useState<Form>(null);
  const [asking, setAsking] = useState("");
  const levelName = (n: number) => t(`profiles.growth.level.${n}`);
  const day = (at: number) => new Date(at).toLocaleDateString(lang, { day: "numeric", month: "long" });
  const save = () => {
    if (!form) return;
    const s = skills.find((x) => x.id === form.id);
    const change = { ...(form.name.trim() !== s?.name ? { name: form.name.trim() } : {}), ...(form.level !== s?.level ? { level: form.level } : {}) };
    void run(() => (s ? editSkill(profileId, s.id, change) : addSkill(profileId, form.name.trim(), form.level))).then(() => setForm(null));
  };
  const editor = form && (
    <div className="life-edit">
      <label className="life-f">
        <span className="lb">{t("profiles.growth.skillName")}</span>
        <input className="inp" value={form.name} maxLength={40} autoFocus onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </label>
      <label className="life-f">
        <span className="lb">{t("profiles.growth.skillLevel")}</span>
        <select className="inp" value={form.level} onChange={(e) => setForm({ ...form, level: Number(e.target.value) })}>
          {form.level === 0 && <option value={0}>{levelName(0)}</option>}
          {SKILL_LEVELS.map((n) => <option key={n} value={n}>{levelName(n)}</option>)}
        </select>
      </label>
      <div className="life-actions">
        <button type="button" className="btn cta" disabled={busy || !form.name.trim()} onClick={save}>{t("profiles.life.save")}</button>
        <button type="button" className="btn" disabled={busy} onClick={() => setForm(null)}>{t("profiles.life.cancel")}</button>
      </div>
    </div>
  );

  return (
    <>
      <h4 className="gr-h">{t("profiles.growth.skills")}</h4>
      <p className="k gr-hint">{t(skills.length ? "profiles.growth.skillsHint" : "profiles.growth.skillsNone")}</p>
      {skills.length > 0 && (
        <ul className="life-list">
          {skills.map((s) => (
            <li key={s.id} className={`life-entry gr-skill${s.level === 0 ? " gr-seed" : ""}`}>
              {form?.id === s.id ? editor : (
                <>
                  <div className="gr-sk-top">
                    <b className="gr-t">{s.name}</b>
                    <span className="gr-lv">{levelName(s.level)}</span>
                    <span className="gr-dots" aria-hidden="true">{SKILL_LEVELS.map((n) => <i key={n} className={n <= s.level ? "on" : ""} />)}</span>
                  </div>
                  {s.next > 0 && (
                    <div className="gr-bar" role="progressbar" aria-label={t("profiles.growth.toNext", { level: levelName(s.level + 1) })} aria-valuemin={s.floor} aria-valuemax={s.next} aria-valuenow={s.xp}>
                      <i style={{ width: `${Math.round(((s.xp - s.floor) / (s.next - s.floor)) * 100)}%` }} />
                    </div>
                  )}
                  {s.steps.length > 0 && <p className="k">{s.steps.slice(-3).map((x) => `${levelName(x.level)}: ${day(x.at)}`).join(" → ")}</p>}
                  {s.why && <p className="k gr-why">{s.why}</p>}
                  <From from={s.from} />
                  <div className="life-actions">
                    {asking === s.id ? (
                      <>
                        <span className="k">{t("profiles.growth.skillRemoveAsk")}</span>
                        <button type="button" className="btn life-danger" disabled={busy} onClick={() => void run(() => removeSkill(profileId, s.id)).then(() => setAsking(""))}>{t("profiles.life.delete")}</button>
                        <button type="button" className="btn" disabled={busy} onClick={() => setAsking("")}>{t("profiles.life.keep")}</button>
                      </>
                    ) : (
                      <>
                        <button type="button" className="btn" disabled={busy} onClick={() => setForm({ id: s.id, name: s.name, level: s.level })}>{t("profiles.life.edit")}</button>
                        <button type="button" className="btn" disabled={busy} onClick={() => setAsking(s.id)}>{t("profiles.life.delete")}</button>
                      </>
                    )}
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {form?.id === "" ? <div className="life-entry gr-form">{editor}</div> : (
        <div className="life-actions">
          <button type="button" className="btn" disabled={busy || skills.length >= SKILLS_MAX} onClick={() => setForm({ id: "", name: "", level: 1 })}>{t("profiles.growth.skillAdd")}</button>
        </div>
      )}
    </>
  );
}
