import "server-only";

import type { NextRequest } from "next/server";

import { publicBarber } from "@/lib/domain/dto";
import { resolvePublicProfile } from "@/lib/domain/public-profile";
import { apiError, apiOk, tooManyRequests } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rate-limit";

/**
 * GET /api/barbers/resolve?key=<slug-or-id>
 *
 * The directory list is capped, so a booking deep link must resolve its barber
 * directly. Returns the public barber shape only.
 */
export async function GET(request: NextRequest) {
  const limited = await rateLimit(`barber-resolve:${clientIp(request)}`, 120, 60_000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const key = (request.nextUrl.searchParams.get("key") ?? "").trim();
  if (!key || key.length > 64) {
    return apiError("Pick a barber.", 400, "invalid_key");
  }

  try {
    const profile = await resolvePublicProfile(key);
    if (!profile) return apiError("Barber not found.", 404, "not_found");
    return apiOk({ barber: publicBarber(profile.barber) });
  } catch (error) {
    console.error("[api] barber resolve failed", error);
    return apiError("Could not load the barber.", 502, "barber_failed");
  }
}
