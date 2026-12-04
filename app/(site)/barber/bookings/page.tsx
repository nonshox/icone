import { Suspense } from "react";

import { routeMetadata } from "@/lib/metadata";
import { BarberShell } from "@/components/barber/barber-shell";
import { ProfessionalBookings } from "@/components/barber/professional-bookings";
import { WorkplaceActions } from "@/components/barber/workplace-actions";
import { T } from "@/components/i18n/t";

export const metadata = routeMetadata({
  path: "/barber/bookings",
  titleKey: "nav.bookings",
  descriptionKey: "meta.private.description",
  private: true,
});

/** All real appointments in one compact list, grouped by day. */
export default function BarberBookingsPage() {
  return (
    <BarberShell
      title={<T k="nav.bookings" />}
      breadcrumbs={[
        { label: <T k="nav.workspace" />, href: "/barber" },
        { label: <T k="nav.bookings" /> },
      ]}
    >
      <div className="space-y-5">
        <div className="flex justify-end">
          <Suspense fallback={null}>
            <WorkplaceActions />
          </Suspense>
        </div>
        <ProfessionalBookings />
      </div>
    </BarberShell>
  );
}
