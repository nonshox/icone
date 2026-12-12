import { type NextRequest } from "next/server";

import { SORT_KEYS, search, type SearchQuery, type SortKey } from "@/lib/domain/discovery";
import { apiError, apiOk, tooManyRequests } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rate-limit";

/** Read one optional numeric param; missing, blank and invalid values are ignored. */
function numberParam(params: URLSearchParams, key: string): number | undefined {
  const raw = params.get(key);
  if (raw === null || raw.trim() === "") return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
}

/** GET /api/search — solo-barber discovery. */
export async function GET(request: NextRequest) {
  const ip = clientIp(request);
  const limited = await rateLimit(`search:${ip}`, 60, 60000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  const params = request.nextUrl.searchParams;
  const sort = params.get("sort") ?? "";
  const lat = numberParam(params, "lat");
  const lng = numberParam(params, "lng");

  const query: SearchQuery = {
    q: params.get("q") ?? undefined,
    city: params.get("city") ?? undefined,
    district: params.get("district") ?? undefined,
    locality: params.get("locality") ?? undefined,
    cityId: params.get("cityId") ?? undefined,
    districtId: params.get("districtId") ?? undefined,
    regionId: params.get("regionId") ?? undefined,
    service: params.get("service") ?? undefined,
    verified: params.get("verified") === "1",
    openNow: params.get("open") === "1",
    sort: SORT_KEYS.includes(sort as SortKey) ? (sort as SortKey) : undefined,
    limit: Number(params.get("limit")) || undefined,
    offset: numberParam(params, "offset"),
    date: params.get("date") ?? undefined,
  };

  if (lat !== undefined && lng !== undefined && lat !== 0 && lng !== 0) {
    query.lat = lat;
    query.lng = lng;
    // Without a usable origin a radius cannot filter, so it is ignored.
    const radius = numberParam(params, "radius");
    if (radius !== undefined && radius > 0) query.radius = radius;
  }

  const north = numberParam(params, "north");
  const south = numberParam(params, "south");
  const east = numberParam(params, "east");
  const west = numberParam(params, "west");
  if (
    north !== undefined &&
    south !== undefined &&
    east !== undefined &&
    west !== undefined &&
    north >= -90 &&
    north <= 90 &&
    south >= -90 &&
    south <= 90 &&
    east >= -180 &&
    east <= 180 &&
    west >= -180 &&
    west <= 180 &&
    north > south
  ) {
    query.north = north;
    query.south = south;
    query.east = east;
    query.west = west;
  }

  const from = numberParam(params, "from");
  const to = numberParam(params, "to");
  if (
    from !== undefined &&
    to !== undefined &&
    Number.isInteger(from) &&
    Number.isInteger(to) &&
    from >= 0 &&
    from <= 1439 &&
    to >= 0 &&
    to <= 1439
  ) {
    query.from = from;
    query.to = to;
  }

  const minPrice = numberParam(params, "minPrice");
  if (minPrice !== undefined && minPrice >= 0) query.minPrice = minPrice;

  const price = numberParam(params, "maxPrice");
  if (price !== undefined && price > 0) query.maxPrice = price;

  const minRating = numberParam(params, "minRating");
  if (minRating !== undefined && minRating > 0) query.minRating = minRating;

  try {
    return apiOk({ results: await search(query) });
  } catch (error) {
    console.error("[api] search failed", error);
    return apiError("Could not load results.", 502, "search_failed");
  }
}
