"use client";

import {
  CalendarClock,
  CalendarDays,
  ClipboardList,
  House,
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

// Four quick destinations, icons only. The active one expands into a labelled
// pill; the full link list lives in the one menu sheet in the top navbar.
const tabs = [
  { href: "/", key: "nav.home", Icon: House },
  { href: "/book", key: "nav.book", Icon: CalendarDays },
  { href: "/bookings", key: "nav.myVisits", Icon: CalendarClock },
  { href: "/account", key: "nav.account", Icon: UserRound },
] as const;

/** The four most-used workspace surfaces; settings remain in the menu. */
const professionalTabs = [
  { href: "/barber", key: "nav.today", Icon: LayoutDashboard },
  { href: "/barber/bookings", key: "nav.bookings", Icon: CalendarClock },
  { href: "/barber/clients", key: "work.customers.title", Icon: Users },
  { href: "/barber/manage", key: "nav.manage", Icon: Scissors },
] as const;

const adminTabs = [
  { href: "/admin", key: "admin.nav.dashboard", Icon: LayoutDashboard },
  { href: "/admin/appointments", key: "admin.nav.appointments", Icon: CalendarClock },
  { href: "/admin/users", key: "admin.nav.users", Icon: Users },
  { href: "/admin/applications", key: "admin.nav.applications", Icon: ClipboardList },
] as const;

/** Mobile-only quick tabs. The top navbar owns the menu, theme and language. */
function MobileNavInner() {
  const pathname = usePathname();
  const t = useT();
  const me = useMe();
  const professional = Boolean(me.data?.professional);
  const admin = me.data?.profile?.role === "admin";
  const bottomTabs = admin ? adminTabs : professional ? professionalTabs : tabs;

  return (
    <nav aria-label={t("nav.main")} className="fixed inset-x-0 bottom-0 z-40 md:hidden">
      <div className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-md items-stretch gap-1 px-2 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
          {bottomTabs.map(({ href, key, Icon }) => {
            const exactOnly = href === "/" || href === "/barber" || href === "/admin";
            const active =
              pathname === href ||
              (!exactOnly && pathname.startsWith(`${href}/`));
            return (
              <Link
                key={href}
                href={href}
                aria-label={t(key)}
                title={t(key)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-12 min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "flex-[2] bg-primary/10 text-primary"
                    : "flex-1 text-muted-foreground",
                )}
              >
                <Icon className="size-5 shrink-0" aria-hidden />
                {active ? (
                  <span className="min-w-0 truncate text-xs font-medium">{t(key)}</span>
                ) : null}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}

/** Mobile-only quick tabs. Desktop uses the full top bar instead. */
export function MobileNav() {
  return (
    <Suspense fallback={null}>
      <MobileNavInner />
    </Suspense>
  );
}
