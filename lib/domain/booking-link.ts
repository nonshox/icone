import "server-only";

import { AppwriteException, Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";

import { first, get } from "./crud";
import { isBookable, toBarber } from "./professional";

/**
 * A short, shareable identifier for one solo barber. It is resolved on the
 * server only; the booking flow validates availability again before writing.
 */
export type BookingTarget = {
  barber: string;
  name: string;
};

/** Draft fields a `/b/<slug>` link may carry through to `/book`. */
const FORWARDED_DRAFT_PARAMS = ["services", "service", "date", "start", "note"] as const;

/**
 * Discovery context exposed by `/book`. It rides alongside the draft so a
 * short link opened from a filtered view returns to that same view.
 */
const FORWARDED_SEARCH_PARAMS = ["q", "city", "district", "from", "to", "sort"] as const;

/**
 * The only redirect grammar for `/b/<slug>`. Any draft fields on the short
 * link are passed through so a shared link can prefill services, date, time
 * and note; discovery filters are preserved verbatim.
 */
export function bookingRedirectHref(target: BookingTarget, forwarded?: URLSearchParams): string {
  const params = new URLSearchParams({ barber: target.barber });
  if (forwarded) {
    for (const key of FORWARDED_SEARCH_PARAMS) {
      for (const value of forwarded.getAll(key)) params.append(key, value);
    }
    for (const key of FORWARDED_DRAFT_PARAMS) {
      for (const value of forwarded.getAll(key)) params.append(key, value);
    }
  }
  const query = params.toString();
  return query ? `/book?${query}` : "/book";
}

/**
 * Resolve a `/b/<slug>` segment. A legacy row without a slug can still be
 * reached by its document id. Inactive, suspended and shop-linked profiles
 * never produce a solo booking target.
 */
export async function resolveBookingTarget(slug: string): Promise<BookingTarget | null> {
  const key = slug.trim();
  if (!key || key.length > 64) return null;

  let row = await first(TABLES.barbers, [Query.equal("slug", key)]);
  if (!row) {
    try {
      row = await get(TABLES.barbers, key);
    } catch (error) {
      // An invalid document id can throw 400; treat it as "not found" but keep real failures visible.
      if (!(error instanceof AppwriteException) || (error.code !== 400 && error.code !== 404)) {
        throw error;
      }
    }
  }
  if (!row) return null;

  const barber = toBarber(row);
  if (!isBookable(barber)) return null;

  return { barber: barber.id, name: barber.name };
}
