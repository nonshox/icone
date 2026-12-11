"use client";

import { Plus } from "lucide-react";

import { T } from "@/components/i18n/t";
import { useT } from "@/lib/i18n/use-t";
import { label } from "@/lib/domain/time";
import { isHolding, type AgendaBooking, type BreakRow, type Window } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

const PX_PER_MIN = 1.2;

function freeGaps(windows: Window[], busy: Window[]): Window[] {
  const out: Window[] = [];
  for (const window of windows) {
    let cursor = window.start;
    for (const block of [...busy].sort((a, b) => a.start - b.start)) {
      if (block.end <= cursor || block.start >= window.end) continue;
      if (block.start > cursor) out.push({ start: cursor, end: Math.min(block.start, window.end) });
      cursor = Math.max(cursor, block.end);
      if (cursor >= window.end) break;
    }
    if (cursor < window.end) out.push({ start: cursor, end: window.end });
  }
  return out.filter((gap) => gap.end - gap.start >= 30);
}

function statusClass(booking: AgendaBooking): string {
  if (booking.status === "pending") return "border-primary/40 bg-primary/5";
  if (booking.status === "confirmed") return "border-primary/60 bg-primary/10";
  if (booking.status === "completed") return "border-border bg-muted/60";
  return "border-border bg-muted/40 text-muted-foreground";
}

/**
 * One-chair day timetable. Times are shop minutes; the height is proportional
 * so a 60-minute visit is twice a 30-minute one. Bookings are buttons, free
 * gaps open the walk-in editor, and breaks/now are drawn in place.
 */
export function AgendaTimeline({
  date,
  today,
  nowMinutes,
  windows,
  breaks,
  bookings,
  onSelect,
  onGap,
}: {
  date: string;
  today: string;
  nowMinutes: number;
  windows: Window[];
  breaks: BreakRow[];
  bookings: AgendaBooking[];
  onSelect: (booking: AgendaBooking) => void;
  onGap: (start: number) => void;
}) {
  const t = useT();

  if (windows.length === 0 && bookings.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-card/50 px-4 py-10 text-center text-sm text-muted-foreground">
        <T k="work.staff.closed" />
      </div>
    );
  }

  const holding = bookings.filter((booking) => isHolding(booking.status));
  const busy: Window[] = [
    ...holding.map((booking) => ({ start: booking.start, end: booking.end })),
    ...breaks.map((item) => ({ start: item.start, end: item.end })),
  ];
  const gaps = freeGaps(windows, busy);

  const points = [
    ...windows.flatMap((window) => [window.start, window.end]),
    ...breaks.flatMap((item) => [item.start, item.end]),
    ...bookings.flatMap((booking) => [booking.start, booking.end]),
    ...(date === today ? [nowMinutes] : []),
  ];
  const from = Math.max(0, Math.floor(Math.min(...points) / 60) * 60);
  const to = Math.min(1440, Math.ceil(Math.max(...points) / 60) * 60);
  const height = Math.max(240, (to - from) * PX_PER_MIN);
  const hours = Array.from({ length: Math.floor((to - from) / 60) + 1 }, (_, i) => from + i * 60);
  const top = (minute: number) => (minute - from) * PX_PER_MIN;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="relative" style={{ height }}>
        {hours.map((minute) => (
          <div
            key={minute}
            className="absolute inset-x-0 flex items-center"
            style={{ top: top(minute) }}
            aria-hidden
          >
            <span className="w-14 shrink-0 pr-1 text-right text-[10px] tabular-nums text-muted-foreground">
              {label(minute)}
            </span>
            <span className="flex-1 border-t border-border/60" />
          </div>
        ))}

        {breaks.map((item, index) => (
          <div
            key={`b-${item.id ?? index}`}
            className="absolute left-16 right-2 rounded-md border border-dashed border-border bg-muted/50 px-2 py-1 text-[10px] text-muted-foreground"
            style={{
              top: top(item.start),
              height: Math.max(18, (item.end - item.start) * PX_PER_MIN),
            }}
          >
            <span className="truncate">
              <T k="work.staff.breaks" /> · {label(item.start)}–{label(item.end)}
            </span>
          </div>
        ))}

        {gaps.map((gap) => (
          <button
            key={`gap-${gap.start}-${gap.end}`}
            type="button"
            onClick={() => onGap(gap.start)}
            className="absolute left-16 right-2 z-10 flex items-center justify-center gap-1 rounded-md border border-dashed border-border text-[11px] text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-primary"
            style={{
              top: top(gap.start) + 2,
              height: Math.min(34, Math.max(18, (gap.end - gap.start) * PX_PER_MIN - 4)),
            }}
          >
            <Plus className="size-3" aria-hidden />
            {t("common.book")}
          </button>
        ))}

        {bookings.map((booking) => {
          const blockHeight = Math.max(30, (booking.end - booking.start) * PX_PER_MIN);
          const bufferHeight = Math.min(
            Math.max(0, booking.bufferMinutes * PX_PER_MIN),
            Math.max(0, blockHeight - 20),
          );
          return (
            <button
              key={booking.id}
              type="button"
              onClick={() => onSelect(booking)}
              className={cn(
                "absolute left-16 right-2 z-20 overflow-hidden rounded-lg border text-left transition-[box-shadow,background-color] hover:ring-2 hover:ring-ring/30",
                statusClass(booking),
              )}
              style={{ top: top(booking.start), height: blockHeight }}
            >
              <span className="relative z-10 flex items-center justify-between gap-2 px-2 pt-1 text-[10px] font-medium tabular-nums text-muted-foreground">
                <span>
                  {label(booking.start)}–{label(booking.end)}
                </span>
                {booking.overrunMinutes > 0 ? (
                  <span className="rounded bg-destructive/10 px-1 text-destructive">
                    +{booking.overrunMinutes}m
                  </span>
                ) : booking.conflictsWithNext ? (
                  <span className="size-1.5 rounded-full bg-destructive" aria-hidden />
                ) : null}
              </span>
              <span className="relative z-10 mt-0.5 block truncate px-2 text-sm font-medium">
                {booking.customerName || "?"}
              </span>
              <span className="relative z-10 block truncate px-2 text-[11px] text-muted-foreground">
                {booking.serviceName}
              </span>
              {bufferHeight > 3 ? (
                <span
                  aria-hidden
                  className="absolute inset-x-0 bottom-0 border-t border-border/70 bg-muted/70"
                  style={{ height: bufferHeight }}
                />
              ) : null}
            </button>
          );
        })}

        {date === today ? (
          <div
            className="pointer-events-none absolute inset-x-0 z-30 flex items-center"
            style={{ top: top(nowMinutes) }}
            aria-hidden
          >
            <span className="w-14 shrink-0 pr-1 text-right text-[10px] font-medium tabular-nums text-primary">
              {label(nowMinutes)}
            </span>
            <span className="flex-1 border-t border-primary" />
            <span className="size-1.5 rounded-full bg-primary" />
          </div>
        ) : null}
      </div>
    </div>
  );
}
