import "server-only";

import { type NextRequest } from "next/server";

import { requireUser } from "@/lib/api/guard";
import { can } from "@/lib/domain/access";
import { apiError } from "@/lib/http";
import { exportBookings } from "@/lib/domain/admin";
import { lastDays, RANGES, type RangeKey } from "@/lib/domain/stats";

/** GET /api/barber/export?range=month — operational CSV for one barber. */
export async function GET(request: NextRequest) {
  const guarded = await requireUser();
  if (!guarded.ok) return guarded.response;

  const barber = guarded.actor.barber?.id ?? "";
  if (!barber || !can(guarded.actor, "export", { barber })) {
    return apiError("Only a solo barber can export their own data.", 403, "forbidden");
  }

  const key = request.nextUrl.searchParams.get("range") ?? "";
  const rangeKey: RangeKey = key in RANGES ? (key as RangeKey) : "month";

  try {
    const csv = await exportBookings(barber, lastDays(RANGES[rangeKey]));
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="icone-${barber}-${rangeKey}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[api] export failed", error);
    return apiError("Could not export the data.", 502, "export_failed");
  }
}
