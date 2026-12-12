"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  MoreVertical,
  Phone,
  Plus,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

import { AppointmentEditor } from "@/components/barber/appointment-editor";
import { BookingDetailSheet } from "@/components/barber/booking-detail-sheet";
import { MoveSheet } from "@/components/barber/move-sheet";
import { T } from "@/components/i18n/t";
import { NavChildrenMenu } from "@/components/layout/nav-children-menu";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { StatusBadge } from "@/components/ui/status-badge";
import { useAgendaDay } from "@/lib/api/barber-queries";
import { useSetStatus } from "@/lib/api/queries";
import { haptic } from "@/lib/client/haptic";
import { useShopDate } from "@/lib/client/date";
import { addDays, formatPrice, label, weekday } from "@/lib/domain/time";
import {
  isHolding,
  statusActionKey,
  type AgendaBooking,
  type BookingRow,
  type Status,
} from "@/lib/domain/types";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

function compactDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

/** Money compact enough for a third of a phone width; the full value stays in the title. */
function compactUzs(value: number): string {
  if (value >= 1_000_000) {
    const millions = value / 1_000_000;
    return `${millions >= 10 ? Math.round(millions) : millions.toFixed(1).replace(/\.0$/, "")} mln`;
  }
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(value);
}

function Metric({
  labelKey,
  value,
  hint,
  icon: Icon,
}: {
  labelKey: string;
  value: string;
  /** Full value for the native tooltip when `value` is abbreviated. */
  hint?: string;
  icon: typeof Clock;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-card px-2 py-1.5 sm:px-3 sm:py-2">
      <p className="flex min-w-0 items-center gap-1 text-[10px] leading-none text-muted-foreground sm:text-[11px]">
        <Icon className="size-3.5 shrink-0 text-primary sm:size-4" aria-hidden />
        <span className="truncate">
          <T k={labelKey} />
        </span>
      </p>
      <p
        className="mt-1 truncate text-xs leading-none font-semibold tabular-nums sm:text-sm"
        title={hint}
      >
        {value}
      </p>
    </div>
  );
}

