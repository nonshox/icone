import { Suspense } from "react";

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
      <Suspense fallback={<div className="h-16 border-b border-border" aria-hidden />}>
        <SiteHeader />
      </Suspense>
      {children}
    </>
  );
}
