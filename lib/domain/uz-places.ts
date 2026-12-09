import "server-only";

import type { Place } from "./types";
import data from "./uz-places.json";

export type UzPlacesData = {
  version: number;
  source: string;
  generated: string;
  places: Place[];
};

const ALL = ((data as UzPlacesData).places ?? []) as Place[];

const REGIONS = ALL.filter((p) => p.kind === "region");
const CITIES = ALL.filter((p) => p.kind === "city");
const DISTRICTS = ALL.filter((p) => p.kind === "district");

export const UZ_PLACES: Place[] = ALL;

export function staticPlaces() {
  return {
    regions: REGIONS,
    cities: CITIES,
    districts: DISTRICTS,
    byId: new Map(ALL.map((place) => [place.id, place])),
  };
}

export function staticPlacesByParent(parent: string): Place[] {
  return ALL.filter((place) => place.parent === parent && place.active);
}

export function staticRegions(): Place[] {
  return REGIONS;
}
