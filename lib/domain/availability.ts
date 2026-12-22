import "server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";

import { list, num, str, type Row } from "./crud";
import { bookingOwnerQuery } from "./booking-record";
import { resolveOffers } from "./catalog";
import { getBarber, isBookable, type BarberRow } from "./professional";
import { visitTime } from "./pricing";
import { getBreaks, getDay, getHours } from "./schedule";
import { addDays, isDate, label, shopClock, today, weekday } from "./time";
import { HOLDING_STATUS_VALUES, type BreakRow, type Slot, type Window } from "./types";

/** Bookings are offered on a fixed grid. */
export const DEFAULT_STEP = 15;
/** Nobody can book a slot that starts sooner than this. */
export const LEAD_MINUTES = 30;
/** How far ahead the calendar opens. */
export const HORIZON_DAYS = 60;

export function isBookableDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const start = today();
  return date >= start && date <= addDays(start, HORIZON_DAYS);
}

/* ------------------------------------------------------------- set maths */

export function intersect(a: Window[], b: Window[]): Window[] {
  const out: Window[] = [];
  for (const left of a) {
    for (const right of b) {
      const start = Math.max(left.start, right.start);
      const end = Math.min(left.end, right.end);
      if (end > start) out.push({ start, end });
    }
  }
  return out.sort((x, y) => x.start - y.start);
}

/** Remove the break ranges from a set of working windows. */
export function subtract(windows: Window[], cuts: Window[]): Window[] {
  if (cuts.length === 0) return windows;

  const out: Window[] = [];
  for (const window of windows) {
    let pieces: Window[] = [window];
    for (const cut of cuts) {
      const next: Window[] = [];
      for (const piece of pieces) {
        if (cut.end <= piece.start || cut.start >= piece.end) {
          next.push(piece);
          continue;
        }
        if (cut.start > piece.start) next.push({ start: piece.start, end: cut.start });
        if (cut.end < piece.end) next.push({ start: cut.end, end: piece.end });
      }
      pieces = next;
    }
    out.push(...pieces);
  }
  return out.sort((x, y) => x.start - y.start);
}

export function overlaps(
  start: number,
  end: number,
  busy: Array<{ start: number; end: number }>,
): boolean {
  return busy.some((row) => start < row.end && row.start < end);
}

/* ------------------------------------------------------------ working time */

async function baseWindows(owner: string, date: string): Promise<Window[]> {
  const override = await getDay(owner, date);
  if (override) {
    return override.open && override.end > override.start
      ? [{ start: override.start, end: override.end }]
      : [];
  }

  const hours = await getHours(owner);
  const day = weekday(date);
  if (hours.length === 0) {
    // Default schedule for new barbers until they configure their own hours.
    const defaultOpen = day >= 1 && day <= 6; // Mon-Sat
    return defaultOpen ? [{ start: 10 * 60, end: 20 * 60 }] : [];
  }

  return hours.filter((row) => row.day === day).map((row) => ({ start: row.start, end: row.end }));
}

async function breaksFor(owner: string, date: string): Promise<Window[]> {
  const rows: BreakRow[] = await getBreaks(owner);
  const day = weekday(date);
  return rows.filter((row) => row.day === day).map((row) => ({ start: row.start, end: row.end }));
}

/**
 * When this professional can be seen on one date.
 *
 * Their own weekly hours (or a date override) are cut by their breaks, and
 * today's window is clipped to the lead time so a slot can never start in the
 * past.
 */
export async function getWindows(barber: BarberRow, date: string): Promise<Window[]> {
  if (!isBookableDate(date)) return [];
  return getDayWindows(barber, date);
}

/**
 * Working windows for any date, without the booking horizon.
 * The agenda needs past days and far dates for display; booking still uses
 * `getWindows()` with its horizon and lead-time checks.
 */
export async function getDayWindows(
  barber: BarberRow,
  date: string,
  options: { clipToNow?: boolean } = {},
): Promise<Window[]> {
  if (!isBookable(barber)) return [];
  if (!isDate(date)) return [];

  let windows = await baseWindows(barber.id, date);

  const ownBreaks = await breaksFor(barber.id, date);
  windows = subtract(windows, ownBreaks);

  const clock = shopClock();
  // Display surfaces (the agenda) need the real day to compute utilization;
  // only bookable windows are clipped to the lead time.
  if ((options.clipToNow ?? true) && date === clock.date) {
    const floor = clock.minutes + LEAD_MINUTES;
    windows = windows
      .map((window) => ({ start: Math.max(window.start, floor), end: window.end }))
      .filter((window) => window.end > window.start);
  }

  return windows;
}

/**
 * Appointments that hold time on one professional's day.
 *
 * Only `HOLDING_STATUSES` block the calendar. A `done` visit is history — the
 * client has left — so it never makes a later slot look taken.
 */
export async function busyFor(
  barberId: string,
  date: string,
): Promise<Array<{ id: string; start: number; end: number }>> {
  // A fully booked day can hold more than one page of rows; paging keeps
  // later slots from appearing free. `id` lets a reschedule ignore its own row.
  const rows: Row[] = [];
  const page = 200;
  for (let offset = 0; offset < 2000; offset += page) {
    const batch = await list(TABLES.bookings, [
      bookingOwnerQuery(barberId),
      Query.equal("date", date),
      Query.equal("status", [...HOLDING_STATUS_VALUES]),
      Query.select(["$id", "start", "start_minute", "end", "end_minute"]),
      Query.limit(page),
      Query.offset(offset),
    ]);
    rows.push(...batch);
    if (batch.length < page) break;
  }
  return rows.map((row) => ({
    id: row.$id,
    start: num(row.start_minute ?? row.start),
    end: num(row.end_minute ?? row.end),
  }));
}

