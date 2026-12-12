import { Suspense } from "react";

import { MobileNav } from "@/components/layout/mobile-nav";
import { SiteBreadcrumbs } from "@/components/layout/site-breadcrumbs";
import { SiteHeader } from "@/components/layout/site-header";

/**
 * The one place the shared navbar is mounted. Every customer, workspace and
 * admin screen lives in this route group; auth, the role redirect and the short
 * booking link stay at the app root and render without any chrome. The header
 * reads URL data, so it streams inside Suspense and cannot block prerendering
 * of pages with dynamic segments.
 */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <div className="flex flex-1 flex-col pb-[calc(5.75rem+env(safe-area-inset-bottom))] md:pb-0">
        <Suspense fallback={<div className="h-14 border-b border-border/60 sm:h-16" aria-hidden />}>
          <SiteHeader />
        </Suspense>
        <SiteBreadcrumbs />
        {children}
      </div>
      {/* Role-aware tabs read useMe(), so they sit inside the root Providers. */}
      <MobileNav />
    </>
  );
}
