"use client";

import { BriefcaseBusiness, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { Logo } from "@/components/brand/logo";
import { HeaderBreadcrumbs } from "@/components/layout/header-breadcrumbs";
import {
  LocaleControl,
  SiteMenu,
  ThemeControl,
} from "@/components/layout/site-menu";
import { GlobalSearch } from "@/components/search/global-search";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/use-t";
import { isWorkspacePath, primaryLinks } from "@/lib/navigation";

/**
 * One full-width bar attached to the top of the page. No floating pill, no
 * Book button: discovery links are shown on public pages only, while private
 * workspaces keep a quiet role label. Controls live in the bar on every size.
 */
export function SiteHeader() {
  const t = useT();
  const pathname = usePathname();
  const marketplace = !isWorkspacePath(pathname);
  const adminPath = pathname === "/admin" || pathname.startsWith("/admin/");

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
          <div className="hidden flex-1 items-center justify-center lg:flex">
            <Badge variant="outline" className="gap-1.5 border-border bg-card font-normal text-muted-foreground">
              {adminPath ? (
                <ShieldCheck className="size-3.5" aria-hidden />
              ) : (
                <BriefcaseBusiness className="size-3.5" aria-hidden />
              )}
              {t(adminPath ? "nav.admin" : "nav.workspace")}
            </Badge>
          </div>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1">
          <GlobalSearch />
          <LocaleControl />
          <ThemeControl />
          <SiteMenu />
        </div>
      </div>
    </header>
  );
}
