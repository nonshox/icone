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

async function DetailGate({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { id } = await params;
  const { token } = await searchParams;
  // A guest manage link carries its own signed token instead of a session.
  if (!token) await requireUser(`/bookings/${id}`);
  return <BookingDetail id={id} token={token} />;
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
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <PageMain width="narrow">
        <h1 className="page-title">
          <T k="visits.details" />
        </h1>

        <div className="mt-6">
          <Suspense fallback={<BookingSkeleton />}>
            <DetailGate params={params} searchParams={searchParams} />
          </Suspense>
        </div>
      </PageMain>
    </div>
  );
}
