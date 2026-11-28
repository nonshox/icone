"use client";

import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  Settings2,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { AppointmentEditor, type AppointmentDraft } from "./appointment-editor";

import {
  EmptyState,
  ErrorState,
  LoadingRows,
  message,
  panelClass,
} from "@/components/barber/barber-ui";
import { T } from "@/components/i18n/t";
import { useT } from "@/lib/i18n/use-t";
import { StatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useAgenda,
  useAvailability,
  useBarbers,
  useSetStatus,
} from "@/lib/api/queries";
import { useWalkinServices } from "@/lib/api/walkin-queries";
import { useShopDate } from "@/lib/client/date";
import { addDays, formatDate, label, weekday } from "@/lib/domain/time";
import type { Role, Status } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

/** Only the transitions the domain actually accepts. */
const NEXT: Record<Status, Status[]> = {
  pending: ["confirmed", "rejected", "cancelled"],
  confirmed: ["done", "noshow", "cancelled"],
  rejected: [],
  cancelled: [],
  done: [],
  noshow: [],
};

const ACTION_KEY: Record<Status, string> = {
  pending: "work.agenda.accept",
  confirmed: "work.agenda.done",
  rejected: "",
  cancelled: "",
  done: "",
  noshow: "",
};

type View = "day" | "week" | "month";

const VIEWS: ReadonlyArray<{ id: View; key: string }> = [
  { id: "day", key: "work.agenda.view.day" },
  { id: "week", key: "work.agenda.view.week" },
  { id: "month", key: "work.agenda.view.month" },
];

/* ------------------------------------------------------------ date helpers */

/** Monday-based first day of the week containing `date`. */
function mondayOf(date: string): string {
  return addDays(date, -((weekday(date) + 6) % 7));
}

function firstOfMonth(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

function shiftMonth(date: string, delta: number): string {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7)) - 1 + delta;
  const next = new Date(Date.UTC(year, month, 1));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

