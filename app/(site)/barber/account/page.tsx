import { BarberAccount } from "@/components/barber/barber-account";
import { BarberShell } from "@/components/barber/barber-shell";
import { T } from "@/components/i18n/t";
import { routeMetadata } from "@/lib/metadata";

export const metadata = routeMetadata({
  path: "/barber/account",
  titleKey: "nav.account",
  descriptionKey: "meta.private.description",
  private: true,
});

export default function BarberAccountPage() {
  return (
    <BarberShell title={<T k="nav.account" />} signInNext="/barber/account">
      <BarberAccount />
    </BarberShell>
  );
}
