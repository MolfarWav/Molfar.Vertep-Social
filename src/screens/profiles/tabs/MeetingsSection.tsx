// "Who they meet" in the Life tab (docs/MEETINGS.md): the meetings with other characters that are ahead (with "Call off"), the ones that were
// (one sentence, the talk behind a button), and "Arrange a meeting". Saved at once.
import { useEffect, useRef, useState } from "react";
import { currentLang, useT } from "@/i18n/index";
import { Avatar } from "@/components/Avatar";
import { callOff, loadMeetings, newMeeting, type Meeting, type MeetingsView } from "../meetings-api";

export function MeetingsSection({ profileId }: { profileId: string | null | undefined }) {
  const t = useT();
  const lang = currentLang();
  const [view, setView] = useState<MeetingsView | null>(null);
  const [failed, setFailed] = useState("");
  const [form, setForm] = useState<{ other: string; about: string } | null>(null);
  const [shown, setShown] = useState("");
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");
  // the profile on screen: an answer that comes back for another one is dropped
  const current = useRef(profileId);

  useEffect(() => {
    current.current = profileId;
    setView(null);
    setFailed("");
    setForm(null);
    setShown("");
    setBad("");
    setBusy(false);
    if (profileId) {
      loadMeetings(profileId)
        .then((v) => current.current === profileId && setView(v))
        .catch((e: unknown) => current.current === profileId && setFailed(e instanceof Error ? e.message : String(e)));
    }
    return () => {
      current.current = undefined;
    };
  }, [profileId]);

  if (!profileId) return <div className="k">{t("profiles.meet.unsaved")}</div>;
  if (failed) return <div className="k life-bad" role="alert">{t("profiles.meet.loadFailed", { message: failed })}</div>;
  if (!view) return <div className="k">{t("profiles.goals.loading")}</div>;

  const run = async (job: () => Promise<MeetingsView>) => {
    setBusy(true);
    setBad("");
    try {
      const v = await job();
      if (current.current !== profileId) return;
      setView(v);
      setForm(null);
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (current.current === profileId) setBad(code === "busy" || code === "nohours" ? t(`profiles.meet.${code}`) : e instanceof Error ? e.message : String(e));
    } finally {
      if (current.current === profileId) setBusy(false);
    }
  };

  // a stock place has a translated name; a key with no translation comes back as it is
  const nameOf = (p: Meeting["place"]) => {
    const key = `city.place.${p.id}`;
    const said = p.by === "stock" ? t(key) : key;
    return said === key ? p.name : said;
  };
  const hour = (ms: number) => new Date(ms).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" });
  const END = 3 * 3600000;
  const when = (slot: number) => {
    const now = Date.now();
    if (now >= slot && now < slot + END) return t("profiles.goals.now");
    return `${new Date(slot).toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" })}, ${hour(slot)}–${hour(slot + END)}`;
  };
  const day = (at: number) => new Date(at).toLocaleDateString(lang, { day: "numeric", month: "long" });
  const why = (m: Pick<Meeting, "why" | "about">) => t(m.about && m.why !== "fest" ? `profiles.meet.why.${m.why}.about` : `profiles.meet.why.${m.why}`, { about: m.about });

  return (
    <div className="gr go">
      <div className="k">{t("profiles.meet.note")}</div>
      {!view.on && <div className="k life-bad">{t("profiles.meet.appOff")}</div>}

      {view.on && view.next.length === 0 && (
        <div className="k" role="status">{t(!view.lives ? "profiles.meet.auto.off" : view.people.length === 0 ? "profiles.meet.auto.alone" : "profiles.meet.auto")}</div>
      )}

      {view.next.map((m) => (
        <div key={m.id} className="life-entry mt-card">
          <Avatar name={m.other.name} hue={m.other.hue} size={40} picture={m.other.picture || undefined} />
          <div className="go-body">
            <b className="gr-t">{m.other.name}</b>
            <span className="k">{nameOf(m.place)}{" \u00b7 "}{when(m.slot)}</span>
            <span className="k">{why(m)}</span>
            <div className="life-actions">
              <button type="button" className="btn" disabled={busy} onClick={() => void run(() => callOff(profileId, m.id))}>{t("profiles.meet.off")}</button>
            </div>
          </div>
        </div>
      ))}

      {view.on && view.maybe.length > 0 && !form && (
        <>
          <h4 className="gr-h">{t("profiles.meet.maybe")}</h4>
          <p className="k gr-hint">{t("profiles.meet.maybeHint")}</p>
          <ul className="go-past">
            {view.maybe.map((m) => (
              <li key={m.other.id} className="mt-past">
                <Avatar name={m.other.name} hue={m.other.hue} size={28} picture={m.other.picture || undefined} />
                <div className="go-body">
                  <b className="gr-t">{m.other.name}</b>
                  <span className="k">{why(m)}</span>
                  <div className="life-actions">
                    <button type="button" className="btn" disabled={busy} onClick={() => void run(() => newMeeting(profileId, m.other.id, "", true))}>{t("profiles.meet.hurry")}</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {form ? (
        <div className="life-entry gr-form">
          <label className="life-f">
            <span className="lb">{t("profiles.meet.with")}</span>
            <select className="inp" autoFocus value={form.other} onChange={(e) => setForm({ ...form, other: e.target.value })}>
              {view.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label className="life-f">
            <span className="lb">{t("profiles.meet.about")}</span>
            <input className="inp" maxLength={160} value={form.about} placeholder={t("profiles.meet.aboutHint")} onChange={(e) => setForm({ ...form, about: e.target.value })} />
          </label>
          <p className="k">{t("profiles.meet.formNote")}</p>
          <div className="life-actions">
            <button type="button" className="btn cta" disabled={busy || !form.other} onClick={() => void run(() => newMeeting(profileId, form.other, form.about.trim()))}>{t("profiles.meet.arrange")}</button>
            <button type="button" className="btn" disabled={busy} onClick={() => setForm(null)}>{t("profiles.life.cancel")}</button>
          </div>
        </div>
      ) : (
        view.next.length === 0 && (
          <div className="life-actions">
            <button type="button" className="btn" disabled={busy || !view.on || !view.lives || view.people.length === 0} onClick={() => setForm({ other: view.people[0]?.id ?? "", about: "" })}>{t("profiles.meet.new")}</button>
          </div>
        )
      )}
      {bad && <div className="k life-bad" role="alert">{bad}</div>}

      {view.past.length > 0 && (
        <>
          <h4 className="gr-h">{t("profiles.meet.past")}</h4>
          <ul className="go-past">
            {view.past.map((m) => (
              <li key={m.id} className="mt-past">
                <Avatar name={m.other.name} hue={m.other.hue} size={28} picture={m.other.picture || undefined} />
                <div className="go-body">
                  <span className="k">{m.other.name}{" \u00b7 "}{nameOf(m.place)}{" \u00b7 "}{day(m.slot)}</span>
                  <span className="gr-t mt-sum">{m.sum}</span>
                  {shown === m.id && (
                    <div className="mt-talk">
                      {m.talk.map((l, i) => (
                        <p key={i}><b>{l.name}</b> {l.text}</p>
                      ))}
                    </div>
                  )}
                  {m.talk.length > 0 && (
                    <div className="life-actions">
                      <button type="button" className="btn" aria-expanded={shown === m.id} onClick={() => setShown(shown === m.id ? "" : m.id)}>{t(shown === m.id ? "profiles.meet.hide" : "profiles.meet.read")}</button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