/** All the less-used row actions live behind one icon menu. */
function RowMenu({
  booking,
  onChange,
  onMove,
}: {
  booking: AgendaBooking;
  onChange: (booking: AgendaBooking, status: Status) => void;
  onMove: (booking: BookingRow) => void;
}) {
  const t = useT();
  const movable = isHolding(booking.status);
  if (booking.allowedTransitions.length === 0 && !movable) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("common.open")}
            className="shrink-0"
          />
        }
      >
        <MoreVertical className="size-4" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {booking.allowedTransitions.map((status) => (
          <DropdownMenuItem
            key={status}
            onClick={() => onChange(booking, status)}
            className="gap-2"
          >
            {status === "confirmed" ? (
              <Check className="size-4 text-muted-foreground" aria-hidden />
            ) : status === "cancelled" ? (
              <XCircle className="size-4 text-muted-foreground" aria-hidden />
            ) : (
              <CalendarClock className="size-4 text-muted-foreground" aria-hidden />
            )}
            {t(statusActionKey(status, booking.status))}
          </DropdownMenuItem>
        ))}
        {movable ? (
          <DropdownMenuItem onClick={() => onMove(booking)} className="gap-2">
            <CalendarClock className="size-4 text-muted-foreground" aria-hidden />
            <T k="booking.reschedule" />
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function BarberDashboard({ workspaceId }: { workspaceId: string }) {
  const t = useT();
  const today = useShopDate();
  const [date, setDate] = useState("");
  const day = date || today;

  const agenda = useAgendaDay(day, workspaceId);
  const setStatus = useSetStatus();

  const [selected, setSelected] = useState<AgendaBooking | null>(null);
  const [move, setMove] = useState<BookingRow | null>(null);
  const [openNew, setOpenNew] = useState(false);
  const [draftStart, setDraftStart] = useState<number | undefined>();

  const data = agenda.data;
  const bookings = useMemo(
    () => [...(data?.bookings ?? [])].sort((a, b) => a.start - b.start),
    [data],
  );
  const summary = data?.summary;
  const next = summary?.next ? (bookings.find((b) => b.id === summary.next!.id) ?? null) : null;
  const remaining = bookings.filter((booking) => isHolding(booking.status)).length;
  const isToday = Boolean(today) && day === today;

  function shiftDay(delta: number) {
    const base = day;
    if (!base) return;
    setDate(addDays(base, delta));
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (selected || move || openNew) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === "n" || event.key === "N") {
        event.preventDefault();
        setDraftStart(undefined);
        setOpenNew(true);
      } else if (event.key === "t" || event.key === "T") {
        event.preventDefault();
        if (today) setDate(today);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        shiftDay(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        shiftDay(1);
      }
    }

    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, move, openNew, selected, today]);

  function change(booking: AgendaBooking, status: Status) {
    if (status === "cancelled" && !window.confirm(t("visits.cancelAsk"))) return;
    setStatus.mutate(
      { id: booking.id, status },
      {
        onSuccess: () => {
          haptic("success");
          toast.success(
            `${t("work.agenda.toastStatus")}: ${t(statusActionKey(status, booking.status))}`,
          );
        },
        onError: (error) => {
          haptic("error");
          toast.error(t("work.toast.failed"), {
            description: error instanceof Error ? error.message : t("common.tryAgain"),
          });
        },
      },
    );
  }

  function openWalkIn(start?: number) {
    setDraftStart(start);
    setOpenNew(true);
  }

  const minutesToNext = next && data ? next.start - data.nowMinutes : 0;
  const nextWhen = !next
    ? ""
    : !isToday
      ? `${t(`day.${weekday(day)}`)} · ${label(next.start)}`
      : minutesToNext > 0
        ? t("work.dashboard.inMinutes").replace("{minutes}", String(minutesToNext))
        : t("work.dashboard.now");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end gap-1.5">
        <NavChildrenMenu
          item={{
            key: "manage",
            labelKey: "workspace.nav.manage",
            children: [
              {
                key: "schedule",
                href: "/workspace/schedule",
                labelKey: "workspace.nav.schedule",
              },
              {
                key: "services",
                href: "/workspace/services",
                labelKey: "workspace.nav.services",
              },
            ],
          }}
          active={false}
          align="end"
          triggerClassName="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-input bg-background px-2.5 text-sm font-medium transition-colors hover:bg-muted"
          contentClassName="min-w-44"
        />

        <Button
          type="button"
          size="sm"
          className="h-9 flex-1 justify-center px-2.5 sm:flex-none"
          onClick={() => openWalkIn()}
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

      {agenda.isPending ? (
        <div className="space-y-3" aria-hidden>
          <div className="h-20 animate-pulse rounded-xl bg-muted" />
          <div className="h-64 animate-pulse rounded-xl bg-muted" />
        </div>
      ) : agenda.isError ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-8 text-center">
          <p className="text-sm text-destructive">{t("work.agenda.loadError")}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => void agenda.refetch()}
          >
            <T k="common.tryAgain" />
          </Button>
        </div>
      ) : data ? (
        <>
          {next ? (
            <section className="rounded-xl border border-border bg-card p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                    <T k="work.dashboard.nextTitle" />
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-primary tabular-nums">{nextWhen}</p>
                  <p className="mt-2 truncate text-base font-semibold">
                    {next.customerName || "?"}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{next.serviceName}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground tabular-nums">
                    <span className="flex items-center gap-1 font-medium text-foreground">
                      <Clock className="size-3" aria-hidden />
                      {label(next.start)}
                    </span>
                    <span>{compactDuration(next.end - next.start)}</span>
                    <span aria-hidden>·</span>
                    <span>{formatPrice(next.price)}</span>
                    <StatusBadge status={next.status} />
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  {next.customerPhone ? (
                    <a
                      href={`tel:${next.customerPhone.replace(/[^\d+]/g, "")}`}
                      aria-label={t("booking.call")}
                      title={t("booking.call")}
                      className="inline-flex size-8 items-center justify-center rounded-lg border border-input bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      <Phone className="size-3.5" aria-hidden />
                    </a>
                  ) : null}
                  <Button type="button" size="sm" onClick={() => setSelected(next)}>
                    <T k="common.open" />
                  </Button>
                </div>
              </div>
            </section>
          ) : null}

          {summary ? (
            <div className="grid grid-cols-3 gap-2">
              <Metric
                labelKey="common.today"
                value={String(bookings.length)}
                icon={CalendarClock}
              />
              <Metric labelKey="work.dashboard.remaining" value={String(remaining)} icon={Clock} />
              <Metric
                labelKey="work.dashboard.revenue"
                value={`${compactUzs(summary.revenueUzs)} UZS`}
                hint={formatPrice(summary.revenueUzs)}
                icon={Wallet}
              />
            </div>
          ) : null}

          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div
                role="group"
                aria-label={t("work.dashboard.todaySchedule")}
                className="flex min-w-0 flex-1 items-center gap-1.5 sm:max-w-xs"
              >
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="shrink-0"
                  aria-label={t("common.previous")}
                  onClick={() => shiftDay(-1)}
                >
                  <ChevronLeft className="size-4" aria-hidden />
                </Button>
                <div className="flex h-9 min-w-0 flex-1 items-center rounded-md border border-input bg-background">
                  <DatePicker
                    value={day}
                    onChange={(value) => setDate(value || today)}
                    className="h-full min-w-0 flex-1 overflow-hidden border-0 bg-transparent px-2.5"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="shrink-0"
                  aria-label={t("common.next")}
                  onClick={() => shiftDay(1)}
                >
                  <ChevronRight className="size-4" aria-hidden />
                </Button>
              </div>
              <Link
                href="/workspace/appointments"
                className="inline-flex shrink-0 items-center gap-0.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                <T k="work.dashboard.viewCalendar" />
                <ChevronRight className="size-3.5" aria-hidden />
              </Link>
            </div>

            {bookings.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-card/50 px-4 py-10 text-center text-sm text-muted-foreground">
                <T k="work.agenda.noBookings" />
              </div>
            ) : (
              <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
                {bookings.map((booking) => {
                  const isNext = next?.id === booking.id;
                  return (
                    <li
                      key={booking.id}
                      className={cn("flex items-center gap-2 px-3 py-2", isNext && "bg-primary/5")}
                    >
                      <span className="w-11 shrink-0 text-xs font-semibold tabular-nums">
                        {label(booking.start)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelected(booking)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span className="truncate text-sm font-medium">
                            {booking.customerName || "?"}
                          </span>
                          {isNext ? (
                            <span className="shrink-0 rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-semibold uppercase text-primary-foreground">
                              <T k="work.dashboard.nextBadge" />
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <span className="truncate">{booking.serviceName}</span>
                          <span aria-hidden>·</span>
                          <span className="shrink-0 tabular-nums">
                            {formatPrice(booking.price)}
                          </span>
                        </span>
                      </button>
                      <StatusBadge status={booking.status} className="shrink-0" />
                      <RowMenu booking={booking} onChange={change} onMove={setMove} />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      ) : null}

      <BookingDetailSheet
        booking={selected}
        onClose={() => setSelected(null)}
        onMove={(booking) => {
          setSelected(null);
          setMove(booking);
        }}
      />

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
              draft={{ date: day, ...(draftStart !== undefined ? { start: draftStart } : {}) }}
              lockedBarber={workspaceId}
              onClose={() => setOpenNew(false)}
              onSaved={() => {
                setOpenNew(false);
                setDraftStart(undefined);
              }}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
