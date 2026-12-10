"use client";

import { useMemo, useState } from "react";
import {
  CalendarClock,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  History,
  Loader2,
  Phone,
  Plus,
  X,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

import { AppointmentEditor } from "@/components/barber/appointment-editor";
import { T } from "@/components/i18n/t";
import { message } from "@/components/ui/app-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAgenda, useWorkspaceBookings, useSetStatus } from "@/lib/api/queries";
import { useRescheduleBooking } from "@/lib/api/booking-queries";
import { reschedulePoint } from "@/lib/client/reschedule";
import { useShopDate } from "@/lib/client/date";
import { formatDate, label } from "@/lib/domain/time";
import type { BookingRow, Status } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

const NEXT: Record<Status, Status[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["completed", "no_show", "cancelled"],
  cancelled: [],
  completed: [],
  no_show: [],
};

function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function actionLabel(target: Status, source: Status, t: (key: string) => string): string {
  switch (target) {
    case "confirmed":
      return t("work.agenda.accept");
    case "cancelled":
      return source === "pending" ? t("work.agenda.reject") : t("work.agenda.cancel");
    case "completed":
      return t("work.agenda.done");
    case "no_show":
      return t("work.agenda.noshow");
    default:
      return t(`status.${target}`);
  }
}

function statusTone(status: Status) {
  if (status === "pending") return "border-border bg-muted text-foreground";
  if (status === "confirmed") return "border-border bg-foreground text-background";
  return "border-border bg-muted/60 text-muted-foreground";
}

function ActionIcon({ status }: { status: Status }) {
  if (status === "confirmed") return <Check className="size-3.5" aria-hidden />;
  if (status === "cancelled")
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
  const point = reschedulePoint(date, time);

  function submit() {
    if (!point) return;
    move.mutate(
      { id: booking.id, ...point },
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
            <DatePicker value={date} onChange={setDate} placeholder={t("common.date")} />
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

export function BarberDashboard({ workspaceId }: { workspaceId?: string } = {}) {
  const t = useT();
  const today = useShopDate();
  const [date, setDate] = useState("");
  const day = date || today;
  const agenda = useAgenda(day);
  const all = useWorkspaceBookings();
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
                    href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                    aria-label={t("booking.call")}
                    title={t("booking.call")}
                    className="inline-flex size-8 items-center justify-center rounded-lg border border-input bg-background text-muted-foreground  transition-colors hover:bg-muted hover:text-foreground"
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
                    variant={status === "confirmed" || status === "completed" ? "default" : "outline"}
                    className="h-8 px-2.5 text-xs"
                    disabled={setStatus.isPending}
                    onClick={() => change(booking.id, status)}
                  >
                    <ActionIcon status={status} />
                    {actionLabel(status, booking.status, t)}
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
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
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
          <div className="flex h-9 min-w-0 flex-1 items-center rounded-md border border-input bg-background ">
            <DatePicker
              value={day}
              onChange={(v) => setDate(v || today)}
              className="h-full min-w-0 flex-1 overflow-hidden border-0 bg-transparent px-2.5 "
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

        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            className="h-9 flex-1 justify-center px-2.5 sm:flex-none"
            aria-label={t("workspace.nav.appointments")}
            render={<Link href="/workspace/appointments" />}
          >
            <History className="size-4" aria-hidden />
            <span className="hidden sm:inline">
              <T k="workspace.nav.appointments" />
            </span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            className="h-9 flex-1 justify-center px-2.5 sm:flex-none"
            aria-label={t("workspace.nav.schedule")}
            render={<Link href="/workspace/schedule" />}
          >
            <CalendarDays className="size-4" aria-hidden />
            <span className="hidden sm:inline">
              <T k="workspace.nav.schedule" />
            </span>
          </Button>

          <Button
            type="button"
            size="sm"
            className="h-9 flex-1 justify-center px-2.5 sm:flex-none"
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
      </div>

      {pending.length > 0 ? (
        <section className="rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-border/70">
            <h2 className="text-sm font-medium">
              <T k="work.dashboard.pendingTitle" />
            </h2>
            <Badge
              variant="outline"
              className="border-border bg-muted text-foreground"
            >
              {pending.length}
            </Badge>
          </div>
          <ul className="divide-y divide-border">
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
              lockedBarber={workspaceId}
              onClose={() => setOpenNew(false)}
              onSaved={() => setOpenNew(false)}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
