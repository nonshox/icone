"use client";

import { useState } from "react";
import { CalendarDays, ChevronRight, Clock } from "lucide-react";
import Link from "next/link";

import { T } from "@/components/i18n/t";
import { useT } from "@/lib/i18n/use-t";
import { EmptyState, ErrorState, LoadingRows } from "@/components/ui/app-state";
import { buttonVariants, Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { useBookings } from "@/lib/api/queries";
import { haptic } from "@/lib/client/haptic";
import { useShopDate } from "@/lib/client/date";
import { formatPrice, label, weekday } from "@/lib/domain/time";
import type { BookingRow } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { useServiceNames } from "./use-service-names";

function BookingCard({ booking }: { booking: BookingRow }) {
  const t = useT();
  const serviceNames = useServiceNames();
  const day = Number(booking.date.slice(8));

  return (
    <Link
      href={`/bookings/${booking.id}`}
      className="group flex items-center gap-3 rounded-[1.25rem] border border-border/70 bg-card p-3 transition-[transform,border-color,background-color] duration-200 hover:border-foreground/15 hover:bg-muted/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-muted/40 sm:p-4 sm:hover:-translate-y-0.5 soft-shadow"
    >
      <span
        aria-hidden
        className="grid h-16 w-14 shrink-0 place-items-center rounded-2xl border border-border/70 bg-gradient-to-b from-card to-muted/50"
      >
        <span className="text-lg leading-none font-semibold tabular-nums">{day}</span>
        <span className="mt-1 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
          {t(`day.${weekday(booking.date)}`).slice(0, 3)}
        </span>
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-semibold">{serviceNames(booking)}</span>
          <StatusBadge status={booking.status} />
        </span>
        <span className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          <span className="truncate">{booking.barberName}</span>
          <span aria-hidden>·</span>
          <span className="shrink-0 tabular-nums">
            {label(booking.start)}–{label(booking.end)}
          </span>
        </span>
        <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3" aria-hidden />
            <span className="tabular-nums">
              {booking.end - booking.start} {t("common.minutes")}
            </span>
          </span>
          {booking.price > 0 ? (
            <span className="font-medium text-foreground tabular-nums">
              {formatPrice(booking.price)}
            </span>
          ) : null}
        </span>
        {booking.note ? (
          <span className="mt-1 line-clamp-1 block text-[11px] text-muted-foreground">
            {booking.note}
          </span>
        ) : null}
      </span>

      <ChevronRight
        className="size-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5"
        aria-hidden
      />
    </Link>
  );
}

export function BookingsView() {
  const t = useT();
  const todayDate = useShopDate();
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const bookings = useBookings({ scope: tab, from: todayDate ?? "" });

  const items = (bookings.data?.pages.flat() ?? []).slice().sort((a, b) => {
    if (tab === "upcoming") return a.date === b.date ? a.start - b.start : a.date < b.date ? -1 : 1;
    return a.date === b.date ? b.start - a.start : a.date > b.date ? -1 : 1;
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="grid w-full grid-cols-2 rounded-full border border-border/70 bg-muted/50 p-1 backdrop-blur-md sm:w-auto">
          {(["upcoming", "past"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                haptic("light");
                setTab(value);
              }}
              className={cn(
                "min-h-9 rounded-full px-4 text-sm font-medium transition-[background-color,color,box-shadow]",
                tab === value
                  ? "bg-card text-foreground soft-shadow"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {value === "upcoming" ? t("visits.upcoming") : t("visits.history")}
            </button>
          ))}
        </div>
        <Link
          href="/book"
          className={cn(buttonVariants({ size: "sm" }), "hidden h-10 rounded-xl sm:inline-flex")}
        >
          <T k="nav.book" />
        </Link>
      </div>

      {bookings.isPending || !todayDate ? (
        <LoadingRows className="min-h-[220px]" />
      ) : bookings.isError ? (
        <ErrorState error={bookings.error} fallback={t("visits.loadError")} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="size-5" aria-hidden />}
          title={tab === "upcoming" ? <T k="visits.empty" /> : <T k="visits.noPast" />}
          description={tab === "upcoming" ? t("visits.bookService") : undefined}
          action={
            tab === "upcoming" ? (
              <Link href="/book" className={cn(buttonVariants({ size: "sm" }), "rounded-xl")}>
                <T k="nav.book" />
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((booking) => (
            <BookingCard key={booking.id} booking={booking} />
          ))}
          {bookings.hasNextPage ? (
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full"
              onClick={() => void bookings.fetchNextPage()}
              disabled={bookings.isFetchingNextPage}
            >
              <T k={bookings.isFetchingNextPage ? "common.loading" : "common.loadMore"} />
            </Button>
          ) : null}
        </div>
      )}
    </div>
  );
}
