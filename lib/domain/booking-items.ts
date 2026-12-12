import "server-only";

import type { BookingItemSnapshot, OfferedService } from "./types";

/**
 * A booked visit keeps its own copy of what was reserved.
 *
 * Prices, names and durations change in the catalogue; a historical booking
 * must still show what the client actually agreed to. The snapshot is stored
 * as JSON in `bookings.items`, alongside the primary `service` id.
 */

/** Serialize the resolved offers of one visit, in performance order. */
export function snapshotOffers(offers: OfferedService[]): BookingItemSnapshot[] {
  if (!Array.isArray(offers)) return [];
  return offers
    .map((offer) => ({
      service: offer.id,
      name: offer.name || offer.id,
      price: Number.isFinite(offer.ownPrice) ? Math.max(0, Math.round(offer.ownPrice)) : 0,
      time: Number.isFinite(offer.ownTime) ? Math.max(0, Math.round(offer.ownTime)) : 0,
    }))
    .filter((item) => Boolean(item.service));
}
