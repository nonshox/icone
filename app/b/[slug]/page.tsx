import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";

import { bookingRedirectHref, resolveBookingTarget } from "@/lib/domain/booking-link";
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

function toURLSearchParams(query: SearchParams): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === "string") params.append(key, value);
    else if (Array.isArray(value)) {
      for (const item of value) params.append(key, item);
    }
  }
  return params;
}

/**
 * Canonical short booking link: resolves a barber slug/id and redirects to
 * `/book` with the draft/search params the booking flow understands.
 * `params`/`searchParams` are runtime data, so they are read inside Suspense.
 */
async function ResolveBookingLink({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParams>;
}): Promise<never> {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const target = await resolveBookingTarget(decodeSlug(slug));
  if (!target) notFound();

  redirect(bookingRedirectHref(target, toURLSearchParams(query)));
}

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
