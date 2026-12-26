// "54 coins" / "54 монети": an amount of the town's money in words, by the language's plural forms.
import { currentLang, pluralForm, useT } from "@/i18n/index";

export function useCoins(): (n: number) => string {
  const t = useT();
  return (n) => t(`sites.coins.${pluralForm(Math.abs(n), currentLang())}`, { n });
}
