import "server-only";

import type { NextRequest } from "next/server";

import { firstOpening } from "@/lib/domain/availability";
import { listBarbers } from "@/lib/domain/professional";
import { apiError, apiOk, tooManyRequests } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rate-limit";

/**
 * GET /api/availability/next?services=s1,s2&from=YYYY-MM-DD&days=7&barber=b1
 *
 * One server-side scan for the next real opening. The booking form used to fan
 * out one availability request per barber per day from the browser.
 */
export async function GET(request: NextRequest) {
  const limited = await rateLimit(`availability-next:${clientIp(request)}`, 60, 60_000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const params = request.nextUrl.searchParams;
  const services = (params.get("services") ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
    .slice(0, 10);
  if (services.length === 0) return apiError("Pick a service.", 400, "no_service");

  const barber = (params.get("barber") ?? "").trim();
  const from = params.get("from") ?? "";
  const days = Math.min(14, Math.max(1, Math.trunc(Number(params.get("days")) || 7)));

  try {
    const barbers = barber ? [barber] : (await listBarbers([], 100)).map((row) => row.id);
    const opening = await firstOpening({
      barbers,
      services,
      from,
      days,
      maxBarbers: barber ? 1 : 16,
    });
    return apiOk({ opening });
  } catch (error) {
    console.error("[api] next availability failed", error);
    return apiError("Could not check availability.", 502, "availability_failed");
  }
}
