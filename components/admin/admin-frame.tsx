import { Suspense, type ReactNode } from "react";

import { T } from "@/components/i18n/t";
import { PageMain } from "@/components/layout/page-main";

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
}: {
  titleKey: string;
  descriptionKey: string;
  children: ReactNode;
}) {
  return (
    <PageMain width="wide">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="eyebrow"><T k="nav.admin" /></p>
          <h1 className="page-title"><T k={titleKey} /></h1>
          <p className="max-w-2xl text-sm text-muted-foreground"><T k={descriptionKey} /></p>
        </div>
      </div>

      <div className="mt-4">
        <AdminNav />
      </div>

      <div className="mt-5">
        <Suspense fallback={<FrameSkeleton />}>
          <AdminGate>{children}</AdminGate>
        </Suspense>
      </div>
    </PageMain>
  );
}
