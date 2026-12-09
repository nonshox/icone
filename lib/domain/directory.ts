import "server-only";

import { Query } from "node-appwrite";

import { bool, getMany, list, num, str, type Row } from "./crud";
import type { Place } from "./types";
import { UZ_PLACES, staticPlaces, staticPlacesByParent, staticRegions } from "./uz-places";

/**
 * Batch resolvers.
 *
 * Views that render a list must never issue one query per row, so every
 * lookup a table of appointments needs is collected here and answered in a
 * fixed number of requests.
 */

const PLACE_KINDS = new Set(["region", "city", "district", "town", "village", "mahalla"]);

export function toPlace(row: Row): Place {
  const kind = str(row.kind, "city");
  return {
    id: row.$id,
    name: str(row.name),
    ru: str(row.ru),
    en: str(row.en),
    kind: (PLACE_KINDS.has(kind) ? kind : "city") as Place["kind"],
    parent: str(row.parent),
    lat: num(row.lat),
    lng: num(row.lng),
    sort: num(row.sort),
    active: bool(row.active, true),
  };
}

function placeQueries(extra: string[] = []): string[] {
  return [
    Query.equal("active", true),
    Query.orderAsc("sort"),
    Query.orderAsc("name"),
    Query.limit(5000),
    ...extra,
  ];
}

function mergePlaces(dynamic: Place[]): {
  regions: Place[];
  cities: Place[];
  districts: Place[];
  byId: Map<string, Place>;
} {
  const byId = new Map<string, Place>(UZ_PLACES.map((place) => [place.id, place]));
  for (const place of dynamic) byId.set(place.id, place);
  const all = [...byId.values()].filter((place) => place.active).sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
  return {
    regions: all.filter((place) => place.kind === "region"),
    cities: all.filter((place) => place.kind === "city"),
    districts: all.filter((place) => place.kind === "district"),
    byId: new Map(all.map((place) => [place.id, place])),
  };
}

/** Active places. Falls back to built-in Uzbekistan places when DB has none. */
export async function loadPlaces(): Promise<{
  regions: Place[];
  cities: Place[];
  districts: Place[];
  byId: Map<string, Place>;
}> {
  try {
    const rows = await list("places", placeQueries());
    const dynamic = rows.map(toPlace);
    if (dynamic.length === 0) return staticPlaces();
    return mergePlaces(dynamic);
  } catch {
    return staticPlaces();
  }
}

export async function loadPlacesByParent(parent: string): Promise<Place[]> {
  try {
    const rows = await list("places", [
      Query.equal("active", true),
      Query.equal("parent", parent),
      Query.orderAsc("sort"),
      Query.orderAsc("name"),
      Query.limit(5000),
    ]);
    const dynamic = rows.map(toPlace);
    return dynamic.length > 0 ? dynamic : staticPlacesByParent(parent);
  } catch {
    return staticPlacesByParent(parent);
  }
}

export async function loadRegions(): Promise<Place[]> {
  try {
    const rows = await list("places", [
      Query.equal("active", true),
      Query.equal("kind", "region"),
      Query.orderAsc("sort"),
      Query.orderAsc("name"),
      Query.limit(100),
    ]);
    const dynamic = rows.map(toPlace);
    return dynamic.length > 0 ? dynamic : staticRegions();
  } catch {
    return staticRegions();
  }
}

export async function getPlace(id: string): Promise<Place | null> {
  try {
    const rows = await getMany("places", [id]);
    if (rows.length > 0) return toPlace(rows[0]);
  } catch {
    // fall back to static
  }
  return staticPlaces().byId.get(id) ?? null;
}

/**
 * Which district a place id refers to, resolving the parent city.
 * Coordinates fall back to the city centre when a district has none.
 */
export async function placeLabel(id: string): Promise<{ city: string; district: string }> {
  if (!id) return { city: "", district: "" };
  const place = await getPlace(id);
  if (!place) return { city: "", district: "" };

  if (place.kind !== "district") return { city: place.name, district: "" };

  const parent = place.parent ? await getPlace(place.parent) : null;
  return { city: parent?.name ?? "", district: place.name };
}

export async function placeCenter(id: string): Promise<{ lat: number; lng: number }> {
  const place = await getPlace(id);
  if (!place) return { lat: 0, lng: 0 };
  if (place.lat || place.lng) return { lat: place.lat, lng: place.lng };

  const parent = place.kind === "district" && place.parent ? await getPlace(place.parent) : null;
  return { lat: parent?.lat ?? place.lat, lng: parent?.lng ?? place.lng };
}

