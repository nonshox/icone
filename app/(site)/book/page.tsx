import { Suspense } from "react";

import { BookExperience } from "@/components/booking/book-experience";
import { T } from "@/components/i18n/t";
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
 *
 * No page title: the sticky header already names the surface, and the search
 * bar in BookExperience is the real starting point. Removing the heading keeps
 * results above the fold on a 390px screen.
 */
export default function BookPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main
        id="main"
        className="mx-auto w-full max-w-[1600px] flex-1 px-3 pt-3 pb-28 sm:px-6 sm:pt-4 lg:pb-10"
      >
        <h1 className="sr-only"><T k="booking.title" /></h1>
        <Suspense
          fallback={
            <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]" aria-hidden>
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
