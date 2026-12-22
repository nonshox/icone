"use client";

import { MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { Suspense, useState } from "react";
import { usePathname } from "next/navigation";

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useMe } from "@/lib/api/queries";
import { haptic } from "@/lib/client/haptic";
import { useHydrated } from "@/lib/client/use-hydrated";
import { useT } from "@/lib/i18n/use-t";
import { isNavItemActive, navigationFor } from "@/lib/navigation-context";
import { cn } from "@/lib/utils";
import { effectiveContext } from "@/lib/workspace";

import { NavChildrenMenu } from "./nav-children-menu";
import { NAV_ICONS, type NavIcon } from "./nav-icons";

function TabContent({
  icon: Icon,
  label,
  active,
}: {
  icon: NavIcon;
  label: string;
  active: boolean;
}) {
  return (
    <span className="inline-flex min-w-0 items-center justify-center gap-0.5 px-0.5">
      <Icon
        className={cn("size-[18px] shrink-0 transition-colors duration-200", active ? "text-primary" : "text-muted-foreground")}
        strokeWidth={active ? 2.2 : 1.8}
        aria-hidden
      />
      <span
        className={cn(
          "min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-[10px] leading-none tracking-[0.01em] transition-[max-width,opacity,color] duration-200",
          active ? "max-w-[3.75rem] font-semibold text-primary opacity-100" : "max-w-0 opacity-0",
        )}
      >
        {label}
      </span>
    </span>
  );
}

/** Mobile bottom tabs for the active context, with a More sheet for the rest. */
function MobileNavInner() {
  const pathname = usePathname();
  const t = useT();
  const me = useMe();
  const hydrated = useHydrated();
  const [moreOpen, setMoreOpen] = useState(false);

  const mode = effectiveContext(pathname, me.data?.context);
  const workspace = me.data?.activeWorkspace ?? me.data?.workspaces?.[0] ?? null;
  const { mobile, more } =
    mode === "barber" && !workspace ? { mobile: [], more: [] } : navigationFor({ mode, workspace });

  // Role-aware tabs depend on a query, so the server HTML and the first client
  // render must agree: render nothing until hydration decides.
  if (!hydrated || mobile.length === 0) return null;

  const moreActive = more.some((item) => isNavItemActive(pathname, item));
  const mobileActiveIndex = mobile.findIndex((item) => isNavItemActive(pathname, item));
  const activeIndex = moreActive ? mobile.length : mobileActiveIndex;
  const hasActive = activeIndex >= 0;
  const itemsCount = mobile.length + (more.length > 0 ? 1 : 0);

  const tabClass =
    "group/tab relative z-10 flex h-9 min-w-0 flex-1 items-center justify-center rounded-full px-0.5 text-center transition-transform duration-150 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97]";

  return (
    <>
      <nav
        aria-label={t("nav.main")}
        className="fixed inset-x-0 bottom-0 z-40 px-4 pb-[calc(0.375rem+env(safe-area-inset-bottom))] md:hidden"
      >
        <div className="glass-dock relative mx-auto flex max-w-[25rem] items-center gap-px rounded-full p-1">
          {hasActive ? (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-1.5 left-1.5 rounded-full bg-primary/10 ring-1 ring-primary/10 transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
              style={{
                width: `calc((100% - 0.75rem - ${(itemsCount - 1) * 0.25}rem) / ${itemsCount})`,
                transform: `translateX(calc(${activeIndex * 100}% + ${activeIndex * 0.25}rem))`,
              }}
            />
          ) : null}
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
                  triggerClassName={tabClass}
                />
              );
            }

            if (!item.href) return null;
            return (
              <Link
                key={item.key}
                href={item.href}
                onClick={() => haptic("light")}
                aria-label={t(item.labelKey)}
                title={t(item.labelKey)}
                aria-current={active ? "page" : undefined}
                className={tabClass}
              >
                <TabContent icon={Icon} label={t(item.labelKey)} active={active} />
              </Link>
            );
          })}

          {more.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                haptic("light");
                setMoreOpen(true);
              }}
              aria-label={t("nav.more")}
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              className={tabClass}
            >
              <span className="inline-flex min-w-0 items-center justify-center gap-0.5 px-0.5">
                <MoreHorizontal
                  className={cn("size-[18px] shrink-0 transition-colors duration-200", moreActive ? "text-primary" : "text-muted-foreground")}
                  strokeWidth={moreActive ? 2.2 : 1.8}
                  aria-hidden
                />
                <span
                  className={cn(
                    "min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-[10px] leading-none tracking-[0.01em] transition-[max-width,opacity,color] duration-200",
                    moreActive ? "max-w-[3.75rem] font-semibold text-primary opacity-100" : "max-w-0 opacity-0",
                  )}
                >
                  {t("nav.more")}
                </span>
              </span>
            </button>
          ) : null}
        </div>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent className="max-w-[19rem]">
          <SheetHeader>
            <SheetTitle>{t("nav.more")}</SheetTitle>
          </SheetHeader>
          <nav aria-label={t("nav.more")} className="flex-1 overflow-y-auto px-3 py-3">
            <ul className="space-y-1">
              {more.map((item) => {
                const Icon = NAV_ICONS[item.key] ?? NAV_ICONS.home;
                const active = isNavItemActive(pathname, item);
                return (
                  <li key={item.key}>
                    <Link
                      href={item.href ?? "#"}
                      onClick={() => {
                        haptic("light");
                        setMoreOpen(false);
                      }}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-10 items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
                        active
                          ? "bg-primary/10 font-medium text-primary"
                          : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground",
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


