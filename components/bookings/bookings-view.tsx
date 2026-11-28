"use client";

import { CalendarDays, Star } from "lucide-react";
import Link from "next/link";

import { T } from "@/components/i18n/t";
import { useT } from "@/lib/i18n/use-t";
import {
  EmptyState,
  ErrorState,
  LoadingRows,
} from "@/components/ui/app-state";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { useBookings } from "@/lib/api/queries";
import { useShopDate } from "@/lib/client/date";
import { formatDate, formatPrice, label } from "@/lib/domain/time";
import { HOLDING_STATUSES, type BookingRow } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { useServiceNames } from "./use-service-names";

function BookingCard({ booking }: { booking: BookingRow }) {
  const t = useT();
  const serviceNames = useServiceNames();

  // Cancel, reschedule, rebook and review all live on the detail route so a
  // card stays a single, predictable tap target on a 390px screen.
  return (
    <Card size="sm">
      <CardContent className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/bookings/${booking.id}`} className="font-medium hover:underline">
                {serviceNames(booking)}
              </Link>
              <StatusBadge status={booking.status} />
            </div>
            <p className="text-sm text-muted-foreground">
              {booking.barberName} · {formatDate(booking.date)} ·{" "}
              <span className="tabular-nums">{label(booking.start)}</span> ·{" "}
              {booking.end - booking.start} {t("common.minutes")}
            </p>
            <p className="text-sm font-medium tabular-nums">
              {formatPrice(booking.price)}
            </p>
            {booking.note ? (
              <p className="text-xs text-muted-foreground">“{booking.note}”</p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(booking.status === "done" || booking.status === "noshow") &&
            !booking.reviewed ? (
              <Link
                href={`/bookings/${booking.id}`}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "rounded-lg",
                )}
              >
                <Star className="size-3.5" aria-hidden />
                <T k="visits.review" />
              </Link>
            ) : null}
            <Link
              href={`/bookings/${booking.id}`}
              className={cn(buttonVariants({ size: "sm" }), "shrink-0 rounded-lg")}
            >
              <T k="visits.manage" />
              <span className="sr-only"> · {serviceNames(booking)}</span>
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function BookingsView() {
  const t = useT();
  const bookings = useBookings();
  const todayDate = useShopDate();

  if (bookings.isPending || !todayDate) {
    return <LoadingRows count={2} rowClassName="h-24 w-full" />;
  }

  if (bookings.isError) {
    return <ErrorState error={bookings.error} fallback={t("visits.loadError")} />;
  }

  const all = bookings.data ?? [];
  if (all.length === 0) {
    return (
      <EmptyState
        icon={<CalendarDays className="size-5" aria-hidden />}
        title={<T k="visits.empty" />}
        action={
          <Link
            href="/book"
            className={cn(buttonVariants({ size: "sm" }), "rounded-lg")}
          >
            <T k="nav.book" />
          </Link>
        }
      />
    );
  }

  const byDate = (a: BookingRow, b: BookingRow) =>
    a.date === b.date ? a.start - b.start : a.date < b.date ? -1 : 1;

  const upcoming = all
    .filter((booking) => HOLDING_STATUSES.includes(booking.status) && booking.date >= todayDate)
    .sort(byDate);
  const history = all
    .filter((booking) => !HOLDING_STATUSES.includes(booking.status) || booking.date < todayDate)
    .sort((a, b) => byDate(b, a));

  const reviewed = all.filter((booking) => booking.reviewed).length;

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-medium"><T k="visits.upcoming" /></h2>
            <p className="text-sm text-muted-foreground">
              {upcoming.length === 0
                ? t("visits.nothingBooked")
                : `${upcoming.length} ${t("visits.upcomingShort")}`}
            </p>
          </div>
          <Link
            href="/book"
            className={cn(buttonVariants({ size: "sm" }), "rounded-lg")}
          >
            <T k="nav.book" />
          </Link>
        </div>

        {upcoming.length === 0 ? (
          <EmptyState>{t("visits.bookService")}</EmptyState>
        ) : (
          <div className="space-y-3">
            {upcoming.map((booking) => (
              <BookingCard key={booking.id} booking={booking} />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-medium"><T k="visits.history" /></h2>
          <p className="text-sm text-muted-foreground">
            {history.length} {t("visits.pastVisits")} · {reviewed}{" "}
            {t("visits.reviewed")}
          </p>
        </div>

        {history.length === 0 ? (
          <EmptyState>{t("visits.noPast")}</EmptyState>
        ) : (
          <div className="space-y-3">
            {history.map((booking) => (
              <BookingCard key={booking.id} booking={booking} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
