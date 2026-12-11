"use client";

import { MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { Suspense, useState } from "react";
import { usePathname } from "next/navigation";

import { T } from "@/components/i18n/t";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useMe } from "@/lib/api/queries";
import { useT } from "@/lib/i18n/use-t";
import { isNavItemActive, navigationFor } from "@/lib/navigation-context";
import { cn } from "@/lib/utils";
import { effectiveContext } from "@/lib/workspace";

import { NavChildrenMenu } from "./nav-children-menu";
import { NAV_ICONS } from "./nav-icons";

/** Mobile bottom tabs for the active context, with a More sheet for the rest. */
function MobileNavInner() {
  const pathname = usePathname();
  const t = useT();
  const me = useMe();
  const [moreOpen, setMoreOpen] = useState(false);

  const mode = effectiveContext(pathname, me.data?.context);
  const workspace = me.data?.activeWorkspace ?? me.data?.workspaces?.[0] ?? null;
  const { mobile, more } =
    mode === "barber" && !workspace ? { mobile: [], more: [] } : navigationFor({ mode, workspace });

  if (mobile.length === 0) return null;

  const moreActive = more.some((item) => isNavItemActive(pathname, item));

  const tabClass = (active: boolean) =>
    cn(
      "flex h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10px] font-medium transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring",
      active ? "text-primary" : "text-muted-foreground hover:text-foreground",
    );

  return (
    <>
      <nav aria-label={t("nav.main")} className="fixed inset-x-0 bottom-0 z-40 md:hidden">
        <div className="border-t border-border bg-background">
          <div className="mx-auto flex max-w-lg items-stretch gap-1 px-3 pt-2 pb-[calc(0.625rem+env(safe-area-inset-bottom))]">
            {mobile.map((item) => {
              const Icon = NAV_ICONS[item.key] ?? NAV_ICONS.home;
              const active = isNavItemActive(pathname, item);

              if (item.children?.length) {
                return (
                  <NavChildrenMenu
                    key={item.key}
                    item={item}
                    active={active}
                    align="center"
                    side="top"
                    showLabel
                    triggerClassName={tabClass(active)}
                  />
                );
              }

              if (!item.href) return null;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-label={t(item.labelKey)}
                  title={t(item.labelKey)}
                  aria-current={active ? "page" : undefined}
                  className={tabClass(active)}
                >
                  <Icon className="size-[18px] shrink-0" aria-hidden />
                  <span className="min-w-0 max-w-full truncate text-[10px] leading-none">
                    {t(item.labelKey)}
                  </span>
                </Link>
              );
            })}

            {more.length > 0 ? (
              <button
                type="button"
                onClick={() => setMoreOpen(true)}
                aria-label={t("nav.more")}
                aria-haspopup="dialog"
                aria-expanded={moreOpen}
                className={tabClass(moreActive)}
              >
                <MoreHorizontal className="size-[18px] shrink-0" aria-hidden />
                <span className="min-w-0 max-w-full truncate text-[10px] leading-none">
                  {t("nav.more")}
                </span>
              </button>
            ) : null}
          </div>
        </div>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent className="max-w-[320px]">
          <SheetHeader>
            <SheetTitle>
              <T k="nav.more" />
            </SheetTitle>
          </SheetHeader>
          <nav aria-label={t("nav.more")} className="flex-1 overflow-y-auto px-3 py-3">
            <ul className="space-y-0.5">
              {more.map((item) => {
                const Icon = NAV_ICONS[item.key] ?? NAV_ICONS.home;
                const active = isNavItemActive(pathname, item);
                return (
                  <li key={item.key}>
                    <Link
                      href={item.href ?? "#"}
                      onClick={() => setMoreOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                        active
                          ? "bg-accent font-medium text-primary"
                          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                      )}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden />
                      {t(item.labelKey)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </SheetContent>
      </Sheet>
    </>
  );
}

export function MobileNav() {
  return (
    <Suspense fallback={null}>
      <MobileNavInner />
    </Suspense>
  );
}
