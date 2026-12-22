"use client";

import { Loader2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { T } from "@/components/i18n/t";
import { message } from "@/components/ui/app-state";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useRescheduleBooking } from "@/lib/api/booking-queries";
import { reschedulePoint } from "@/lib/client/reschedule";
import type { BookingRow } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/use-t";

/** Move one booking to a date + start; the server re-checks the slot. */
export function MoveSheet({ booking, onClose }: { booking: BookingRow; onClose: () => void }) {
  const t = useT();
  const move = useRescheduleBooking();
  const [date, setDate] = useState(booking.date);
  const [time, setTime] = useState(() => {
    const h = Math.floor(booking.start / 60);
    const m = booking.start % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  });
  const point = reschedulePoint(date, time);

  function submit() {
    if (!point) return;
    move.mutate(
      { id: booking.id, ...point },
      {
        onSuccess: () => {
          toast.success(t("visits.rescheduled"));
          onClose();
        },
        onError: (err) =>
          toast.error(t("work.toast.failed"), { description: message(err, t("common.tryAgain")) }),
      },
    );
  }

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
            <SheetTitle>
              <T k="booking.reschedule" />
            </SheetTitle>
            <p className="mt-1 truncate text-sm text-muted-foreground">
              {booking.customerName} · {booking.serviceName}
            </p>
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
        <div className="space-y-4 px-4 py-5">
          <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor="move-date">
              <T k="common.date" />
            </label>
            <DatePicker id="move-date" value={date} onChange={setDate} placeholder={t("common.date")} />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor="move-time">
              <T k="booking.time" />
            </label>
            <Input
              id="move-time"
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
            />
          </div>
          {booking.note ? (
            <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              <span className="font-medium text-foreground/80">{t("common.note")}: </span>
              {booking.note}
            </p>
          ) : null}
          <p className="text-xs text-muted-foreground">
            <T k="booking.rescheduleHint" />
          </p>
          <Button
            type="button"
            className="h-10 w-full"
            onClick={submit}
            disabled={move.isPending || !point}
          >
            {move.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            <T k="common.save" />
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
