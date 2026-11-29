import { Suspense } from "react";

import { routeMetadata } from "@/lib/metadata";
import { BarberDashboard } from "@/components/barber/barber-dashboard";
import { BarberShell } from "@/components/barber/barber-shell";
import { WorkplaceActions } from "@/components/barber/workplace-actions";
import { WorkplaceStats } from "@/components/barber/workplace-stats";
import { T } from "@/components/i18n/t";
import { WaitlistManager } from "@/components/team/waitlist-manager";

export const metadata = routeMetadata({
  path: "/barber",
  titleKey: "nav.workspace",
  descriptionKey: "meta.private.description",
  private: true,
});

/** The one professional home: today's work, the month's numbers, the waitlist. */
export default function BarberPage() {
  return (
    <BarberShell title={<T k="nav.workspace" />}>
      <div className="space-y-5">
        <div className="flex justify-end">
          <Suspense fallback={null}>
            <WorkplaceActions />
          </Suspense>
        </div>
        <BarberDashboard />
        <WorkplaceStats />
        <WaitlistManager />
      </div>
    </BarberShell>
  );
}
