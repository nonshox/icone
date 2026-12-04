import { Suspense } from "react";

import { routeMetadata } from "@/lib/metadata";
import { T } from "@/components/i18n/t";
import { BookingDetail } from "@/components/bookings/booking-detail";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";
import { PageMain } from "@/components/layout/page-main";

export const metadata = routeMetadata({
  path: "/bookings",
  titleKey: "visits.details",
  descriptionKey: "meta.private.description",
  private: true,
});

async function DetailGate({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/bookings/${id}`);
  return <BookingDetail id={id} />;
}

function BookingSkeleton() {
  return (
    <div className="space-y-3" aria-hidden>
      <Skeleton className="h-10 w-1/2" />
      <Skeleton className="h-52 w-full" />
      <Skeleton className="h-36 w-full" />
    </div>
  );
}

export default function BookingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <PageMain
        width="narrow"
        breadcrumbs={[
          { label: <T k="visits.title" />, href: "/bookings" },
          { label: <T k="visits.details" /> },
        ]}
      >
        <h1 className="page-title"><T k="visits.details" /></h1>

        <div className="mt-6">
          <Suspense fallback={<BookingSkeleton />}>
            <DetailGate params={params} />
          </Suspense>
        </div>
      </PageMain>
    </div>
  );
}
