"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useMe } from "@/lib/api/queries";
import { useHydrated } from "@/lib/client/use-hydrated";
import { useT } from "@/lib/i18n/use-t";
import { isNavItemActive, navigationFor } from "@/lib/navigation-context";
import { cn } from "@/lib/utils";
import { effectiveContext } from "@/lib/workspace";

import { NavChildrenMenu } from "./nav-children-menu";

/** Desktop primary navigation for the active context. */
export function SiteNav() {
  const t = useT();
  const pathname = usePathname();
  const me = useMe();
  const mounted = useHydrated();
  const ready = mounted && !me.isPending;

  const mode = effectiveContext(pathname, me.data?.context);
  const workspace = me.data?.activeWorkspace ?? me.data?.workspaces?.[0] ?? null;
  const { primary } = navigationFor({ mode, workspace });

  return (
    <nav
      aria-label={t("nav.main")}
      className="hidden items-center gap-1 md:flex"
      aria-busy={!ready}
    >
      {!ready ? (
        <span aria-hidden className="h-7 w-40 animate-pulse rounded-full bg-muted" />
      ) : null}
      {ready
        ? primary.map((item) => {
            const active = isNavItemActive(pathname, item);

            if (item.children?.length) {
              return (
                <NavChildrenMenu
                  key={item.key}
                  item={item}
                  active={active}
                  triggerClassName={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm transition-colors",
                    active
                      ? "bg-primary/10 font-medium text-primary"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                  )}
                />
              );
            }

            if (!item.href) return null;
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-full px-3 py-1.5 text-sm transition-colors",
                  active
                    ? "bg-primary/10 font-medium text-primary"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                )}
              >
                {t(item.labelKey)}
              </Link>
            );
          })
        : null}
    </nav>
  );
}
