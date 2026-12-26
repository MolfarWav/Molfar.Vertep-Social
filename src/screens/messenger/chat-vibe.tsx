// The mood of a one-to-one chat: a small select in the chat's header. The model gets one prompt line from it; the romantic and the explicit
// ones are open only for a character marked as an adult (the plugin sends the list of the open ones).
import { useT } from "@/i18n/index";
import { VIBES } from "@/screens/city/scene-rules";

export function ChatVibe({ value, open, onChange }: { value: string; /** The moods the character allows. */ open: readonly string[]; onChange: (v: string) => void }) {
  const t = useT();
  return (
    <select className="chat-vibe" aria-label={t("messenger.vibe.title")} title={t("messenger.vibe.title")} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{t("messenger.vibe.any")}</option>
      {VIBES.map((v) => (
        <option key={v} value={v} disabled={!open.includes(v)}>{open.includes(v) ? t(`city.vibe.${v}`) : t("messenger.vibe.adult", { mood: t(`city.vibe.${v}`) })}</option>
      ))}
    </select>
  );
}
