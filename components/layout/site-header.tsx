"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { Logo } from "@/components/brand/logo";
import { HeaderBreadcrumbs } from "@/components/layout/header-breadcrumbs";
import { SiteMenu, ThemeControl } from "@/components/layout/site-menu";
import { GlobalSearch } from "@/components/search/global-search";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/use-t";
import { isWorkspacePath, primaryLinks } from "@/lib/navigation";

/**
 * The one full-width bar, mounted by the `(site)` route-group layout — never
 * by individual pages. No floating pill and no role pill: discovery links show
 * on public pages only, while private workspaces leave the centre empty. Theme
 * stays here; language lives in the menu sheet.
 */
export function SiteHeader() {
  const t = useT();
  const pathname = usePathname();
  const marketplace = !isWorkspacePath(pathname);

  return (
    <header className="glass-blur sticky top-0 z-40 w-full border-b border-border">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-2 px-3 sm:px-5 lg:px-8">
        <div className="flex min-w-0 shrink-0 items-center gap-2">
          <Logo showName />
          <div className="hidden min-w-0 lg:block">
            <Suspense fallback={null}>
              <HeaderBreadcrumbs />
            </Suspense>
          </div>
        </div>

        {marketplace ? (
          <nav
            className="hidden flex-1 items-center justify-center gap-1 lg:flex"
            aria-label={t("nav.main")}
          >
            {primaryLinks.map((link) => (
              <Button
                key={link.href}
                variant="ghost"
                size="sm"
                render={<Link href={link.href} />}
                className="h-9 px-2.5 text-sm font-normal text-muted-foreground hover:text-foreground"
              >
                {t(link.label)}
              </Button>
            ))}
          </nav>
        ) : (
          <div className="hidden flex-1 lg:block" aria-hidden />
        )}

        <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1">
          <GlobalSearch />
          <ThemeControl />
          <SiteMenu />
        </div>
      </div>
    </header>
  );
}
