// Sites: the sites of the town, shown the way a browser shows one. So far there is one, the online shop (docs/CITY-SHOP.md), drawn
// after the mockup docs/concepts/shop.html: the shelf, a thing's page, the cart, the orders with "My things". On a phone it takes the
// whole screen, with the cart's bar at the foot. The City plugin owns every rule (`buyRoute`, `useRoute`); here a button is dimmed
// with its reason on it, never hidden.
//
// Preview: ?screen=sites, with &page=cart|things, &page=item&item=flowers, &cart=groceries:2,thermos:1, &at=market (in the shop), &coins=N.
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import "./sites.css";
import { useT } from "@/i18n/index";
import { PREVIEW } from "@/lib/api";
import { useBackLayer } from "@/lib/back-layers";
import { useCoins } from "@/lib/use-coins";
import { useIsPhone } from "@/lib/use-phone";
import { useChrome, useNav } from "@/shell/nav";
import { RailIcon } from "@/shell/icons";
import { onTownChange, previewParam } from "../city/api";
import { levelOf } from "../city/wallet-rules";
import { CoinIcon, itemsText, skillName } from "../city/wallet";
import { buy, loadShop, useItem, type How, type ShopItem, type ShopView } from "./api";
import { useArt } from "./art";
import { Icon } from "./icons";

type Route = { page: "front" | "cart" | "things"; id?: undefined } | { page: "item"; id: string };
const CATS = ["all", "daily", "self", "gift", "flat"] as const;
type Cat = (typeof CATS)[number];
/** The shelf in the mockup's order; each thing's category and the colour of the mat behind its picture. */
const SHELF: [string, Cat, string][] = [
  ["groceries", "daily", "#d97706"],
  ["thermos", "daily", "#b45309"],
  ["flowers", "gift", "#ec4899"],
  ["book", "gift", "#22c55e"],
  ["sneakers", "self", "#14b8a6"],
  ["suit", "self", "#3b82f6"],
  ["plant", "flat", "#65a30d"],
  ["toolbox", "self", "#ef4444"],
  ["sweets", "gift", "#f43f5e"],
  ["record", "gift", "#8b5cf6"],
  ["lamp", "flat", "#eab308"],
  ["turntable", "flat", "#a16207"],
];
const catOf = (id: string): Cat => SHELF.find((x) => x[0] === id)?.[1] ?? "all";
const place = (id: string): number => SHELF.findIndex((x) => x[0] === id);
const mat = (id: string): CSSProperties => ({ "--c": SHELF.find((x) => x[0] === id)?.[2] ?? "#2dd4bf" }) as CSSProperties;
const SLUG = { cart: "/koshyk", things: "/moi-rechi", front: "" };
const STACK_MAX = 99;

function Picture({ id, className = "" }: { id: string; className?: string }) {
  const src = useArt(id);
  return (
    <span className={`sh-pic ${className}`} style={mat(id)} aria-hidden="true">
      {src ? <img src={src} alt="" /> : <RailIcon name="delivery" size={40} />}
    </span>
  );
}

function Price({ item, n = 1 }: { item: ShopItem; n?: number }) {
  return (
    <span className="sh-price">
      <CoinIcon />
      {item.price * n}
      {item.price < item.base && <s>{item.base * n}</s>}
    </span>
  );
}

function Hero({ title, text }: { title: string; text: string }) {
  const src = useArt("hero");
  return (
    <div className="sh-hero" style={src ? { backgroundImage: `linear-gradient(90deg, rgba(8,10,16,0.92), rgba(8,10,16,0.25)), url("${src}")` } : undefined}>
      <h2>{title}</h2>
      <p>{text}</p>
    </div>
  );
}

const startRoute = (): Route => {
  if (!PREVIEW) return { page: "front" };
  const page = previewParam("page");
  if (page === "item" && previewParam("item")) return { page, id: previewParam("item") };
  return { page: page === "cart" || page === "things" ? page : "front" };
};

const startCart = (): Record<string, number> => {
  if (!PREVIEW) return {};
  return Object.fromEntries(
    previewParam("cart")
      .split(",")
      .map((x) => x.split(":"))
      .filter(([id, n]) => id && Number(n) > 0)
      .map(([id, n]) => [id, Number(n)]),
  );
};

