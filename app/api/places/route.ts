import { NextResponse } from "next/server";

import { loadCategories } from "@/lib/domain/directory";
import { apiOk, tooManyRequests } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rate-limit";

const FALLBACK_CATEGORIES = [
  { id: "hair", name: "Hair", slug: "hair", active: true, order: 1 },
  { id: "beard", name: "Beard", slug: "beard", active: true, order: 2 },
  { id: "combo", name: "Combo", slug: "combo", active: true, order: 3 },
  { id: "kids", name: "Kids", slug: "kids", active: true, order: 4 },
  { id: "styling", name: "Styling", slug: "styling", active: true, order: 5 },
];

/** GET /api/places - public place + category lists for discovery filters. */
export async function GET(request: Request) {
  const ip = clientIp(request);
  const limited = await rateLimit(`places:${ip}`, 30, 60000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  try {
    const categories = await loadCategories().catch((error) => {
      console.error("[api] categories list failed", error);
      return [] as Array<{ id: string; name: string }>;
    });
    return apiOk({ places: [], categories: categories.length > 0 ? categories : FALLBACK_CATEGORIES });
  } catch (error) {
    console.error("[api] places failed", error);
    return NextResponse.json({ ok: true as const, places: [], categories: FALLBACK_CATEGORIES });
  }
}
