import { type ReactNode } from "react";

import { routeMetadata } from "@/lib/metadata";
import { BarberPortfolio } from "@/components/barber/barber-portfolio";
import { BarberServices } from "@/components/barber/barber-services";
import { BarberShell } from "@/components/barber/barber-shell";
import { T } from "@/components/i18n/t";

export const metadata = routeMetadata({
  path: "/barber/manage",
  titleKey: "nav.manage",
  descriptionKey: "meta.private.description",
  private: true,
});

function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium text-muted-foreground">
        <T k={title} />
      </h2>
      {children}
    </section>
  );
}

/** One management page for the barber's menu and work samples. */
function ManagePanel() {
  return (
    <div className="space-y-8">
      <Section title="nav.services">
        <BarberServices />
      </Section>

      <Section title="work.portfolio.work">
        <BarberPortfolio />
      </Section>
    </div>
  );
}

export default function ManagePage() {
  return (
    <BarberShell title={<T k="nav.manage" />}>
      <ManagePanel />
    </BarberShell>
  );
}
