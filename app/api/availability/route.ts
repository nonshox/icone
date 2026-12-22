import "server-only";

import type { NextRequest } from "next/server";

import { isBookableDate, getSlots } from "@/lib/domain/availability";
import { visitDuration } from "@/lib/domain/booking";
import { resolveOffers } from "@/lib/domain/catalog";
import { getBarber, isBookable } from "@/lib/domain/professional";
import { visitPrice } from "@/lib/domain/pricing";
import { apiError, apiOk, tooManyRequests } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import type { BarberRow } from "@/lib/domain/professional";
import type { OfferedService } from "@/lib/domain/types";

/**
 * GET /api/availability?barber=&date=&services=<id>&services=<id> — free starts.
 *
 * `service=<id>` is still accepted for one-item visits. Every service is
 * resolved against this employee so a multi-service visit gets one duration
 * (buffer included) and one price, computed on the server.
 *
 */

async function offersFor(barberId: string, services: string[]): Promise<OfferedService[] | null> {
  const offers = await resolveOffers(barberId, services);
  if (!offers) return null;
  if (offers.some((offer) => !offer.active || !offer.assigned)) return null;
  return offers;
}

function envelope(
  barber: BarberRow,
  offers: OfferedService[],
  slots: Awaited<ReturnType<typeof getSlots>>,
) {
  return {
    barber: barber.id,
    barberName: barber.name,
    slots,
    time: visitDuration(offers, barber.buffer),
    price: visitPrice(offers),
    services: offers.map((offer) => ({
      id: offer.id,
      name: offer.name,
      price: offer.ownPrice,
      time: offer.ownTime,
    })),
  };
}

export async function GET(request: NextRequest) {
  const ip = clientIp(request);
  const limited = await rateLimit(`availability-slots:${ip}`, 120, 60000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  const params = request.nextUrl.searchParams;
  const requested = params.get("barber") ?? "";
  const date = params.get("date") ?? "";
  const listed = params.getAll("services").flatMap((value) => value.split(","));
  const single = params.get("service");
  const services = [
    ...new Set([...listed, ...(single ? [single] : [])].map((id) => id.trim()).filter(Boolean)),
  ].slice(0, 10);

  if (!requested || requested === "any") {
    return apiError("Pick a barber first.", 400, "no_barber");
  }
  if (requested.length > 36) {
    return apiError("That barber is not taking bookings.", 404, "no_barber");
  }
  if (!isBookableDate(date)) {
    return apiError("Pick a valid date.", 400, "bad_date");
  }
  if (services.length === 0) {
    return apiError("Pick a service first.", 400, "no_service");
  }

  try {
    const chair = await getBarber(requested);
    if (!chair || !isBookable(chair)) {
      return apiError("That barber is not taking bookings.", 404, "no_barber");
    }
    const offers = await offersFor(requested, services);
    if (!offers) {
      return apiError("That service belongs to another chair.", 400, "wrong_chair");
    }
    const slots = await getSlots({
      barber: requested,
      date,
      time: visitDuration(offers, chair.buffer),
    });
    return apiOk(envelope(chair, offers, slots));
  } catch (error) {
    console.error("[api] availability failed", error);
    return apiError("Could not load times.", 502, "availability_failed");
  }
}
