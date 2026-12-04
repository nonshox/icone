import "server-only";

import type { NextRequest } from "next/server";
import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";
import { toService } from "@/lib/domain/catalog";
import { list } from "@/lib/domain/crud";
import { getBarbers, isBookable } from "@/lib/domain/professional";
import { apiError, apiOk, tooManyRequests } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

/** GET /api/services ? the active menu. */
export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
  const limited = await rateLimit(`services:${ip}`, 60, 60000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  try {
    const rows = await list(TABLES.services, [
      Query.equal("active", true),
      Query.orderAsc("sort"),
      Query.limit(200),
    ]);
    const services = rows
      .map(toService)
      .filter((service) => !service.business && Boolean(service.barber));
    const barbers = await getBarbers([
      ...new Set(services.map((service) => service.barber)),
    ]);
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
