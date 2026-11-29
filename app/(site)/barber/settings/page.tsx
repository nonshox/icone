import { Suspense } from "react";

import { routeMetadata } from "@/lib/metadata";
import { BarberSettings } from "@/components/barber/barber-settings";
import { BarberShell, BarberSkeleton } from "@/components/barber/barber-shell";
import { T } from "@/components/i18n/t";
import { StaffView } from "@/components/staff/staff-view";

export const metadata = routeMetadata({
  path: "/barber/settings",
  titleKey: "nav.settings",
  descriptionKey: "work.settings.profileHint",
  private: true,
});

/** Profile, location and the chair's hours in one settings page. */
export default function BarberSettingsPage() {
  return (
    <BarberShell title={<T k="nav.settings" />}>
      <div className="space-y-6">
        <BarberSettings />
        <section id="schedule" className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">
            <T k="work.staff.hours" />
          </h2>
          <Suspense fallback={<BarberSkeleton />}>
            <StaffView />
          </Suspense>
        </section>
      </div>
    </BarberShell>
  );
}
