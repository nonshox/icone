"use client";

import { Suspense } from "react";

import { Logo } from "@/components/brand/logo";
import { HeaderBreadcrumbs } from "@/components/layout/header-breadcrumbs";
import { SiteMenu, ThemeControl } from "@/components/layout/site-menu";
import { GlobalSearch } from "@/components/search/global-search";

/**
 * The one full-width bar, mounted by the `(site)` route-group layout — never
 * by individual pages. Left: logo and breadcrumbs. Right: icon-only search,
 * theme and the single menu sheet. Discovery is one surface (`/book`), so the
 * bar carries no duplicate directory, map or service links.
 */
export function SiteHeader() {
  return (
    <header className="glass-blur sticky top-0 z-40 w-full border-b border-border">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-2 px-3 sm:px-5 lg:px-8">
        <div className="flex min-w-0 items-center gap-2">
          <Logo showName />
          <div className="min-w-0 max-w-[10rem] sm:max-w-[14rem] lg:max-w-none">
            <Suspense fallback={null}>
              <HeaderBreadcrumbs />
            </Suspense>
          </div>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1">
          <GlobalSearch />
          <ThemeControl />
          <SiteMenu />
        </div>
      </div>
    </header>
  );
}
