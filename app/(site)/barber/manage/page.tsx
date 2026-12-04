import Link from "next/link";
import { Images, Scissors } from "lucide-react";

import { routeMetadata } from "@/lib/metadata";
import { BarberShell } from "@/components/barber/barber-shell";
import { T } from "@/components/i18n/t";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = routeMetadata({
  path: "/barber/manage",
  titleKey: "nav.manage",
  descriptionKey: "meta.private.description",
  private: true,
});

const items = [
  {
    href: "/barber/services",
    icon: Scissors,
    title: "nav.services",
    description: "work.services.hint",
  },
  {
    href: "/barber/portfolio",
    icon: Images,
    title: "work.portfolio.work",
    description: "work.portfolio.hint",
  },
] as const;

export default function ManagePage() {
  return (
    <BarberShell
      title={<T k="nav.manage" />}
      breadcrumbs={[
        { label: <T k="nav.workspace" />, href: "/barber" },
        { label: <T k="nav.manage" /> },
      ]}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {items.map(({ href, icon: Icon, title, description }) => (
          <Link key={href} href={href} className="group block">
            <Card className="h-full transition-colors group-hover:bg-muted/30">
              <CardHeader>
                <div className="mb-2 grid size-10 place-items-center rounded-xl bg-muted text-foreground">
                  <Icon className="size-5" aria-hidden />
                </div>
                <CardTitle><T k={title} /></CardTitle>
                <CardDescription><T k={description} /></CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </BarberShell>
  );
}