export function Sites() {
  const t = useT();
  const coins = useCoins();
  const phone = useIsPhone();
  const { go } = useNav();
  // the shop has its own head and foot on a phone, as a site does
  useChrome(phone ? { bar: false, tabs: false } : {});
  const [view, setView] = useState<ShopView | null>(null);
  const [hist, setHist] = useState<{ list: Route[]; at: number }>(() => ({ list: [startRoute()], at: 0 }));
  const [cat, setCat] = useState<Cat>("all");
  const [find, setFind] = useState("");
  const [cart, setCart] = useState<Record<string, number>>(startCart);
  const [pick, setPick] = useState<How>("here");
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);

  const route = hist.list[hist.at]!;
  const open = (r: Route) => setHist((h) => ({ list: [...h.list.slice(0, h.at + 1), r], at: h.at + 1 }));
  const step = (by: number) => setHist((h) => ({ ...h, at: Math.max(0, Math.min(h.list.length - 1, h.at + by)) }));
  useBackLayer(phone && hist.at > 0, () => step(-1), 1);

  const read = useCallback(() => {
    loadShop()
      .then(setView)
      .catch((e) => setErr(e instanceof Error ? e.message : String(e)));
  }, []);
  useEffect(() => {
    read();
    const off = onTownChange(read);
    // an order arrives and a home action ends while the window is open
    const timer = setInterval(read, 30000);
    return () => {
      off();
      clearInterval(timer);
    };
  }, [read]);

  const run = async (job: () => Promise<ShopView>, then?: () => void) => {
    setErr("");
    setSending(true);
    try {
      setView(await job());
      then?.();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  };

  const you = view?.you ?? null;
  const items = [...(view?.items ?? [])].sort((a, b) => place(a.id) - place(b.id));
  const byId = new Map(items.map((x) => [x.id, x]));
  const lines = Object.entries(cart).flatMap(([id, n]) => (byId.has(id) ? [{ item: byId.get(id)!, n }] : []));
  const inCart = lines.reduce((s, l) => s + l.n, 0);
  const owned = (id: string) => (you?.bag?.[id] ?? 0) + (you?.orders ?? []).reduce((s, o) => s + (o.items[id] ?? 0), 0);
  const setCount = (id: string, n: number) =>
    setCart((c) => {
      const next = { ...c };
      if (n <= 0) delete next[id];
      else next[id] = Math.min(STACK_MAX, n);
      return next;
    });
  const name = (id: string) => t(`city.item.${id}`);

  /** Why a thing cannot go into the cart now ("" = it can): the word for its button. */
  const blocked = (x: ShopItem): string => {
    if (x.later) return t("sites.soon");
    if (x.keep && owned(x.id) > 0) return t("sites.have");
    if (x.locked) return t("sites.locked");
    if (x.keep && cart[x.id]) return t("sites.added");
    return "";
  };
  const tag = (x: ShopItem) => {
    const need = x.need ? Object.entries(x.need)[0] : undefined;
    if (need) return <span className="sh-tag is-need">{t("sites.tag.need", { skill: skillName(t, need[0]), n: need[1] })}</span>;
    if (catOf(x.id) === "gift") return <span className="sh-tag is-gift">{t("sites.tag.gift")}</span>;
    if (x.keep) return <span className="sh-tag">{t("sites.tag.keep")}</span>;
    return null;
  };

  const goods = lines.reduce((s, l) => s + l.item.base * l.n, 0);
  const paid = lines.reduce((s, l) => s + l.item.price * l.n, 0);
  const how: How = view?.here ? pick : "delivery";
  const fee = how === "here" ? 0 : (view?.fee ?? 0);
  const total = paid + fee;
  const poor = !!you && total > you.wallet;
  const discount = Math.min(levelOf(you?.skills.business ?? 0), 5) * 10;
  const terms = !view ? "" : `${view.here ? t("sites.terms.here") : t("sites.terms", { min: view.minutes, fee: coins(view.fee) })}${discount ? ` ${t("sites.terms.discount", { n: discount })}` : ""}`;

  const chips = (
    <div className="sh-cats" role="group" aria-label={t("sites.cats")}>
      {CATS.map((c) => (
        <button key={c} type="button" className={`sh-cat${cat === c ? " on" : ""}`} aria-pressed={cat === c} onClick={() => setCat(c)}>
          {t(`sites.cat.${c}`)}
        </button>
      ))}
    </div>
  );

  const needle = find.trim().toLocaleLowerCase();
  const shelf = items.filter((x) => (cat === "all" || catOf(x.id) === cat) && (!needle || name(x.id).toLocaleLowerCase().includes(needle)));
  const front = (
    <>
      {chips}
      <Hero title={t("sites.hero")} text={terms} />
      <ul className="sh-grid">
        {shelf.map((x) => {
          const why = blocked(x);
          return (
            <li key={x.id} className="sh-card">
              <button type="button" className="sh-open" onClick={() => open({ page: "item", id: x.id })}>
                <Picture id={x.id} />
                {!phone && tag(x)}
                <b>{name(x.id)}</b>
              </button>
              <div className="sh-body">
                {!phone && <span className="sh-does">{t(`sites.item.${x.id}`)}</span>}
                <div className="sh-row">
                  <Price item={x} />
                  {phone && why && (x.later || x.locked) ? (
                    <span className="sh-why">{x.locked && x.need ? `${why} \u00b7 ${skillName(t, Object.keys(x.need)[0]!)} ${Object.values(x.need)[0]}` : why}</span>
                  ) : phone ? (
                    <button type="button" className="btn sh-plus" disabled={!you || why !== ""} aria-label={`${why || t("sites.add")}: ${name(x.id)}`} onClick={() => setCount(x.id, (cart[x.id] ?? 0) + 1)}>
                      {cart[x.id] ? cart[x.id] : <Icon name="plus" size={16} />}
                    </button>
                  ) : (
                    <button type="button" className={`btn sh-add${why ? " is-no" : ""}`} disabled={!you || why !== ""} onClick={() => setCount(x.id, (cart[x.id] ?? 0) + 1)}>
                      {why || (cart[x.id] ? `${t("sites.add")} \u00b7 ${cart[x.id]}` : t("sites.add"))}
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {view && shelf.length === 0 && <p className="sh-empty">{t("sites.nothing")}</p>}
    </>
  );

  const item = route.page === "item" ? byId.get(route.id) : undefined;
  const itemPage = item && view && (
    <div className="sh-two">
      <div className="sh-big" style={mat(item.id)}>
        <Picture id={item.id} />
        {tag(item)}
      </div>
      <div className="sh-det">
        <h2>{name(item.id)}</h2>
        <p>{t(`sites.about.${item.id}`)}</p>
        <div className="sh-facts">
          <div>
            <b>{t(`sites.fact.${item.id}`)}</b>
            {t(`sites.fact.${item.id}.sub`)}
          </div>
          {(() => {
            const k = catOf(item.id) === "gift" ? "gift" : catOf(item.id) === "flat" ? "room" : item.keep ? "keep" : "daily";
            return (
              <div>
                <b>{t(`sites.limit.${k}`)}</b>
                {t(`sites.limit.${k}.sub`)}
              </div>
            );
          })()}
          <div>
            <b>{view.here ? t("sites.eta.now") : t("sites.eta", { min: view.minutes })}</b>
            {view.here ? t("sites.eta.now.sub") : t("sites.eta.sub")}
          </div>
        </div>
        <div className="sh-buy">
          <Price item={item} />
          {phone && !view.here && <span className="sh-with">{t("sites.withDelivery", { coins: coins(item.price + view.fee) })}</span>}
          <span className="sh-sp" />
          {!phone && catOf(item.id) === "gift" && (
            <button type="button" className="btn is-no" disabled>
              <Icon name="gift" />
              {t("sites.gift")}: {t("sites.soon")}
            </button>
          )}
          <button type="button" className={`btn cta sh-main${blocked(item) ? " is-no" : ""}`} disabled={!you || blocked(item) !== ""} onClick={() => setCount(item.id, (cart[item.id] ?? 0) + 1)}>
            <Icon name="cart" />
            {blocked(item) || (cart[item.id] ? `${t("sites.add")} \u00b7 ${cart[item.id]}` : t("sites.add"))}
          </button>
        </div>
      </div>
    </div>
  );

  const option = (v: How, icon: "house" | "things", title: string, sub: string) => (
    <button type="button" role="radio" aria-checked={how === v} className={`sh-opt${how === v ? " on" : ""}`} onClick={() => setPick(v)}>
      <i>
        <Icon name={icon} />
      </i>
      <span>
        <b>{title}</b>
        <small>{sub}</small>
      </span>
    </button>
  );

  const cartPage = lines.length ? (
    <div className="sh-checkout">
      <div className="sh-list">
        <span className="sh-lbl">{t("sites.cart.title")}</span>
        <ul>
          {lines.map(({ item, n }) => (
            <li key={item.id} className="sh-line" style={mat(item.id)}>
              <Picture id={item.id} />
              <span className="sh-line-name">
                <b>{name(item.id)}</b>
                <small>{t(`sites.item.${item.id}`)}</small>
              </span>
              <span className="sh-qty">
                <button type="button" aria-label={t("sites.cart.less", { item: name(item.id) })} onClick={() => setCount(item.id, n - 1)}>
                  −
                </button>
                <b>{n}</b>
                <button type="button" aria-label={t("sites.cart.more", { item: name(item.id) })} disabled={item.keep || n >= STACK_MAX} onClick={() => setCount(item.id, n + 1)}>
                  +
                </button>
              </span>
              <Price item={item} n={n} />
            </li>
          ))}
        </ul>
      </div>
      <div className="sh-side">
        <span className="sh-lbl">{t("sites.cart.where")}</span>
        <div role="radiogroup" aria-label={t("sites.cart.where")} className="sh-opts">
          {option("delivery", "house", t("sites.cart.flat"), t("sites.cart.flat.sub", { min: view?.minutes ?? 0 }))}
          {view?.here && option("here", "things", t("sites.cart.here"), t("sites.cart.here.sub"))}
        </div>
        <div className="sh-sum">
          <span>{t("sites.cart.goods")}</span>
          <span>{goods}</span>
        </div>
        {paid < goods && (
          <div className="sh-sum">
            <span>{t("sites.cart.discount", { n: Math.min(levelOf(you?.skills.business ?? 0), 5) })}</span>
            <span>−{goods - paid}</span>
          </div>
        )}
        {fee > 0 && (
          <div className="sh-sum">
            <span>{t("sites.cart.delivery")}</span>
            <span>{fee}</span>
          </div>
        )}
        <div className="sh-sum is-total">
          <span>{t("sites.cart.total")}</span>
          <span>{coins(total)}</span>
        </div>
        {you && !poor && (
          <div className="sh-sum">
            <span>{t("sites.cart.left")}</span>
            <span>{you.wallet - total}</span>
          </div>
        )}
        <button type="button" className="btn cta sh-pay" disabled={!you || poor || sending} onClick={() => void run(() => buy(cart, how), () => { setCart({}); open({ page: "things" }); })}>
          <Icon name="check" />
          {poor ? t("sites.cart.poor") : t(how === "here" ? "sites.cart.take" : "sites.cart.order")}
        </button>
      </div>
    </div>
  ) : (
    <p className="sh-empty">{t("sites.cart.empty")}</p>
  );

  const bag = Object.entries(you?.bag ?? {}).sort((a, b) => place(a[0]) - place(b[0]));
  const things = (
    <>
      {(you?.orders ?? []).map((o) => {
        const done = (Date.now() - o.at) / Math.max(1, o.until - o.at);
        const steps: [string, boolean][] = [["paid", true], ["pack", done >= 0.1], ["road", done >= 0.4], ["done", false]];
        return (
          <section key={o.id} className="sh-track" aria-label={t("sites.track", { items: itemsText(t, o.items) })}>
            <div className="sh-track-hd">
              <b>{t("sites.track", { items: itemsText(t, o.items) })}</b>
              <span>{t("sites.track.eta", { n: Math.max(1, Math.ceil((o.until - Date.now()) / 60000)) })}</span>
            </div>
            <ol>
              {steps.map(([k, on]) => (
                <li key={k} className={on ? "d" : ""}>
                  {t(`sites.step.${k}`)}
                </li>
              ))}
            </ol>
          </section>
        );
      })}
      <span className="sh-lbl">{t("sites.things")}</span>
      {bag.length === 0 && <p className="sh-empty">{t("sites.bag.empty")}</p>}
      <ul className="sh-grid sh-bag">
        {bag.map(([id, n]) => {
          const used = !!you?.used?.[id];
          const home = id === "groceries" || id === "toolbox";
          const act = home || id === "thermos";
          const worn = id === "sneakers" || id === "suit";
          const why = used ? t("sites.use.done") : home && you?.busy ? t("sites.use.busy") : "";
          return (
            <li key={id} className="sh-card">
              <Picture id={id} />
              <div className="sh-body">
                <b>{name(id)}</b>
                <span className="sh-does">{worn ? t(`sites.worn.${id}`) : byId.get(id)?.keep ? t("sites.bag.home") : t("sites.bag.count", { n })}</span>
                <button type="button" className={`btn sh-add${why || !act ? " is-no" : ""}`} disabled={!act || why !== "" || sending} onClick={() => void run(() => useItem(id))}>
                  {act ? why || t(`sites.use.${id}`) : t("sites.use.worn")}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );

  const head = (
    <header className="sh-head">
      {phone && (
        <button type="button" className="sh-ic" aria-label={hist.at > 0 ? t("sites.back") : t("sites.leave")} onClick={() => (hist.at > 0 ? step(-1) : go("city"))}>
          <Icon name="back" size={22} />
        </button>
      )}
      <button type="button" className="sh-logo" onClick={() => open({ page: "front" })}>
        <i aria-hidden="true">{t("sites.shop.name").slice(0, 1)}</i>
        {t("sites.shop.name")}
      </button>
      {!phone && (
        <label className="sh-find">
          <Icon name="search" size={16} />
          <input
            type="search"
            value={find}
            placeholder={t("sites.search")}
            aria-label={t("sites.search")}
            onChange={(e) => {
              setFind(e.target.value);
              if (route.page !== "front") open({ page: "front" });
            }}
          />
        </label>
      )}
      <span className="sh-sp" />
      {you && (
        <span className="sh-coins" title={t("sites.coins.yours")}>
          <CoinIcon />
          <b>{you.wallet}</b>
        </span>
      )}
      {phone ? (
        <button type="button" className="sh-ic" aria-label={t("sites.things")} title={t("sites.things")} onClick={() => open({ page: "things" })}>
          <Icon name="things" size={22} />
        </button>
      ) : (
        <>
          <button type="button" className={`sh-mine${route.page === "things" ? " on" : ""}`} onClick={() => open({ page: "things" })}>
            {t("sites.things")}
          </button>
          <button type="button" className="sh-cartb" onClick={() => open({ page: "cart" })}>
            <Icon name="cart" />
            {t("sites.cart")}
            <em>{inCart}</em>
          </button>
        </>
      )}
    </header>
  );

  return (
    <div className={`s-sites${phone ? " is-phone" : ""}`}>
      {!phone && (
        <div className="sh-bar">
          <button type="button" className="sh-nv" aria-label={t("sites.back")} disabled={hist.at === 0} onClick={() => step(-1)}>
            <Icon name="back" />
          </button>
          <button type="button" className="sh-nv" aria-label={t("sites.forward")} disabled={hist.at === hist.list.length - 1} onClick={() => step(1)}>
            <Icon name="forward" />
          </button>
          <button type="button" className="sh-nv" aria-label={t("sites.reload")} onClick={read}>
            <Icon name="reload" size={16} />
          </button>
          <div className="sh-addr">
            <Icon name="lock" size={13} />
            <span>
              <b>torba.misto</b>
              {route.page === "item" ? `/tovar/${route.id}` : SLUG[route.page]}
            </span>
          </div>
        </div>
      )}
      {head}
      <div className="sh-scroll">
        {(err || (view && !you)) && (
          <p className={`sh-note${err ? " is-err" : ""}`} role={err ? "alert" : undefined}>
            {err || t("sites.nopersona")}
          </p>
        )}
        {route.page === "front" ? front : route.page === "item" ? itemPage : route.page === "cart" ? cartPage : things}
      </div>
      {phone && inCart > 0 && route.page !== "cart" && (
        <div className="sh-foot">
          <button type="button" className="btn cta" onClick={() => open({ page: "cart" })}>
            <Icon name="cart" />
            {t("sites.cart.bar", { n: inCart, coins: coins(paid) })}
          </button>
        </div>
      )}
    </div>
  );
}
