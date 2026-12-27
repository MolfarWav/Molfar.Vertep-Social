// The profile editor: a scene (scene.tsx) with the character in the middle, seven medallions and the art row; a medallion opens its block
// (the tabs in tabs/*.tsx) as a card over the stage. This file owns what surrounds it: the top bar (desktop) or header (phone), the menu,
// the save buttons and the picture dialog.
// The draft lives in index.tsx (the store), so leaving with unsaved changes can be asked for on both layouts.
import { useState } from "react";
import { useT, currentLang } from "@/i18n/index";
import { PREVIEW } from "@/lib/api";
import { Avatar } from "@/components/Avatar";
import { useChrome } from "@/shell/nav";
import { SOURCE_KEY, type MockProfile, type ProfileForm } from "@/mock/profiles";
import { AboutTab } from "./tabs/AboutTab";
import { VoiceTab } from "./tabs/VoiceTab";
import { StatusesTab } from "./tabs/StatusesTab";
import { ForumTab } from "./tabs/ForumTab";
import { HabitsTab } from "./tabs/HabitsTab";
import { LifeTab } from "./tabs/LifeTab";
import { BookTab } from "./tabs/BookTab";
import { RelationsTab } from "./tabs/RelationsTab";
import { ModelTab } from "./tabs/ModelTab";
import type { TabId, TabProps } from "./tabs/types";
import { ActionMenu, type MenuItem } from "./menu";
import type { FillProps } from "./fill-ui";
import { cardDateLabel } from "./import-api";
import { PictureDialog } from "./picture-dialog";
import { ProfileScene } from "./scene";

export interface EditorProps {
  profile: MockProfile;
  /** The draft (or the saved form when nothing is edited). */
  form: ProfileForm;
  dirty: boolean;
  /** The open block (a tab id); null = the stage only. */
  tab: TabId | null;
  onTab: (tab: TabId | null) => void;
  phone: boolean;
  onSet: (patch: Partial<ProfileForm>) => void;
  onSave: () => void;
  onDiscard: () => void;
  /** Opens "Оновити з Roleplay: що зміниться". */
  onRefresh: () => void;
  /** Phone: back to the list (index asks first when there are unsaved changes). */
  onBack?: () => void;
  /** "Fill empty": the run's state and actions; the layout comes from `phone`. */
  fill: Omit<FillProps, "layout">;
  /** Opens the delete question. Not given in preview, so the menu has no delete item there. */
  onDelete?: () => void;
  /** Opens the relationship map or the family tree (Relationships tab). */
  onView?: (mode: "map" | "family") => void;
  /** Desktop: the window's close (asks first when there are unsaved changes). */
  onClose?: () => void;
  /** Desktop: closes the window with nothing to ask (after Save or Cancel). */
  onDone?: () => void;
  /** Desktop: the arrows to the profile before and after this one in the roster (it stays on the same section). */
  onStep?: (dir: -1 | 1) => void;
  pos?: { index: number; total: number; prev: boolean; next: boolean };
}

/** The editable part of a profile (everything except identity and source). */
export function formOf(p: MockProfile): ProfileForm {
  return {
    nick: p.nick,
    about: p.about,
    interests: p.interests,
    tags: p.tags,
    habits: p.habits,
    habitsAuto: p.habitsAuto,
    life: p.life,
    ...(p.rpNews ? { rpNews: true } : {}),
    model: p.model,
    knows: p.knows,
    adult: p.adult,
    ...(p.birthday ? { birthday: p.birthday } : {}),
    stickerPacks: p.stickerPacks,
    imageModel: p.imageModel,
    picture: p.picture,
    ...(p.art ? { art: p.art } : {}),
    ...(p.inner ? { inner: p.inner } : {}),
    voice: p.voice,
    forum: p.forum,
    schedule: p.schedule,
    workplace: p.workplace ?? "",
  };
}

const BackIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const DotsIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 6h.01M12 12h.01M12 18h.01" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

