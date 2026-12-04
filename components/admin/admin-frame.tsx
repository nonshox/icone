import { Suspense, type ReactNode } from "react";

import { T } from "@/components/i18n/t";
import { PageMain } from "@/components/layout/page-main";
import type { Crumb } from "@/components/ui/breadcrumbs";

import { AdminGate } from "./admin-gate";
import { AdminNav } from "./admin-nav";

function FrameSkeleton() {
  return (
    <div className="space-y-3 py-6" aria-hidden>
      <div className="h-24 w-full animate-pulse rounded-xl bg-muted" />
      <div className="h-64 w-full animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

/** Shared shell for every admin page. The role gate stays behind Suspense. */
export function AdminFrame({
  titleKey,
  descriptionKey,
  children,
  breadcrumbs,
}: {
  titleKey: string;
  descriptionKey: string;
  children: ReactNode;
  breadcrumbs?: Crumb[];
}) {
  const items: Crumb[] =
    breadcrumbs ??
    (titleKey === "admin.dashboard.title"
      ? [{ label: <T k="nav.home" />, href: "/" }, { label: <T k="nav.admin" /> }]
      : [
          { label: <T k="nav.home" />, href: "/" },
          { label: <T k="nav.admin" />, href: "/admin" },
          { label: <T k={titleKey} /> },
        ]);

  return (
    <PageMain width="wide" breadcrumbs={items}>
      <div className="space-y-1">
        <p className="eyebrow"><T k="nav.admin" /></p>
        <h1 className="page-title"><T k={titleKey} /></h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          <T k={descriptionKey} />
        </p>
      </div>

      <div className="mt-6">
        <AdminNav />
      </div>

      <div className="mt-8">
        <Suspense fallback={<FrameSkeleton />}>
          <AdminGate>{children}</AdminGate>
        </Suspense>
      </div>
    </PageMain>
  );
}
