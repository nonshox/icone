import { type NextRequest } from "next/server";

import { loadPlaces, nearestPlace, resolvePlaceChain } from "@/lib/domain/directory";
import type { Place } from "@/lib/domain/types";
import { apiError, apiOk, tooManyRequests } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { publicConfig } from "@/lib/public-config";

/**
 * GET /api/geocode — best-effort reverse geocoding for Uzbekistan.
 *
 * Nominatim supplies the raw address; place names are folded onto the labels
 * in /api/places so the result can be passed straight to /api/search. A
 * bounded nearest-place fallback covers outages and empty responses. No key
 * is needed and nothing identifying the caller is logged.
 */

type Resolved = {
  region: string;
  regionId: string;
  city: string;
  cityId: string;
  district: string;
  districtId: string;
  label: string;
};
type Address = Record<string, unknown>;
type ReverseResult = { address: Address | null; displayName: string };

const CITY_KEYS = ["city", "town", "village"] as const;
const DISTRICT_KEYS = ["neighbourhouse", "suburb", "state_district"] as const;
const STATE_KEYS = ["state", "state_district"] as const;

const CACHE_MS = 60_000;
const CACHE_LIMIT = 500;
const TIMEOUT_MS = 5_000;
/** Past this distance the nearest seeded place would be a fake city. */
const MAX_FALLBACK_KM = 250;
const UNKNOWN_LABEL = "Location not found";

const cache = new Map<string, { at: number; value: Resolved }>();
const inFlight = new Map<string, Promise<Resolved>>();

let placesCache: { at: number; value: Place[] } | null = null;

/** Nominatim requires an identifying User-Agent; public config is not secret. */
function userAgent(): string {
  return `icone/1.0 (+${publicConfig.appUrl}; Telegram @${publicConfig.telegramBotUsername})`;
}

function coordinate(params: URLSearchParams, key: string): number | null {
  const raw = params.get(key);
  if (raw === null || raw.trim() === "") return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function cacheKey(lat: number, lng: number): string {
  return `${lat.toFixed(3)},${lng.toFixed(3)}`;
}

/** 60-second cache with in-flight dedupe so nearby taps share one call. */
function cached(key: string, load: () => Promise<Resolved>): Promise<Resolved> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return Promise.resolve(hit.value);
  if (hit) cache.delete(key);

  const running = inFlight.get(key);
  if (running) return running;

  const task = load()
    .then((value) => {
      if (cache.size >= CACHE_LIMIT) {
        const staleBefore = Date.now() - CACHE_MS;
        for (const [oldKey, entry] of cache) {
          if (entry.at <= staleBefore || cache.size >= CACHE_LIMIT) cache.delete(oldKey);
          if (cache.size < CACHE_LIMIT) break;
        }
      }
      cache.set(key, { at: Date.now(), value });
      return value;
    })
    .finally(() => {
      inFlight.delete(key);
    });

  inFlight.set(key, task);
  return task;
}

/** Places are read through the domain layer and reused briefly. */
async function dataset(): Promise<Place[]> {
  if (placesCache && Date.now() - placesCache.at < CACHE_MS) return placesCache.value;
  try {
    const loaded = await loadPlaces();
    const value = [...loaded.regions, ...loaded.cities, ...loaded.districts];
    placesCache = { at: Date.now(), value };
    return value;
  } catch {
    return placesCache?.value ?? [];
  }
}

async function reverse(lat: number, lng: number): Promise<ReverseResult> {
  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("lat", lat.toFixed(6));
  url.searchParams.set("lon", lng.toFixed(6));
  url.searchParams.set("zoom", "16");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("accept-language", "uz,ru,en");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": userAgent(), Accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) return { address: null, displayName: "" };

    const body: unknown = await response.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return { address: null, displayName: "" };
    }
    const row = body as { display_name?: unknown; address?: unknown };
    const address =
      row.address && typeof row.address === "object" && !Array.isArray(row.address)
        ? (row.address as Address)
        : null;
    const displayName = typeof row.display_name === "string" ? row.display_name : "";
    return { address, displayName };
  } catch {
    return { address: null, displayName: "" };
  } finally {
    clearTimeout(timer);
  }
}

function text(address: Address, key: string): string {
  const value = address[key];
  return typeof value === "string" ? value.trim() : "";
}

function firstText(address: Address, keys: readonly string[]): string {
  for (const key of keys) {
    const value = text(address, key);
    if (value) return value;
  }
  return "";
}

function shortLabel(displayName: string): string {
  if (!displayName) return "";
  return displayName
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 3)
    .join(", ")
    .slice(0, 160);
}

/** Build the wire shape from one consistent chain of places. */
function fromChain(
  chain: { region: Place | null; city: Place | null; district: Place | null },
  fallbackLabel = "",
): Resolved {
  const parts = [chain.district?.name, chain.city?.name, chain.region?.name].filter(
    (part): part is string => Boolean(part),
  );
  return {
    region: chain.region?.name ?? "",
    regionId: chain.region?.id ?? "",
    city: chain.city?.name ?? "",
    cityId: chain.city?.id ?? "",
    district: chain.district?.name ?? "",
    districtId: chain.district?.id ?? "",
    label: [...new Set(parts)].join(", ") || fallbackLabel || UNKNOWN_LABEL,
  };
}

async function resolve(lat: number, lng: number): Promise<Resolved> {
  const list = await dataset();
  const found = await reverse(lat, lng);

  if (found.address) {
    const chain = resolvePlaceChain(
      {
        city: firstText(found.address, CITY_KEYS),
        district: firstText(found.address, DISTRICT_KEYS),
        state: firstText(found.address, STATE_KEYS),
      },
      list,
    );
    if (chain.region || chain.city || chain.district) return fromChain(chain);
  }

  // No usable address: nearest seeded place, bounded so a foreign point stays unknown.
  const near = nearestPlace({ lat, lng }, list, MAX_FALLBACK_KM);
  if (!near)
    return fromChain({ region: null, city: null, district: null }, shortLabel(found.displayName));

  const place = near.place;
  const parent = place.parent
    ? (list.find((candidate) => candidate.id === place.parent) ?? null)
    : null;
  if (place.kind === "district") {
    const city = parent?.kind === "city" ? parent : null;
    const region = city ? (list.find((candidate) => candidate.id === city.parent) ?? null) : parent;
    return fromChain({ region, city, district: place });
  }
  if (place.kind === "city") {
    return fromChain({
      region: parent?.kind === "region" ? parent : null,
      city: place,
      district: null,
    });
  }
  return fromChain({ region: place, city: null, district: null });
}

export async function GET(request: NextRequest) {
  const ip = clientIp(request) || "anon";
  const limited = await rateLimit(`geocode:${ip}`, 30, 60000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  const params = request.nextUrl.searchParams;
  const lat = coordinate(params, "lat");
  const lng = coordinate(params, "lng");

  if (lat === null || lng === null || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return apiError("Valid lat and lng are required.", 400, "invalid_coordinates");
  }

  try {
    const resolved = await cached(cacheKey(lat, lng), () => resolve(lat, lng));
    return apiOk({ ...resolved, lat, lng });
  } catch {
    return apiOk({ ...fromChain({ region: null, city: null, district: null }), lat, lng });
  }
}
