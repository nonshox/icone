"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useMe } from "@/lib/api/queries";
import { useT } from "@/lib/i18n/use-t";
import { navigationFor } from "@/lib/navigation-context";
import { cn } from "@/lib/utils";
import { effectiveContext } from "@/lib/workspace";

/** Desktop primary navigation for the active context. */
export function SiteNav() {
  const t = useT();
  const pathname = usePathname();
  const me = useMe();

  if (me.isPending) {
    return (
      <div className="hidden md:flex" aria-hidden>
        <div className="h-7 w-40 animate-pulse rounded-full bg-muted" />
      </div>
    );
  }

  const mode = effectiveContext(pathname, me.data?.context);
  const workspace = me.data?.activeWorkspace ?? me.data?.workspaces?.[0] ?? null;
  const { primary } = navigationFor({ mode, workspace });

  return (
    <nav aria-label={t("nav.main")} className="hidden items-center gap-1 md:flex">
      {primary.map((item) => {
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-full px-3 py-1.5 text-sm transition-colors",
              active
                ? "bg-accent font-medium text-primary"
                : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
            )}
          >
            {t(item.labelKey)}
          </Link>
        );
      })}
    </nav>
  );
}
