"use client";

import { BriefcaseBusiness, CalendarDays, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { Logo } from "@/components/brand/logo";
import { HeaderBreadcrumbs } from "@/components/layout/header-breadcrumbs";
import { SiteMenu } from "@/components/layout/site-menu";
import { GlobalSearch } from "@/components/search/global-search";
import { buttonVariants } from "@/components/ui/button";
import { useT } from "@/lib/i18n/use-t";
import { isWorkspacePath, primaryLinks } from "@/lib/navigation";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const t = useT();
  const pathname = usePathname();
  // Public and customer pages keep the discovery bar. Private workspaces swap
  // it for a quiet role label — no marketplace links or Book button there.
  const marketplace = !isWorkspacePath(pathname);
  const adminPath = pathname === "/admin" || pathname.startsWith("/admin/");

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-5 sm:pt-4">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-1">
          <Logo />
          <div className="hidden md:block">
            <Suspense fallback={null}>
              <HeaderBreadcrumbs />
            </Suspense>
          </div>
        </div>

        {/* Search stays a single icon on every viewport; its dialog keeps the
            mobile bar uncluttered. */}
        <div className="flex items-center gap-2">
          <GlobalSearch />
          <div className="hidden items-center gap-2 md:flex">
            {marketplace ? (
              <>
                <nav className="hidden items-center gap-1 lg:flex" aria-label={t("nav.main")}>
                  {primaryLinks.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className="rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      {t(link.label)}
                    </Link>
                  ))}
                </nav>
                <Link
                  href="/book"
                  className={cn(
                    buttonVariants({ size: "sm" }),
                    "h-9 gap-1.5 rounded-lg px-3",
                  )}
                >
                  <CalendarDays className="size-4" aria-hidden />
                  {t("nav.book")}
                </Link>
              </>
            ) : (
              <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-muted px-2.5 text-xs font-medium text-muted-foreground">
                {adminPath ? (
                  <ShieldCheck className="size-3.5" aria-hidden />
                ) : (
                  <BriefcaseBusiness className="size-3.5" aria-hidden />
                )}
                {t(adminPath ? "nav.admin" : "nav.workspace")}
              </span>
            )}
            <SiteMenu />
          </div>
        </div>
      </div>
    </header>
  );
}
