import { Suspense } from "react";

import { routeMetadata } from "@/lib/metadata";
import { BookingsView } from "@/components/bookings/bookings-view";
import { requireUser } from "@/lib/auth/session";
import { PageMain } from "@/components/layout/page-main";

export const metadata = routeMetadata({
  path: "/bookings",
  titleKey: "visits.title",
  descriptionKey: "visits.subtitle",
  private: true,
});

async function VisitsGate() {
  await requireUser("/bookings");
  return <BookingsView />;
}

function VisitsSkeleton() {
  return (
    <div className="h-40 animate-pulse rounded-2xl border border-border bg-muted/40" aria-hidden />
  );
}

export default function BookingsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageMain width="narrow">
        <Suspense fallback={<VisitsSkeleton />}>
          <VisitsGate />
        </Suspense>
      </PageMain>
    </div>
  );
}
