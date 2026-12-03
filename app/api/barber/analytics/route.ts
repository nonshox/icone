import "server-only";

import { type NextRequest } from "next/server";

import { requireUser } from "@/lib/api/guard";
import { can } from "@/lib/domain/access";
import {
  RANGES,
  computeStats,
  lastDays,
  popularServices,
  type RangeKey,
} from "@/lib/domain/stats";
import { apiError, apiOk } from "@/lib/http";

/** GET /api/barber/analytics — operational counts for one barber. */
export async function GET(request: NextRequest) {
  const guarded = await requireUser();
  if (!guarded.ok) return guarded.response;

  const params = request.nextUrl.searchParams;
  const barber = params.get("barber") || guarded.actor.barber?.id || "";
  if (!barber) {
    return apiError("No barber profile is available to analyse.", 400, "no_scope");
  }
  if (!can(guarded.actor, "analytics.read", { barber })) {
    return apiError("You cannot see this calendar.", 403, "forbidden");
  }

  const rangeKey = params.get("range") ?? "";
  const key: RangeKey = rangeKey in RANGES ? (rangeKey as RangeKey) : "month";
  const filter = {
    range: lastDays(RANGES[key]),
    barber,
    service: params.get("service") || undefined,
  };

  try {
    const [stats, popular] = await Promise.all([
      computeStats(filter),
      popularServices(filter, 8),
    ]);
    return apiOk({ range: filter.range, stats, popular });
  } catch (error) {
    console.error("[api] analytics failed", error);
    return apiError("Could not load analytics.", 502, "analytics_failed");
  }
}
