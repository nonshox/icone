import "server-only";

import { type NextRequest } from "next/server";

import { requireUser } from "@/lib/api/guard";
import { can } from "@/lib/domain/access";
import { getBarber } from "@/lib/domain/professional";
import { waitsForBarber } from "@/lib/domain/waitlist";
import { apiError, apiOk } from "@/lib/http";

/** GET /api/barber/waits — open requests for one solo barber. */
export async function GET(request: NextRequest) {
  const guarded = await requireUser();
  if (!guarded.ok) return guarded.response;

  const barber = request.nextUrl.searchParams.get("barber") ||
    guarded.actor.barber?.id ||
    "";
  if (!barber || !can(guarded.actor, "customer.read", { barber })) {
    return apiError("You cannot see these requests.", 403, "forbidden");
  }

  try {
    const profile = await getBarber(barber);
    if (!profile || profile.business) {
      return apiError("Professional not found.", 404, "no_barber");
    }
    return apiOk({
      waits: await waitsForBarber(barber),
      barbers: [{ id: profile.id, name: profile.name }],
    });
  } catch (error) {
    console.error("[barber] waitlist read failed", error);
    return apiError("Could not load wait requests.", 502, "waits_failed");
  }
}
