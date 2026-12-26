// Settings > Community (issue #358): what happens around the posts by itself. The Moderator (events, comments, closing topics),
// reactions, stories, and characters talking to each other. Everything that needs a model says so; the rest costs nothing.
// Reactions are on by default (no model call); the rest that spends tokens is off or weekly/rare. A row says one short thing, the whole
// story is behind its "i"; the parts (`Part`) fold.
import { useT } from "@/i18n/index";
import { LIMITS, type SettingsMock } from "@/mock/settings";
import { DailyRow, Part, Row, Segmented, Stepper, Switch, type Opt } from "./controls";
import { countOn } from "./fold-summary";
import type { Patch } from "./parts";

export function CommunityRows({ s, set }: { s: SettingsMock; set: Patch }) {
  const t = useT();
  const c = s.community;
  const change = (patch: Partial<typeof c>) => set({ community: { ...c, ...patch } });
  const events: Opt<typeof c.events>[] = [
    { value: "off", label: t("settings.community.off") },
    { value: "daily", label: t("settings.community.daily") },
    { value: "weekly", label: t("settings.community.weekly") },
  ];
  const comments: Opt<typeof c.modComments>[] = [
    { value: "off", label: t("settings.community.off") },
    { value: "rare", label: t("settings.community.rare") },
    { value: "often", label: t("settings.community.often") },
  ];
  const mod = [c.events !== "off", c.modComments !== "off", c.modCloses, c.chronicle];
  const quick = [c.reactions, c.stories, c.stories && c.storiesToJournal];
  const journal = [c.journalPosts, c.journalPosts && c.journalPictures, c.journalComments];
  const talk = [c.chats, c.clubs, c.clubs && c.clubsMod];
  const part = (flags: boolean[]) => ({ state: countOn(t as never, flags), folded: !flags.some(Boolean) });
  return (
    <>
      <Part tone="sky" title={t("settings.community.mod")} note={t("settings.community.mod.hint")} {...part(mod)}>
        <Row className="wide" title={t("settings.community.events")} hint={t("settings.community.events.short")} info={t("settings.community.events.hint")}>
          {(id) => <Segmented labelledBy={id} options={events} value={c.events} onChange={(v) => change({ events: v })} />}
        </Row>
        <Row className="wide" title={t("settings.community.comments")} hint={t("settings.community.comments.short")} info={t("settings.community.comments.hint")}>
          {(id) => <Segmented labelledBy={id} options={comments} value={c.modComments} onChange={(v) => change({ modComments: v })} />}
        </Row>
        <Row title={t("settings.community.closes")} info={t("settings.community.closes.hint")}>
          {(id) => <Switch labelledBy={id} checked={c.modCloses} onChange={(v) => change({ modCloses: v })} />}
        </Row>
        <Row title={t("settings.community.chronicle")} hint={t("settings.community.chronicle.short")} info={t("settings.community.chronicle.hint")}>
          {(id) => <Switch labelledBy={id} checked={c.chronicle} onChange={(v) => change({ chronicle: v })} />}
        </Row>
      </Part>

      <Part tone="rose" title={t("settings.community.part.quick")} {...part(quick)}>
        <DailyRow title={t("settings.community.reactions")} hint={t("settings.community.reactions.phone.hint")} info={t("settings.community.reactions.hint")} on={c.reactions} onSwitch={(v) => change({ reactions: v })} limit={t("settings.community.reactions.limit")} value={c.reactionsPerDay} range={LIMITS.reactionsPerDay} onValue={(v) => change({ reactionsPerDay: v })} />
        <DailyRow title={t("settings.community.stories")} hint={t("settings.community.stories.phone.hint")} info={t("settings.community.stories.hint")} on={c.stories} onSwitch={(v) => change({ stories: v })} limit={t("settings.community.stories.limit")} value={c.storiesPerDay} range={LIMITS.storiesPerDay} onValue={(v) => change({ storiesPerDay: v })} />
        {c.stories && (
          <Row className="in" title={t("settings.community.stories.journal")} info={t("settings.community.stories.journal.hint")}>
            {(id) => <Switch labelledBy={id} checked={c.storiesToJournal} onChange={(v) => change({ storiesToJournal: v })} />}
          </Row>
        )}
      </Part>

      <Part tone="emerald" title={t("settings.community.part.journal")} {...part(journal)}>
        <DailyRow title={t("settings.community.journal")} hint={t("settings.community.journal.phone.hint")} info={t("settings.community.journal.hint")} on={c.journalPosts} onSwitch={(v) => change({ journalPosts: v })} limit={t("settings.community.journal.limit")} value={c.journalPerDay} range={LIMITS.journalPerDay} onValue={(v) => change({ journalPerDay: v })} />
        {c.journalPosts && (
          <Row className="in" title={t("settings.community.journal.pictures")} info={t("settings.community.journal.pictures.hint")}>
            {(id) => <Switch labelledBy={id} checked={c.journalPictures} onChange={(v) => change({ journalPictures: v })} />}
          </Row>
        )}
        <DailyRow title={t("settings.community.journalComments")} hint={t("settings.community.journalComments.phone.hint")} info={t("settings.community.journalComments.hint")} on={c.journalComments} onSwitch={(v) => change({ journalComments: v })} limit={t("settings.community.journalComments.limit")} value={c.journalCommentsPerDay} range={LIMITS.journalCommentsPerDay} onValue={(v) => change({ journalCommentsPerDay: v })} />
      </Part>

      <Part tone="orange" title={t("settings.community.part.talk")} {...part(talk)}>
        <DailyRow title={t("settings.community.chats")} hint={t("settings.community.chats.phone.hint")} info={`${t("settings.community.chats.hint")} ${t("settings.community.chats.limit.hint")}`} on={c.chats} onSwitch={(v) => change({ chats: v })} limit={t("settings.community.chats.limit")} value={c.chatsPerDay} range={LIMITS.chatsPerDay} onValue={(v) => change({ chatsPerDay: v })} />
        <DailyRow title={t("settings.community.clubs")} hint={t("settings.community.clubs.phone.hint")} info={`${t("settings.community.clubs.hint")} ${t("settings.community.clubs.limit.hint")}`} on={c.clubs} onSwitch={(v) => change({ clubs: v })} limit={t("settings.community.clubs.limit")} value={c.clubsPerDay} range={LIMITS.clubsPerDay} onValue={(v) => change({ clubsPerDay: v })} />
        {c.clubs && (
          <>
            <Row className="in" title={t("settings.community.clubs.answers")} hint={t("settings.community.clubs.answers.phone.hint")} info={t("settings.community.clubs.answers.hint")}>
              {() => <Stepper name={t("settings.community.clubs.answers")} value={c.clubsAnswers} min={LIMITS.clubsAnswers.min} max={LIMITS.clubsAnswers.max} onChange={(v) => change({ clubsAnswers: v })} />}
            </Row>
            <Row className="in" title={t("settings.community.clubsMod")} hint={t("settings.community.clubsMod.phone.hint")} info={t("settings.community.clubsMod.hint")}>
              {(id) => <Switch labelledBy={id} checked={c.clubsMod} onChange={(v) => change({ clubsMod: v })} />}
            </Row>
          </>
        )}
      </Part>
    </>
  );
}

