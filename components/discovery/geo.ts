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
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(Math.max(0, h))));
}

/**
 * Resolve a browser coordinate to a seeded region. Coordinates stay client
 * side and are never written to the saved location preference.
 */
export function nearestPlace(origin: Coords, places: Place[]): { city: string; district: string } {
  const regions = places.filter((place) => place.kind === "region");
  const withCoords = (
    regions.length ? regions : places.filter((place) => place.kind === "city")
  ).filter(
    (place) =>
      place.lat !== 0 &&
      place.lng !== 0 &&
      Number.isFinite(place.lat) &&
      Number.isFinite(place.lng),
  );
  if (withCoords.length === 0) return { city: "", district: "" };

  const ranked = withCoords
    .map((place) => ({ place, km: distanceKm(origin, place) }))
    .sort((a, b) => a.km - b.km);
  return { city: ranked[0].place.name, district: "" };
}

/** Display name in the visitor's language; queries keep the stored name. */
export function placeLabel(place: Place, locale: Locale): string {
  if (locale === "ru" && place.ru) return place.ru;
  if (locale === "en" && place.en) return place.en;
  return place.name;
}

/** One human-readable location label, never a pair of raw coordinates. */
export function placeName(city: string, district: string, places: Place[], locale: Locale): string {
  const cityPlace = places.find((place) => place.name === city);
  const districtPlace = places.find((place) => place.name === district);
  return [
    cityPlace ? placeLabel(cityPlace, locale) : city,
    districtPlace ? placeLabel(districtPlace, locale) : district,
  ]
    .filter(Boolean)
    .join(" · ");
}
