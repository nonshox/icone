import { Suspense } from "react";

import { routeMetadata } from "@/lib/metadata";
import { T } from "@/components/i18n/t";
import { FavoritesView } from "@/components/customer/favorites-view";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";
import { PageMain } from "@/components/layout/page-main";

export const metadata = routeMetadata({
  path: "/favorites",
  titleKey: "favorites.title",
  descriptionKey: "meta.private.description",
  private: true,
});

async function FavoritesPanel() {
  await requireUser("/favorites");
  return <FavoritesView />;
}

function FavoritesSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2" aria-hidden>
      <Skeleton className="h-56 w-full" />
      <Skeleton className="h-56 w-full" />
    </div>
  );
}

export default function FavoritesPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageMain
        width="default"
        breadcrumbs={[
          { label: <T k="nav.home" />, href: "/" },
          { label: <T k="favorites.title" /> },
        ]}
      >
        <h1 className="page-title"><T k="favorites.title" /></h1>

        <div className="mt-6">
          <Suspense fallback={<FavoritesSkeleton />}>
            <FavoritesPanel />
          </Suspense>
        </div>
      </PageMain>
    </div>
  );
}
