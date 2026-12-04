import "server-only";

import type { NextRequest } from "next/server";

import { listBarbers } from "@/lib/domain/professional";
import { apiError, apiOk, tooManyRequests } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

/** GET /api/barbers ? the active chair list. */
export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
  const limited = await rateLimit(`barbers:${ip}`, 60, 60000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  try {
    return apiOk({ barbers: await listBarbers() });
  } catch (error) {
    console.error("[api] barbers failed", error);
    return apiError("Could not load barbers.", 502, "barbers_failed");
  }
}