export function ProfileEditor({ profile, form, dirty, tab, onTab, phone, onSet, onSave, onDiscard, onRefresh, onBack, fill, onDelete, onView, onClose, onDone, onStep, pos }: EditorProps) {
  const t = useT();
  const [picOpen, setPicOpen] = useState(() => PREVIEW && new URLSearchParams(location.search).get("dialog") === "picture");
  const roleplay = profile.source === "roleplay";
  const sourceLabel = t(SOURCE_KEY[profile.source]);
  const subtitle = roleplay
    ? phone
      ? t("profiles.editor.subtitleShort", { source: sourceLabel, date: cardDateLabel(profile.cardDate, currentLang()) })
      : t("profiles.editor.subtitleCard", { card: profile.card ?? "", date: cardDateLabel(profile.cardDate, currentLang()) })
    : t("profiles.editor.subtitleOwn");

  const fillProps: FillProps = { ...fill, layout: phone ? "phone" : "desk" };
  const props: TabProps = { form, set: onSet, name: profile.name, hue: profile.hue, source: profile.source, onRefresh, fill: fillProps, profileId: profile.id, onView };
  // The "⋯" menu: Fill empty (opens About first) and, for Roleplay profiles, the update.
  const menu: MenuItem[] = [
    {
      key: "fill",
      label: t("profiles.fill.button"),
      disabled: fill.empty === 0 || fill.phase === "busy",
      onSelect: () => {
        onTab("about");
        fill.onStart();
      },
    },
    { key: "picture", label: t("profiles.picture.menu"), onSelect: () => setPicOpen(true) },
    ...(roleplay ? [{ key: "refresh", label: t("profiles.editor.refresh"), onSelect: onRefresh }] : []),
    ...(onDelete ? [{ key: "delete", label: t("profiles.menu.delete"), onSelect: onDelete }] : []),
  ];
  const renderTab = (id: TabId) =>
    id === "about" ? <AboutTab {...props} />
    : id === "voice" ? <VoiceTab {...props} />
    : id === "statuses" ? <StatusesTab {...props} />
    : id === "forum" ? <ForumTab {...props} />
    : id === "relations" ? <RelationsTab {...props} />
    : id === "life" ? <LifeTab {...props} />
    : id === "book" ? <BookTab {...props} />
    : id === "model" ? <ModelTab {...props} />
    : <HabitsTab {...props} />;

  const picDialog = picOpen && (
    <PictureDialog
      name={profile.name}
      hue={profile.hue}
      about={form.about}
      interests={form.interests}
      current={form.picture}
      phone={phone}
      onUse={(picture) => onSet({ picture })}
      onRemove={() => onSet({ picture: "" })}
      onClose={() => setPicOpen(false)}
    />
  );
  const picLabel = t("profiles.picture.open", { name: profile.name });
  const scene = { profile, form, dirty, phone, tab, onTab, onSet, renderTab, onDraw: () => setPicOpen(true), onView };

  if (phone) {
    return (
      <div className="pe-phone">
        <ProfileScene
          {...scene}
          top={
            <header className="hd">
              <button type="button" className="hbtn" aria-label={t("profiles.editor.back")} onClick={onBack}>
                <BackIcon />
              </button>
              <button type="button" className="pic-btn" aria-label={picLabel} onClick={() => setPicOpen(true)}>
                <Avatar name={profile.name} hue={profile.hue} size={36} picture={form.picture || undefined} />
              </button>
              <div className="hd-title">
                <span className="hd-name">{profile.name}</span>
                <span className="k">{subtitle}</span>
              </div>
              <ActionMenu className="hbtn" label={t("profiles.editor.more")} items={menu} trigger={<DotsIcon />} />
            </header>
          }
          bottom={
            <div className="sv">
              <span className={dirty ? "warn" : "warn none"}>{dirty ? t("profiles.save.unsaved") : t("profiles.save.none")}</span>
              <button type="button" className="btn" disabled={!dirty} onClick={onDiscard}>{t("profiles.save.cancel")}</button>
              <button type="button" className="btn cta" disabled={!dirty} onClick={onSave}>{t("profiles.save.save")}</button>
            </div>
          }
        />
        {picDialog}
      </div>
    );
  }

  // desktop: the editor takes the window's page (the roster is the page before it). The top bar: the way back, who it is, the arrows to the
  // neighbours, the "⋯" menu, and Cancel and Save, which light up when there is something to save.
  const close = onClose ?? onDone ?? (() => undefined);
  return (
    <div className="pe-page">
      <ProfileScene
        {...scene}
        top={
          <header className="sc-top">
            <div className="sc-glass">
              <button type="button" className="btn pe-back" onClick={close}>
                <BackIcon />
                {t("profiles.editor.all")}
              </button>
            </div>
            <div className="sc-glass sc-who" title={subtitle}>
              <button type="button" className="pic-btn" aria-label={picLabel} title={t("profiles.picture.menu")} onClick={() => setPicOpen(true)}>
                <Avatar name={profile.name} hue={profile.hue} size={34} radius={17} picture={form.picture || undefined} />
              </button>
              <h2 className="sc-name">{profile.name}</h2>
              <span className="chip">{sourceLabel}</span>
            </div>
            <span className="sc-sp" />
            <div className="sc-glass">
              {onStep && pos && (
                <div className="pe-step" role="group" aria-label={t("profiles.editor.pos", { i: pos.index, n: pos.total })}>
                  <button type="button" className="ib" aria-label={t("profiles.editor.prev")} title={t("profiles.editor.prev")} disabled={!pos.prev} onClick={() => onStep(-1)}>
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  </button>
                  <span className="k" aria-hidden="true">{t("profiles.editor.pos", { i: pos.index, n: pos.total })}</span>
                  <button type="button" className="ib" aria-label={t("profiles.editor.next")} title={t("profiles.editor.next")} disabled={!pos.next} onClick={() => onStep(1)}>
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  </button>
                </div>
              )}
              <ActionMenu className="btn btn-icon" label={t("profiles.editor.more")} items={menu} trigger="⋯" />
            </div>
            <div className="sc-glass sc-save">
              {dirty && <span className="warn">{t("profiles.save.unsaved")}</span>}
              <button
                type="button"
                className="btn"
                onClick={() => {
                  if (dirty) onDiscard();
                  onDone?.();
                }}
              >
                {t("profiles.save.cancel")}
              </button>
              <button
                type="button"
                className="btn cta"
                disabled={!dirty}
                onClick={() => {
                  onSave();
                  onDone?.();
                }}
              >
                {t("profiles.save.save")}
              </button>
            </div>
          </header>
        }
      />
      {picDialog}
    </div>
  );
}

/** Phone editor: hides the shell's top bar and bottom tabs while it is open. */
export function PhoneEditor(props: EditorProps) {
  useChrome({ bar: false, tabs: false });
  return <ProfileEditor {...props} phone />;
}
