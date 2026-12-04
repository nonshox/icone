import { routeMetadata } from "@/lib/metadata";
import { BarberPortfolio } from "@/components/barber/barber-portfolio";
import { BarberShell } from "@/components/barber/barber-shell";
import { T } from "@/components/i18n/t";

export const metadata = routeMetadata({
  path: "/barber/portfolio",
  titleKey: "work.portfolio.work",
  descriptionKey: "meta.private.description",
  private: true,
});

export default function BarberPortfolioPage() {
  return (
    <BarberShell
      title={<T k="work.portfolio.work" />}
      breadcrumbs={[
        { label: <T k="nav.workspace" />, href: "/barber" },
        { label: <T k="work.portfolio.work" /> },
      ]}
    >
      <BarberPortfolio />
    </BarberShell>
  );
}
