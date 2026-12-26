// "Про себе": nick, the short About text, interests, and the habits the profile
// wrote itself. The user's own habits are in the Habits tab.
import { useState } from "react";
import { currentLang, useT } from "@/i18n/index";
import type { Habit } from "@/mock/profiles";
import { PREVIEW } from "@/lib/api";
import { AddChip, Chip, Field, Switch, withItem } from "../ui";
import { FillActions } from "../fill-ui";
import { SectionPage } from "../sections";
import { InnerLife } from "./InnerLife";
import type { TabProps } from "./types";

export function AboutTab({ form, set, onRefresh, fill, source }: TabProps) {
  const t = useT();
  const fromCard = PREVIEW || source === "roleplay";
  const selfHabits = form.habits.filter((h) => h.by === "self");
  const removeHabit = (h: Habit) => set({ habits: form.habits.filter((x) => x.id !== h.id) });

  return (
    <SectionPage
      tab="about"
      label={t("profiles.sec.menu")}
      sections={[
        {
          id: "who",
          title: t("profiles.sec.who"),
          icon: "user",
          tone: "cyan",
          children: (
            <>
              {fromCard ? (
                <p className="note">{t("profiles.about.note")} {t("profiles.about.refreshHint")}</p>
              ) : (
                <p className="note">{t("profiles.about.noteOwn")}</p>
              )}
              {/* the two actions of this page, side by side: the sentence above never has a button in the middle of it */}
              <div className="sec-actions">
                {fromCard && <button type="button" className="btn" onClick={onRefresh}>{t("profiles.editor.refresh")}</button>}
                {fill && <FillActions fill={fill} />}
              </div>
              <Field label={t("profiles.about.nick")}>
                {(id) => <input id={id} className="inp" value={form.nick} onChange={(e) => set({ nick: e.target.value })} />}
              </Field>
              <Field label={t("profiles.about.about")}>
                {(id) => <textarea id={id} className="inp inp-area" rows={3} value={form.about} onChange={(e) => set({ about: e.target.value })} />}
              </Field>
              <Birthday value={form.birthday ?? ""} onChange={(birthday) => set({ birthday: birthday || undefined })} />
              <div className="f">
                <Switch on={form.adult === true} onChange={(adult) => set({ adult })}>{t("profiles.about.adult")}</Switch>
                <p className="k">{t("profiles.about.adultHint")}</p>
              </div>
            </>
          ),
        },
        {
          id: "interests",
          title: t("profiles.about.interests"),
          icon: "star",
          tone: "amber",
          children: (
            <div className="chips">
              {form.interests.map((x) => (
                <Chip key={x} hued={x} onRemove={() => set({ interests: form.interests.filter((y) => y !== x) })} removeLabel={t("profiles.chip.remove", { name: x })}>{x}</Chip>
              ))}
              <AddChip label={t("profiles.about.addChip")} inputLabel={t("profiles.chip.new")} onAdd={(x) => set({ interests: withItem(form.interests, x) })} />
            </div>
          ),
        },
        {
          id: "tags",
          title: t("profiles.about.tags"),
          icon: "tag",
          tone: "violet",
          children: (
            <>
              <div className="chips">
                {form.tags.map((x) => (
                  <Chip key={x} hued={x} onRemove={() => set({ tags: form.tags.filter((y) => y !== x) })} removeLabel={t("profiles.chip.remove", { name: x })}>{x}</Chip>
                ))}
                <AddChip label={t("profiles.about.addChip")} inputLabel={t("profiles.chip.newTag")} onAdd={(x) => set({ tags: withItem(form.tags, x.slice(0, 24), 8) })} />
              </div>
              <p className="k">{t("profiles.about.tagsNote")}</p>
            </>
          ),
        },
        {
          id: "inner",
          title: t("profiles.sec.inner"),
          icon: "spark",
          tone: "rose",
          children: <InnerLife form={form} set={set} />,
        },
        {
          id: "habits",
          title: t("profiles.about.habits"),
          icon: "sprout",
          tone: "emerald",
          children: (
            <>
              {selfHabits.map((h) => (
                <div key={h.id} className="hab">
                  <span className="hab-text">{h.text}</span>
                  <button type="button" className="x" aria-label={t("profiles.habit.remove")} onClick={() => removeHabit(h)}>
                    <Cross />
                  </button>
                </div>
              ))}
              <p className="k">{t("profiles.about.habitsNote")}</p>
            </>
          ),
        },
      ]}
    />
  );
}

/** The days of a month; February keeps its 29th. */
const DAYS_IN = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** A day and a month without a year. Kept once both are chosen; the empty choice of either takes the birthday away. */
function Birthday({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const t = useT();
  const [half, setHalf] = useState<{ m: string; d: string } | null>(null);
  const m = half?.m ?? value.slice(0, 2);
  const d = half?.d ?? value.slice(3);
  const pick = (next: { m: string; d: string }) => {
    const last = next.m ? DAYS_IN[Number(next.m) - 1] : 31;
    const day = Number(next.d) > last ? String(last) : next.d;
    setHalf(next.m && day ? null : { m: next.m, d: day });
    onChange(next.m && day ? `${next.m}-${day}` : "");
  };
  const two = (n: number) => String(n).padStart(2, "0");
  const month = (i: number) => new Intl.DateTimeFormat(currentLang(), { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, i, 1)));
  return (
    <div className="f" role="group" aria-label={t("profiles.about.birthday")}>
      <span className="lbl">{t("profiles.about.birthday")}</span>
      <div className="bday">
        <select className="inp" aria-label={t("profiles.about.birthday.day")} value={d} onChange={(e) => pick({ m, d: e.target.value })}>
          <option value="">{t("profiles.about.birthday.day")}</option>
          {Array.from({ length: m ? DAYS_IN[Number(m) - 1] : 31 }, (_, i) => <option key={i} value={two(i + 1)}>{i + 1}</option>)}
        </select>
        <select className="inp" aria-label={t("profiles.about.birthday.month")} value={m} onChange={(e) => pick({ m: e.target.value, d })}>
          <option value="">{t("profiles.about.birthday.month")}</option>
          {DAYS_IN.map((_, i) => <option key={i} value={two(i + 1)}>{month(i)}</option>)}
        </select>
      </div>
      <p className="k">{t("profiles.about.birthday.hint")}</p>
    </div>
  );
}

export function Cross() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
