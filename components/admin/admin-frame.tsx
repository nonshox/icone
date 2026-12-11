import { Suspense, type ReactNode } from "react";

import { T } from "@/components/i18n/t";
import { PageHeader } from "@/components/layout/page-header";
import { PageMain } from "@/components/layout/page-main";

import { AdminGate } from "./admin-gate";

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
      <PageHeader title={<T k={titleKey} />} description={<T k={descriptionKey} />} />

      <div className="mt-6">
        <Suspense fallback={<FrameSkeleton />}>
          <AdminGate>{children}</AdminGate>
        </Suspense>
      </div>
    </PageMain>
  );
}
