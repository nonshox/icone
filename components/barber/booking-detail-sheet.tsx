"use client";

import { CalendarClock, Phone, X } from "lucide-react";
import { toast } from "sonner";

import { T } from "@/components/i18n/t";
import { message } from "@/components/ui/app-state";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { StatusBadge } from "@/components/ui/status-badge";
import { useSetStatus } from "@/lib/api/queries";
import { haptic } from "@/lib/client/haptic";
import { formatDate, formatPrice, label } from "@/lib/domain/time";
import { statusActionKey, type AgendaBooking, type Status } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/use-t";

function ActionButtons({
  booking,
  onDone,
  onMove,
}: {
  booking: AgendaBooking;
  onDone: () => void;
  onMove: (booking: AgendaBooking) => void;
}) {
  const t = useT();
  const setStatus = useSetStatus();
  const actions = booking.allowedTransitions;

  function change(status: Status) {
    if (status === "cancelled" && !window.confirm(t("visits.cancelAsk"))) return;
    setStatus.mutate(
      { id: booking.id, status },
      {
        onSuccess: () => {
          haptic("success");
          toast.success(
            `${t("work.agenda.toastStatus")}: ${t(statusActionKey(status, booking.status))}`,
          );
          onDone();
        },
        onError: (error) => {
          haptic("error");
          toast.error(t("work.toast.failed"), {
            description: message(error, t("common.tryAgain")),
          });
        },
      },
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {actions.map((status, index) => (
        <Button
          key={status}
          type="button"
          size="sm"
          variant={index === 0 ? "default" : status === "cancelled" ? "destructive" : "outline"}
          disabled={setStatus.isPending}
          onClick={() => change(status)}
        >
          {t(statusActionKey(status, booking.status))}
        </Button>
      ))}
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => onMove(booking)}
        disabled={setStatus.isPending}
      >
        <CalendarClock className="size-3.5" aria-hidden />
        <T k="booking.reschedule" />
      </Button>
    </div>
  );
}

/** Booking details and the actions allowed by the domain state machine. */
export function BookingDetailSheet({
  booking,
  onClose,
  onMove,
}: {
  booking: AgendaBooking | null;
  onClose: () => void;
  onMove: (booking: AgendaBooking) => void;
}) {
  const t = useT();
  if (!booking) return null;

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="max-w-[420px]">
        <SheetHeader>
          <div className="min-w-0">
            <SheetTitle className="truncate">{booking.customerName || "?"}</SheetTitle>
            <div className="mt-1 flex items-center gap-2">
              <StatusBadge status={booking.status} />
              <span className="text-xs text-muted-foreground tabular-nums">
                {label(booking.start)}–{label(booking.end)}
              </span>
            </div>
          </div>
          <SheetClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("common.close")}
                className="shrink-0"
              />
            }
          >
            <X className="size-4" aria-hidden />
          </SheetClose>
        </SheetHeader>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-muted-foreground">
                <T k="visits.when" />
              </dt>
              <dd className="mt-0.5 font-medium tabular-nums">
                {formatDate(booking.date)} · {label(booking.start)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">
                <T k="visits.duration" />
              </dt>
              <dd className="mt-0.5 font-medium tabular-nums">{booking.end - booking.start} min</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">
                <T k="visits.price" />
              </dt>
              <dd className="mt-0.5 font-medium tabular-nums">{formatPrice(booking.price)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">
                <T k="booking.barber" />
              </dt>
              <dd className="mt-0.5 font-medium">{booking.barberName}</dd>
            </div>
          </dl>

          {booking.customerPhone ? (
            <a
              href={`tel:${booking.customerPhone.replace(/[^\d+]/g, "")}`}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-input bg-background px-3 text-sm font-medium transition-colors hover:bg-muted"
            >
              <Phone className="size-4 text-muted-foreground" aria-hidden />
              {booking.customerPhone}
            </a>
          ) : null}

          <section>
            <h3 className="text-xs font-medium text-muted-foreground">
              <T k="booking.services" />
            </h3>
            <ul className="mt-1.5 divide-y divide-border rounded-lg border border-border bg-card">
              {(booking.itemDetails.length > 0
                ? booking.itemDetails
                : [
                    {
                      service: booking.service,
                      name: booking.serviceName,
                      price: booking.price,
                      time: booking.serviceTime,
                    },
                  ]
              ).map((item) => (
                <li
                  key={item.service}
                  className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                >
                  <span className="min-w-0 truncate">{item.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {item.time} min · {formatPrice(item.price)}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {booking.note ? (
            <section>
              <h3 className="text-xs font-medium text-muted-foreground">
                <T k="visits.yourNote" />
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">{booking.note}</p>
            </section>
          ) : null}

          {booking.private ? (
            <section>
              <h3 className="text-xs font-medium text-muted-foreground">
                <T k="walkin.note" />
              </h3>
              <p className="mt-1 rounded-lg bg-muted/60 px-3 py-2 text-sm text-muted-foreground">
                {booking.private}
              </p>
            </section>
          ) : null}

          <ActionButtons booking={booking} onDone={onClose} onMove={onMove} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
