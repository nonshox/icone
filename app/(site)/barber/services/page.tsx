import Link from "next/link";
import { ArrowRight } from "lucide-react";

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
    >
      <div className="space-y-5">
        <div className="flex justify-end">
          <Link href="/barber/portfolio" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <T k="work.portfolio.work" />
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <BarberServices />
      </div>
    </BarberShell>
  );
}
