import { routeMetadata } from "@/lib/metadata";
import { BarberCustomers } from "@/components/barber/barber-customers";
import { BarberShell } from "@/components/barber/barber-shell";
import { T } from "@/components/i18n/t";

export const metadata = routeMetadata({
  path: "/barber/clients",
  titleKey: "work.customers.title",
  descriptionKey: "work.customers.hint",
  private: true,
});

/** The one CRM surface for a professional. */
export default function BarberClientsPage() {
  return (
    <BarberShell
      title={<T k="work.customers.title" />}
      breadcrumbs={[
        { label: <T k="nav.workspace" />, href: "/barber" },
        { label: <T k="work.customers.title" /> },
      ]}
    >
      <BarberCustomers />
    </BarberShell>
  );
}
