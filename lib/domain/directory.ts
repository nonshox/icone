import "server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";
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

/** Official names carry generic tails; two rows for one place often differ only there. */
const PLACE_NAME_TAIL = /\s+(shahri|shahar|tumani|tuman|viloyati|viloyat|respublikasi)$/i;

function placeKey(place: Place): string {
  return `${place.kind}:${place.name.replace(PLACE_NAME_TAIL, "").trim().toLowerCase()}:${place.parent}`;
}

export type PlaceDirectory = {
  regions: Place[];
  cities: Place[];
  districts: Place[];
  byId: Map<string, Place>;
};

function mergePlaces(dynamic: Place[]): PlaceDirectory {
  const byId = new Map<string, Place>(UZ_PLACES.map((place) => [place.id, place]));
  for (const place of dynamic) byId.set(place.id, place);

  // The DB can hold the same place twice under different ids. Keep one row
  // per kind + name + parent, letting the dynamic row win over the seed.
  const dynamicIds = new Set(dynamic.map((place) => place.id));
  const unique = new Map<string, Place>();
  for (const place of byId.values()) {
    if (!place.active) continue;
    const key = placeKey(place);
    const existing = unique.get(key);
    if (!existing || (!dynamicIds.has(existing.id) && dynamicIds.has(place.id))) {
      unique.set(key, place);
    }
  }

  const all = [...unique.values()].sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
  return {
    regions: all.filter((place) => place.kind === "region"),
    cities: all.filter((place) => place.kind === "city"),
    districts: all.filter((place) => place.kind === "district"),
    byId: new Map(all.map((place) => [place.id, place])),
  };
}

/** Active places. Falls back to built-in Uzbekistan places when DB has none. */
const PLACES_TTL = 5 * 60_000;
let placesCache: { at: number; value: PlaceDirectory } | null = null;
let placesPending: Promise<PlaceDirectory> | null = null;

async function readPlaces(): Promise<PlaceDirectory> {
  try {
    const rows = await list("places", placeQueries());
    const dynamic = rows.map(toPlace);
    if (dynamic.length === 0) return staticPlaces();
    return mergePlaces(dynamic);
  } catch {
    return staticPlaces();
  }
}

/**
 * The place directory, cached briefly in-process.
 *
 * It changes only when an admin edits the (usually absent) places collection,
 * while discovery and every location picker read it per request.
 */
export async function loadPlaces(): Promise<PlaceDirectory> {
  if (placesCache && Date.now() - placesCache.at < PLACES_TTL) return placesCache.value;
  if (placesPending) return placesPending;

  placesPending = readPlaces()
    .then((value) => {
      placesCache = { at: Date.now(), value };
      return value;
    })
    .finally(() => {
      placesPending = null;
    });
  return placesPending;
}

export async function loadPlacesByParent(parent: string): Promise<Place[]> {
  const all = await loadPlaces();
  const rows = [...all.byId.values()]
    .filter((place) => place.parent === parent)
    .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
  return rows.length > 0 ? rows : staticPlacesByParent(parent);
}

