import "server-only";

import type { NextRequest } from "next/server";
import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";
import { listBarberServices, toService } from "@/lib/domain/catalog";
import { list } from "@/lib/domain/crud";
import { getBarber, getBarbers, isBookable } from "@/lib/domain/professional";
import { apiError, apiOk, tooManyRequests } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rate-limit";

/** GET /api/services ? the active menu, or one barber's menu with ?barber=. */
export async function GET(request: NextRequest) {
  const ip = clientIp(request);
  const limited = await rateLimit(`services:${ip}`, 60, 60000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  try {
    const requested = request.nextUrl.searchParams.get("barber") ?? "";
    if (requested) {
      const barber = await getBarber(requested);
      if (!barber || !isBookable(barber)) return apiOk({ services: [] });
      const own = await listBarberServices(barber.id);
      return apiOk({ services: own.filter((service) => service.active) });
    }

    const rows = await list(TABLES.services, [
      Query.equal("active", true),
      Query.orderAsc("sort"),
      Query.limit(200),
    ]);
    const services = rows.map(toService).filter((service) => Boolean(service.barber));
    if (services.length === 0) return apiOk({ services: [] });
    const barbers = await getBarbers([...new Set(services.map((service) => service.barber))]);
    return apiOk({
      services: services.filter((service) => {
        const barber = barbers.get(service.barber);
        return barber && isBookable(barber);
      }),
    });
  } catch (error) {
    console.error("[api] services failed", error);
    return apiError("Could not load services.", 502, "services_failed");
  }
}
