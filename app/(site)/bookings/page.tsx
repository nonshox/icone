import { Suspense } from "react";

import { routeMetadata } from "@/lib/metadata";
import { T } from "@/components/i18n/t";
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
    <div className="space-y-3" aria-hidden>
      <div className="h-24 animate-pulse rounded-xl bg-muted" />
      <div className="h-24 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

export default function BookingsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageMain
        width="narrow"
        breadcrumbs={[
          { label: <T k="nav.home" />, href: "/" },
          { label: <T k="visits.title" /> },
        ]}
      >
        <h1 className="page-title"><T k="visits.title" /></h1>
        <p className="mt-1 text-sm text-muted-foreground"><T k="visits.subtitle" /></p>

        <div className="mt-6">
          <Suspense fallback={<VisitsSkeleton />}>
            <VisitsGate />
          </Suspense>
        </div>
      </PageMain>
    </div>
  );
}
