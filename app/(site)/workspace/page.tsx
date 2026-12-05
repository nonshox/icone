import { routeMetadata } from "@/lib/metadata";
import { BarberDashboard } from "@/components/barber/barber-dashboard";
import { BarberShell } from "@/components/barber/barber-shell";

export const metadata = routeMetadata({
  path: "/workspace",
  titleKey: "nav.today",
  descriptionKey: "meta.private.description",
  private: true,
});

/** The professional home focuses on bookings and the next required action. */
export default function WorkspacePage() {
  return (
    <BarberShell signInNext="/workspace">
      <BarberDashboard />
    </BarberShell>
  );
}
