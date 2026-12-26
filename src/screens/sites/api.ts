// The online shop's calls (routes of the `city` plugin, `/city/shop*`). In the design preview they answer from a fake that shares
// the city preview's resident, so the wallet chip and Your profile show what was bought.
import { PREVIEW } from "@/lib/api";
import { call, previewParam, townChanged, youNow, type YouView } from "../city/api";
import { levelOf, priceFor } from "../city/wallet-rules";

export interface ShopItem {
  id: string;
  /** What this resident pays, the business discount taken off. */
  price: number;
  base: number;
  /** Bought once and kept. */
  keep: boolean;
  /** Shown and not sold yet. */
  later: boolean;
  need: Record<string, number> | null;
  /** The resident's skill is too low for it. */
  locked: boolean;
}

export interface ShopView {
  items: ShopItem[];
  fee: number;
  minutes: number;
  /** The open shop the resident stands in ("" = none): there a thing is taken at once and without the fee. */
  here: string;
  /** Null with no persona. */
  you: YouView | null;
}

export type How = "here" | "delivery";

// id, cost, then the flags: kept, not sold yet, the skill it asks for
const FAKE: [string, number, boolean, boolean, Record<string, number> | null][] = [
  ["groceries", 12, false, false, null],
  ["thermos", 15, false, false, null],
  ["flowers", 20, false, true, null],
  ["sweets", 15, false, true, null],
  ["book", 25, false, true, null],
  ["record", 30, false, true, null],
  ["sneakers", 60, true, false, null],
  ["suit", 150, true, false, { business: 2 }],
  ["toolbox", 120, true, false, null],
  ["plant", 30, false, true, null],
  ["lamp", 45, false, true, null],
  ["turntable", 120, false, true, { craft: 2 }],
];

const fakeView = (): ShopView => {
  const you = youNow();
  const now = Date.now();
  const due = (you.orders ?? []).filter((o) => now >= o.until);
  for (const o of due) putInBag(you, o.items);
  if (due.length) you.orders = (you.orders ?? []).filter((o) => now < o.until);
  return {
    items: FAKE.map(([id, base, keep, later, need]) => ({
      id,
      base,
      keep,
      later,
      need,
      price: priceFor({ id, kind: "buy", label: id, minutes: 1, cost: base }, you.skills),
      locked: !!need && Object.entries(need).some(([k, n]) => levelOf(you.skills[k] ?? 0) < n),
    })),
    fee: 3,
    minutes: 30,
    // `?at=market` stands the preview's resident in the shop
    here: previewParam("at") === "market" || you.at === "market" ? "market" : "",
    you: { ...you },
  };
};

function putInBag(you: YouView, items: Record<string, number>): void {
  const bag = { ...(you.bag ?? {}) };
  for (const [id, n] of Object.entries(items)) bag[id] = (bag[id] ?? 0) + n;
  you.bag = bag;
  if (bag.sneakers) you.costs = { ...you.costs, walkCost: 0, walkMinutes: 5 };
}

export async function loadShop(): Promise<ShopView> {
  if (PREVIEW) return fakeView();
  return call<ShopView>("GET", "/city/shop");
}

/** Buys the cart: in hand at an open shop, or ordered. A refusal throws with the plugin's words. */
export async function buy(items: Record<string, number>, how: How): Promise<ShopView> {
  if (!PREVIEW) return call<ShopView>("POST", "/city/shop/buy", { items, how });
  const view = fakeView();
  const you = youNow();
  const goods = Object.entries(items).reduce((t, [id, n]) => t + (view.items.find((x) => x.id === id)?.price ?? 0) * n, 0);
  const total = goods + (how === "here" ? 0 : view.fee);
  if (total > you.wallet) throw new Error("not enough coins");
  you.wallet -= total;
  const now = Date.now();
  if (how === "here") putInBag(you, items);
  else you.orders = [...(you.orders ?? []), { id: `o${now}`, items, at: now, until: now + view.minutes * 60000 }];
  you.log = [{ at: now, text: "Bought", coins: -total, kind: how === "here" ? ("shop" as const) : ("order" as const), place: how === "here" ? "market" : undefined, items }, ...you.log].slice(0, 30);
  townChanged();
  return fakeView();
}

/** Uses a thing of the bag: cook, work with the tools, drink the thermos. */
export async function useItem(item: string): Promise<ShopView> {
  if (!PREVIEW) return call<ShopView>("POST", "/city/shop/use", { item });
  const you = youNow();
  const bag = { ...(you.bag ?? {}) };
  if (!bag[item]) throw new Error("you do not have this");
  const home = item === "groceries" ? "cook" : item === "toolbox" ? "tinker" : "";
  if (home && you.busy) throw new Error("you are busy right now");
  const now = Date.now();
  if (item !== "toolbox") {
    bag[item] -= 1;
    if (!bag[item]) delete bag[item];
  }
  you.bag = bag;
  you.used = { ...(you.used ?? {}), [item]: true };
  if (item === "thermos") you.shiftsLeft += 1;
  if (home) {
    you.at = "";
    you.busy = { place: "", name: "home", action: home, kind: "home", label: home, from: now, until: now + 30 * 60000, pay: 0, xp: {} };
  }
  you.log = [{ at: now, text: "Used", coins: 0, kind: "use" as const, items: { [item]: 1 } }, ...you.log].slice(0, 30);
  townChanged();
  return fakeView();
}
