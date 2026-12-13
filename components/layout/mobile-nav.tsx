"use client";

import { MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { Suspense, useState } from "react";
import { usePathname } from "next/navigation";

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useMe } from "@/lib/api/queries";
import { haptic } from "@/lib/client/haptic";
import { useT } from "@/lib/i18n/use-t";
import { isNavItemActive, navigationFor } from "@/lib/navigation-context";
import { cn } from "@/lib/utils";
import { effectiveContext } from "@/lib/workspace";

import { NavChildrenMenu } from "./nav-children-menu";
import { NAV_ICONS, type NavIcon } from "./nav-icons";

/**
 * One tab's icon and label.
 *
 * `accent` marks the booking destination (primary-colored icon), but the
 * filled pill is reserved for the active route: previously the book tab was
 * always filled and read as permanently selected.
 */
function TabContent({
  icon: Icon,
  label,
  active,
  accent = false,
}: {
  icon: NavIcon;
  label: string;
  active: boolean;
  accent?: boolean;
}) {
  return (
    <>
      <span
        className={cn(
          "grid size-7 place-items-center rounded-lg transition-[background-color,color] duration-200",
          active
            ? accent
              ? "bg-primary text-primary-foreground"
              : "bg-secondary text-foreground"
            : accent
              ? "text-primary"
              : "text-muted-foreground",
        )}
      >
        <Icon className="size-[18px]" strokeWidth={active ? 2.1 : 1.85} aria-hidden />
      </span>
      <span
        className={cn(
          "min-w-0 max-w-full truncate text-[10px] leading-none tracking-[0.01em]",
          active ? "font-semibold text-foreground" : "font-medium text-muted-foreground",
        )}
      >
        {label}
      </span>
    </>
  );
}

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
      "group/tab relative flex h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 text-center transition-[color,transform] duration-150 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98]",
      active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
    );

  return (
    <>
      <nav
        aria-label={t("nav.main")}
        className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(0.375rem+env(safe-area-inset-bottom))] md:hidden"
      >
        <div className="glass-dock mx-auto flex max-w-[28rem] items-stretch gap-0.5 rounded-2xl p-1">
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
                onClick={() => haptic("light")}
                aria-label={t(item.labelKey)}
                title={t(item.labelKey)}
                aria-current={active ? "page" : undefined}
                className={tabClass(active)}
              >
                <TabContent
                  icon={Icon}
                  label={t(item.labelKey)}
                  active={active}
                  accent={item.key === "book"}
                />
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
              className={tabClass(moreActive)}
            >
              <span
                className={cn(
                  "grid size-7 place-items-center rounded-lg transition-colors",
                  moreActive ? "bg-secondary text-secondary-foreground" : "text-muted-foreground",
                )}
              >
                <MoreHorizontal className="size-[18px]" strokeWidth={moreActive ? 2.1 : 1.9} aria-hidden />
              </span>
              <span
                className={cn(
                  "min-w-0 max-w-full truncate text-[10px] leading-none tracking-[0.01em]",
                  moreActive ? "font-semibold text-foreground" : "font-medium text-muted-foreground",
                )}
              >
                {t("nav.more")}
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
                          ? "bg-secondary font-medium text-secondary-foreground"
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