export async function loadRegions(): Promise<Place[]> {
  const regions = (await loadPlaces()).regions;
  return regions.length > 0 ? regions : staticRegions();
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
 * Canonical names for one place id, walking up the tree. This is the read side
 * of the single stored address key: `barbers.placeId` is the only column.
 */
export function placeNames(placeId: string): {
  region: string;
  city: string;
  district: string;
} {
  const byId = staticPlaces().byId;
  const place = placeId ? byId.get(placeId) : undefined;
  if (!place) return { region: "", city: "", district: "" };

  const parent = place.parent ? byId.get(place.parent) : undefined;
  if (place.kind === "region") return { region: place.name, city: "", district: "" };
  if (place.kind === "city") {
    return { region: parent?.name ?? "", city: place.name, district: "" };
  }
  if (parent?.kind === "city") {
    return {
      region: byId.get(parent.parent)?.name ?? "",
      city: parent.name,
      district: place.name,
    };
  }
  return { region: parent?.name ?? "", city: "", district: place.name };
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

/* -------------------------------------------------------------- categories */

export type Category = { id: string; name: string };

export async function loadCategories(): Promise<Category[]> {
  try {
    const rows = await list("categories", [
      Query.equal("active", true),
      Query.orderAsc("name"),
      Query.limit(50),
    ]);
    const mapped = rows.map((row) => ({ id: row.$id, name: str(row.name) })).filter((row) => row.name);
    if (mapped.length > 0) return mapped;
  } catch {
    try {
      const rows = await list("categories", [Query.orderAsc("name"), Query.limit(50)]);
      const mapped = rows.map((row) => ({ id: row.$id, name: str(row.name) })).filter((row) => row.name);
      if (mapped.length > 0) return mapped;
    } catch {
      // fall through to services-derived categories
    }
  }

  // Derive from real services in DB when the categories table is empty/missing.
  try {
    const rows = await list(TABLES.services, [Query.equal("active", true), Query.limit(200)]);
    const seen = new Set<string>();
    const out: Category[] = [];
    for (const row of rows) {
      const name = str(row.category).trim();
      if (!name || seen.has(name)) continue;
      seen.add(name);
      out.push({ id: name.toLowerCase(), name });
    }
    return out;
  } catch {
    return [];
  }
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
  ["tashkent", "toshkent"],
  ["chilanzor", "chilonzor"],
  ["shaykhontohur", "shayxontohur"],
  ["yakkasaray", "yakkasaroy"],
]);

function foldName(value: string): string {
  // Transliterate before NFKD: decomposing a Cyrillic й would leave a
  // combining mark that corrupts words like "район" when marks are stripped.
  return Array.from(value, (char) => CYR_TO_LAT[char.toLowerCase()] ?? char)
    .join("")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[ʻʼ’‘`´'"\u2019]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function nameForms(value: string): string[] {
  let base = foldName(value);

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
 * Exact full names win, then the label sharing the most words: "Tashkent
 * Region" must pick Toshkent viloyati over Toshkent shahri.
 */
export function matchPlace(value: string, places: Place[], kind?: Place["kind"]): Place | null {
  const exact = foldName(value);
  const forms = nameForms(value);
  if (!exact) return null;
  const tokens = new Set(exact.split(" ").filter(Boolean));

  let best: { place: Place; score: number } | null = null;
  for (const place of places) {
    if (kind && place.kind !== kind) continue;
    const labels = [place.name, place.ru, place.en].filter(Boolean);
    if (labels.some((label) => foldName(label) === exact)) return place;

    let score = 0;
    for (const label of labels) {
      const folded = foldName(label);
      const shared = folded.split(" ").filter((token) => tokens.has(token)).length;
      score = Math.max(score, shared);
    }
    // Spelling aliases ("Taschkent") have no shared token but still match.
    if (score === 0 && forms.some((form) => labels.flatMap(nameForms).includes(form))) {
      score = 0.5;
    }
    if (score > 0 && (!best || score > best.score)) best = { place, score };
  }
  return best?.place ?? null;
}

export type PlaceChain = {
  region: Place | null;
  city: Place | null;
  district: Place | null;
};

/**
 * Resolve free-text address parts to one consistent region/city/district
 * chain. The matched parents win over the raw state text: a point in Angren
 * belongs to Toshkent viloyati even though "Toshkent" also appears in
 * Toshkent shahri. A child is never paired with a different region.
 */
export function resolvePlaceChain(
  input: { city?: string; district?: string; state?: string },
  places: Place[],
): PlaceChain {
  const byId = new Map(places.map((place) => [place.id, place]));

  const regionOf = (place: Place | null): Place | null => {
    if (!place) return null;
    if (place.kind === "region") return place;
    const parent = place.parent ? byId.get(place.parent) : null;
    if (parent?.kind === "region") return parent;
    if (parent?.kind === "city" && parent.parent) {
      const region = byId.get(parent.parent);
      return region?.kind === "region" ? region : null;
    }
    return null;
  };

  let city = input.city ? matchPlace(input.city, places, "city") : null;
  let district = input.district ? matchPlace(input.district, places, "district") : null;

  // A same-named district in another city must follow the matched city.
  if (district && city) {
    district =
      matchPlace(
        input.district ?? "",
        places.filter((place) => place.parent === city!.id),
        "district",
      ) ?? district;
  }

  let region = regionOf(city) ?? regionOf(district);

  // A district parented by a city implies that city.
  if (!city && district?.parent) {
    const parent = byId.get(district.parent);
    if (parent?.kind === "city") city = parent;
  }

  if (!region && input.state) region = matchPlace(input.state, places, "region");
  if (!region && input.city) region = matchPlace(input.city, places, "region");

  if (region && city && city.parent !== region.id) city = null;
  if (region && district) {
    const parent = district.parent ? byId.get(district.parent) : null;
    const inside =
      district.parent === region.id ||
      (parent?.kind === "city" && parent.parent === region.id) ||
      (parent?.kind === "region" && parent.id === region.id);
    if (!inside) district = null;
  }

  return { region, city, district };
}

/**
 * Closest seeded place with coordinates. Cities and districts are more
 * specific than a region, so they are preferred; regions remain the fallback
 * for a dataset that only has the high level. `maxKm` keeps a fallback from
 * inventing a city for a point far outside the country.
 */
export function nearestPlace(
  origin: { lat: number; lng: number },
  places: Place[],
  maxKm = Infinity,
): { place: Place; km: number } | null {
  const detailed = places.filter((place) => place.kind === "district" || place.kind === "city");
  const candidates = detailed.length ? detailed : places.filter((place) => place.kind === "region");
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