/* ------------------------------------------------------------ day context */

export type DayContext = {
  barber: BarberRow;
  date: string;
  windows: Window[];
  busy: Array<{ id: string; start: number; end: number }>;
};

/**
 * Everything one booking decision needs for a barber/day, read once.
 *
 * `book`, `reschedule`, `getSlots` and `isFree` share this instead of each
 * re-reading the barber, weekly hours, breaks, date override and busy rows.
 */
export async function loadDayContext(barber: BarberRow, date: string): Promise<DayContext> {
  if (!isBookable(barber) || !isBookableDate(date)) {
    return { barber, date, windows: [], busy: [] };
  }
  const [windows, busy] = await Promise.all([getWindows(barber, date), busyFor(barber.id, date)]);
  return { barber, date, windows, busy };
}

/** Whether one interval is inside a working window and clear of every booking. */
export function intervalFits(context: DayContext, start: number, end: number): boolean {
  if (end <= start) return false;
  const inside = context.windows.some((window) => start >= window.start && end <= window.end);
  return inside && !overlaps(start, end, context.busy);
}

/** Slots for an already loaded day, on the barber's grid. */
export function slotsOf(context: DayContext, time: number, stepOverride?: number): Slot[] {
  if (context.windows.length === 0 || time <= 0) return [];
  const step = stepOverride ?? context.barber.step ?? DEFAULT_STEP;
  const seen = new Set<number>();
  const slots: Slot[] = [];

  for (const window of context.windows) {
    const first = Math.ceil(window.start / step) * step;
    for (let start = first; start + time <= window.end; start += step) {
      if (seen.has(start)) continue;
      if (overlaps(start, start + time, context.busy)) continue;
      seen.add(start);
      slots.push({ start, end: start + time, label: label(start) });
    }
  }

  return slots.sort((a, b) => a.start - b.start);
}

/* ------------------------------------------------------------------ slots */

export type SlotQuery = {
  barber: string;
  date: string;
  /** Total minutes the appointment occupies, buffer included. */
  time: number;
  /** Grid step; defaults to the professional's own setting. */
  step?: number;
};

/**
 * Free start times for one professional, date and duration.
 *
 * A slot only appears when the whole visit fits inside the working window
 * with nothing booked, on the professional's own grid.
 */
export async function getSlots(query: SlotQuery): Promise<Slot[]> {
  const barber = await getBarber(query.barber);
  if (!barber) return [];
  const context = await loadDayContext(barber, query.date);
  return slotsOf(context, query.time, query.step);
}

/**
 * Earliest real opening for a multi-service visit, across barbers.
 *
 * Each barber resolves the requested services itself (a barber who does not
 * offer one is skipped) and the visit duration comes from that barber's own
 * prices. Days are scanned in order, so the first day with any opening wins;
 * the caller gets one request instead of fanning out from the browser.
 */
export async function firstOpening(input: {
  barbers: string[];
  services: string[];
  from?: string;
  days?: number;
  maxBarbers?: number;
}): Promise<{ barber: string; date: string; start: number; end: number } | null> {
  const clock = shopClock();
  const from =
    input.from && isDate(input.from) && input.from >= clock.date ? input.from : clock.date;
  const span = Math.min(HORIZON_DAYS, Math.max(1, input.days ?? 7));
  const ids = [...new Set(input.barbers.filter(Boolean))].slice(0, input.maxBarbers ?? 16);

  const prepared: Array<{ id: string; barber: BarberRow; time: number }> = [];
  for (const id of ids) {
    const barber = await getBarber(id);
    if (!barber || !isBookable(barber)) continue;
    const offers = await resolveOffers(id, input.services);
    if (!offers || offers.some((offer) => !offer.active)) continue;
    prepared.push({ id, barber, time: visitTime(offers, barber.buffer) });
  }
  if (prepared.length === 0) return null;

  for (let offset = 0; offset < span; offset += 1) {
    const date = addDays(from, offset);
    const results = await Promise.all(
      prepared.map(async ({ id, barber, time }) => {
        const context = await loadDayContext(barber, date);
        const slots = slotsOf(context, time);
        return slots[0] ? { barber: id, date, start: slots[0].start, end: slots[0].end } : null;
      }),
    );
    const hit = results
      .filter((row): row is NonNullable<typeof row> => row !== null)
      .sort((a, b) => a.start - b.start)[0];
    if (hit) return hit;
  }

  return null;
}

/** Whether one interval is entirely free and inside working hours. */
export async function isFree(input: {
  barber: string;
  date: string;
  start: number;
  end: number;
}): Promise<boolean> {
  const barber = await getBarber(input.barber);
  if (!barber) return false;
  const context = await loadDayContext(barber, input.date);
  return intervalFits(context, input.start, input.end);
}

/* ---------------------------------------------------- "any available" */

export type Candidate = {
  barber: string;
  date: string;
  start: number;
};

export function rowOwner(row: Row): string {
  return str(row.barber_id) || str(row.barber);
}
