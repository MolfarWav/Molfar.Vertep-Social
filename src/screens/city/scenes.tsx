// The scene card of a quarter (concept board M1, "Quarter"): a picture of the place for the part of the day, its type mark, the faces of
// who is there, its name and a line about the hours. A closed scene is grey with a lock and says when it opens. The same card is the
// preview in the scene form, where it is not a button.
import type { CSSProperties } from "react";
import { Avatar } from "@/components/Avatar";
import type { CityPerson } from "./api";
import { Garland, LanternIcon } from "./calendar";
import { GlassIcon } from "./tale";
import { KeyIcon } from "./venue";

const FACES = 3;

const Svg = ({ size, children }: { size: number; children: React.ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
export const ClockIcon = ({ size = 14 }: { size?: number }) => <Svg size={size}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></Svg>;
export const LockIcon = ({ size = 30 }: { size?: number }) => <Svg size={size}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></Svg>;
export const PlusIcon = ({ size = 18 }: { size?: number }) => <Svg size={size}><path d="M12 5v14M5 12h14" /></Svg>;
export const BackIcon = ({ size = 18 }: { size?: number }) => <Svg size={size}><path d="M15 5l-7 7 7 7" /></Svg>;

export interface SceneCardProps {
  name: string;
  /** The type mark: the place's emoji. */
  icon: string;
  /** The picture for the part of the day ("" = none: a tint of the quarter's hue with the mark). */
  picture: string;
  people: CityPerson[];
  /** "Open until 23:00". */
  note: string;
  closed: boolean;
  hue: number;
  /** Said when a trace of the town story lies there: the card gets a mark (docs/STORIES.md). */
  mark?: string;
  /** An evening of the town is held there, now or in the days ahead (docs/FESTIVALS.md): a garland, and these words. */
  fest?: string;
  /** Said when it is the user's own place (docs/BUSINESS.md): a ribbon. */
  mine?: string;
  /** A button when given; a plain card (the form's preview) when not. */
  onOpen?: () => void;
}

export function SceneCard(p: SceneCardProps) {
  const faces = p.people.slice(0, FACES);
  const body = (
    <>
      <span className="plc-pic" style={p.picture ? ({ backgroundImage: `url("${p.picture}")` } as CSSProperties) : undefined}>
        {!p.picture && <span className="plc-big" aria-hidden="true">{p.icon || "\u{1F4CD}"}</span>}
        {p.closed && <span className="plc-lock"><LockIcon /></span>}
        <span className="plc-ty" aria-hidden="true">{p.icon || "\u{1F4CD}"}</span>
        {p.mark && <span className="tl-mark" role="img" aria-label={p.mark} title={p.mark}><GlassIcon size={16} /></span>}
        {p.fest && <><Garland /><span className="fe-tag"><LanternIcon size={14} />{p.fest}</span></>}
        {p.mine && <span className="ve-ribbon"><KeyIcon size={14} />{p.mine}</span>}
        {faces.length > 0 && (
          <span className="plc-who" aria-hidden="true">
            {faces.map((x) => <Avatar key={x.id} name={x.name} hue={x.hue} size={26} radius={13} picture={x.picture || undefined} />)}
            {p.people.length > FACES && <span className="plc-more">+{p.people.length - FACES}</span>}
          </span>
        )}
      </span>
      <span className="plc-bd">
        <b>{p.name || " "}</b>
        <small><ClockIcon />{p.note}</small>
      </span>
    </>
  );
  const cls = `plc-card${p.closed ? " is-closed" : ""}`;
  const style = { "--h": p.hue } as CSSProperties;
  return p.onOpen ? (
    <button type="button" className={cls} style={style} onClick={p.onOpen}>{body}</button>
  ) : (
    <div className={`${cls} is-preview`} style={style}>{body}</div>
  );
}
