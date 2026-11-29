import { routeMetadata } from "@/lib/metadata";
import { BarberShell } from "@/components/barber/barber-shell";
import { ProfessionalBookings } from "@/components/barber/professional-bookings";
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
    <BarberShell title={<T k="nav.bookings" />}>
      <ProfessionalBookings />
    </BarberShell>
  );
}
