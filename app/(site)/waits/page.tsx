import { redirect } from "next/navigation";
import { Suspense } from "react";

import { routeMetadata } from "@/lib/metadata";
import { T } from "@/components/i18n/t";
import { LoadingRows } from "@/components/ui/app-state";
import { WaitlistView } from "@/components/waitlist/waitlist-view";
import { getActor } from "@/lib/domain/access";
import { PageMain } from "@/components/layout/page-main";

async function WaitlistGate() {
  const actor = await getActor();
  if (!actor) redirect(`/sign-in?next=${encodeURIComponent("/waits")}`);
  return <WaitlistView />;
}

export const metadata = routeMetadata({
  path: "/waits",
  titleKey: "waitlist.pageTitle",
  descriptionKey: "waitlist.pageSubtitle",
  private: true,
});

export default function WaitsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageMain
        width="default"
        breadcrumbs={[
          { label: <T k="nav.home" />, href: "/" },
          { label: <T k="waitlist.pageTitle" /> },
        ]}
      >
        <h1 className="page-title"><T k="waitlist.pageTitle" /></h1>
        <p className="mt-1 text-sm text-muted-foreground">
          <T k="waitlist.pageSubtitle" />
        </p>
        <div className="mt-6">
          <Suspense
            fallback={<LoadingRows count={3} rowClassName="h-20 w-full" />}
          >
            <WaitlistGate />
          </Suspense>
        </div>
      </PageMain>
    </div>
  );
}
