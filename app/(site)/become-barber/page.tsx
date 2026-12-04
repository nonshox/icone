import { Suspense } from "react";

import { routeMetadata } from "@/lib/metadata";
import { BecomeBarberForm } from "@/components/applications/become-barber-form";
import { T } from "@/components/i18n/t";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";
import { PageMain } from "@/components/layout/page-main";

export const metadata = routeMetadata({
  path: "/become-barber",
  titleKey: "apply.title",
  descriptionKey: "apply.subtitle",
  private: true,
});

async function ApplyGate() {
  await requireUser("/become-barber");
  return <BecomeBarberForm />;
}

export default function BecomeBarberPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageMain
        width="narrow"
        breadcrumbs={[
          { label: <T k="nav.home" />, href: "/" },
          { label: <T k="apply.title" /> },
        ]}
      >
        <h1 className="page-title">
          <T k="apply.title" />
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          <T k="apply.subtitle" />
        </p>
        <div className="mt-6">
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <ApplyGate />
          </Suspense>
        </div>
      </PageMain>

    </div>
  );
}
