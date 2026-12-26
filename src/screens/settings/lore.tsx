// Settings > Lore (local work, branch `city`): a switch, the languages the keywords are matched in (English is always on), and the ceilings in
// characters for what scenes read. The entries themselves are in the Lore window. The values are kept by the profiles plugin (`settings.lore`).
import { useT } from "@/i18n/index";
import { LIMITS, type LoreLang, type SettingsMock } from "@/mock/settings";
import { Part, Row, Stepper, Switch } from "./controls";
import type { Patch } from "./parts";

const LANGS: LoreLang[] = ["uk", "ru"];

export function LoreRows({ s, set }: { s: SettingsMock; set: Patch }) {
  const t = useT();
  const l = s.lore;
  const picked = l.languages ?? [];
  const toggle = (x: LoreLang) => set({ lore: { ...l, languages: picked.includes(x) ? picked.filter((y) => y !== x) : [...picked, x] } });
  const size = (key: "always" | "script" | "turn" | "chat" | "forum" | "clubs" | "chatter" | "entry", step: number) => (
    <Row title={t(`settings.lore.${key}`)} info={t(`settings.lore.${key}.hint`)}>
      {() => <Stepper name={t(`settings.lore.${key}`)} step={step} value={l[key]} min={LIMITS.lore[key].min} max={LIMITS.lore[key].max} onChange={(v) => set({ lore: { ...l, [key]: v } })} />}
    </Row>
  );
  return (
    <>
      <div className="pt is-plain">
        <Row title={t("settings.lore.on")} hint={t("settings.lore.on.phone.hint")} info={t("settings.lore.on.hint")}>
          {(id) => <Switch labelledBy={id} checked={l.on} onChange={(v) => set({ lore: { ...l, on: v } })} />}
        </Row>
        {l.on && (
          <Row title={t("settings.lore.suggest")} hint={t("settings.lore.suggest.short")} info={t("settings.lore.suggest.hint")}>
            {(id) => <Switch labelledBy={id} checked={l.suggest} onChange={(v) => set({ lore: { ...l, suggest: v } })} />}
          </Row>
        )}
      </div>
      <div className={`lore-more${l.on ? "" : " is-off"}`} aria-disabled={!l.on || undefined}>
        <div className="blk" role="group" aria-labelledby="settings-lore-langs">
          <div className="lbl" id="settings-lore-langs">{t("settings.lore.languages")}</div>
          <div className="reset">
            <label className="reset-row is-locked">
              <input type="checkbox" className="cb" checked disabled readOnly />
              <span className="t"><b>{t("settings.lore.lang.en")}</b><span className="k">{t("settings.lore.lang.en.hint")}</span></span>
            </label>
            {LANGS.map((x) => (
              <label key={x} className="reset-row">
                <input type="checkbox" className="cb" checked={picked.includes(x)} onChange={() => toggle(x)} />
                <span className="t"><b>{t(`settings.lore.lang.${x}`)}</b></span>
              </label>
            ))}
          </div>
          <div className="k hint">{t("settings.lore.languages.hint")}</div>
        </div>
        <Part tone="violet" title={t("settings.lore.part.sizes")} note={t("settings.lore.sizes.hint")} folded>
          {size("always", 500)}
          {size("script", 500)}
          {size("turn", 500)}
          {size("chat", 500)}
          {size("forum", 500)}
          {size("clubs", 500)}
          {size("chatter", 500)}
          {size("entry", 100)}
        </Part>
      </div>
    </>
  );
}
