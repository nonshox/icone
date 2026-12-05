"use client";

import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Loader2, Phone, Plus, X } from "lucide-react";
import { toast } from "sonner";

import { AppointmentEditor } from "@/components/agenda/appointment-editor";
import { T } from "@/components/i18n/t";
import { message } from "@/components/ui/app-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAgenda, useBookings, useRescheduleBooking, useSetStatus } from "@/lib/api/queries";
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
    case "confirmed": return t("work.agenda.accept");
    case "rejected": return t("work.agenda.reject");
    case "cancelled": return t("work.agenda.cancel");
    case "done": return t("work.agenda.done");
    case "noshow": return t("work.agenda.noshow");
    default: return t(`status.${target}`);
  }
}

function statusTone(status: Status) {
  if (status === "pending") return "bg-amber-500/10 text-amber-700 dark:text-amber-400";
  if (status === "confirmed") return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
  if (status === "done") return "bg-muted text-muted-foreground";
  if (status === "cancelled" || status === "rejected" || status === "noshow") return "bg-muted text-muted-foreground";
  return "bg-muted text-muted-foreground";
}

function MoveSheet({
  booking,
  onClose,
}: {
  booking: BookingRow;
  onClose: () => void;
}) {
  const t = useT();
  const move = useRescheduleBooking();
  const [date, setDate] = useState(booking.date);
  const [time, setTime] = useState(() => {
    const h = Math.floor(booking.start / 60);
    const m = booking.start % 60;
    return `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}`;
  });

  function submit() {
    if (!booking || !date || !/^d{2}:d{2}$/.test(time)) return;
    const [hh, mm] = time.split(":").map(Number);
    const start = hh * 60 + mm;
    move.mutate({ id: booking.id, date, start }, {
      onSuccess: () => { toast.success(t("booking.rescheduled")); onClose(); },
      onError: (err) => toast.error(t("work.toast.failed"), { description: message(err, t("common.tryAgain")) }),
    });
  }

  return (
    <Sheet open onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent className="max-w-[420px]">
        <SheetHeader>
          <div className="min-w-0">
            <SheetTitle><T k="booking.reschedule" /></SheetTitle>
            {booking ? <p className="mt-1 text-sm text-muted-foreground truncate">{booking.customerName} ? {booking.serviceName}</p> : null}
          </div>
          <SheetClose render={<Button type="button" variant="ghost" size="icon-sm" aria-label={t("common.close")} className="shrink-0" />}>
            <X className="size-4" aria-hidden />
          </SheetClose>
        </SheetHeader>
        <div className="space-y-4 px-4 py-5">
          <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor="move-date"><T k="common.date" /></label>
            <Input id="move-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor="move-time"><T k="booking.time" /></label>
            <Input id="move-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
          <p className="text-xs text-muted-foreground"><T k="booking.rescheduleHint" /></p>
          <Button type="button" className="h-10 w-full" onClick={submit} disabled={move.isPending || !date || !time}>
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

  const bookings = useMemo(() => [...(agenda.data ?? [])].sort((a,b) => a.start - b.start), [agenda.data]);
  const pending = bookings.filter((b) => b.status === "pending");
  const active = bookings.filter((b) => b.status === "confirmed");
  const rest = bookings.filter((b) => !["pending","confirmed"].includes(b.status));

  const bookedDays = useMemo(() => {
    const set = new Set<string>();
    for (const b of (all.data ?? [])) if (b.status === "pending" || b.status === "confirmed") set.add(b.date);
    return [...set].sort();
  }, [all.data]);

  const nextBooked = bookedDays.find((d) => d > day) ?? null;
  const prevBooked = [...bookedDays].reverse().find((d) => d < day) ?? null;

  function change(id: string, status: Status) {
    setStatus.mutate({ id, status }, {
      onSuccess: () => toast.success(`${t("work.agenda.toastStatus")}: ${t(`status.${status}`)}`),
      onError: (error) => toast.error(t("work.toast.failed"), { description: message(error, t("common.tryAgain")) }),
    });
  }

  function Row({ booking, showDate }: { booking: BookingRow; showDate?: boolean }) {
    const actions = NEXT[booking.status];
    const phone = booking.customerPhone?.trim();
    return (
      <li className="flex items-start gap-3 px-3 py-2.5">
        <div className="w-12 shrink-0 pt-0.5 text-sm font-medium tabular-nums text-foreground">
          {label(booking.start)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="truncate text-sm font-medium">{booking.customerName || "?"}</span>
            <span className={cn("inline-flex rounded-md px-1.5 py-0.5 text-[11px] font-medium", statusTone(booking.status))}>
              {t(`status.${booking.status}`)}
            </span>
          </div>
          <p className="truncate text-xs text-muted-foreground">
            {[booking.serviceName, showDate ? formatDate(booking.date) : null].filter(Boolean).join(" ? ")}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {phone ? (
            <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="inline-flex size-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={t("booking.call")} title={t("booking.call")}>
              <Phone className="size-3.5" aria-hidden />
            </a>
          ) : null}
          {booking.status === "pending" || booking.status === "confirmed" ? (
            <button type="button" onClick={() => setMove(booking)} className="inline-flex h-8 items-center rounded-lg border border-border px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
              <T k="booking.reschedule" />
            </button>
          ) : null}
          {actions.map((status) => (
            <Button
              key={status}
              type="button"
              size="xs"
              variant={status === "confirmed" || status === "done" ? "default" : "outline"}
              className="h-8 px-2 text-xs"
              disabled={setStatus.isPending}
              onClick={() => change(booking.id, status)}
            >
              {actionLabel(status, t)}
            </Button>
          ))}
        </div>
      </li>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <button type="button" aria-label={t("common.previous")} onClick={() => setDate((d) => addDays(d || today, -1))} className="inline-flex size-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground">
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <div className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-2.5 h-8">
            <CalendarDays className="size-3.5 text-muted-foreground" aria-hidden />
            <input
              type="date"
              value={day}
              onChange={(e) => setDate(e.target.value || today)}
              className="h-full bg-transparent text-sm font-medium outline-none [color-scheme:light] dark:[color-scheme:dark]"
              aria-label={t("common.date")}
            />
          </div>
          <button type="button" aria-label={t("common.next")} onClick={() => setDate((d) => addDays(d || today, 1))} className="inline-flex size-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground">
            <ChevronRight className="size-4" aria-hidden />
          </button>
          {day !== today ? (
            <button type="button" onClick={() => setDate(today)} className="inline-flex h-8 items-center rounded-lg px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
              <T k="common.today" />
            </button>
          ) : null}
        </div>

        <Button type="button" size="sm" className="h-8 px-2.5 text-xs" onClick={() => setOpenNew(true)}>
          <Plus className="size-3.5" aria-hidden />
          <T k="walkin.register" />
        </Button>
      </div>

      {pending.length > 0 ? (
        <section className="rounded-xl border border-amber-500/25 bg-amber-500/[0.04]">
          <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-amber-500/15">
            <h2 className="text-sm font-medium"><T k="work.dashboard.pendingTitle" /></h2>
            <span className="text-xs tabular-nums text-muted-foreground">{pending.length}</span>
          </div>
          <ul className="divide-y divide-amber-500/10">
            {pending.map((b) => <Row key={b.id} booking={b} />)}
          </ul>
        </section>
      ) : null}

      <section className="rounded-xl border border-border bg-card">
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border/70">
          <div className="min-w-0">
            <h2 className="text-sm font-medium truncate">{formatDate(day)}</h2>
            <p className="text-[11px] text-muted-foreground">{bookings.length} {t("nav.bookings").toLowerCase()}</p>
          </div>
          <div className="flex items-center gap-1">
            {prevBooked ? (
              <button type="button" onClick={() => setDate(prevBooked)} className="inline-flex h-7 items-center rounded-md px-2 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground" title={prevBooked}>
                <ChevronLeft className="size-3.5" aria-hidden />{t("common.previous")}
              </button>
            ) : null}
            {nextBooked ? (
              <button type="button" onClick={() => setDate(nextBooked)} className="inline-flex h-7 items-center rounded-md px-2 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground" title={nextBooked}>
                {t("common.next")}<ChevronRight className="size-3.5" aria-hidden />
              </button>
            ) : null}
          </div>
        </div>

        {agenda.isPending ? (
          <div className="px-3 py-6 text-sm text-muted-foreground"><T k="common.loading" /></div>
        ) : agenda.isError ? (
          <div className="px-3 py-6 text-sm text-destructive">{message(agenda.error, t("work.agenda.loadError"))}</div>
        ) : bookings.length === 0 ? (
          <div className="px-3 py-8 text-center text-sm text-muted-foreground">
            <T k="work.agenda.noBookings" />
          </div>
        ) : (
          <ul className="divide-y divide-border/70">
            {active.map((b) => <Row key={b.id} booking={b} />)}
            {rest.map((b) => <Row key={b.id} booking={b} />)}
          </ul>
        )}
      </section>

      {move ? <MoveSheet booking={move} onClose={() => setMove(null)} /> : null}

      <Sheet open={openNew} onOpenChange={setOpenNew}>
        <SheetContent className="flex w-full max-w-[560px] flex-col gap-0 p-0">
          <SheetHeader>
            <SheetTitle><T k="walkin.title" /></SheetTitle>
            <SheetClose render={<Button type="button" variant="ghost" size="icon-sm" aria-label={t("common.close")} />}>
              <X className="size-4" aria-hidden />
            </SheetClose>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <AppointmentEditor draft={{ date: day }} onClose={() => setOpenNew(false)} onSaved={() => setOpenNew(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
