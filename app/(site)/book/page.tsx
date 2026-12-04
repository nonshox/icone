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

export default function BookPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageMain width="wide" className="pt-3 sm:pt-4">
        <h1 className="sr-only"><T k="booking.title" /></h1>
        <Suspense
          fallback={
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="h-52 animate-pulse rounded-2xl bg-muted" />
              <div className="h-52 animate-pulse rounded-2xl bg-muted" />
            </div>
          }
        >
          <BookExperience />
        </Suspense>
      </PageMain>
    </div>
  );
}
