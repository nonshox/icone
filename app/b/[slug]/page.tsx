import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";

import {
  bookingRedirectHref,
  resolveBookingTarget,
} from "@/lib/domain/booking-link";
import { routeMetadata } from "@/lib/metadata";

export const metadata = routeMetadata({
  path: "/b",
  titleKey: "nav.book",
  descriptionKey: "booking.subtitle",
  private: true,
});

type SearchParams = Record<string, string | string[] | undefined>;

function decodeSlug(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function forwardedDraft(query: SearchParams): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === "string") params.append(key, value);
    else if (Array.isArray(value)) value.forEach((item) => params.append(key, item));
  }
  return params;
}

/**
 * The short link only resolves and redirects. `params`/`searchParams` are URL
 * data, so they are read inside Suspense instead of tying the App Shell to one
 * slug; the target is always revalidated by the booking flow itself. The target
 * params seeded here are what make `/book` open its booking sheet prefilled —
 * no second grammar or client-only flag is involved.
 */
async function ResolveBookingLink({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const target = await resolveBookingTarget(decodeSlug(slug)).catch(() => null);
  if (!target) notFound();

  redirect(bookingRedirectHref(target, forwardedDraft(query)));
  // `redirect` throws, but keep an explicit ReactNode for the JSX contract.
  return null;
}

/** Canonical short booking link: a shop opens "any" flow, a chair opens its own. */
export default function BookingLinkPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParams>;
}) {
  return (
    <Suspense fallback={null}>
      <ResolveBookingLink params={params} searchParams={searchParams} />
    </Suspense>
  );
}
