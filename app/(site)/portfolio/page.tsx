import { BarberPortfolio } from "@/components/barber/barber-portfolio";
import { BarberShell } from "@/components/barber/barber-shell";
import { T } from "@/components/i18n/t";
import { routeMetadata } from "@/lib/metadata";

export const metadata = routeMetadata({
  path: "/portfolio",
  titleKey: "work.portfolio.title",
  descriptionKey: "meta.private.description",
  private: true,
});

export default function PortfolioPage() {
  return (
    <BarberShell title={<T k="work.portfolio.title" />} signInNext="/portfolio">
      <BarberPortfolio />
    </BarberShell>
  );
}
