import { Suspense } from "react";

import { BookExperience } from "@/components/booking/book-experience";
import { PageMain } from "@/components/layout/page-main";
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
 * results and the booking sheet hydrate from the URL. Browsing stays
 * public until confirm — /api/bookings owns the only authenticated write.
 *
 * No page title: the sticky header already names the surface, and the search
 * bar in BookExperience is the real starting point. Removing the heading keeps
 * results above the fold on a 390px screen.
 */
export default function BookPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageMain
        width="wide"
        className="pt-3 sm:pt-4"
        breadcrumbs={[
          { label: <T k="nav.home" />, href: "/" },
          { label: <T k="booking.title" /> },
        ]}
      >
        <h1 className="sr-only"><T k="booking.title" /></h1>
        <Suspense
          fallback={
            <div className="grid gap-3 sm:grid-cols-2" aria-hidden>
              <div className="h-64 animate-pulse rounded-xl bg-muted" />
              <div className="h-64 animate-pulse rounded-xl bg-muted" />
            </div>
          }
        >
          <BookExperience />
        </Suspense>
      </PageMain>
    </div>
  );
}
