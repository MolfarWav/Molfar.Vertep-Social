// The stock pictures of the town, bundled with the app (`town-art/*.webp`) and loaded only on demand, like the flat's (`stock-pictures.ts`):
// the app frame has `connect-src 'none'`, so a bundled file reaches the page as a data URL, is uploaded as an asset of this app and filed on
// the place. The plan is `town-rules.ts`; this file only carries it out with the page's API. A Bun build (preview, tests) has no glob.
import { translate } from "@/i18n/index";
import { fileFromDataUrl } from "@/stickers/molfar-pack";
import { uploadPicture } from "../profiles/picture-api";
import { PART_KEY, QUARTER_KIND, TOWN_SPEC, autoFill, planTown, runTownPlan, townArtFile, townIsFresh, townNeedsArt, townParts, type MadeArt, type StockArt, type TownArt, type TownPart, type TownPictures, type TownView } from "./town-rules";
import { saveDistrict, setDistrictPicture, saveMapPicture, savePlace, setPlacePictures, type CityView } from "./api";

let files: Record<string, () => Promise<string>> = {};
try {
  files = import.meta.glob<string>("./town-art/*.webp", { query: "?inline", import: "default" });
} catch {
  // Bun (preview, tests) has no glob
}

export const hasTownPictures = (): boolean => Object.keys(files).length > 0;

/** The part of the town the plan reads, from the page's view (the first map's picture and every place and quarter). */
export function townViewOf(view: CityView): TownView {
  return {
    mapBackground: view.mapBackground ?? "",
    // Homes is not among the districts of the view
    districts: [...view.districts.map((d) => ({ id: d.id, kind: d.kind, background: d.background })), ...(view.homesDistrict ? [{ id: view.homesDistrict, kind: "homes", background: view.homesBackground }] : [])],
    places: view.districts.flatMap((d) => d.places.map((p) => ({ id: p.id, district: d.id, icon: p.icon, background: p.background, backgroundEvening: p.backgroundEvening, backgroundNight: p.backgroundNight, picture: p.picture, stockArt: p.stockArt, pictured: p.pictured, by: p.by }))),
  };
}

/** Whether the button is offered: the bundled files exist and the town has a picture to fill. */
export const townArtOffered = (view: CityView | null): boolean => hasTownPictures() && !!view && townNeedsArt(townViewOf(view));

/** Whether the ready town is put on without being asked (once, see the City screen). */
export const townArtFresh = (view: CityView | null): boolean => hasTownPictures() && !!view && townIsFresh(townViewOf(view));
export const TOWN_ART_KEY = "social:town-art.v1";

const upload = async (art: TownArt, part: TownPart): Promise<string> => {
  const name = `${townArtFile(art, part)}.webp`;
  const load = files[`./town-art/${name}`];
  if (!load) throw new Error(`no bundled picture ${name}`);
  const file = fileFromDataUrl(await load(), name);
  if (!file) throw new Error(`the bundled picture ${name} is not a picture`);
  return uploadPicture(file, { side: 1600, maxBytes: 1024 * 1024 });
};

/** The pictures to put on by themselves, as a key ("" = none): the City screen tries each such list once. */
export const autoTownKey = (view: CityView | null): string => {
  const fill = view && hasTownPictures() ? autoFill(townViewOf(view)) : [];
  return fill.map((f) => `${f.id}:${f.parts.join("+")}`).join(",");
};

/** Puts new stock pictures on the stock places that have none. The plugin leaves alone a place the user changed while this ran (`was`). */
export async function autoTownPictures(view: CityView): Promise<void> {
  const town = townViewOf(view);
  for (const f of autoFill(town)) {
    const pictures: TownPictures = {};
    for (const part of f.parts) pictures[PART_KEY[part]] = await upload(f.art, part);
    await setPlacePictures(f.id, { ...pictures, stockArt: true, was: town.places.find((p) => p.id === f.id)?.background ?? "" });
  }
}

/** The pictures a place of the user's own begins with (docs/BUSINESS.md): the ones of the stock place it looks like, when that place has them, else the bundled files. */
export async function venuePictures(view: CityView, art: StockArt): Promise<TownPictures> {
  const like = view.districts.flatMap((d) => d.places).find((p) => p.id === art);
  const out: TownPictures = {};
  for (const part of townParts(art)) {
    const url = like?.stockArt ? like[PART_KEY[part]] : "";
    if (url) out[PART_KEY[part]] = url;
    else if (hasTownPictures()) out[PART_KEY[part]] = await upload(art, part);
  }
  return out;
}

const TEXT_KEY: Record<MadeArt, string> = { market: "city.stock.market", elves: "city.stock.elves", tavern: "city.stock.tavern", haunted: "city.stock.haunted", shadow: "city.stock.shadow" };

/** Puts the stock pictures on the town as it is now: the map, the stock places with none, and the market street and the fantasy quarter
 *  (made if they are missing; a place with a picture is left alone). Planning again after a failure gives what is still missing. */
export async function addTownPictures(view: CityView): Promise<void> {
  const plan = planTown(townViewOf(view));
  let quarter: string | null = view.districts.find((d) => d.kind === QUARTER_KIND)?.id ?? null;
  await runTownPlan(plan, {
    upload,
    setMap: (url) => saveMapPicture(url),
    fill: (id, pictures) => setPlacePictures(id, { ...pictures, stockArt: true }),
    fillQuarter: (id, url) => setDistrictPicture(id, url),
    makeQuarter: async (url) => {
      quarter = await saveDistrict({ name: translate("city.stock.quarter"), kind: QUARTER_KIND, text: translate("city.stock.quarter.text"), background: url, stockArt: true });
      return quarter;
    },
    makePlace: async (art, district, pictures) => {
      const spec = TOWN_SPEC[art];
      await savePlace({
        name: translate(`${TEXT_KEY[art]}.name`),
        district,
        kind: spec.kind,
        icon: spec.icon,
        text: translate(`${TEXT_KEY[art]}.text`),
        tags: spec.tags.join(", "),
        seats: spec.seats,
        hours: spec.hours,
        picture: "",
        background: "",
        backgroundEvening: "",
        backgroundNight: "",
        ...pictures,
        stockArt: true,
      });
    },
    quarterId: () => quarter,
  });
}
