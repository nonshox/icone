import { type NextRequest } from "next/server";

import {
  loadCategories,
  loadPlaces,
  loadPlacesByParent,
  loadRegions,
} from "@/lib/domain/directory";
import { apiError, apiOk, tooManyRequests } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const ip = clientIp(request);
  const limited = await rateLimit(`places:${ip}`, 120, 60000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  try {
    const params = request.nextUrl.searchParams;
    const parent = params.get("parent") ?? "";
    const kind = params.get("kind") ?? "";
    if (kind === "region") {
      const regions = await loadRegions();
      return apiOk({ places: regions });
    }
    if (parent) {
      const places = await loadPlacesByParent(parent);
      return apiOk({ places });
    }
    // default: return all grouped (small dataset)
    const all = await loadPlaces();
    const categories = await loadCategories().catch(() => []);
    return apiOk({
      regions: all.regions,
      cities: all.cities,
      districts: all.districts,
      categories,
    });
  } catch (error) {
    console.error("[api] places failed", error);
    return apiError("Could not load places.", 502, "places_failed");
  }
}