/** Settings > Community > Between members (issues #366, #367): what the characters do about each other, by rules; none of it costs a model call. Its own card. */
export function MembersRows({ s, set }: { s: SettingsMock; set: Patch }) {
  const t = useT();
  const c = s.community;
  const change = (patch: Partial<typeof c>) => set({ community: { ...c, ...patch } });
  const tones: Opt<typeof c.tone>[] = [
    { value: "none", label: t("settings.community.tone.none") },
    { value: "warm", label: t("settings.community.tone.warm") },
    { value: "flirty", label: t("settings.community.tone.flirty") },
  ];
  return (
    <div className="pt is-plain">
      <p className="k pt-n">{t("settings.community.life.hint")}</p>
      <Row className="wide" title={t("settings.community.tone")} hint={t("settings.community.tone.short")} info={t("settings.community.tone.hint")}>
        {(id) => <Segmented labelledBy={id} options={tones} value={c.tone} onChange={(v) => change({ tone: v })} />}
      </Row>
      <DailyRow title={t("settings.community.gossip")} hint={t("settings.community.gossip.phone.hint")} info={t("settings.community.gossip.hint")} on={c.gossip} onSwitch={(v) => change({ gossip: v })} limit={t("settings.community.gossip.limit")} value={c.gossipPerDay} range={LIMITS.gossipPerDay} onValue={(v) => change({ gossipPerDay: v })} />
      <Row title={t("settings.community.jealousy")} hint={t("settings.community.jealousy.phone.hint")} info={t("settings.community.jealousy.hint")}>
        {(id) => <Switch labelledBy={id} checked={c.jealousy} onChange={(v) => change({ jealousy: v })} />}
      </Row>
      <DailyRow title={t("settings.community.reposts")} hint={t("settings.community.reposts.phone.hint")} info={t("settings.community.reposts.hint")} on={c.reposts} onSwitch={(v) => change({ reposts: v })} limit={t("settings.community.reposts.limit")} value={c.repostsPerDay} range={LIMITS.repostsPerDay} onValue={(v) => change({ repostsPerDay: v })} />
    </div>
  );
}
