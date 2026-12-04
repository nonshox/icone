import { routeMetadata } from "@/lib/metadata";
import { BarberServices } from "@/components/barber/barber-services";
import { BarberShell } from "@/components/barber/barber-shell";
import { T } from "@/components/i18n/t";

export const metadata = routeMetadata({
  path: "/barber/services",
  titleKey: "nav.services",
  descriptionKey: "meta.private.description",
  private: true,
});

export default function BarberServicesPage() {
  return (
    <BarberShell
      title={<T k="nav.services" />}
      breadcrumbs={[
        { label: <T k="nav.workspace" />, href: "/barber" },
        { label: <T k="nav.services" /> },
      ]}
    >
      <BarberServices />
    </BarberShell>
  );
}
