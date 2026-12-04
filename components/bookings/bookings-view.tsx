"use client";

import { CalendarDays, Clock } from "lucide-react";
import Link from "next/link";

import { T } from "@/components/i18n/t";
import { useT } from "@/lib/i18n/use-t";
import { EmptyState, ErrorState, LoadingRows } from "@/components/ui/app-state";
import { buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { useBookings } from "@/lib/api/queries";
import { useShopDate } from "@/lib/client/date";
import { formatDate, formatPrice, label } from "@/lib/domain/time";
import type { BookingRow } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { useServiceNames } from "./use-service-names";

function BookingCard({ booking }: { booking: BookingRow }) {
  const t = useT();
  const serviceNames = useServiceNames();
  const when = `${formatDate(booking.date)} ? ${label(booking.start)}`;

  return (
    <Link
      href={`/bookings/${booking.id}`}
      className="block rounded-2xl border border-border bg-card p-4 transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{serviceNames(booking)}</p>
          <p className="mt-1 text-sm text-muted-foreground">{booking.barberName}</p>
        </div>
        <StatusBadge status={booking.status} />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="size-3.5" aria-hidden />
          <span className="tabular-nums">{when}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Clock className="size-3.5" aria-hidden />
          <span className="tabular-nums">{booking.end - booking.start} {t("common.minutes")}</span>
        </span>
        {booking.price > 0 ? <span className="font-medium tabular-nums text-foreground">{formatPrice(booking.price)}</span> : null}
      </div>

      {booking.note ? (
        <p className="mt-2 line-clamp-1 text-xs text-muted-foreground">?{booking.note}?</p>
      ) : null}
    </Link>
  );
}

export function BookingsView() {
  const t = useT();
  const todayDate = useShopDate();
  const bookings = useBookings({ scope: "upcoming", from: todayDate ?? "" });

  if (bookings.isPending || !todayDate) {
    return <LoadingRows className="min-h-[220px]" />;
  }

  if (bookings.isError) {
    return <ErrorState error={bookings.error} fallback={t("visits.loadError")} />;
  }

  const upcoming = (bookings.data ?? [])
    .slice()
    .sort((a, b) => (a.date === b.date ? a.start - b.start : a.date < b.date ? -1 : 1));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="inline-flex h-9 items-center rounded-xl bg-muted px-3 text-sm font-medium">
            <T k="visits.upcoming" />
          </div>
          <span className="text-sm tabular-nums text-muted-foreground">{upcoming.length}</span>
        </div>
        <Link href="/book" className={cn(buttonVariants({ size: "sm" }), "h-9 rounded-xl")}>
          <T k="nav.book" />
        </Link>
      </div>

      {upcoming.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="size-5" aria-hidden />}
          title={<T k="visits.empty" />}
          description={t("visits.bookService")}
          action={
            <Link href="/book" className={cn(buttonVariants({ size: "sm" }), "rounded-xl")}>
              <T k="nav.book" />
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {upcoming.map((booking) => (
            <BookingCard key={booking.id} booking={booking} />
          ))}
        </div>
      )}
    </div>
  );
}
