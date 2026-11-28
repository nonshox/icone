"use client";

import {
  CalendarClock,
  CalendarDays,
  ClipboardList,
  Compass,
  Heart,
  House,
  LayoutDashboard,
  MoreHorizontal,
  Scissors,
  UserRound,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { Suspense, useState } from "react";
import { usePathname } from "next/navigation";

import { Logo } from "@/components/brand/logo";
import {
  MenuFooterActions,
  MenuSheetBody,
} from "@/components/layout/site-menu";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useMe } from "@/lib/api/queries";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

// Five recognisable destinations with a visible localized label each. Help and
// the full link list live in More, so the bar stays scannable at 390px.
const tabs = [
  { href: "/", key: "nav.home", Icon: House },
  { href: "/barbers", key: "nav.barbers", Icon: Compass },
  { href: "/book", key: "nav.book", Icon: CalendarDays },
  { href: "/favorites", key: "nav.saved", Icon: Heart },
  { href: "/account", key: "nav.account", Icon: UserRound },
] as const;

/** A professional's chair comes first; discovery stays in the More sheet. */
const professionalTabs = [
  { href: "/agenda", key: "nav.calendar", Icon: CalendarDays },
  { href: "/bookings", key: "nav.bookings", Icon: CalendarClock },
  { href: "/barber/customers", key: "work.customers.title", Icon: Users },
  { href: "/barber/services", key: "nav.services", Icon: Scissors },
] as const;

const adminTabs = [
  { href: "/admin", key: "admin.nav.dashboard", Icon: LayoutDashboard },
  { href: "/admin/appointments", key: "admin.nav.appointments", Icon: CalendarClock },
  { href: "/admin/users", key: "admin.nav.users", Icon: Users },
  { href: "/admin/applications", key: "admin.nav.applications", Icon: ClipboardList },
] as const;

/** Mobile-only bottom navigation. Desktop uses the full top bar; theme and
 *  language controls stay in that navbar, not in this sheet. */
function MobileNavInner() {
  const pathname = usePathname();
  const t = useT();
  const me = useMe();
  const professional = Boolean(me.data?.professional);
  const admin = me.data?.profile.role === "admin";
  const bottomTabs = admin ? adminTabs : professional ? professionalTabs : tabs;
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
      <SheetContent className="max-w-[min(88vw,360px)]">
        <SheetHeader>
          <Logo showName />
          <SheetClose
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("nav.closeMenu")}
                className="size-8"
              />
            }
          >
            <X className="size-4" aria-hidden />
          </SheetClose>
        </SheetHeader>
        <SheetTitle className="sr-only">{t("nav.menu")}</SheetTitle>

        <MenuSheetBody pathname={pathname} onNavigate={() => setMoreOpen(false)} />

        <SheetFooter>
          <MenuFooterActions onNavigate={() => setMoreOpen(false)} />
        </SheetFooter>
      </SheetContent>

      <nav aria-label={t("nav.main")} className="fixed inset-x-0 bottom-0 z-40 md:hidden">
        <div className="border-t border-border bg-card">
          <div
            className={cn(
              "mx-auto grid max-w-md gap-0.5 px-2 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom))]",
              bottomTabs.length === 5 ? "grid-cols-6" : "grid-cols-5",
            )}
          >
            {bottomTabs.map(({ href, key, Icon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-label={t(key)}
                  title={t(key)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-14 flex-col items-center justify-center gap-1 rounded-xl px-0.5 transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                    active ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "h-0.5 w-5 rounded-full transition-colors",
                      active ? "bg-primary" : "bg-transparent",
                    )}
                  />
                  <Icon className="size-5" aria-hidden />
                  <span className="w-full truncate text-center text-[0.625rem] leading-none">
                    {t(key)}
                  </span>
                </Link>
              );
            })}
            <SheetTrigger
              render={
                <Button
                  variant="ghost"
                  aria-label={t("nav.more")}
                  title={t("nav.more")}
                  className="flex h-14 flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-muted-foreground"
                />
              }
            >
              <span aria-hidden className="h-0.5 w-5 rounded-full bg-transparent" />
              <MoreHorizontal className="size-5" aria-hidden />
              <span className="w-full truncate text-center text-[0.625rem] leading-none">
                {t("nav.more")}
              </span>
            </SheetTrigger>
          </div>
        </div>
      </nav>
    </Sheet>
  );
}

/** Mobile-only bottom navigation. Desktop uses the full top bar instead. */
export function MobileNav() {
  return (
    <Suspense fallback={null}>
      <MobileNavInner />
    </Suspense>
  );
}
