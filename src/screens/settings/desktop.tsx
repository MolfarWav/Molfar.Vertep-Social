import { useState, type ReactNode } from "react";
import { useT } from "@/i18n/index";
import { Dialog } from "@/screens/profiles/dialog";
import { LIMITS, type SettingsMock } from "@/mock/settings";
import type { ModelChoice } from "@/lib/api";
import { Row, Segmented, Slider, Stepper, Switch, TimeRange, type Opt } from "./controls";
import { CommunityRows, MembersRows } from "./community";
import { LifeMain, LifeWorld } from "./life";
import { LoreRows } from "./lore";
import { PicturesRows } from "./pictures";
import { ResetRows } from "./reset";
import { AccessControl, LanguageRows, ModelRows, Notice, NotifyRows, Patch, Summary } from "./parts";
import { foldSummary, type FoldGroup } from "./fold-summary";
import { BlockIcon, LOOK, TONE_HUE, type Glyph } from "./tone";
import { PresetsBlock, presetsChip, previewParam, usePresetsStore } from "./presets";
import type { SettingsError } from "./state";

/**
 * Desktop layout: a grid of tiles, one per block (icon, title, what it is set to). A tile opens its block in a window of its own, like the
 * settings of the Roleplay app, so a long block does not push the others out of sight. The blocks keep the order of the old two columns.
 */
