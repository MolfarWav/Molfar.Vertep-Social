// The town's quarters and places for the lore screen: the options of "Where it applies" and the names on a row. Stock names are translated by id
// (the City's strings), the user's own are shown as stored.
import { useEffect, useMemo, useState } from "react";
import { useT } from "@/i18n/index";
import { loadCity, type CityView } from "@/screens/city/api";

export interface Spots {
  districts: { id: string; name: string }[];
  places: { id: string; name: string; group: string }[];
  placeName: (id: string) => string;
  districtName: (id: string) => string;
}

export function useSpots(): Spots {
  const t = useT();
  const [city, setCity] = useState<CityView | null>(null);
  useEffect(() => {
    let alive = true;
    loadCity()
      .then((v) => alive && setCity(v))
      .catch(() => alive && setCity(null));
    return () => {
      alive = false;
    };
  }, []);
  return useMemo(() => {
    const tr = (key: string, fallback: string) => {
      const v = t(key as never);
      return v === key ? fallback : v;
    };
    const districts = (city?.districts ?? []).filter((d) => d.kind !== "homes").map((d) => ({ id: d.id, name: d.by === "stock" ? tr(`city.district.${d.id}`, d.name) : d.name, places: d.places }));
    const places = districts.flatMap((d) => d.places.map((p) => ({ id: p.id, name: p.by === "stock" ? tr(`city.place.${p.id}`, p.name) : p.name, group: d.name })));
    return {
      districts: districts.map(({ id, name }) => ({ id, name })),
      places,
      // an id the town no longer has still shows (as itself), so an old entry can be read and fixed
      placeName: (id) => places.find((p) => p.id === id)?.name ?? id,
      districtName: (id) => districts.find((d) => d.id === id)?.name ?? id,
    };
  }, [city, t]);
}
