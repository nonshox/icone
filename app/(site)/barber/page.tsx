import { Suspense } from "react";

import { routeMetadata } from "@/lib/metadata";
import { BarberDashboard } from "@/components/barber/barber-dashboard";
import { BarberShell } from "@/components/barber/barber-shell";
import { WorkplaceActions } from "@/components/barber/workplace-actions";
import { T } from "@/components/i18n/t";

export const metadata = routeMetadata({
  path: "/barber",
  titleKey: "nav.workspace",
  descriptionKey: "meta.private.description",
  private: true,
});

/** The professional home focuses on bookings and the next required action. */
export default function BarberPage() {
  return (
    <BarberShell
      title={<T k="nav.workspace" />}
      breadcrumbs={[
        { label: <T k="nav.home" />, href: "/" },
        { label: <T k="nav.workspace" /> },
      ]}
    >
      <div className="space-y-5">
        <div className="flex justify-end">
          <Suspense fallback={null}>
            <WorkplaceActions />
          </Suspense>
        </div>
        <BarberDashboard />
      </div>
    </BarberShell>
  );
}
