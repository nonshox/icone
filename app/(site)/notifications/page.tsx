import { Suspense } from "react";

import { routeMetadata } from "@/lib/metadata";
import { T } from "@/components/i18n/t";
import { NotificationsView } from "@/components/customer/notifications-view";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";
import { PageMain } from "@/components/layout/page-main";

export const metadata = routeMetadata({
  path: "/notifications",
  titleKey: "nav.inbox",
  descriptionKey: "inbox.newUpdates",
  private: true,
});

async function NotificationsPanel() {
  // The inbox works for every signed-in account; professionals and customers
  // share the same component, which adapts its copy to the account's role.
  await requireUser("/notifications");
  return <NotificationsView />;
}

function NotificationsSkeleton() {
  return (
    <div className="space-y-3" aria-hidden>
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

export default function NotificationsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageMain
        width="narrow"
        breadcrumbs={[
          { label: <T k="nav.home" />, href: "/" },
          { label: <T k="nav.inbox" /> },
        ]}
      >
        <h1 className="page-title"><T k="nav.inbox" /></h1>

        <div className="mt-6">
          <Suspense fallback={<NotificationsSkeleton />}>
            <NotificationsPanel />
          </Suspense>
        </div>
      </PageMain>
    </div>
  );
}