export function DesktopSettings({ s, set, choices, error }: { s: SettingsMock; set: Patch; choices: ModelChoice[]; error: SettingsError | null }) {
  const t = useT();
  const activity: Opt<SettingsMock["activity"]>[] = [
    { value: "quiet", label: t("settings.activity.quiet") },
    { value: "moderate", label: t("settings.activity.moderate") },
    { value: "lively", label: t("settings.activity.lively") },
    { value: "chaotic", label: t("settings.activity.chaotic") },
  ];
  const writers: Opt<SettingsMock["writers"]>[] = [
    { value: "profile", label: t("settings.writers.profile") },
    { value: "equal", label: t("settings.writers.equal") },
  ];
  const knows: Opt<SettingsMock["messengerKnows"]>[] = [
    { value: "knows", label: t("settings.messenger.knows.knows") },
    { value: "name", label: t("settings.messenger.knows.name") },
    { value: "stranger", label: t("settings.messenger.knows.stranger") },
  ];
  const chat: Opt<SettingsMock["messengerQuiet"]>[] = [
    { value: "same", label: t("settings.messenger.quiet.same") },
    { value: "own", label: t("settings.messenger.quiet.own") },
  ];

  const presets = usePresetsStore();
  const blocks: Record<Exclude<Glyph, "other">, ReactNode> = {
    forum: (
      <>
          <Row title={t("settings.autonomous")} hint={t(s.autonomous ? "settings.autonomous.hintOn" : "settings.autonomous.hint")}>
            {(id) => <Switch labelledBy={id} checked={s.autonomous} onChange={(v) => set({ autonomous: v })} />}
          </Row>

          <div className="blk">
            <div className="lbl" id="settings-activity">
              {t("settings.activity")}
            </div>
            <Segmented labelledBy="settings-activity" options={activity} value={s.activity} onChange={(v) => set({ activity: v })} />
            <div className="k hint">{t("settings.activity.hint")}</div>
          </div>

          <Row title={t("settings.posts.total")} hint={t("settings.posts.total.hint")}>
            {() => (
              <Stepper name={t("settings.posts.total")} value={s.postsPerDay} min={LIMITS.postsPerDay.min} max={LIMITS.postsPerDay.max} onChange={(v) => set({ postsPerDay: v })} />
            )}
          </Row>

          <Row title={t("settings.posts.author")} hint={t("settings.posts.author.hint")}>
            {() => (
              <Stepper name={t("settings.posts.author")} value={s.postsPerAuthor} min={LIMITS.postsPerAuthor.min} max={LIMITS.postsPerAuthor.max} onChange={(v) => set({ postsPerAuthor: v })} />
            )}
          </Row>

          <div className="blk">
            <div className="split">
              <b id="settings-newtopics">{t("settings.newtopics")}</b>
              <span className="k">{t("settings.newtopics.value", { n: s.newTopicShare })}</span>
            </div>
            <Slider
              labelledBy="settings-newtopics"
              value={s.newTopicShare}
              min={0}
              max={100}
              step={5}
              valueText={t("settings.newtopics.value", { n: s.newTopicShare })}
              onChange={(v) => set({ newTopicShare: v })}
            />
            <div className="sll">
              <span>{t("settings.newtopics.min")}</span>
              <span>{t("settings.newtopics.max")}</span>
            </div>
          </div>

          <Row title={t("settings.quiet")} hint={t("settings.quiet.hint")}>
            {() => <TimeRange from={s.quietFrom} to={s.quietTo} onFrom={(v) => set({ quietFrom: v })} onTo={(v) => set({ quietTo: v })} />}
          </Row>

          <Row className="stack" title={t("settings.writers")} hint={t("settings.writers.hint")}>
            {(id) => <Segmented labelledBy={id} options={writers} value={s.writers} onChange={(v) => set({ writers: v })} />}
          </Row>

          <Summary s={s} phone={false} />
      </>
    ),
    messenger: (
      <>
          <Row title={t("settings.messenger.first")} hint={t("settings.messenger.first.hint")}>
            {(id) => <Switch labelledBy={id} checked={s.messengerFirst} onChange={(v) => set({ messengerFirst: v })} />}
          </Row>
          <Row title={t("settings.messenger.limit")} hint={t("settings.messenger.limit.hint")}>
            {() => (
              <Stepper name={t("settings.messenger.limit")} value={s.messengerPerDay} min={LIMITS.messengerPerDay.min} max={LIMITS.messengerPerDay.max} onChange={(v) => set({ messengerPerDay: v })} />
            )}
          </Row>
          <Row title={t("settings.messenger.invites")} hint={t("settings.messenger.invites.hint")}>
            {(id) => <Switch labelledBy={id} checked={s.messengerInvites} onChange={(v) => set({ messengerInvites: v })} />}
          </Row>
          <Row title={t("settings.messenger.promises")} hint={t("settings.messenger.promises.hint")}>
            {(id) => <Switch labelledBy={id} checked={s.messengerPromises} onChange={(v) => set({ messengerPromises: v })} />}
          </Row>
          <Row title={t("settings.messenger.context")} hint={t("settings.messenger.context.hint")}>
            {() => (
              <Stepper name={t("settings.messenger.context")} step={4} value={s.messengerContext} min={LIMITS.messengerContext.min} max={LIMITS.messengerContext.max} onChange={(v) => set({ messengerContext: v })} />
            )}
          </Row>
          <Row title={t("settings.messenger.summary")} hint={t("settings.messenger.summary.hint")}>
            {(id) => <Switch labelledBy={id} checked={s.messengerSummary} onChange={(v) => set({ messengerSummary: v })} />}
          </Row>
          <Row title={t("settings.messenger.recall")} hint={t("settings.messenger.recall.hint")}>
            {(id) => <Switch labelledBy={id} checked={s.messengerRecall} onChange={(v) => set({ messengerRecall: v })} />}
          </Row>
          <Row title={t("settings.messenger.place")} hint={t("settings.messenger.place.hint")}>
            {(id) => <Switch labelledBy={id} checked={s.messengerPlace} onChange={(v) => set({ messengerPlace: v })} />}
          </Row>
          <Row title={t("settings.messenger.share")} hint={t("settings.messenger.share.hint")}>
            {(id) => <Switch labelledBy={id} checked={s.factsShare} onChange={(v) => set({ factsShare: v })} />}
          </Row>
          <Row title={t("settings.messenger.learn")} hint={t("settings.messenger.learn.hint")}>
            {(id) => <Switch labelledBy={id} checked={s.factsLearn} onChange={(v) => set({ factsLearn: v })} />}
          </Row>
          <Row className="stack" title={t("settings.messenger.knows")} hint={t("settings.messenger.knows.hint")}>
            {(id) => <Segmented labelledBy={id} options={knows} value={s.messengerKnows} onChange={(v) => set({ messengerKnows: v })} />}
          </Row>
          <Row className="stack" title={t("settings.quiet")} hint={t("settings.messenger.quiet.hint")}>
            {(id) => <Segmented labelledBy={id} options={chat} value={s.messengerQuiet} onChange={(v) => set({ messengerQuiet: v })} />}
          </Row>
      </>
    ),
    pictures: (
      <>
          <PicturesRows s={s} set={set} />
      </>
    ),
    models: (
      <>
          <ModelRows s={s} set={set} choices={choices} />
          <div className="k hint">{t("settings.models.hint")}</div>
      </>
    ),
    language: (
      <>
          <LanguageRows />
      </>
    ),
    notify: (
      <>
          <NotifyRows s={s} set={set} />
      </>
    ),
    access: (
      <>
          <AccessControl granted={s.roleplayAccess} onToggle={() => set({ roleplayAccess: !s.roleplayAccess })} />
      </>
    ),
    life: (
      <>
          <LifeMain s={s} set={set} />
          <LifeWorld s={s} set={set} />
      </>
    ),
    lore: (
      <>
          <LoreRows s={s} set={set} />
      </>
    ),
    community: (
      <>
          <CommunityRows s={s} set={set} />
      </>
    ),
    members: (
      <>
          <MembersRows s={s} set={set} />
      </>
    ),
    reset: (
      <>
          <ResetRows />
      </>
    ),
    presets: null,
  };

  const order: Exclude<Glyph, "other">[] = ["forum", "messenger", "pictures", "life", "lore", "community", "members", "models", "language", "notify", "access", "reset", "presets"];
  const state = (g: Glyph): string | null => g === "presets" ? presetsChip(t, presets.view) : (["forum", "messenger", "life", "lore", "community", "members", "pictures"].includes(g) ? foldSummary(t as never, s, g as FoldGroup) : null);
  const [open, setOpen] = useState<Exclude<Glyph, "other"> | null>(() => (previewParam("open") as Exclude<Glyph, "other">) || null);

  return (
    <div className="s-settings st-tiles">
      <Notice error={error} />
      <div className="st-grid">
        {order.map((g) => (
          <button key={g} type="button" className="st-tile" data-tone={LOOK[g]} onClick={() => setOpen(g)}>
            <BlockIcon glyph={g} size={22} />
            <span className="st-t">
              <b>{t(`settings.section.${g}` as never).split(":")[0]}</b>
              <span className="k">{t(`settings.tile.${g}` as never)}</span>
              {state(g) && <span className="st-state">{state(g)}</span>}
            </span>
            <span className="go" aria-hidden="true">›</span>
          </button>
        ))}
      </div>
      {open && (
        <Dialog title={t(`settings.section.${open}` as never)} width={640} hue={TONE_HUE[LOOK[open]]} onClose={() => setOpen(null)}>
          <div className="s-settings sd" data-tone={LOOK[open]}>
            {open === "presets" ? <PresetsBlock store={presets} /> : <div className="sb">{blocks[open]}</div>}
          </div>
        </Dialog>
      )}
    </div>
  );
}
