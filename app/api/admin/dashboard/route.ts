import "server-only";

import { overview } from "@/lib/domain/admin";
import { requireAdmin } from "@/lib/api/guard";
import { computeStats, lastDays } from "@/lib/domain/stats";
import { apiError, apiOk } from "@/lib/http";

/** GET /api/admin/dashboard — live platform figures. */
export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const [counts, stats] = await Promise.all([overview(), computeStats({ range: lastDays(30) })]);

    return apiOk({
      stats: {
        ...counts,
        bookingsInRange: stats.total,
        byStatus: stats.byStatus,
        byDay: stats.byDay,
        byService: stats.byService,
        cancellationRate: stats.cancelRate,
        retention: stats.retention,
      },
    });
  } catch (error) {
    console.error("[admin] dashboard failed", error);
    return apiError("Could not load the dashboard.", 502, "dashboard_failed");
  }
}
