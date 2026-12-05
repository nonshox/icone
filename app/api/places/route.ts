import "server-only";

import type { NextRequest } from "next/server";

import { loadCategories, loadPlacesByParent, loadRegions } from "@/lib/domain/directory";
import { apiOk, tooManyRequests } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

/** GET /api/places ? Uzbekistan location hierarchy + categories. */
export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
  const limited = await rateLimit(`places:${ip}`, 120, 60000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  try {
    const url = new URL(request.url);
    const parent = (url.searchParams.get("parent") ?? "").trim().slice(0, 64);
    const withCategories = url.searchParams.get("categories") !== "0";

    if (parent) {
      const places = await loadPlacesByParent(parent);
      return apiOk({ places });
    }

    const [regions, categories] = await Promise.all([
      loadRegions(),
      withCategories ? loadCategories() : Promise.resolve([]),
    ]);
    // Backward-compatible shape: cities/districts empty; clients load children by parent.
    return apiOk({ regions, cities: [], districts: [], categories });
  } catch (error) {
    console.error("[api] places failed", error);
    // Degrade gracefully when legacy place/category collections are missing.
    return apiOk({ regions: [], cities: [], districts: [], categories: [], places: [] });
  }
}
