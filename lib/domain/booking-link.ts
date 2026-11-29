import "server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";

import { businessBySlug, isPublic, listBranches } from "./business";
import { first, get } from "./crud";
import { isBookable, toBarber } from "./professional";

/**
 * One short, shareable identifier for a bookable shop or chair. It is resolved
 * on the server only; nothing here trusts a client-supplied id as an
 * authorization decision — the booking flow validates the target again.
 */
export type BookingTarget = {
  business?: string;
  barber?: string;
  branch?: string;
  name: string;
};

/** Draft fields a `/b/<slug>` link may carry through to `/book`. */
const FORWARDED_DRAFT_PARAMS = [
  "services",
  "service",
  "date",
  "start",
  "note",
] as const;

/**
 * Discovery context from the results page. It rides alongside the draft so a
 * short link opened from a filtered `/book` view returns to that same view
 * after the sheet closes. These are the exact params the home screen sends.
 */
const FORWARDED_SEARCH_PARAMS = [
  "q",
  "city",
  "district",
  "lat",
  "lng",
  "radius",
  "from",
  "to",
  "sort",
] as const;

/**
 * The only redirect grammar for `/b/<slug>`. Target scope is authoritative: a
 * shop always opens "any qualified employee" (with its real branch), a chair
 * always names its barber. Any draft fields on the short link are passed
 * through so a shared link can prefill services, date, time and note; the
 * discovery filters are preserved verbatim, never re-derived.
 */
export function bookingRedirectHref(
  target: BookingTarget,
  forwarded?: URLSearchParams,
): string {
  const params = new URLSearchParams();
  if (target.business) {
    params.set("business", target.business);
    if (target.branch) params.set("branch", target.branch);
    params.set("any", "1");
  } else if (target.barber) {
    params.set("barber", target.barber);
  }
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

async function primaryBranch(businessId: string): Promise<string | undefined> {
  const branches = await listBranches(businessId).catch(() => []);
  const branch =
    branches.find((row) => row.primary && row.active) ??
    branches.find((row) => row.active);
  return branch?.id || undefined;
}

/**
 * Resolve a `/b/<slug>` segment. Shops take precedence, then professional
 * slugs; a legacy row without a slug can still be reached by its document id.
 * Draft, suspended or switched-off profiles never produce a booking target.
 */
export async function resolveBookingTarget(
  slug: string,
): Promise<BookingTarget | null> {
  const key = slug.trim();
  if (!key || key.length > 64) return null;

  const business = await businessBySlug(key).catch(() => null);
  if (business && isPublic(business)) {
    return {
      business: business.id,
      branch: await primaryBranch(business.id),
      name: business.name,
    };
  }

  const row =
    (await first(TABLES.barbers, [Query.equal("slug", key)]).catch(() => null)) ??
    (await get(TABLES.barbers, key).catch(() => null));
  if (!row) return null;

  const barber = toBarber(row);
  if (!isBookable(barber)) return null;

  return { barber: barber.id, name: barber.name };
}
