// Settings > Messenger: who writes first, what a chat remembers, what the characters know about you. The same rows on a desktop and on a phone.
import { useT } from "@/i18n/index";
import { LIMITS, type SettingsMock } from "@/mock/settings";
import { DailyRow, Part, Row, Segmented, Stepper, Switch, type Opt } from "./controls";
import { countOn } from "./fold-summary";
import type { Patch } from "./parts";

export function MessengerRows({ s, set }: { s: SettingsMock; set: Patch }) {
  const t = useT();
  const knows: Opt<SettingsMock["messengerKnows"]>[] = [
    { value: "knows", label: t("settings.messenger.knows.knows") },
    { value: "name", label: t("settings.messenger.knows.name") },
    { value: "stranger", label: t("settings.messenger.knows.stranger") },
  ];
  const quiet: Opt<SettingsMock["messengerQuiet"]>[] = [
    { value: "same", label: t("settings.messenger.quiet.same") },
    { value: "own", label: t("settings.messenger.quiet.own") },
  ];
  return (
    <>
      <Part tone="rose" title={t("settings.messenger.part.first")} state={countOn(t as never, [s.messengerFirst, s.messengerInvites])}>
        <DailyRow title={t("settings.messenger.first")} hint={t("settings.messenger.first.hint")} info={t("settings.messenger.limit.hint")} on={s.messengerFirst} onSwitch={(v) => set({ messengerFirst: v })} limit={t("settings.messenger.limit")} value={s.messengerPerDay} range={LIMITS.messengerPerDay} onValue={(v) => set({ messengerPerDay: v })} />
        <Row title={t("settings.messenger.invites")} hint={t("settings.messenger.invites.phone.hint")} info={t("settings.messenger.invites.hint")}>
          {(id) => <Switch labelledBy={id} checked={s.messengerInvites} onChange={(v) => set({ messengerInvites: v })} />}
        </Row>
        <Row className="wide" title={t("settings.quiet")} hint={t("settings.messenger.quiet.hint")}>
          {(id) => <Segmented labelledBy={id} options={quiet} value={s.messengerQuiet} onChange={(v) => set({ messengerQuiet: v })} />}
        </Row>
      </Part>

      <Part tone="violet" title={t("settings.messenger.part.memory")} state={countOn(t as never, [s.messengerSummary, s.messengerRecall, s.messengerPromises, s.messengerPlace])}>
        <Row title={t("settings.messenger.context")} hint={t("settings.messenger.context.phone.hint")} info={t("settings.messenger.context.hint")}>
          {() => <Stepper name={t("settings.messenger.context")} step={4} value={s.messengerContext} min={LIMITS.messengerContext.min} max={LIMITS.messengerContext.max} onChange={(v) => set({ messengerContext: v })} />}
        </Row>
        <Row title={t("settings.messenger.summary")} hint={t("settings.messenger.summary.phone.hint")} info={t("settings.messenger.summary.hint")}>
          {(id) => <Switch labelledBy={id} checked={s.messengerSummary} onChange={(v) => set({ messengerSummary: v })} />}
        </Row>
        <Row title={t("settings.messenger.recall")} hint={t("settings.messenger.recall.phone.hint")} info={t("settings.messenger.recall.hint")}>
          {(id) => <Switch labelledBy={id} checked={s.messengerRecall} onChange={(v) => set({ messengerRecall: v })} />}
        </Row>
        <Row title={t("settings.messenger.promises")} hint={t("settings.messenger.promises.phone.hint")} info={t("settings.messenger.promises.hint")}>
          {(id) => <Switch labelledBy={id} checked={s.messengerPromises} onChange={(v) => set({ messengerPromises: v })} />}
        </Row>
        <Row title={t("settings.messenger.place")} hint={t("settings.messenger.place.phone.hint")} info={t("settings.messenger.place.hint")}>
          {(id) => <Switch labelledBy={id} checked={s.messengerPlace} onChange={(v) => set({ messengerPlace: v })} />}
        </Row>
      </Part>

      <Part tone="sky" title={t("settings.messenger.part.you")} state={countOn(t as never, [s.factsShare, s.factsLearn])}>
        <Row className="wide" title={t("settings.messenger.knows")} hint={t("settings.messenger.knows.phone.hint")} info={t("settings.messenger.knows.hint")}>
          {(id) => <Segmented labelledBy={id} options={knows} value={s.messengerKnows} onChange={(v) => set({ messengerKnows: v })} />}
        </Row>
        <Row title={t("settings.messenger.share")} hint={t("settings.messenger.share.phone.hint")} info={t("settings.messenger.share.hint")}>
          {(id) => <Switch labelledBy={id} checked={s.factsShare} onChange={(v) => set({ factsShare: v })} />}
        </Row>
        <Row title={t("settings.messenger.learn")} hint={t("settings.messenger.learn.phone.hint")} info={t("settings.messenger.learn.hint")}>
          {(id) => <Switch labelledBy={id} checked={s.factsLearn} onChange={(v) => set({ factsLearn: v })} />}
        </Row>
      </Part>
    </>
  );
}
