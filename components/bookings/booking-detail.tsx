"use client";
import { displayPlaceName } from "@/lib/utils";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, CalendarPlus, Clock, Loader2, MapPin, Navigation, Star } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { T } from "@/components/i18n/t";
import { useT } from "@/lib/i18n/use-t";
import { EmptyState, ErrorState, FormError, LoadingRows, message } from "@/components/ui/app-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { StatusBadge } from "@/components/ui/status-badge";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api/client";
import {
  bookingKeys,
  useBarbers,
  useBooking,
  useCreateReview,
  useProfile,
  useSetStatus,
} from "@/lib/api/queries";
import { useShopClock } from "@/lib/client/date";
import {
  canCustomerCancelAt,
  formatDate,
  formatPrice,
  label,
  shopInstant,
} from "@/lib/domain/time";
import { CANCELLABLE, type BookingRow } from "@/lib/domain/types";
import { bookingHref } from "@/lib/navigation";
import { RebookButton } from "./rebook-button";
import { RescheduleControl } from "./reschedule-control";
import { useServiceNames } from "./use-service-names";

/** RFC 5545 text escaping for one calendar property. */
function icsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** A downloadable calendar event at the real Tashkent instant. */
function calendarHref(
  row: BookingRow,
  summary: string,
  description: string,
  location: string,
): string {
  const stamp = (ms: number) =>
    new Date(ms)
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//icone//booking//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${row.id}@icone.uz`,
    `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(shopInstant(row.date, row.start))}`,
    `DTEND:${stamp(shopInstant(row.date, row.end))}`,
    `SUMMARY:${icsText(summary)}`,
    `DESCRIPTION:${icsText(description)}`,
    ...(location ? [`LOCATION:${icsText(location)}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.join("\r\n"))}`;
}

export function BookingDetail({ id, token }: { id: string; token?: string }) {
  const t = useT();
  const clock = useShopClock();
  const visit = useBooking(id, token);
  const barbers = useBarbers();
  const setStatus = useSetStatus();
  const review = useCreateReview();
  const profile = useProfile();
  const serviceNames = useServiceNames();
  const queryClient = useQueryClient();
  const [rate, setRate] = useState("5");
  const [note, setNote] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const row = visit.data;

  // A guest manage link has no session, so the token travels with the request.
  const cancelGuest = useMutation({
    mutationFn: () =>
      api(`/api/bookings/${encodeURIComponent(id)}?token=${encodeURIComponent(token ?? "")}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "cancelled" }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: bookingKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: ["bookings"] });
    },
  });
  const cancelling = token ? cancelGuest.isPending : setStatus.isPending;

  function cancelVisit(visit: BookingRow) {
    if (!window.confirm(t("visits.cancelAsk"))) return;

    setActionError(null);
    if (token) {
      cancelGuest.mutate(undefined, {
        onSuccess: () =>
          toast.success(t("visits.cancelled"), {
            description: `${formatDate(visit.date)} ${label(visit.start)}`,
          }),
        onError: (error) => {
          const text = message(error, t("auth.tryAgain"));
          setActionError(text);
          toast.error(t("visits.cancelFailed"), { description: text });
        },
      });
      return;
    }

    setStatus.mutate(
      { id: visit.id, status: "cancelled" },
      {
        onSuccess: () =>
          toast.success(t("visits.cancelled"), {
            description: `${formatDate(visit.date)} ${label(visit.start)}`,
          }),
        onError: (error) => {
          const text = message(error, t("auth.tryAgain"));
          setActionError(text);
          toast.error(t("visits.cancelFailed"), { description: text });
        },
      },
    );
  }

  function submitReview(visit: BookingRow) {
    setActionError(null);
    review.mutate(
      { booking: visit.id, rate: Number(rate), note: note.trim() },
      {
        onSuccess: () => toast.success(t("visits.reviewThanks")),
        onError: (error) => {
          const text = message(error, t("visits.tryShort"));
          setActionError(text);
          toast.error(t("visits.reviewFailed"), { description: text });
        },
      },
    );
  }

  if (visit.isPending || !clock) {
    return <LoadingRows count={3} rowClassName="h-24 w-full" />;
  }

  if (visit.isError) {
    return (
      <ErrorState
        error={visit.error}
        fallback={t("visits.loadError")}
        title={t("visits.loadFailed")}
      />
    );
  }

  if (!row) {
    return (
      <EmptyState
        title={t("visits.notFound")}
        description={t("visits.tryShort")}
        action={
          <Link href="/bookings" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <T k="nav.myVisits" />
          </Link>
        }
      />
    );
  }

  const barber = barbers.data?.find((b) => b.id === row.barber);
  const isStaff = profile.data?.role === "barber" || profile.data?.role === "admin";
  const cutoff = barber?.cutoff ?? 120;
  const insideCustomerWindow = canCustomerCancelAt(row.date, row.start, clock, cutoff);
  const canCancel = CANCELLABLE.includes(row.status) && (isStaff || insideCustomerWindow);
  const canRebook =
    row.status === "completed" || row.status === "no_show" || row.status === "cancelled";
  const canReview = row.status === "completed" && !row.reviewed;
  const locationText = barber
    ? [
        displayPlaceName(barber.district),
        displayPlaceName(barber.city),
        displayPlaceName(barber.region),
      ]
        .filter(Boolean)
        .join(", ")
    : "";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {canRebook ? (
          <RebookButton booking={row} />
        ) : (
          <Link
            href={`${bookingHref({ id: row.barber, slug: barber?.slug })}&services=${encodeURIComponent(
              (row.items.length > 0 ? row.items : [row.service]).join(","),
            )}`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <T k="visits.bookAgain" />
          </Link>
        )}
        {row.status !== "cancelled" && row.status !== "no_show" ? (
          <a
            href={calendarHref(
              row,
              serviceNames(row),
              `${row.barberName}${row.customerName ? ` · ${row.customerName}` : ""}`,
              locationText,
            )}
            download={`icone-${row.date}.ics`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <CalendarPlus className="size-3.5" aria-hidden />
            <T k="visits.addToCalendar" />
          </a>
        ) : null}
      </div>

      <FormError text={actionError} />

      {token ? (
        <p className="rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
          <T k="visits.guestNotice" />
        </p>
      ) : null}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="text-xl">{serviceNames(row)}</CardTitle>
              <CardDescription>· {row.barberName}</CardDescription>
            </div>
            <StatusBadge status={row.status} />
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="eyebrow">
                <T k="visits.when" />
              </dt>
              <dd className="mt-1 flex items-center gap-2 text-sm font-medium">
                <CalendarDays className="size-4 text-brand-strong" aria-hidden />
                <span className="tabular-nums">
                  {formatDate(row.date)} · {label(row.start)}–{label(row.end)}
                </span>
              </dd>
            </div>
            <div>
              <dt className="eyebrow">
                <T k="visits.duration" />
              </dt>
              <dd className="mt-1 flex items-center gap-2 text-sm font-medium">
                <Clock className="size-4 text-brand-strong" aria-hidden />
                {row.end - row.start} {t("common.minutes")}
              </dd>
            </div>
            <div>
              <dt className="eyebrow">
                <T k="visits.price" />
              </dt>
              <dd className="mt-1 text-sm font-medium tabular-nums">{formatPrice(row.price)}</dd>
            </div>
          </dl>

          {barber && (barber.city || (barber.lat && barber.lng)) ? (
            <>
              <Separator />
              <div className="space-y-2">
                <p className="eyebrow">
                  <T k="work.settings.location" />
                </p>
                <div className="flex items-start gap-2 text-sm">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-brand-strong" aria-hidden />
                  <div className="min-w-0">
                    <p className="font-medium text-foreground">
                      {[
                        displayPlaceName(barber.district),
                        displayPlaceName(barber.city),
                        displayPlaceName(barber.region),
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                    {barber.entrance ? (
                      <p className="mt-1 text-muted-foreground">
                        <span className="font-medium text-foreground/80">
                          <T k="barber.entrance" />:
                        </span>{" "}
                        {barber.entrance}
                      </p>
                    ) : null}
                  </div>
                </div>
                {(() => {
                  const q = [
                    displayPlaceName(barber.district),
                    displayPlaceName(barber.city),
                    displayPlaceName(barber.region),
                  ]
                    .filter(Boolean)
                    .join(", ");
                  const google =
                    barber.lat && barber.lng
                      ? `https://www.google.com/maps/dir/?api=1&destination=${barber.lat},${barber.lng}`
                      : q
                        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
                        : "";
                  const yandex =
                    barber.lat && barber.lng
                      ? `https://yandex.com/maps/?rtext=~${barber.lat},${barber.lng}&rtt=auto`
                      : q
                        ? `https://yandex.com/maps/?text=${encodeURIComponent(q)}`
                        : "";
                  return google || yandex ? (
                    <div className="flex flex-wrap items-center gap-4">
                      {google ? (
                        <a
                          href={google}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-strong hover:underline"
                        >
                          <Navigation className="size-4" aria-hidden />
                          <T k="map.directions" />
                        </a>
                      ) : null}
                      {yandex ? (
                        <a
                          href={yandex}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-strong hover:underline"
                        >
                          <Navigation className="size-4" aria-hidden />
                          Yandex Maps
                        </a>
                      ) : null}
                    </div>
                  ) : null;
                })()}
              </div>
            </>
          ) : null}

          {row.note ? (
            <>
              <Separator />
              <div>
                <p className="eyebrow">
                  <T k="visits.yourNote" />
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{row.note}</p>
              </div>
            </>
          ) : null}

          {canCancel ? (
            <>
              <Separator />
              <div className="space-y-3">
                {token ? null : <RescheduleControl booking={row} />}
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="outline" disabled={cancelling} onClick={() => cancelVisit(row)}>
                    {cancelling ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
                    <T k="visits.cancel" />
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    {insideCustomerWindow
                      ? t("visits.cancelHint").replace("{minutes}", String(cutoff))
                      : t("visits.cancelHintLate").replace("{minutes}", String(cutoff))}
                  </p>
                </div>
              </div>
            </>
          ) : null}

          {canReview && !token ? (
            <div className="space-y-4">
              <Separator />
              <div>
                <h2 className="flex items-center gap-2 text-base font-medium">
                  <Star className="size-4 text-brand-strong" aria-hidden />
                  <T k="visits.reviewTitle" />
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">{t("visits.reviewQuestion")}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium">
                  <T k="visits.rating" />
                </span>
                <div
                  role="radiogroup"
                  aria-label={t("visits.rating")}
                  className="flex items-center"
                >
                  {[1, 2, 3, 4, 5].map((value) => (
                    <Button
                      key={value}
                      type="button"
                      size="icon"
                      variant="ghost"
                      role="radio"
                      aria-checked={Number(rate) === value}
                      aria-label={`${value} ${t(value === 1 ? "visits.star" : "visits.stars")}`}
                      onClick={() => setRate(String(value))}
                      className="size-9"
                    >
                      <Star
                        className={`size-5 ${Number(rate) >= value ? "fill-brand text-brand-strong" : "text-muted-foreground"}`}
                        aria-hidden
                      />
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor={`note-${row.id}`}>
                  <T k="visits.note" />
                </Label>
                <Textarea
                  id={`note-${row.id}`}
                  value={note}
                  maxLength={280}
                  placeholder={t("visits.reviewPlaceholder")}
                  onChange={(event) => setNote(event.target.value)}
                />
              </div>

              <Button disabled={review.isPending} onClick={() => submitReview(row)}>
                {review.isPending ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden />
                ) : null}
                <T k="visits.postReview" />
              </Button>
            </div>
          ) : null}

          {row.reviewed ? (
            <>
              <Separator />
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Star className="size-4 text-brand-strong" aria-hidden />
                <T k="visits.reviewedThis" />
              </p>
            </>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
