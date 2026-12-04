import { redirect } from "next/navigation";
import { Suspense } from "react";

import { routeMetadata } from "@/lib/metadata";
import { T } from "@/components/i18n/t";
import { SettingsView } from "@/components/customer/settings-view";
import { Skeleton } from "@/components/ui/skeleton";
import { getActor } from "@/lib/domain/access";
import { PageMain } from "@/components/layout/page-main";

export const metadata = routeMetadata({
  path: "/settings",
  titleKey: "nav.settings",
  descriptionKey: "meta.private.description",
  private: true,
});

async function SettingsPanel() {
  const actor = await getActor();
  if (!actor) redirect(`/sign-in?next=${encodeURIComponent("/settings")}`);
  // One account can be both customer and professional: keep customer
  // settings available to everybody after sign-in.
  return <SettingsView />;
}

function SettingsSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_0.8fr]" aria-hidden>
      <Skeleton className="h-96 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageMain
        width="default"
        breadcrumbs={[
          { label: <T k="nav.home" />, href: "/" },
          { label: <T k="nav.settings" /> },
        ]}
      >
        <h1 className="page-title"><T k="nav.settings" /></h1>

        <div className="mt-6">
          <Suspense fallback={<SettingsSkeleton />}>
            <SettingsPanel />
          </Suspense>
        </div>
      </PageMain>
    </div>
  );
}
