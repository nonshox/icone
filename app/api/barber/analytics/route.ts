import "server-only";

import type { NextRequest } from "next/server";

import { requireWorkspace } from "@/app/api/barber/_auth";
import { computeStats, lastDays } from "@/lib/domain/stats";
import { apiError, apiOk, tooManyRequests } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

/**
 * GET /api/barber/analytics?range=7|30|90
 *
 * Real aggregates for the active workspace only: visits, revenue, ticket,
 * retention, status mix, daily load, service mix and hourly load. No invented
 * trends or estimates.
 */
export async function GET(request: NextRequest) {
  const guarded = await requireWorkspace("analytics.read");
  if (!guarded.ok) return guarded.response;

  const limit = await rateLimit(`barber:analytics:${guarded.actor.userId}`, 60, 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  const raw = Number(request.nextUrl.searchParams.get("range") ?? 30);
  const days = raw === 7 || raw === 90 ? raw : 30;

  try {
    const stats = await computeStats({
      range: lastDays(days),
      barber: guarded.workspace.barber,
    });
    return apiOk({ stats, range: days });
  } catch (error) {
    console.error("[barber] analytics failed", error);
    return apiError("Could not load analytics.", 502, "analytics_failed");
  }
}
