"use client";

import {
  ArrowUpRight,
  CalendarDays,
  Settings,
  UserRound,
} from "lucide-react";
import Link from "next/link";

import { T } from "@/components/i18n/t";
import { SignOutButton } from "@/components/auth/sign-out-button";
import {
  EmptyState,
  ErrorState,
  LoadingRows,
} from "@/components/ui/app-state";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { useBookings } from "@/lib/api/queries";
import type { SessionUser } from "@/lib/auth/types";
import { useShopDate } from "@/lib/client/date";
import { formatDate, label } from "@/lib/domain/time";
import { HOLDING_STATUSES, type Profile } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/use-t";
import { useModeStore } from "@/lib/store/mode";
import { cn } from "@/lib/utils";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * The account home keeps the essentials: next visit, history and profile access.
 */
export function AccountView({
  user,
  profile,
  professional,
}: {
  user: SessionUser;
  profile: Profile;
  professional: boolean;
}) {
  const t = useT();
  const today = useShopDate();
  const bookings = useBookings();
  const contact = profile.phone || (user.telegramUsername ? `@${user.telegramUsername}` : "—");
  const visits = bookings.data ?? [];
  const upcoming = visits
    .filter(
      (booking) =>
        HOLDING_STATUSES.includes(booking.status) && booking.date >= (today ?? ""),
    )
    .sort((a, b) => (a.date === b.date ? a.start - b.start : a.date < b.date ? -1 : 1));
  const nextBooking = upcoming[0] ?? null;
  const recentVisits = visits
    .filter(
      (booking) =>
        booking.date < (today ?? "") ||
        !HOLDING_STATUSES.includes(booking.status),
    )
    .sort((a, b) => (a.date === b.date ? b.start - a.start : a.date < b.date ? 1 : -1))
    .slice(0, 2);
  const loading = !today || bookings.isPending;

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden">
        <CardContent className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-center gap-4 min-w-0">
            <span className="grid size-14 shrink-0 place-items-center rounded-full bg-muted text-base font-semibold tracking-tight">
              {initials(profile.name) || <UserRound className="size-5" />}
            </span>
            <div className="min-w-0">
              <p className="truncate text-lg font-semibold tracking-tight">{profile.name}</p>
              <p className="truncate text-sm text-muted-foreground">{contact}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/settings"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "rounded-full px-4")}
            >
              <Settings className="size-3.5" aria-hidden />
              <T k="nav.settings" />
            </Link>
            <SignOutButton />
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingRows count={2} rowClassName="h-24 w-full" />
      ) : bookings.isError ? (
        <ErrorState fallback={t("customer.loadError")} />
      ) : (
        <>
          <section className="space-y-3" aria-labelledby="account-next-visit">
            <div>
              <h2 id="account-next-visit" className="text-lg font-medium">
                <T k="customer.nextVisit" />
              </h2>
              <p className="text-sm text-muted-foreground">
                <T k="customer.nextVisitBody" />
              </p>
            </div>
            {nextBooking ? (
              <Card size="sm">
                <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{nextBooking.serviceName}</p>
                      <StatusBadge status={nextBooking.status} />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {nextBooking.barberName} ·{" "}
                      <span className="tabular-nums">
                        {formatDate(nextBooking.date)} ·{" "}
                        {label(nextBooking.start)}
                      </span>
                    </p>
                  </div>
                  <Link
                    href={`/bookings/${nextBooking.id}`}
                    className={cn(
                      buttonVariants({ size: "sm" }),
                      "shrink-0 rounded-lg",
                    )}
                  >
                    <T k="customer.manage" />
                  </Link>
                </CardContent>
              </Card>
            ) : (
              <EmptyState
                icon={<CalendarDays className="size-5" aria-hidden />}
                title={t("customer.noChair")}
                action={
                  <Link
                    href="/book"
                    className={cn(buttonVariants({ size: "sm" }), "rounded-lg")}
                  >
                    <T k="customer.bookChair" />
                  </Link>
                }
              />
            )}
          </section>

          <section className="space-y-3" aria-labelledby="account-history">
            <div className="flex items-end justify-between gap-3">
              <h2 id="account-history" className="text-lg font-medium">
                <T k="visits.history" />
              </h2>
              <Link
                href="/bookings"
                className="text-xs font-medium text-brand-strong hover:underline"
              >
                <T k="common.view" />
              </Link>
            </div>
            {recentVisits.length === 0 ? (
              <EmptyState>{t("visits.noPast")}</EmptyState>
            ) : (
              <ul className="space-y-2">
                {recentVisits.map((booking) => (
                  <li key={booking.id}>
                    <Link
                      href={`/bookings/${booking.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm hover:bg-muted/40"
                    >
                      <span className="min-w-0 truncate font-medium">
                        {booking.serviceName}
                      </span>
                      <span className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="tabular-nums">{formatDate(booking.date)}</span>
                        <StatusBadge status={booking.status} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <div className="pt-1">
        <Link
          href={professional ? "/barber" : "/become-barber"}
          onClick={() => {
            if (professional) useModeStore.getState().setMode("barber");
          }}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <T k={professional ? "nav.professionalMode" : "customer.becomeBarber"} />
          <ArrowUpRight className="size-3" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