function daysInMonth(date: string): number {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function monthKey(date: string): string {
  return `work.agenda.month.${Number(date.slice(5, 7))}`;
}

/* -------------------------------------------------------------- grid cells */

function DayCell({
  date,
  barber,
  selected,
  today,
  outside,
  compact,
  onSelect,
  onAdd,
}: {
  date: string;
  barber: string;
  selected: boolean;
  today: string;
  outside: boolean;
  compact: boolean;
  onSelect: (date: string) => void;
  onAdd: (date: string) => void;
}) {
  const agenda = useAgenda(outside ? "" : date, barber);
  const t = useT();
  const bookings = agenda.data ?? [];
  const count = bookings.length;
  const pending = bookings.filter((row) => row.status === "pending").length;
  const day = Number(date.slice(8, 10));

  if (outside) {
    return (
      <div
        aria-hidden
        className={cn(
          compact
            ? "aspect-square rounded-lg border border-transparent"
            : "min-h-20 rounded-xl border border-transparent",
        )}
      />
    );
  }

  const ariaLabel = `${t("work.agenda.selectDay")} ${formatDate(date)}. ${t("work.agenda.bookings")}: ${count}`;
  const addLabel = `${t("common.add")} ${t("nav.appointments")} · ${formatDate(date)}`;

  return (
    <div className="relative min-w-0">
      <button
        type="button"
        aria-label={ariaLabel}
        title={ariaLabel}
        aria-pressed={selected}
        onClick={() => onSelect(date)}
        className={cn(
          "w-full text-left transition-colors hover:bg-muted",
          compact
            ? "relative aspect-square rounded-lg border border-border"
            : "flex min-h-20 min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-border bg-card p-2 text-center",
          selected && "border-brand-strong bg-muted",
          date === today && "ring-1 ring-brand-strong/50",
        )}
      >
        {compact ? (
          <span className="absolute left-1 top-0.5 text-xs tabular-nums">{day}</span>
        ) : (
          <>
            <span className="w-full truncate text-[10px] uppercase tracking-wide text-muted-foreground">
              <T k={`day.${weekday(date)}`} />
            </span>
            <span className="text-lg font-semibold tabular-nums">{day}</span>
          </>
        )}
        {agenda.isPending ? (
          <Loader2
            className={cn(
              "animate-spin text-muted-foreground",
              compact ? "absolute bottom-1 right-1 size-3" : "size-3",
            )}
            aria-hidden
          />
        ) : agenda.isError ? (
          <span
            title={t("work.agenda.dayError")}
            className={cn(
              "text-xs text-destructive",
              compact ? "absolute bottom-1 right-1" : "",
            )}
          >
            !
          </span>
        ) : compact ? (
          count > 0 ? (
            <span className="absolute bottom-1 right-1 min-w-4 rounded bg-muted px-0.5 text-center text-[10px] font-medium tabular-nums text-foreground">
              {count}
            </span>
          ) : null
        ) : (
          <span className="text-xs text-muted-foreground tabular-nums">
            {count > 0 ? count : "—"}
          </span>
        )}
        {pending > 0 ? (
          <span
            aria-hidden
            className={cn(
              "rounded-full bg-brand",
              compact
                ? "absolute bottom-1 left-1 size-1.5"
                : "size-1.5",
            )}
          />
        ) : null}
      </button>
      <button
        type="button"
        aria-label={addLabel}
        title={addLabel}
        onClick={() => onAdd(date)}
        className={cn(
          "absolute right-0.5 top-0.5 z-10 grid place-items-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
          compact ? "size-5" : "size-6",
        )}
      >
        <Plus className={compact ? "size-3" : "size-3.5"} aria-hidden />
      </button>
    </div>
  );
}

/* ---------------------------------------------------------- quick slots */

/**
 * Real open times for the chosen chair and day. Clicking one opens the same
 * editor prefilled with that date, service and start — there is no second
 * booking form and no invented time grid.
 */
function QuickSlots({
  date,
  barber,
  onPick,
}: {
  date: string;
  barber: string;
  onPick: (input: { start: number; service: string }) => void;
}) {
  const services = useWalkinServices(barber);
  const first = (services.data ?? []).find((row) => row.active && row.assigned);
  const slots = useAvailability({
    barber,
    date,
    services: first ? [first.id] : [],
  });
  const rows = slots.data ?? [];

  if (services.isPending || slots.isFetching) {
    return <LoadingRows count={1} />;
  }
  if (!first || rows.length === 0) return null;

  return (
    <div className="rounded-xl border border-border bg-background p-3">
      <p className="text-xs text-muted-foreground">
        <T k="booking.time" />
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {rows.slice(0, 16).map((slot) => (
          <Button
            key={slot.start}
            type="button"
            size="xs"
            variant="outline"
            onClick={() => onPick({ start: slot.start, service: first.id })}
          >
            {slot.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ screen */

export function AgendaView({
  role,
  canPickBarber = false,
  ownBarberId = "",
}: {
  role: Role;
  canPickBarber?: boolean;
  ownBarberId?: string;
}) {
  const shopDate = useShopDate();
  const params = useSearchParams();
  const linkDate = params.get("date") ?? "";
  const linkBarber = params.get("barber") ?? "";
  const linkStart = params.get("start");
  const linkService = params.get("service") ?? "";
  const linkBooking = params.get("booking") ?? "";
  const linkSource = params.get("source") ?? "";

  const [chosenDate, setChosenDate] = useState(linkDate);
  const date = chosenDate || shopDate;
  const [view, setView] = useState<View>("day");
  const [barber, setBarber] = useState(linkBarber);
  const [draft, setDraft] = useState<AppointmentDraft | null>(null);
  const openedLink = useRef("");
  const barbers = useBarbers();
  const setStatus = useSetStatus();
  const t = useT();

  const ownChair = Boolean(ownBarberId);
  const firstBarber = barbers.data?.[0]?.id ?? "";
  // A staff account promoted to "barber" may own no chair at all. The API
  // needs an explicit barber id for those accounts, so pick a real one.
  const barberFilter =
    barber ||
    ownBarberId ||
    (role !== "admin" && canPickBarber ? firstBarber : "");
  const needsBarberFilter = role !== "admin" && canPickBarber && !ownBarberId;
  // Don't ask for an unscoped calendar before we can name a real barber.
  const agendaDate = needsBarberFilter && barbers.isPending ? "" : date;

  // Deep links from the waitlist and from booking notices open the same editor.
  // The ref keeps a closed editor closed even while the URL still holds params.
  useEffect(() => {
    const key = `${linkDate}|${linkBarber}|${linkStart ?? ""}|${linkService}|${linkSource}`;
    if (!linkDate && !linkBarber && linkStart === null && !linkService && !linkSource) {
      return;
    }
    if (openedLink.current === key) return;
    openedLink.current = key;
    const parsedStart =
      linkStart !== null && /^\d+$/.test(linkStart) ? Number(linkStart) : undefined;
    setDraft({
      barber: linkBarber || barberFilter || undefined,
      date: linkDate || shopDate || undefined,
      start: parsedStart,
      service: linkService || undefined,
      source:
        linkSource === "phone" ||
        linkSource === "manual" ||
        linkSource === "walkin"
          ? linkSource
          : undefined,
    });
  }, [linkDate, linkBarber, linkStart, linkService, linkSource, barberFilter, shopDate]);

  const agenda = useAgenda(agendaDate, barberFilter);
  const bookings = agenda.data ?? [];
  const pending = bookings.filter((row) => row.status === "pending").length;
  const confirmed = bookings.filter((row) => row.status === "confirmed").length;
  const done = bookings.filter((row) => row.status === "done").length;

  const weekStart = date ? mondayOf(date) : "";
  const weekDays = weekStart
    ? Array.from({ length: 7 }, (_, index) => addDays(weekStart, index))
    : [];
  const monthCells = date
    ? (() => {
        const first = firstOfMonth(date);
        const start = mondayOf(first);
        const count = Math.ceil(
          ((weekday(first) + 6) % 7 + daysInMonth(first)) / 7,
        ) * 7;
        return Array.from({ length: count }, (_, index) => addDays(start, index));
      })()
    : [];

  function selectDay(value: string) {
    setChosenDate(value);
    setView("day");
  }

  function openEditor(input: { date?: string; start?: number; service?: string } = {}) {
    setDraft({
      barber: barberFilter || undefined,
      date: input.date || date || shopDate || undefined,
      start: input.start,
      service: input.service,
    });
  }

  function shift(delta: number) {
    if (!date) return;
    if (view === "week") {
      setChosenDate(addDays(mondayOf(date), delta * 7));
    } else if (view === "month") {
      setChosenDate(shiftMonth(firstOfMonth(date), delta));
    } else {
      setChosenDate(addDays(date, delta));
    }
  }

  function change(id: string, status: Status) {
    setStatus.mutate(
      { id, status },
      {
        onSuccess: () =>
          toast.success(
            `${t("work.agenda.toastStatus")}: ${t(`status.${status}`)}`,
          ),
        onError: (error) =>
          toast.error(t("work.toast.failed"), {
            description: message(error, t("common.tryAgain")),
          }),
      },
    );
  }

  const heading = !date
    ? t("work.agenda.pickDay")
    : view === "day"
      ? formatDate(date)
      : view === "week"
        ? `${t("work.agenda.weekOf")} ${weekStart.slice(8)}–${addDays(weekStart, 6).slice(8)} ${t(monthKey(addDays(weekStart, 6)))} ${addDays(weekStart, 6).slice(0, 4)}`
        : `${t(monthKey(date))} ${date.slice(0, 4)}`;

  const hint =
    view === "week"
      ? t("work.agenda.weekHint")
      : view === "month"
        ? t("work.agenda.monthHint")
        : t(ownChair ? "work.agenda.forChair" : "work.agenda.forAll");

  return (
    <div className="space-y-4">
      {/* ---------------------------------------------------------- toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="agenda-date">
              <T k="common.date" />
            </Label>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                size="icon-sm"
                variant="outline"
                aria-label={`${t("work.agenda.prev")} ${t(`work.agenda.view.${view}`)}`}
                disabled={!date}
                onClick={() => shift(-1)}
              >
                <ChevronLeft className="size-3.5" aria-hidden />
              </Button>
              <Input
                id="agenda-date"
                type="date"
                value={date}
                onChange={(event) => setChosenDate(event.target.value)}
                className="h-9 w-40"
              />
              <Button
                type="button"
                size="icon-sm"
                variant="outline"
                aria-label={`${t("work.agenda.next")} ${t(`work.agenda.view.${view}`)}`}
                disabled={!date}
                onClick={() => shift(1)}
              >
                <ChevronRight className="size-3.5" aria-hidden />
              </Button>
            </div>
          </div>

          {canPickBarber ? (
            <div className="space-y-1.5">
              <Label htmlFor="agenda-barber">
                <T k="booking.barber" />
              </Label>
              <Select
                value={barber || ownBarberId || "all"}
                onValueChange={(value) =>
                  setBarber(value === "all" ? "" : String(value))
                }
              >
                <SelectTrigger id="agenda-barber" className="h-9 w-52">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">
                    <T k="work.agenda.allBarbers" />
                  </SelectItem>
                  {(barbers.data ?? []).map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <span className="block text-xs text-muted-foreground">
              <T k="work.agenda.viewLabel" />
            </span>
            <div
              role="group"
              aria-label={t("work.agenda.viewLabel")}
              className="flex gap-0.5 rounded-lg border border-border bg-card p-0.5"
            >
              {VIEWS.map((item) => (
                <Button
                  key={item.id}
                  type="button"
                  size="sm"
                  variant={view === item.id ? "secondary" : "ghost"}
                  aria-pressed={view === item.id}
                  onClick={() => setView(item.id)}
                >
                  <T k={item.key} />
                </Button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="lg" onClick={() => openEditor()}>
            <Plus className="size-4" aria-hidden />
            <T k="walkin.submit" />
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
        <span>
          <T k="status.pending" />:{" "}
          <span className="font-medium text-foreground tabular-nums">{pending}</span>
        </span>
        <span>
          <T k="status.confirmed" />:{" "}
          <span className="font-medium text-foreground tabular-nums">
            {confirmed}
          </span>
        </span>
        <span>
          <T k="status.done" />:{" "}
          <span className="font-medium text-foreground tabular-nums">{done}</span>
        </span>
      </div>

      {draft ? (
        <AppointmentEditor
          key={`${draft.barber ?? ""}|${draft.date ?? ""}|${draft.start ?? ""}|${draft.service ?? ""}`}
          draft={draft}
          onClose={() => setDraft(null)}
        />
      ) : null}

      {/* ------------------------------------------------------------ grid */}
      <Card className={panelClass}>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <CardTitle>{heading}</CardTitle>
              <CardDescription>{hint}</CardDescription>
            </div>
            {view === "day" && ownChair ? (
              <Link
                href="/agenda/me"
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <Settings2 className="size-3.5" aria-hidden />
                <T k="work.agenda.chairSettings" />
              </Link>
            ) : null}
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {!date || agenda.isPending ? (
            <LoadingRows count={3} />
          ) : view === "week" ? (
            <div className="grid min-w-[720px] grid-cols-7 gap-2">
              {weekDays.map((day) => (
                <DayCell
                  key={day}
                  date={day}
                  barber={barberFilter}
                  selected={day === (chosenDate || shopDate)}
                  today={shopDate}
                  outside={false}
                  compact={false}
                  onSelect={selectDay}
                  onAdd={(value) => openEditor({ date: value })}
                />
              ))}
            </div>
          ) : view === "month" ? (
            <div className="min-w-[520px] space-y-1">
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: 7 }, (_, index) => {
                  const name = t(`day.${(index + 1) % 7}`);
                  return (
                    <div
                      key={index}
                      title={name}
                      className="truncate text-center text-[10px] uppercase tracking-wide text-muted-foreground"
                    >
                      {name.slice(0, 2)}
                    </div>
                  );
                })}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {monthCells.map((day) => (
                  <DayCell
                    key={day}
                    date={day}
                    barber={barberFilter}
                    selected={day === (chosenDate || shopDate)}
                    today={shopDate}
                    outside={day.slice(0, 7) !== date.slice(0, 7)}
                    compact
                    onSelect={selectDay}
                    onAdd={(value) => openEditor({ date: value })}
                  />
                ))}
              </div>
            </div>
          ) : agenda.isError ? (
            <ErrorState
              error={agenda.error}
              fallback={t("work.agenda.loadError")}
            />
          ) : (
            <div className="space-y-3">
              {barberFilter && date ? (
                <QuickSlots
                  date={date}
                  barber={barberFilter}
                  onPick={({ start, service }) =>
                    openEditor({ start, service })
                  }
                />
              ) : null}

              {bookings.length === 0 ? (
                <EmptyState
                  icon={<CalendarDays className="size-5" aria-hidden />}
                  title={t("work.agenda.noBookings")}
                  description={t("work.agenda.dayOpen")}
                  action={
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => openEditor()}
                    >
                      <Plus className="size-3.5" aria-hidden />
                      <T k="walkin.submit" />
                    </Button>
                  }
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>
                        <T k="common.time" />
                      </TableHead>
                      <TableHead>
                        <T k="common.member" />
                      </TableHead>
                      <TableHead>
                        <T k="booking.service" />
                      </TableHead>
                      <TableHead>
                        <T k="common.status" />
                      </TableHead>
                      <TableHead className="text-right">
                        <T k="work.agenda.actions" />
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bookings.map((booking) => (
                      <TableRow
                        key={booking.id}
                        aria-current={
                          linkBooking === booking.id ? "true" : undefined
                        }
                        className={cn(
                          linkBooking === booking.id &&
                            "bg-muted ring-1 ring-border",
                        )}
                      >
                        <TableCell className="font-medium tabular-nums">
                          {label(booking.start)}–{label(booking.end)}
                        </TableCell>
                        <TableCell>
                          <span className="font-medium">
                            {booking.customerName}
                          </span>
                          {booking.customerPhone ? (
                            <span className="block text-xs text-muted-foreground">
                              {booking.customerPhone}
                            </span>
                          ) : null}
                        </TableCell>
                        <TableCell>
                          {booking.serviceName || "—"}
                          <span className="text-muted-foreground">
                            {" "}· {booking.barberName}
                          </span>
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={booking.status} />
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex flex-wrap justify-end gap-1">
                            {NEXT[booking.status].map((target) => (
                              <Button
                                key={target}
                                size="xs"
                                variant={
                                  target === "rejected" ||
                                  target === "cancelled" ||
                                  target === "noshow"
                                    ? "destructive"
                                    : target === "done"
                                      ? "secondary"
                                      : "outline"
                                }
                                disabled={setStatus.isPending}
                                onClick={() => change(booking.id, target)}
                              >
                                {target === "confirmed" || target === "done" ? (
                                  <T k={ACTION_KEY[target]} />
                                ) : target === "rejected" ? (
                                  <T k="work.agenda.reject" />
                                ) : target === "cancelled" ? (
                                  <T k="work.agenda.cancel" />
                                ) : (
                                  <T k="work.agenda.noshow" />
                                )}
                                {setStatus.isPending ? (
                                  <Loader2
                                    className="size-3 animate-spin"
                                    aria-hidden
                                  />
                                ) : null}
                              </Button>
                            ))}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
