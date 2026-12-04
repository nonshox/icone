"use client";

import {
  CalendarClock,
  CalendarPlus,
  ClipboardList,
  LayoutDashboard,
  Scissors,
  UserRound,
  Users,
} from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";

import { useMe } from "@/lib/api/queries";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

// Quick destinations, icons only. The active one expands into a labelled pill.
const tabs = [
  { href: "/book", key: "nav.book", Icon: CalendarPlus },
  { href: "/bookings", key: "nav.myVisits", Icon: CalendarClock },
  { href: "/account", key: "nav.account", Icon: UserRound },
] as const;

const professionalTabs = [
  { href: "/barber", key: "nav.today", Icon: LayoutDashboard },
  { href: "/barber/bookings", key: "nav.bookings", Icon: CalendarClock },
  { href: "/barber/manage", key: "nav.manage", Icon: Scissors },
] as const;

const adminTabs = [
  { href: "/admin", key: "admin.nav.dashboard", Icon: LayoutDashboard },
  { href: "/admin/appointments", key: "admin.nav.appointments", Icon: CalendarClock },
  { href: "/admin/users", key: "admin.nav.users", Icon: Users },
  { href: "/admin/applications", key: "admin.nav.applications", Icon: ClipboardList },
] as const;

/** Mobile-only quick tabs. */
function MobileNavInner() {
  const pathname = usePathname();
  const t = useT();
  const me = useMe();
  const professional = Boolean(me.data?.professional);
  const admin = me.data?.profile?.role === "admin";

  const inWorkspace = pathname === "/barber" || pathname.startsWith("/barber/");
  const bottomTabs = admin
    ? adminTabs
    : inWorkspace && professional
      ? professionalTabs
      : tabs;

  return (
    <nav aria-label={t("nav.main")} className="fixed inset-x-0 bottom-0 z-40 md:hidden">
      <div className="glass-blur border-t border-border/80">
        <div className="mx-auto flex max-w-lg items-stretch gap-1 px-3 pt-2 pb-[calc(0.625rem+env(safe-area-inset-bottom))]">
          {bottomTabs.map(({ href, key, Icon }) => {
            const exactOnly = href === "/barber" || href === "/admin";
            const active =
              pathname === href ||
              (!exactOnly && pathname.startsWith(`${href}/`)) ||
              (href === "/barber/manage" &&
                (pathname.startsWith("/barber/services") || pathname.startsWith("/barber/portfolio")));
            return (
              <Link
                key={href}
                href={href}
                aria-label={t(key)}
                title={t(key)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-11 min-w-0 items-center justify-center gap-2 rounded-2xl px-3 transition-all duration-200 focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "flex-[1.35] bg-foreground text-background shadow-sm"
                    : "flex-1 text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-[18px] shrink-0" aria-hidden />
                {active ? (
                  <span className="min-w-0 truncate text-[13px] font-medium">{t(key)}</span>
                ) : null}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}

export function MobileNav() {
  return (
    <Suspense fallback={null}>
      <MobileNavInner />
    </Suspense>
  );
}