/* -------------------------------------------------------------- categories */

export type Category = { id: string; name: string };

export async function loadCategories(): Promise<Category[]> {
  const rows = await list("categories", [
    Query.equal("active", true),
    Query.orderAsc("name"),
    Query.limit(50),
  ]);
  return rows.map((row) => ({ id: row.$id, name: str(row.name) })).filter((row) => row.name);
}

/* ------------------------------------------------------------- formatting */

/** Uzbek phone numbers are written +998 XX XXX XX XX. */
export function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  const local = digits.startsWith("998") ? digits.slice(3) : digits;
  if (local.length !== 9) return value;
  return `+998 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5, 7)} ${local.slice(7, 9)}`;
}

/* -------------------------------------------------------------- geocoding */

/**
 * Fold a place name so Uzbek, Russian and English spellings of the same place
 * compare equal: case, diacritics, apostrophes and generic tails such as
 * "tumani", "shahri" or "viloyati". Cyrillic names are transliterated into the
 * same Latin space, so a Russian name matches a Latin place row.
 */
const CYR_TO_LAT: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "e",
  ж: "zh",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "h",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "sch",
  ъ: "",
  ы: "y",
  э: "e",
  ю: "yu",
  я: "ya",
  ь: "",
  // Uzbek Cyrillic
  ў: "o",
  ғ: "g",
  қ: "q",
  ҳ: "h",
};

/** Words OSM appends to a name but the places dataset never stores. */
const GENERIC_TAIL =
  /(?:^|\s)(shahri|shaharchasi|shahar|city|tumani|tuman|rayoni|rayon|raion|oblast|viloyati|viloyat|region|qishlogi|qishloq)$/;

/** Spelling variants that neither the raw nor the translated name covers. */
const PLACE_ALIASES = new Map<string, string>([
  ["taschkent", "toshkent"],
  ["chilanzor", "chilonzor"],
  ["shaykhontohur", "shayxontohur"],
  ["yakkasaray", "yakkasaroy"],
]);

function nameForms(value: string): string[] {
  // Transliterate before NFKD: decomposing a Cyrillic й would leave a
  // combining mark that corrupts words like "район" when marks are stripped.
  let base = Array.from(value, (char) => CYR_TO_LAT[char.toLowerCase()] ?? char)
    .join("")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[ʻʼ’‘`´'"\u2019]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  for (let pass = 0; pass < 3; pass += 1) {
    const shorter = base.replace(GENERIC_TAIL, "").trim();
    if (shorter === base) break;
    base = shorter;
  }
  if (!base) return [];

  return [...new Set([base, PLACE_ALIASES.get(base) ?? ""])].filter(Boolean);
}

/**
 * Resolve a free-text geocoder name to one row of the places dataset.
 * Returns the row itself so callers get the canonical `name` and its parent.
 */
export function matchPlace(value: string, places: Place[], kind?: Place["kind"]): Place | null {
  const forms = nameForms(value);
  if (forms.length === 0) return null;

  for (const place of places) {
    if (kind && place.kind !== kind) continue;
    const candidates = [place.name, place.ru, place.en].flatMap(nameForms);
    if (forms.some((form) => candidates.includes(form))) return place;
  }
  return null;
}

/**
 * Closest seeded place with coordinates. `maxKm` keeps a fallback from
 * inventing a city for a point far outside the country.
 */
export function nearestPlace(
  origin: { lat: number; lng: number },
  places: Place[],
  maxKm = Infinity,
): { place: Place; km: number } | null {
  const regions = places.filter((place) => place.kind === "region");
  const candidates = regions.length ? regions : places.filter((place) => place.kind === "city");
  let best: { place: Place; km: number } | null = null;
  for (const place of candidates) {
    if (!place.lat || !place.lng) continue;
    const km = distanceKm(origin, place);
    if (km > maxKm) continue;
    if (!best || km < best.km) best = { place, km };
  }
  return best;
}

/** Straight-line distance in kilometres, good enough for "nearby". */
export function distanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  if (!a.lat || !a.lng || !b.lat || !b.lng) return 0;
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(Math.max(0, h)))) * 10) / 10;
}

/** "1.2 km" away, or nothing when we have no coordinates. */
export function distanceLabel(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): string {
  const km = distanceKm(from, to);
  if (!km) return "";
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km} km`;
}
