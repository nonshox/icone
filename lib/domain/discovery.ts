import "server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";

import { list, num, str, type Row } from "./crud";
import { distanceKm, loadPlaces } from "./directory";
import { matchesLocation } from "./discovery-location";
import { getSlots } from "./availability";
import { isBookable, toBarber } from "./professional";
import { normalizeReviewState } from "./review";
import { addDays, shopClock } from "./time";
import type { Place } from "./types";

/**
 * Discovery: search, filter and sort the marketplace.
 *
 * The candidate set is small enough (a city's worth of professionals) that
 * matching runs in memory, which is what lets one query understand Uzbek and
 * Russian spellings of the same street or name without a search index.
 */

/* ------------------------------------------------------------ text folding */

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
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
  // Uzbek Cyrillic
  ў: "o",
  қ: "q",
  ғ: "g",
  ҳ: "h",
};

/**
 * Fold a string so two spellings of the same word compare equal:
 * case, apostrophes (oʻzbek / o'zbek / ozbek) and Cyrillic/Latin lookalikes.
 */
export function fold(value: string): string {
  const lower = value.toLowerCase().trim();
  const withoutApostrophes = lower.replace(/[ʻʼ’‘`´'"’]/g, "");
  const spaced = withoutApostrophes.replace(/\s+/g, " ");

  let transliterated = "";
  for (const char of spaced) {
    transliterated += CYR_TO_LAT[char] ?? char;
  }
  return transliterated;
}

/** Every form a haystack can be matched against. */
export function foldAll(value: string): string[] {
  const raw = value.toLowerCase().replace(/\s+/g, " ").trim();
  const folded = fold(value);
  return [...new Set([raw, folded])].filter(Boolean);
}

/** True when the query appears in any spelling of the haystack. */
export function matches(haystack: string, needle: string): boolean {
  if (!needle) return true;
  const forms = foldAll(haystack);
  const query = fold(needle);
  if (!query) return true;
  return forms.some((form) => form.includes(query));
}

/* -------------------------------------------------------------- shapes */

export type SortKey = "recommended" | "nearest" | "rating" | "price" | "soonest" | "reviews";

export const SORT_KEYS: readonly SortKey[] = [
  "recommended",
  "nearest",
  "rating",
  "price",
  "soonest",
  "reviews",
];

export type SearchQuery = {
  q?: string;
  city?: string;
  district?: string;
  locality?: string;
  cityId?: string;
  districtId?: string;
  regionId?: string;
  /** Service id, or a category name such as "Beard". */
  service?: string;
  verified?: boolean;
  openNow?: boolean;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  /** Must have a free slot inside this many days. */
  within?: number;
  lat?: number;
  lng?: number;
  /** Hard distance ceiling in km around lat/lng; absent means no filtering. */
  radius?: number;
  /** Map viewport bounds ("search this area"). */
  north?: number;
  south?: number;
  east?: number;
  west?: number;
  /** Earliest minute of day (0..1439) for a slot. */
  from?: number;
  /** Latest minute of day (0..1439) for a slot. */
  to?: number;
  /** Specific YYYY-MM-DD date to check availability on. */
  date?: string;
  sort?: SortKey;
  limit?: number;
  /** Rows to skip after ranking, for pagination. */
  offset?: number;
};

export type SearchResult = {
  id: string;
  name: string;
  subtitle: string;
  photo: string;
  cover: string;
  rating: number;
  reviews: number;
  city: string;
  district: string;
  address: string;
  entrance: string;
  lat: number;
  lng: number;
  distance: number;
  price: number;
  verified: boolean;
  services: string[];
  next: { date: string; start: number } | null;
  openNow: boolean;
  slug: string;
};

/* ----------------------------------------------------------- candidates */

type Candidate = {
  id: string;
  name: string;
  subtitle: string;
  photo: string;
  cover: string;
  rating: number;
  city: string;
  district: string;
  cityId?: string;
  districtId?: string;
  regionId?: string;
  address: string;
  entrance: string;
  lat: number;
  lng: number;
  verified: boolean;
  slug: string;
  haystack: string;
  price: number;
  services: string[];
  anchor: string;
  reviewTarget: string;
};

/**
 * Read every page of one small collection slice. A city's worth of rows fits
 * in a couple of pages; paging instead of a hard `limit` keeps busy menus and
 * review trails from silently truncating the candidate set.
 */
async function paged(table: string, queries: string[], page = 200, maxRows = 4000): Promise<Row[]> {
  const rows: Row[] = [];
  for (let offset = 0; offset < maxRows; offset += page) {
    const batch = await list(table, [...queries, Query.limit(page), Query.offset(offset)]);
    rows.push(...batch);
    if (batch.length < page) break;
  }
  return rows;
}

/**
 * Batch-read rows by an owner field. Appwrite caps how many values one
 * `Query.equal` may carry, so ids are chunked exactly like `getMany()` does,
 * then grouped in memory by the caller.
 */
async function pagedByField(
  table: string,
  field: string,
  ids: string[],
  others: string[],
  page = 200,
  maxPerChunk = 2000,
): Promise<Row[]> {
  const unique = [...new Set(ids.filter(Boolean))];
  const rows: Row[] = [];
  for (let offset = 0; offset < unique.length; offset += 50) {
    rows.push(
      ...(await paged(
        table,
        [Query.equal(field, unique.slice(offset, offset + 50)), ...others],
        page,
        maxPerChunk,
      )),
    );
  }
  return rows;
}

function groupBy(rows: Row[], key: (row: Row) => string): Map<string, Row[]> {
  const out = new Map<string, Row[]>();
  for (const row of rows) {
    const id = key(row);
    if (!id) continue;
    const bucket = out.get(id) ?? [];
    bucket.push(row);
    out.set(id, bucket);
  }
  return out;
}

async function barberCandidates(): Promise<Candidate[]> {
  const rows = await paged(TABLES.barbers, [], 300, 600);
  const barbers = rows.map(toBarber).filter(isBookable);
  const out: Candidate[] = [];

  for (const barber of barbers) {
    out.push({
      id: barber.id,
      name: barber.name,
      subtitle: barber.title || "Barber",
      photo: barber.photo,
      cover: barber.cover ?? "",
      rating: barber.rating,
      city: barber.city,
      district: barber.district,
      address: "",
      entrance: barber.entrance || "",
      lat: barber.lat,
      lng: barber.lng,
      verified: barber.verified,
      slug: barber.slug || barber.id,
      haystack: [
        barber.name,
        barber.title,
        barber.skills,
        barber.region,
        barber.district,
        barber.city,
        barber.bio,
      ].join(" "),
      price: 0,
      services: [],
      anchor: barber.id,
      reviewTarget: barber.id,
    });
  }

  return out;
}

/**
 * One services query for every independent barber at once, then group in
 * memory. The old code made one query per candidate before it even knew which
 * ones would survive filtering.
 */
async function attachIndependentServices(candidates: Candidate[]): Promise<Candidate[]> {
  const ids = candidates.map((row) => row.id);
  if (ids.length === 0) return candidates;

  // Both owner generations, merged by id. `active` is filtered in memory so a
  // legacy row without the attribute still counts (missing means active).
  const [current, legacy] = await Promise.all([
    pagedByField(TABLES.services, "barber_id", ids, []),
    pagedByField(TABLES.services, "barber", ids, []),
  ]);
  const rows = [...new Map([...current, ...legacy].map((row) => [row.$id, row])).values()].filter(
    (row) => row.active !== false,
  );
  const byBarber = groupBy(rows, (row) => str(row.barber_id) || str(row.barber));

  return candidates.map((candidate) => {
    const offered = byBarber.get(candidate.id) ?? [];
    // Ids too: profile links forward the chosen service as `?service=<id>`.
    candidate.services = offered
      .flatMap((row) => [str(row.name), str(row.category), row.$id])
      .filter(Boolean);
    const prices = offered.map((row) => num(row.price)).filter((value) => value > 0);
    candidate.price = prices.length > 0 ? Math.min(...prices) : 0;
    return candidate;
  });
}

/* ----------------------------------------------------------- availability */

/**
 * Short-lived cache for the two expensive live checks. Both are keyed by the
 * professional and the shop date (never by visitor or client clock), so the
 * same barber appearing in several feeds costs one availability read. The TTL
 * is deliberately short: a stale slot for a few seconds is preferable to an
 * unbounded scan of the whole marketplace.
 */
const LIVE_TTL = 15_000;
const CACHE_LIMIT = 500;

type Memo<T> = { value: T; expires: number };
type LiveCache<T> = { values: Map<string, Memo<T>>; pending: Map<string, Promise<T>> };

function liveCache<T>(): LiveCache<T> {
  return { values: new Map(), pending: new Map() };
}

function cached<T>(cache: LiveCache<T>, key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.values.get(key);
  if (hit && hit.expires > Date.now()) return Promise.resolve(hit.value);

  const running = cache.pending.get(key);
  if (running) return running;

  const task = load().then(
    (value) => {
      cache.values.set(key, { value, expires: Date.now() + LIVE_TTL });
      cache.pending.delete(key);
      if (cache.values.size > CACHE_LIMIT) {
        // Map keeps insertion order: drop the oldest entries first.
        for (const old of cache.values.keys()) {
          if (cache.values.size <= CACHE_LIMIT / 2) break;
          cache.values.delete(old);
        }
      }
      return value;
    },
    (error) => {
      cache.pending.delete(key);
      throw error;
    },
  );
  cache.pending.set(key, task);
  return task;
}

const openCache = liveCache<boolean>();
const nextCache = liveCache<{ date: string; start: number } | null>();
const slotsCache = liveCache<Array<{ start: number; end: number; label: string }>>();
const windowCache = liveCache<{ next: NextSlot | null; hasWindow: boolean }>();

/**
 * One cached getSlots per (barber, date, duration).
 *
 * Every live filter used to wrap the same scan in a different cache, so a
 * single candidate could scan the same day two or three times.
 */
function slotsFor(barber: string, date: string, time: number) {
  return cached(slotsCache, `slots|${barber}|${date}|${time}`, () =>
    getSlots({ barber, date, time }),
  );
}

/** Whether a professional is taking anyone in right now. */
export async function isOpenNow(barberId: string): Promise<boolean> {
  const date = shopClock().date;
  return cached(openCache, `open|${barberId}|${date}|30`, async () => {
    const slots = await slotsFor(barberId, date, 30);
    return slots.length > 0;
  });
}

async function withNext(
  candidate: Candidate,
  withinDays: number,
): Promise<{ date: string; start: number } | null> {
  const date = shopClock().date;
  return cached(nextCache, `next|${candidate.anchor}|${date}|30|${withinDays}`, async () => {
    for (let offset = 0; offset < withinDays; offset += 1) {
      const day = addDays(date, offset);
      const slots = await slotsFor(candidate.anchor, day, 30);
      if (slots.length > 0) return { date: day, start: slots[0].start };
    }
    return null;
  });
}

/**
 * Start minutes of every real free slot on one date. The time-of-day filter
 * needs this because `next` is only the earliest slot: a 09:00 first slot must
 * not hide a 19:00 appointment on the same date. Memoised like the other live
 * checks, so it adds no new scan of the marketplace.
 */
async function freeStarts(candidate: Candidate, date: string): Promise<number[]> {
  const slots = await slotsFor(candidate.anchor, date, 30);
  return slots.map((slot) => slot.start);
}

/**
 * One scan answers both questions needed by a time-window search: the earliest
 * real slot (for display) and whether any day in the horizon has a slot inside
 * the requested window. Replaces two independent availability scans.
 */
async function windowSlots(
  candidate: Candidate,
  withinDays: number,
  from: number,
  to: number,
): Promise<{ next: NextSlot | null; hasWindow: boolean }> {
  const first = shopClock().date;
  return cached(
    windowCache,
    `window|${candidate.anchor}|${first}|${withinDays}|${from}|${to}`,
    async () => {
      let next: NextSlot | null = null;
      for (let offset = 0; offset < withinDays; offset += 1) {
        const date = addDays(first, offset);
        const starts = (await freeStarts(candidate, date)).sort((a, b) => a - b);
        if (!next && starts.length > 0) next = { date, start: starts[0] };
        if (starts.some((start) => start >= from && start <= to)) {
          return { next, hasWindow: true };
        }
      }
      return { next, hasWindow: false };
    },
  );
}

/* --------------------------------------------------------------- search */

type NextSlot = { date: string; start: number };
type RankedRow = {
  candidate: Candidate;
  distance: number;
  hasDistance: boolean;
  next?: NextSlot | null;
  open?: boolean;
};

/** Live checks are the expensive part; keep the first window small. */
const SHORTLIST_BUFFER = 6;
/** Minimum live-check budget so a busy city cannot time out Appwrite. */
const MAX_LIVE_CHECKS = 36;

export { matchesLocation } from "./discovery-location";
export type { LocationFilter } from "./discovery-location";

export async function search(query: SearchQuery = {}): Promise<SearchResult[]> {
  const limit = Math.min(100, Math.max(1, query.limit ?? 40));
  const offset = Math.min(1000, Math.max(0, Math.floor(query.offset ?? 0)));
  const sort = query.sort ?? "recommended";
  const needle = query.q?.trim() ?? "";
  const within = query.within ?? 7;
  const origin =
    typeof query.lat === "number" &&
    Number.isFinite(query.lat) &&
    typeof query.lng === "number" &&
    Number.isFinite(query.lng) &&
    Math.abs(query.lat) <= 90 &&
    Math.abs(query.lng) <= 180
      ? { lat: query.lat, lng: query.lng }
      : null;
  // A radius is only meaningful with an origin, and only when it is a real
  // positive number. Direct domain callers get the same safety as the route.
  const radius =
    origin && typeof query.radius === "number" && Number.isFinite(query.radius) && query.radius > 0
      ? query.radius
      : null;
  const tooFar =
    radius !== null && origin !== null
      ? (candidate: Candidate) =>
          candidate.lat === 0 ||
          candidate.lng === 0 ||
          !Number.isFinite(candidate.lat) ||
          !Number.isFinite(candidate.lng) ||
          Math.abs(candidate.lat) > 90 ||
          Math.abs(candidate.lng) > 180 ||
          distanceKm(origin, { lat: candidate.lat, lng: candidate.lng }) > radius
      : null;
  const bounds =
    typeof query.north === "number" &&
    typeof query.south === "number" &&
    typeof query.east === "number" &&
    typeof query.west === "number" &&
    query.north > query.south
      ? { north: query.north, south: query.south, east: query.east, west: query.west }
      : null;
  const outOfBounds = bounds
    ? (candidate: Candidate) => {
        if (candidate.lat === 0 && candidate.lng === 0) return true;
        if (candidate.lat < bounds.south || candidate.lat > bounds.north) return true;
        // Handle antimeridian crossing (unlikely for Uzbekistan but safe).
        if (bounds.west <= bounds.east)
          return candidate.lng < bounds.west || candidate.lng > bounds.east;
        return candidate.lng < bounds.west && candidate.lng > bounds.east;
      }
    : null;
  // Both ends must be real minute-of-day integers; one alone is no filter.
  const timeWindow =
    typeof query.from === "number" &&
    Number.isInteger(query.from) &&
    typeof query.to === "number" &&
    Number.isInteger(query.to) &&
    query.from >= 0 &&
    query.from <= 1439 &&
    query.to >= 0 &&
    query.to <= 1439
      ? { from: query.from, to: query.to }
      : null;
  const targetDate =
    typeof query.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(query.date) ? query.date : null;

  // Fetch independent collections concurrently, then apply cheap location
  // filters before loading service rows for the remaining barber candidates.
  const needsPlaces = Boolean(query.city || query.cityId || query.districtId || query.regionId);
  const [barbers, placeData] = await Promise.all([
    barberCandidates(),
    needsPlaces ? loadPlaces() : Promise.resolve(null),
  ]);
  const candidates = barbers;

  // Resolve the selected ids to names: the deployed barbers collection has no
  // cityId/districtId/regionId attributes, so name matching is the real filter.
  const locationNames = new Set<string>();
  const districtNames = new Set<string>();
  const regionNames = new Set<string>();
  if (query.city) locationNames.add(query.city);
  if (query.district) districtNames.add(query.district);

  if (placeData) {
    const byId = placeData.byId;
    const addRegion = (region: Place) => {
      locationNames.add(region.name);
      regionNames.add(region.name);
      // A barber is stored with the city/district name, so a region filter
      // must match its children too (regionNames is only consulted for that
      // filter).
      for (const city of placeData.cities) {
        if (city.parent !== region.id) continue;
        locationNames.add(city.name);
        regionNames.add(city.name);
      }
      for (const district of placeData.districts) {
        if (district.parent !== region.id) continue;
        locationNames.add(district.name);
        regionNames.add(district.name);
      }
      // Legacy compatibility: old "Toshkent" city maps to Toshkent shahri.
      if (/toshkent\s+shah/i.test(region.name)) locationNames.add("Toshkent");
      if (/toshkent\s+vil/i.test(region.name)) locationNames.add("Toshkent viloyati");
    };

    if (query.city) {
      const region = placeData.regions.find((place) => place.name === query.city);
      if (region) addRegion(region);
      else {
        const city =
          byId.get(query.city) ?? [...byId.values()].find((place) => place.name === query.city);
        if (city) {
          locationNames.add(city.name);
          const parent = city.parent ? byId.get(city.parent) : null;
          if (parent) addRegion(parent);
        }
      }
    }

    if (query.regionId) {
      const place = byId.get(query.regionId);
      const region = place ? (place.kind === "region" ? place : byId.get(place.parent)) : null;
      if (region) addRegion(region);
    }

    if (query.cityId) {
      const place = byId.get(query.cityId);
      if (place) {
        locationNames.add(place.name);
        for (const district of placeData.districts) {
          if (district.parent === place.id) locationNames.add(district.name);
        }
      }
    }

    if (query.districtId) {
      const place = byId.get(query.districtId);
      if (place) districtNames.add(place.name);
    }
  }

  const located = candidates.filter((candidate) =>
    matchesLocation(candidate, {
      city: query.city,
      cityId: query.cityId,
      district: query.district,
      districtId: query.districtId,
      regionId: query.regionId,
      locationNames,
      districtNames,
      regionNames,
    }),
  );

  const filteredByArea = located.filter((candidate) => {
    if (query.locality) {
      const loc = query.locality.trim().toLowerCase();
      if (loc) {
        const ok =
          candidate.district.toLowerCase() === loc ||
          candidate.city.toLowerCase() === loc ||
          candidate.address.toLowerCase().includes(loc) ||
          candidate.haystack.includes(loc);
        if (!ok) return false;
      }
    }
    if (query.verified && !candidate.verified) return false;
    if (tooFar?.(candidate)) return false;
    if (outOfBounds?.(candidate)) return false;
    return true;
  });
  const withServices = await attachIndependentServices(filteredByArea);
  const filtered = withServices.filter((candidate) => {
    if (needle) {
      const haystackMatch = matches(candidate.haystack, needle);
      const serviceMatch = candidate.services.some((name) => matches(name, needle));
      if (!haystackMatch && !serviceMatch) return false;
    }
    if (typeof query.minPrice === "number" && candidate.price < query.minPrice) return false;
    if (typeof query.maxPrice === "number" && candidate.price > query.maxPrice) return false;
    if (query.service && !serviceMatches(candidate, query.service)) return false;
    return true;
  });

  // Review counts and averages are one paged read for everybody, not one
  // query per result.
  const stats = await reviewStats(filtered.map((row) => row.reviewTarget));
  const rows: RankedRow[] = filtered.map((candidate) => {
    const summary = stats.get(candidate.reviewTarget);
    // The live average wins over the stored snapshot; no published review
    // means no rating, not a leftover number from an earlier era.
    candidate.rating =
      summary && summary.count > 0 ? Math.round((summary.total / summary.count) * 10) / 10 : 0;
    const hasDistance =
      origin !== null &&
      candidate.lat !== 0 &&
      candidate.lng !== 0 &&
      Number.isFinite(candidate.lat) &&
      Number.isFinite(candidate.lng) &&
      Math.abs(candidate.lat) <= 90 &&
      Math.abs(candidate.lng) <= 180;
    return {
      candidate,
      distance:
        origin && hasDistance ? distanceKm(origin, { lat: candidate.lat, lng: candidate.lng }) : 0,
      hasDistance,
    };
  });

  // The rating filter runs after the averages are known, otherwise every
  // candidate would still look unrated (0) and the filter would hide all.
  const ranked =
    typeof query.minRating === "number"
      ? rows.filter((row) => row.candidate.rating >= query.minRating!)
      : rows;

  const needsLive =
    query.openNow || sort === "soonest" || !!query.within || !!timeWindow || !!targetDate;

  // Pass 2: order by the cheap signals and shortlist before touching the
  // availability engine. "Soonest" has no static signal of its own, so it is
  // shortlisted by the same recommendation score used by the default feed.
  const preSort = sort === "soonest" ? "recommended" : sort;
  ranked.sort((a, b) => compareRows(a, b, preSort, stats, origin));

  let visible: RankedRow[];
  if (!needsLive) {
    visible = ranked
      .slice(offset, offset + limit)
      .map((row) => ({ ...row, next: null, open: true }));
  } else {
    const checked: RankedRow[] = [];
    const wanted = offset + limit;
    const budget = Math.min(ranked.length, Math.max(wanted + SHORTLIST_BUFFER, MAX_LIVE_CHECKS));
    let cursor = 0;

    // Expand the shortlist only while live filters leave us short of the
    // requested page size. Most searches stop after the first batch.
    while (cursor < budget && checked.length < wanted) {
      const batch = ranked.slice(cursor, Math.min(cursor + SHORTLIST_BUFFER, budget));
      const results = await Promise.all(
        batch.map(async (row) => {
          let next: NextSlot | null = null;
          let fits = true;
          if (targetDate) {
            const starts = (await freeStarts(row.candidate, targetDate)).sort((a, b) => a - b);
            next = starts.length > 0 ? { date: targetDate, start: starts[0] } : null;
            fits = timeWindow
              ? starts.some((start) => start >= timeWindow.from && start <= timeWindow.to)
              : starts.length > 0;
          } else {
            const window = timeWindow
              ? await windowSlots(row.candidate, within, timeWindow.from, timeWindow.to)
              : null;
            next = window ? window.next : await withNext(row.candidate, within);
            fits = window ? window.hasWindow : true;
          }
          const open = query.openNow ? await isOpenNow(row.candidate.anchor) : true;
          return { ...row, next, open, fits };
        }),
      );
      for (const row of results) {
        if (!row.fits) continue;
        if (query.openNow && !row.open) continue;
        if (query.within && !row.next) continue;
        checked.push(row);
      }
      cursor = Math.min(cursor + SHORTLIST_BUFFER, budget);
    }

    checked.sort((a, b) => compareRows(a, b, sort, stats, origin));
    visible = checked.slice(offset, offset + limit);
  }

  return visible.map((row) => ({
    id: row.candidate.id,
    name: row.candidate.name,
    subtitle: row.candidate.subtitle,
    photo: row.candidate.photo,
    cover: row.candidate.cover,
    rating: row.candidate.rating,
    reviews: stats.get(row.candidate.reviewTarget)?.count ?? 0,
    city: row.candidate.city,
    district: row.candidate.district,
    address: row.candidate.address,
    entrance: row.candidate.entrance,
    lat: row.candidate.lat,
    lng: row.candidate.lng,
    distance: row.distance,
    price: row.candidate.price,
    verified: row.candidate.verified,
    services: row.candidate.services.slice(0, 4),
    next: row.next ?? null,
    openNow: row.open ?? true,
    slug: row.candidate.slug,
  }));
}

function compareRows(
  a: RankedRow,
  b: RankedRow,
  sort: SortKey,
  stats: Map<string, ReviewStats>,
  origin: { lat: number; lng: number } | null,
): number {
  switch (sort) {
    case "nearest":
      if (a.hasDistance !== b.hasDistance) return a.hasDistance ? -1 : 1;
      return a.distance - b.distance;
    case "rating":
      return b.candidate.rating - a.candidate.rating;
    case "price":
      return a.candidate.price - b.candidate.price;
    case "reviews":
      return (
        (stats.get(b.candidate.reviewTarget)?.count ?? 0) -
        (stats.get(a.candidate.reviewTarget)?.count ?? 0)
      );
    case "soonest":
      return compareNext(a.next ?? null, b.next ?? null);
    case "recommended":
    default:
      return recommend(a, b, stats, origin);
  }
}

function compareNext(a: NextSlot | null, b: NextSlot | null): number {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  return a.start - b.start;
}

/**
 * Recommended order: real signal only — rating, how many people reviewed,
 * whether they can see you soon, and distance when we know where you are.
 * `next` is absent during the cheap pre-sort, so its bonus is simply skipped
 * until the shortlisted rows have been checked. Nothing here is paid for.
 */
function recommend(
  a: RankedRow,
  b: RankedRow,
  stats: Map<string, ReviewStats>,
  origin: { lat: number; lng: number } | null,
): number {
  const score = (row: RankedRow): number => {
    const rating = row.candidate.rating;
    const count = stats.get(row.candidate.reviewTarget)?.count ?? 0;
    let total = rating * 20 + Math.min(count, 50) * 1.5;

    if (row.candidate.verified) total += 8;
    if (row.next) {
      const days = daysAway(row.next.date);
      total += Math.max(0, 24 - days * 3);
    }
    if (origin && row.hasDistance) total += Math.max(0, 20 - row.distance * 2);
    return total;
  };

  return score(b) - score(a);
}

function daysAway(date: string): number {
  const today = shopClock().date;
  const a = Date.parse(`${today}T00:00:00Z`);
  const b = Date.parse(`${date}T00:00:00Z`);
  return Number.isNaN(a) || Number.isNaN(b) ? 0 : Math.round((b - a) / 86_400_000);
}

function serviceMatches(candidate: Candidate, service: string): boolean {
  if (!service) return true;
  const needle = fold(service);
  return candidate.services.some((name) => fold(name).includes(needle));
}

type ReviewStats = { count: number; total: number };

/**
 * Aggregate review rows into per-workspace count and star total.
 *
 * Both owner columns are accepted because old rows only carry `barber` while
 * v2 rows write `barber_id`; the state is filtered here because older rows
 * only have `status` (or neither) and a query on one name would drop them.
 * Duplicate rows (read once per owner column) are counted once by `$id`.
 */
export function summarizeReviewStats(rows: Row[]): Map<string, ReviewStats> {
  const seen = new Set<string>();
  const stats = new Map<string, ReviewStats>();
  for (const row of rows) {
    if (seen.has(row.$id)) continue;
    seen.add(row.$id);
    // Same vocabulary and rating rule as the profile (review.ts): legacy
    // `open`/`approved` are published, and a missing rating is unknown, not 0.
    const state = normalizeReviewState(str(row.status) || str(row.state));
    if (state !== "published") continue;
    const rate = Math.min(5, Math.max(0, num(row.rating ?? row.rate)));
    if (rate <= 0) continue;
    const key = str(row.barber_id) || str(row.barber);
    if (!key) continue;
    const current = stats.get(key) ?? { count: 0, total: 0 };
    current.count += 1;
    current.total += rate;
    stats.set(key, current);
  }
  return stats;
}

async function reviewStats(ids: string[]): Promise<Map<string, ReviewStats>> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Map();

  // Page instead of a 500-row cap: a busy professional must not lose reviews
  // (and therefore ranking signal) just because the first page filled up.
  const pages = await Promise.all(
    ["barber", "barber_id"].map((field) =>
      pagedByField(
        TABLES.reviews,
        field,
        unique,
        [Query.select(["$id", "barber", "barber_id", "status", "state", "rating", "rate"])],
        200,
        4000,
      ),
    ),
  );

  return summarizeReviewStats(pages.flat());
}

/** The homepage's "nearby" row, given the visitor's coordinates. */
export async function nearby(
  origin: { lat: number; lng: number },
  limit = 8,
): Promise<SearchResult[]> {
  return search({ sort: "nearest", lat: origin.lat, lng: origin.lng, limit });
}

/** The most-reviewed professionals, for the homepage. */
export async function popular(limit = 8): Promise<SearchResult[]> {
  return search({ sort: "reviews", limit });
}
