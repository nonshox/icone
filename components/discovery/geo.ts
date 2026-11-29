import type { Place } from "@/lib/domain/types";
import type { Locale } from "@/lib/store/locale";

export type Coords = { lat: number; lng: number };

const EARTH_KM = 6371;

/** Great-circle distance; the data layer has the same helper on the server. */
export function distanceKm(a: Coords, b: Coords): number {
  const radians = (value: number) => (value * Math.PI) / 180;
  const dLat = radians(b.lat - a.lat);
  const dLng = radians(b.lng - a.lng);
  const lat1 = radians(a.lat);
  const lat2 = radians(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Resolve a browser coordinate to the closest real city/district from
 * `/api/places`. Districts win over a distant city; the parent city is copied
 * from the district row so the API's exact-match filters keep working.
 */
export function nearestPlace(origin: Coords, places: Place[]): { city: string; district: string } {
  const withCoords = places.filter(
    (place) => place.lat !== 0 && place.lng !== 0 && Number.isFinite(place.lat) && Number.isFinite(place.lng),
  );
  if (withCoords.length === 0) return { city: "", district: "" };

  const ranked = withCoords
    .map((place) => ({ place, km: distanceKm(origin, place) }))
    .sort((a, b) => a.km - b.km);
  const closest = ranked[0].place;
  if (closest.kind === "city") return { city: closest.name, district: "" };

  const parent = places.find((place) => place.id === closest.parent && place.kind === "city");
  return { city: parent?.name ?? "", district: closest.name };
}

/** Display name in the visitor's language; queries keep the stored name. */
export function placeLabel(place: Place, locale: Locale): string {
  if (locale === "ru" && place.ru) return place.ru;
  if (locale === "en" && place.en) return place.en;
  return place.name;
}

/** One human-readable location label, never a pair of raw coordinates. */
export function placeName(
  city: string,
  district: string,
  places: Place[],
  locale: Locale,
): string {
  const cityPlace = places.find((place) => place.name === city);
  const districtPlace = places.find((place) => place.name === district);
  return [
    cityPlace ? placeLabel(cityPlace, locale) : city,
    districtPlace ? placeLabel(districtPlace, locale) : district,
  ]
    .filter(Boolean)
    .join(" · ");
}
