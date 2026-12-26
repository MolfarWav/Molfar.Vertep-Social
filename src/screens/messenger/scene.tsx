// A conversation as a scene (the owner's visual-novel idea, docs/concepts/m1.html frame 5 and docs/CITY-UI-DECISIONS.md "Profile as a scene"):
// the place behind the character, the character's picture (the kind the profile chose for conversations, wearing the expression their line
// shows), their last line small above, and the user's own words in a big box. The log is one press away (History).
// `SceneStage` draws any scene from plain parts; `ChatScene` feeds it a one-to-one chat (an optional view of the Messenger), and the rooms the
// City's "Walk in" makes use it from clubs.tsx (`RoomScene`): there, the member who spoke last stands on the stage and the others are the cast.
// Nothing is sent from here that the log could not send: the parent passes its own message box.
import { useState, type CSSProperties, type ReactNode } from "react";
import { Avatar, themColor } from "@/components/Avatar";
import { useT } from "@/i18n/index";
import type { Contact, LogItem } from "@/mock/messenger";
import type { ProfileArt } from "@/mock/profiles";
import { MsgPicture, type MsgImage } from "@/pictures/MsgPicture";
import { dayPart, kindInUse, stageUrl } from "@/screens/profiles/art";
import { RichText } from "@/stickers/Render";
import { exprFor, lineFor } from "./scene-rules";

/** A character on or beside the stage. */
export interface Face {
  id: string;
  name: string;
  hue: number;
  picture?: string;
  art?: ProfileArt;
}

export interface StageProps {
  speaker: Face | null;
  /** The speaker's line: its text, a picture, and whether the user has written since. */
  line: { text: string; mood?: string; image?: MsgImage; answered: boolean } | null;
  /** A room's other members: small figures beside the stage; a press puts one on the stage. */
  cast?: Face[];
  onCast?: (id: string) => void;
  /** The place: its picture behind ("" = a calm colour of the speaker's) and its name in a chip. */
  backdrop: string;
  place?: string;
  /** Lines under the speaker's line: typing, failed, queued and the like (use `<p className="scn-note">`). */
  notes?: ReactNode;
  phone: boolean;
  /** The conversation's own log (opened by History) and message box. */
  history: ReactNode;
  composer: ReactNode;
}

/** The switch in a conversation's header between the log and the scene. */
export function SceneToggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  const t = useT();
  const label = t(on ? "messenger.scene.off" : "messenger.scene.on");
  return (
    <button type="button" className={`ib flat scn-toggle${on ? " on" : ""}`} aria-pressed={on} aria-label={label} title={label} onClick={onToggle}>
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
        {on ? (
          <path d="M5 6h14a1 1 0 011 1v8a1 1 0 01-1 1H10l-4 3v-3H5a1 1 0 01-1-1V7a1 1 0 011-1z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        ) : (
          <>
            <circle cx="12" cy="8" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <path d="M5.5 20c.4-3.6 3-5.8 6.5-5.8s6.1 2.2 6.5 5.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M3 4.5h3M18 4.5h3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </>
        )}
      </svg>
    </button>
  );
}

