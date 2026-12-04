"use client";

import {
  CalendarClock,
  ClipboardList,
  House,
  LayoutDashboard,
  Scissors,
  UserRound,
  Users,
} from "lucide-react";
import Link from "next/link";
import { Suspense, useEffect } from "react";
import { usePathname } from "next/navigation";

import { useMe } from "@/lib/api/queries";
import { useT } from "@/lib/i18n/use-t";
import { initMode, useModeStore } from "@/lib/store/mode";
import { cn } from "@/lib/utils";

// Three quick destinations, icons only. The active one expands into a labelled
// pill; the full link list lives in the one menu sheet in the top navbar.
const tabs = [
  { href: "/", key: "nav.home", Icon: House },
  { href: "/bookings", key: "nav.myVisits", Icon: CalendarClock },
  { href: "/account", key: "nav.account", Icon: UserRound },
] as const;

/** Keep the workspace bar focused on today's work, appointments and setup. */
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

/** Mobile-only quick tabs. The top navbar owns the menu, theme and language. */
function MobileNavInner() {
  const pathname = usePathname();
  const t = useT();
  const me = useMe();
  const professional = Boolean(me.data?.professional);
  const admin = me.data?.profile?.role === "admin";
  const mode = useModeStore((s) => s.mode);

  useEffect(() => {
    initMode();
  }, []);

  useEffect(() => {
    if (!professional || admin) return;
    if (pathname === "/barber" || pathname.startsWith("/barber/")) {
      useModeStore.getState().setMode("barber");
    } else if (
      pathname === "/" ||
      pathname === "/book" ||
      pathname.startsWith("/bookings") ||
      pathname.startsWith("/account") ||
      pathname.startsWith("/favorites") ||
      pathname.startsWith("/messages") ||
      pathname.startsWith("/notifications") ||
      pathname.startsWith("/settings")
    ) {
      useModeStore.getState().setMode("customer");
    }
  }, [pathname, professional, admin]);

  // Professionals can switch modes; admins always see admin tabs.
  const barberMode = professional && !admin && mode === "barber";
  const bottomTabs = admin ? adminTabs : barberMode ? professionalTabs : tabs;

  return (
    <nav aria-label={t("nav.main")} className="fixed inset-x-0 bottom-0 z-40 md:hidden">
      <div className="glass-blur border-t border-border/80">
        <div className="mx-auto flex max-w-lg items-stretch gap-1 px-3 pt-2 pb-[calc(0.625rem+env(safe-area-inset-bottom))]">
          {bottomTabs.map(({ href, key, Icon }) => {
            const exactOnly = href === "/" || href === "/barber" || href === "/admin";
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

/** Mobile-only quick tabs. Desktop uses the full top bar instead. */
export function MobileNav() {
  return (
    <Suspense fallback={null}>
      <MobileNavInner />
    </Suspense>
  );
}
