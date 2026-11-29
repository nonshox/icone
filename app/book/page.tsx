import { Suspense } from "react";

import { BookExperience } from "@/components/booking/book-experience";
import { T } from "@/components/i18n/t";
import { SiteHeader } from "@/components/layout/site-header";
import { routeMetadata } from "@/lib/metadata";

export const metadata = routeMetadata({
  path: "/book",
  titleKey: "booking.title",
  descriptionKey: "booking.subtitle",
});

/**
 * The one discovery-and-booking surface. Search params are read inside a
 * client boundary under Suspense, so the static shell can be prerendered while
 * the results, map and booking sheet hydrate from the URL. Browsing stays
 * public until confirm — /api/bookings owns the only authenticated write.
 */
export default function BookPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main
        id="main"
        className="mx-auto w-full max-w-[1600px] flex-1 px-4 pt-8 pb-28 sm:px-6 lg:pb-12"
      >
        <div className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight"><T k="booking.title" /></h1>
          <p className="mt-1 text-sm text-muted-foreground"><T k="booking.subtitle" /></p>
        </div>

        <Suspense
          fallback={
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]" aria-hidden>
              <div className="h-96 animate-pulse rounded-xl bg-muted" />
              <div className="hidden h-96 animate-pulse rounded-xl bg-muted lg:block" />
            </div>
          }
        >
          <BookExperience />
        </Suspense>
      </main>
    </div>
  );
}
