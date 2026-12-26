import { useState, type ReactNode } from "react";
import { useNav } from "@/shell/nav";
import { useT, useLangPref } from "@/i18n/index";
import { LIMITS, type SettingsMock } from "@/mock/settings";
import { PREVIEW, type ModelChoice } from "@/lib/api";
import { Row, Segmented, Stepper, Switch, TimeRange, type Opt } from "./controls";
import { CommunityRows, MembersRows } from "./community";
import { LifeMain, LifeWorld } from "./life";
import { SETTINGS_GROUPS } from "./groups";
import { LoreRows } from "./lore";
import { MessengerRows } from "./messenger";
import type { Glyph } from "./tone";
import { PicturesRows } from "./pictures";
import { ResetRows } from "./reset";
import { AccessControl, GroupFold, LanguageRows, languageHint, ModelRows, Notice, NotifyRows, Patch, Summary } from "./parts";
import { foldSummary, type FoldGroup } from "./fold-summary";
import { PresetsPhone, presetsChip, usePresetsStore } from "./presets";
import type { SettingsError } from "./state";

type Open = "quiet" | null;

/** A row that opens a section underneath it. Only one is open at a time. */
function Disclosure({ id, open, onToggle, title, hint, children }: { id: Exclude<Open, null>; open: Open; onToggle: (id: Open) => void; title: string; hint: string; children: ReactNode }) {
  const on = open === id;
  return (
    <>
      <button type="button" className="ln row" aria-expanded={on} aria-controls={on ? `settings-${id}` : undefined} onClick={() => onToggle(on ? null : id)}>
        <span className="t">
          <b>{title}</b>
          <span className="k">{hint}</span>
        </span>
        <span className={`go${on ? " on" : ""}`} aria-hidden="true">
          ›
        </span>
      </button>
      {on && (
        <div className="sub" id={`settings-${id}`}>
          {children}
        </div>
      )}
    </>
  );
}

/** Phone layout: one scrolling page with its own header; the blocks open and close in the groups of groups.ts, in the order of the desktop. The shell's bottom tabs
 *  stay (tab "More", which also opens Your profile, the Journal and the City). */
export function PhoneSettings({ s, set, choices, error }: { s: SettingsMock; set: Patch; choices: ModelChoice[]; error: SettingsError | null }) {
  const t = useT();
  const { go } = useNav();
  const { pref, lang } = useLangPref();
  const [open, setOpen] = useState<Open>(null);
  const toggle = (id: Open) => setOpen(id);
  const sum = (g: FoldGroup) => foldSummary(t as never, s, g);
  const presets = usePresetsStore();

  const activity: Opt<SettingsMock["activity"]>[] = [
    { value: "quiet", label: t("settings.activity.quiet") },
    { value: "moderate", label: t("settings.activity.moderate") },
    { value: "lively", label: t("settings.activity.lively") },
    { value: "chaotic", label: t("settings.activity.chaotic.short") },
  ];
  const quietRange = t("settings.quiet.range", { from: s.quietFrom, to: s.quietTo });

  const blocks: Record<Glyph, { title: string; summary?: string; body: ReactNode }> = {
    messenger: { title: t("settings.group.messenger"), summary: sum("messenger"), body: <MessengerRows s={s} set={set} /> },
    forum: {
      title: t("settings.group.forum"),
      summary: sum("forum"),
      body: (
        <>
          <Row title={t("settings.autonomous.phone")}>
            {(id) => <Switch labelledBy={id} checked={s.autonomous} onChange={(v) => set({ autonomous: v })} />}
          </Row>
          <div className="ln col">
            <b id="settings-p-activity">{t("settings.activity")}</b>
            <Segmented labelledBy="settings-p-activity" options={activity} value={s.activity} onChange={(v) => set({ activity: v })} />
          </div>
          <Row title={t("settings.posts.total.phone")} hint={t("settings.posts.total.phone.hint")}>
            {() => (
              <Stepper name={t("settings.posts.total.phone")} value={s.postsPerDay} min={LIMITS.postsPerDay.min} max={LIMITS.postsPerDay.max} onChange={(v) => set({ postsPerDay: v })} />
            )}
          </Row>
          <Row title={t("settings.posts.author.phone")} hint={t("settings.posts.author.phone.hint")}>
            {() => (
              <Stepper name={t("settings.posts.author.phone")} value={s.postsPerAuthor} min={LIMITS.postsPerAuthor.min} max={LIMITS.postsPerAuthor.max} onChange={(v) => set({ postsPerAuthor: v })} />
            )}
          </Row>
          <Disclosure id="quiet" open={open} onToggle={toggle} title={t("settings.quiet")} hint={quietRange}>
            <TimeRange from={s.quietFrom} to={s.quietTo} onFrom={(v) => set({ quietFrom: v })} onTo={(v) => set({ quietTo: v })} />
          </Disclosure>
          <Summary s={s} phone />
        </>
      ),
    },
    community: { title: t("settings.group.community"), summary: sum("community"), body: <CommunityRows s={s} set={set} /> },
    members: { title: t("settings.group.members"), summary: sum("members"), body: <MembersRows s={s} set={set} /> },
    life: { title: t("settings.group.life"), summary: sum("life"), body: <LifeMain s={s} set={set}><LifeWorld s={s} set={set} /></LifeMain> },
    lore: { title: t("settings.group.lore"), summary: sum("lore"), body: <LoreRows s={s} set={set} /> },
    pictures: { title: t("settings.group.pictures"), summary: sum("pictures"), body: <PicturesRows s={s} set={set} phone /> },
    models: { title: t("settings.section.models"), summary: t("settings.models.phone.hint"), body: <div className="sub"><ModelRows s={s} set={set} choices={choices} /></div> },
    presets: { title: t("settings.group.presets"), summary: presetsChip(t, presets.view) ?? undefined, body: <PresetsPhone store={presets} /> },
    language: { title: t("settings.section.language"), summary: languageHint(t, pref, lang), body: <div className="sub"><LanguageRows /></div> },
    notify: { title: t("settings.section.notify"), summary: t("settings.notify.phone.hint"), body: <NotifyRows s={s} set={set} /> },
    access: {
      title: t("settings.section.access"),
      summary: t(PREVIEW && s.roleplayAccess ? "settings.access.on" : "settings.access.off"),
      body: <div className="sub"><AccessControl granted={s.roleplayAccess} onToggle={() => set({ roleplayAccess: !s.roleplayAccess })} /></div>,
    },
    reset: { title: t("settings.section.reset"), summary: t("settings.reset.phone.hint"), body: <div className="sub"><ResetRows /></div> },
  };

  return (
    <div className="s-settings is-phone">
      <header className="hd">
        <button type="button" className="hd-back" aria-label={t("settings.back")} onClick={() => go("more")}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h1 className="hd-title">{t("settings.title")}</h1>
      </header>

      <div className="pg">
        <Notice error={error} />
        {SETTINGS_GROUPS.map((group) => (
          <section key={group.id} className="gg" aria-labelledby={`sp-${group.id}`}>
            <h2 id={`sp-${group.id}`} className="gg-h">{t(`settings.groups.${group.id}`)}</h2>
            {group.items.map((g) => (
              <GroupFold key={g} id={g} title={blocks[g].title} glyph={g} summary={blocks[g].summary}>
                {blocks[g].body}
              </GroupFold>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
