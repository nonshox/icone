"use client";

import { useMemo, useState } from "react";
import {
  CalendarClock,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Phone,
  Plus,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { AppointmentEditor } from "@/components/barber/appointment-editor";
import { T } from "@/components/i18n/t";
import { message } from "@/components/ui/app-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAgenda, useBookings, useSetStatus } from "@/lib/api/queries";
import { useRescheduleBooking } from "@/lib/api/booking-queries";
import { useShopDate } from "@/lib/client/date";
import { formatDate, label } from "@/lib/domain/time";
import type { BookingRow, Status } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

const NEXT: Record<Status, Status[]> = {
  pending: ["confirmed", "rejected"],
  confirmed: ["done", "noshow", "cancelled"],
  rejected: [],
  cancelled: [],
  done: [],
  noshow: [],
};

function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function actionLabel(target: Status, t: (key: string) => string): string {
  switch (target) {
    case "confirmed":
      return t("work.agenda.accept");
    case "rejected":
      return t("work.agenda.reject");
    case "cancelled":
      return t("work.agenda.cancel");
    case "done":
      return t("work.agenda.done");
    case "noshow":
      return t("work.agenda.noshow");
    default:
      return t(`status.${target}`);
  }
}

function statusTone(status: Status) {
  if (status === "pending")
    return "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400";
  if (status === "confirmed")
    return "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
  return "border-border bg-muted/60 text-muted-foreground";
}

function ActionIcon({ status }: { status: Status }) {
  if (status === "confirmed") return <Check className="size-3.5" aria-hidden />;
  if (status === "rejected" || status === "cancelled")
    return <XCircle className="size-3.5" aria-hidden />;
  return null;
}

function MoveSheet({ booking, onClose }: { booking: BookingRow; onClose: () => void }) {
  const t = useT();
  const move = useRescheduleBooking();
  const [date, setDate] = useState(booking.date);
  const [time, setTime] = useState(() => {
    const h = Math.floor(booking.start / 60);
    const m = booking.start % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  });

  function submit() {
    if (!date || !/^d{2}:d{2}$/.test(time)) return;
    const [hh, mm] = time.split(":").map(Number);
    move.mutate(
      { id: booking.id, date, start: hh * 60 + mm },
      {
        onSuccess: () => {
          toast.success(t("booking.rescheduled"));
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
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <SheetContent className="max-w-[420px]">
        <SheetHeader>
          <div className="min-w-0">
            <SheetTitle>
              <T k="booking.reschedule" />
            </SheetTitle>
            <p className="mt-1 text-sm text-muted-foreground truncate">
              {booking.customerName} ? {booking.serviceName}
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
            <Input
              id="move-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor="move-time">
              <T k="booking.time" />
            </label>
            <Input
              id="move-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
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
            disabled={move.isPending || !date || !time}
          >
            {move.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            <T k="common.save" />
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function BarberDashboard() {
  const t = useT();
  const today = useShopDate();
  const [date, setDate] = useState("");
  const day = date || today;
  const agenda = useAgenda(day);
  const all = useBookings();
  const setStatus = useSetStatus();
  const [move, setMove] = useState<BookingRow | null>(null);
  const [openNew, setOpenNew] = useState(false);

  const bookings = useMemo(
    () => [...(agenda.data ?? [])].sort((a, b) => a.start - b.start),
    [agenda.data],
  );
  const pending = bookings.filter((b) => b.status === "pending");
  const active = bookings.filter((b) => b.status === "confirmed");
  const rest = bookings.filter((b) => !["pending", "confirmed"].includes(b.status));

  const bookedDays = useMemo(() => {
    const set = new Set<string>();
    for (const b of all.data ?? [])
      if (b.status === "pending" || b.status === "confirmed") set.add(b.date);
    return [...set].sort();
  }, [all.data]);

  const nextBooked = bookedDays.find((d) => d > day) ?? null;
  const prevBooked = [...bookedDays].reverse().find((d) => d < day) ?? null;

  function change(id: string, status: Status) {
    setStatus.mutate(
      { id, status },
      {
        onSuccess: () => toast.success(`${t("work.agenda.toastStatus")}: ${t(`status.${status}`)}`),
        onError: (error) =>
          toast.error(t("work.toast.failed"), {
            description: message(error, t("common.tryAgain")),
          }),
      },
    );
  }

  function Row({ booking, showDate }: { booking: BookingRow; showDate?: boolean }) {
    const actions = NEXT[booking.status];
    const phone = booking.customerPhone?.trim();
    const note = booking.note?.trim();
    return (
      <li className="px-3 py-3">
        <div className="flex items-start gap-3">
          <div className="w-11 shrink-0 pt-0.5 text-sm font-semibold tabular-nums text-foreground">
            {label(booking.start)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="truncate text-sm font-medium">
                    {booking.customerName || "?"}
                  </span>
                  <Badge
                    variant="outline"
                    className={cn("h-5 px-1.5 text-[10px] font-medium", statusTone(booking.status))}
                  >
                    {t(`status.${booking.status}`)}
                  </Badge>
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {[booking.serviceName, showDate ? formatDate(booking.date) : null]
                    .filter(Boolean)
                    .join(" ? ")}
                </p>
                {note ? (
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground/90">
                    <span className="font-medium text-foreground/70">{t("common.note")}:</span>{" "}
                    {note}
                  </p>
                ) : null}
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {phone ? (
                  <a
                    href={`tel:${phone.replace(/[^d+]/g, "")}`}
                    aria-label={t("booking.call")}
                    title={t("booking.call")}
                    className={cn(
                      "inline-flex size-8 items-center justify-center rounded-lg border border-input bg-background text-sm font-medium shadow-xs transition-all hover:bg-muted hover:text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
                    )}
                  >
                    <Phone className="size-3.5" aria-hidden />
                  </a>
                ) : null}
                {booking.status === "pending" || booking.status === "confirmed" ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-8"
                    onClick={() => setMove(booking)}
                    aria-label={t("booking.reschedule")}
                    title={t("booking.reschedule")}
                  >
                    <CalendarClock className="size-3.5" aria-hidden />
                  </Button>
                ) : null}
              </div>
            </div>

            {actions.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {actions.map((status) => (
                  <Button
                    key={status}
                    type="button"
                    size="sm"
                    variant={status === "confirmed" || status === "done" ? "default" : "outline"}
                    className="h-8 px-2.5 text-xs"
                    disabled={setStatus.isPending}
                    onClick={() => change(booking.id, status)}
                  >
                    <ActionIcon status={status} />
                    {actionLabel(status, t)}
                  </Button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </li>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-9 shrink-0"
            aria-label={t("common.previous")}
            onClick={() => setDate((d) => addDays(d || today, -1))}
          >
            <ChevronLeft className="size-4" aria-hidden />
          </Button>
          <div className="inline-flex h-9 min-w-0 items-center gap-2 rounded-md border border-input bg-background px-2.5 shadow-xs">
            <CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <input
              type="date"
              value={day}
              onChange={(e) => setDate(e.target.value || today)}
              className="h-full min-w-0 w-[8.5rem] bg-transparent text-sm font-medium outline-none [color-scheme:light] dark:[color-scheme:dark]"
              aria-label={t("common.date")}
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-9 shrink-0"
            aria-label={t("common.next")}
            onClick={() => setDate((d) => addDays(d || today, 1))}
          >
            <ChevronRight className="size-4" aria-hidden />
          </Button>
        </div>

        <Button
          type="button"
          size="sm"
          className="h-9 shrink-0 px-2.5"
          onClick={() => setOpenNew(true)}
        >
          <Plus className="size-4" aria-hidden />
          <span className="hidden sm:inline">
            <T k="walkin.register" />
          </span>
          <span className="sm:hidden">
            <T k="common.add" />
          </span>
        </Button>
      </div>

      {pending.length > 0 ? (
        <section className="rounded-xl border border-amber-500/25 bg-amber-500/[0.04]">
          <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-amber-500/15">
            <h2 className="text-sm font-medium">
              <T k="work.dashboard.pendingTitle" />
            </h2>
            <Badge
              variant="outline"
              className="border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400"
            >
              {pending.length}
            </Badge>
          </div>
          <ul className="divide-y divide-amber-500/10">
            {pending.map((b) => (
              <Row key={b.id} booking={b} />
            ))}
          </ul>
        </section>
      ) : null}

      <section className="rounded-xl border border-border bg-card">
        <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-border/70">
          <div className="min-w-0">
            <h2 className="text-sm font-medium truncate">{formatDate(day)}</h2>
            <p className="text-xs text-muted-foreground">{bookings.length}</p>
          </div>
          <div className="flex items-center gap-1">
            {prevBooked ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8"
                onClick={() => setDate(prevBooked)}
                aria-label={t("common.previous")}
                title={t("common.previous")}
              >
                <ChevronLeft className="size-4" aria-hidden />
              </Button>
            ) : null}
            {nextBooked ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8"
                onClick={() => setDate(nextBooked)}
                aria-label={t("common.next")}
                title={t("common.next")}
              >
                <ChevronRight className="size-4" aria-hidden />
              </Button>
            ) : null}
          </div>
        </div>

        {agenda.isPending ? (
          <div className="px-3 py-8 text-sm text-muted-foreground">
            <T k="common.loading" />
          </div>
        ) : agenda.isError ? (
          <div className="px-3 py-8 text-sm text-destructive">
            {message(agenda.error, t("work.agenda.loadError"))}
          </div>
        ) : bookings.length === 0 ? (
          <div className="px-3 py-10 text-center text-sm text-muted-foreground">
            <T k="work.agenda.noBookings" />
          </div>
        ) : (
          <ul className="divide-y divide-border/70">
            {active.map((b) => (
              <Row key={b.id} booking={b} />
            ))}
            {rest.map((b) => (
              <Row key={b.id} booking={b} />
            ))}
          </ul>
        )}
      </section>

      {move ? <MoveSheet booking={move} onClose={() => setMove(null)} /> : null}

      <Sheet open={openNew} onOpenChange={setOpenNew}>
        <SheetContent className="flex w-full max-w-[560px] flex-col gap-0 p-0">
          <SheetHeader>
            <SheetTitle>
              <T k="walkin.title" />
            </SheetTitle>
            <SheetClose
              render={
                <Button type="button" variant="ghost" size="icon" aria-label={t("common.close")} />
              }
            >
              <X className="size-4" aria-hidden />
            </SheetClose>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <AppointmentEditor
              draft={{ date: day }}
              onClose={() => setOpenNew(false)}
              onSaved={() => setOpenNew(false)}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