export function SceneStage({ speaker, line, cast = [], onCast, backdrop, place, notes, phone, history, composer }: StageProps) {
  const t = useT();
  const [showLog, setShowLog] = useState(false);
  const hue = speaker?.hue ?? 150;
  const art = speaker ? { picture: speaker.picture, art: speaker.art } : { picture: "", art: undefined };
  const kind = kindInUse(art);
  // the expression follows the line the character just said; a set without that face shows its calm one
  const url = stageUrl(art, exprFor(line?.text ?? "", line?.mood));
  const portrait = kind === "portrait";
  const part = dayPart(new Date().getHours());
  const style = { "--bd": backdrop ? `url("${backdrop}")` : "none", "--scn-h": hue } as CSSProperties;
  const letter = (speaker?.name ?? "").trim().slice(0, 1).toUpperCase();
  const name = speaker?.name ?? "";

  const face = (cls: string) =>
    url ? (
      <img className={cls} src={url} alt="" draggable={false} />
    ) : (
      <div className={`${cls} scn-ph`} aria-hidden="true">
        <b>{letter}</b>
      </div>
    );

  return (
    <div className={`scn part-${part}${backdrop ? " has-bd" : ""}${phone ? " p" : ""}${cast.length > 0 && !showLog ? " has-cast" : ""}`} style={style} role="group" aria-label={t("messenger.scene.aria", { name: place || name })}>
      {(place || cast.length > 0) && (
        <div className="scn-top">
          {place && <span className="scn-place">{place}</span>}
          {cast.length > 0 && !showLog && (
            <div className="scn-cast" role="group" aria-label={t("messenger.scene.cast")}>
              {cast.map((m) => (
                <button key={m.id} type="button" className="scn-mem" title={t("messenger.scene.pick", { name: m.name })} aria-label={t("messenger.scene.pick", { name: m.name })} onClick={() => onCast?.(m.id)}>
                  <Avatar name={m.name} hue={m.hue} size={phone ? 40 : 44} radius={999} picture={m.picture || undefined} />
                  <span>{m.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="scn-bar">
        <button type="button" className="btn" aria-pressed={showLog} onClick={() => setShowLog((v) => !v)}>
          {t(showLog ? "messenger.scene.historyHide" : "messenger.scene.history")}
        </button>
      </div>
      <div className="scn-main">
        {!portrait && speaker && (
          <div key={speaker.id} className={`scn-sprite k-${kind}`}>
            {face("scn-sprite-i")}
          </div>
        )}
        {showLog && <div className="scn-hist">{history}</div>}
      </div>
      <div className="scn-dock">
        {!showLog && (
          <div className={`scn-line${portrait ? " has-port" : ""}`} aria-live="polite">
            {portrait && speaker && (
              <div key={speaker.id} className="scn-port">
                {face("scn-port-i")}
              </div>
            )}
            {name && <span className="scn-np" style={{ borderColor: themColor(hue) }}>{name}</span>}
            {line ? (
              <div className={`scn-say${line.answered ? " old" : ""}`}>
                {line.text && <p><RichText text={line.text} /></p>}
                {line.image && <MsgPicture image={line.image} />}
              </div>
            ) : (
              <p className="scn-say none">{t("messenger.scene.none")}</p>
            )}
            {notes}
          </div>
        )}
        <div className="scn-you">{composer}</div>
      </div>
    </div>
  );
}

export interface ChatSceneProps {
  c: Contact;
  items: LogItem[];
  /** The picture of the place the character is at ("" = none). */
  backdrop: string;
  typing: boolean;
  failed: boolean;
  failError?: string;
  noModel: boolean;
  queued: boolean;
  real: boolean;
  phone: boolean;
  onRetry: () => void;
  onSettings: () => void;
  history: ReactNode;
  composer: ReactNode;
}

/** A one-to-one chat as a scene (the Messenger's optional view). */
export function ChatScene({ c, items, backdrop, typing, failed, failError, noModel, queued, real, phone, onRetry, onSettings, history, composer }: ChatSceneProps) {
  const t = useT();
  const line = lineFor(items, c.id);
  const notes = (
    <>
      {typing && !failed && !noModel && <p className="scn-note">{t("messenger.typing", { name: c.name })}</p>}
      {failed && (
        <p className="scn-note">
          {t("messenger.failed")}
          {failError && <span className="err"> {failError}</span>}
          <button type="button" className="btn" onClick={onRetry}>{t("messenger.retry")}</button>
        </p>
      )}
      {noModel && (
        <p className="scn-note">
          {t("messenger.nomodel")}
          <button type="button" className="btn" onClick={onSettings}>{t("messenger.nomodel.link")}</button>
        </p>
      )}
      {real ? queued && <p className="scn-note">{t("messenger.queued", { name: c.name })}</p> : c.status === "off" && <p className="scn-note">{t("messenger.offline", { name: c.name })}</p>}
    </>
  );
  return <SceneStage speaker={c} line={line} backdrop={backdrop} notes={notes} phone={phone} history={history} composer={composer} />;
}
