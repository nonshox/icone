import "server-only";

import type { NextRequest } from "next/server";

import { servicesFor } from "@/lib/domain/catalog";
import { publicPortfolio } from "@/lib/domain/portfolio";
import { getBarber, isBookable } from "@/lib/domain/professional";
import { reviewsWithAuthors } from "@/lib/domain/review";
import { getBarberHours } from "@/lib/domain/schedule";
import { apiError, apiOk, tooManyRequests } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

type Context = { params: Promise<{ id: string }> };

/**
 * GET /api/barbers/:id — profile, weekly hours, menu, gallery and public
 * reviews. The booking screen only needs the list, but the profile page uses
 * this one document bundle.
 */
export async function GET(request: NextRequest, context: Context) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
  const limited = await rateLimit(`barber:${ip}`, 120, 60000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  const { id } = await context.params;

  try {
    const barber = await getBarber(id);
    if (!barber || !isBookable(barber)) {
      return apiError("Barber not found.", 404, "not_found");
    }

    const [hours, reviews, services, portfolio] = await Promise.all([
      getBarberHours(id),
      reviewsWithAuthors(id),
      servicesFor(id),
      publicPortfolio(id),
    ]);

    return apiOk({
      barber,
      hours,
      reviews: reviews.map((review) => ({
        ...review,
        userName: review.userName || "Member",
      })),
      services,
      portfolio,
    });
  } catch (error) {
    console.error("[api] barber detail failed", error);
    return apiError("Could not load the barber.", 502, "barber_failed");
  }
}
