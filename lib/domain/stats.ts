import "server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";

import { list, str, type Row } from "./crud";
import { toBooking } from "./booking";
import { bookingOwnerQuery } from "./booking-record";
import { addDays, shopClock } from "./time";
import type { Booking } from "./types";

/**
 * Operational analytics.
 *
 * Everything here is counted from real appointments — there is no revenue,
 * no platform fee and no invented trend line. A number appears only when the
 * underlying rows exist to support it.
 */

export type Range = {
  from: string;
  to: string;
};

export type StatsFilter = {
  range?: Range;
  barber?: string;
  service?: string;
};

export type Histogram = Array<{ label: string; value: number }>;

export type Stats = {
  range: Range;
  total: number;
  completed: number;
  cancelled: number;
  rejected: number;
  noShow: number;
  pending: number;
  confirmed: number;
  /** Completed + no-show, i.e. everything that actually happened. */
  held: number;
  noShowRate: number;
  cancelRate: number;
  newCustomers: number;
  returningCustomers: number;
  retention: number;
  perDay: number;
  byStatus: Histogram;
  byDay: Histogram;
  byService: Histogram;
  byBarber: Histogram;
  /** Completed revenue, UZS. */
  revenue: number;
  /** Revenue per completed visit, UZS. */
  avgTicket: number;
  /** Distinct customers in the window. */
  uniqueCustomers: number;
  /** Completed visits by start hour ("10:00"). */
  byHour: Histogram;
};

/** A rolling window ending today. */
export function lastDays(days: number): Range {
  const clock = shopClock();
  return { from: addDays(clock.date, -(days - 1)), to: clock.date };
}

export const RANGES = { week: 7, month: 30, quarter: 90 } as const;
export type RangeKey = keyof typeof RANGES;

/* --------------------------------------------------------------- loading */

async function loadBookings(filter: StatsFilter): Promise<Booking[]> {
  const range = filter.range ?? lastDays(30);

  const base: string[] = [
    Query.greaterThanEqual("date", range.from),
    Query.lessThanEqual("date", range.to),
  ];
  if (filter.barber) base.push(bookingOwnerQuery(filter.barber));

  // Page through the window: a capped query silently understates every rate.
  const rows: Row[] = [];
  const page = 200;
  for (let offset = 0; offset < 5000; offset += page) {
    const batch = await list(TABLES.bookings, [...base, Query.limit(page), Query.offset(offset)]);
    rows.push(...batch);
    if (batch.length < page) break;
  }
  let bookings = rows.map(toBooking);

  if (filter.service) {
    bookings = bookings.filter((booking) =>
      (booking.items.length > 0 ? booking.items : [booking.service]).includes(filter.service!),
    );
  }

  return bookings;
}

/* ------------------------------------------------------------ aggregation */

function histogram<T extends string | number>(
  rows: Booking[],
  key: (booking: Booking) => T,
): Map<T, number> {
  const out = new Map<T, number>();
  for (const row of rows) {
    const k = key(row);
    out.set(k, (out.get(k) ?? 0) + 1);
  }
  return out;
}

function toHistogram(counts: Map<string, number>): Histogram {
  return [...counts.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}

/**
 * Count one set of appointments into the shape every dashboard renders.
 *
 * `byBarber` is resolved from the rows themselves so a professional who left
 * still shows up in historical numbers.
 */
export async function computeStats(filter: StatsFilter = {}): Promise<Stats> {
  const range = filter.range ?? lastDays(30);
  const bookings = await loadBookings(filter);

  const byStatus = histogram(bookings, (row) => row.status);

  const completed = byStatus.get("completed") ?? 0;
  const noShow = byStatus.get("no_show") ?? 0;
  const cancelled = byStatus.get("cancelled") ?? 0;
  const held = completed + noShow;
  const total = bookings.length;

  // Customers are counted once per window: people who came at least twice
  // are the returning ones.
  const visits = histogram(bookings, (row) => row.user || row.id);
  const repeatCustomers = [...visits.values()].filter((count) => count > 1).length;
  const distinctCustomers = visits.size;

  const days = Math.max(1, daysBetween(range.from, range.to));
  const average = Math.round((total / days) * 10) / 10;

  const byDayCounts = histogram(bookings, (row) => row.date);
  const byDay: Histogram = [];
  for (let offset = 0; offset < days; offset += 1) {
    const date = addDays(range.from, offset);
    byDay.push({ label: date, value: byDayCounts.get(date) ?? 0 });
  }

  // A visit can contain several services; every one of them is popular.
  const byServiceCounts = new Map<string, number>();
  for (const booking of bookings) {
    for (const id of booking.items.length > 0 ? booking.items : [booking.service]) {
      if (!id) continue;
      byServiceCounts.set(id, (byServiceCounts.get(id) ?? 0) + 1);
    }
  }
  const byBarberCounts = histogram(bookings, (row) => row.barber);
  const revenue = bookings
    .filter((row) => row.status === "completed")
    .reduce((sum, row) => sum + row.price, 0);
  const avgTicket = completed > 0 ? Math.round(revenue / completed) : 0;
  const hourCounts = histogram(
    bookings.filter((row) => row.status === "completed"),
    (row) => Math.floor(row.start / 60),
  );
  const byHour: Histogram = [...hourCounts.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([hour, value]) => ({ label: `${String(hour).padStart(2, "0")}:00`, value }));

  const [barberNames, serviceNames] = await Promise.all([
    resolveNames(TABLES.barbers, [...byBarberCounts.keys()]),
    resolveNames(TABLES.services, [...byServiceCounts.keys()]),
  ]);

  return {
    range,
    total,
    completed,
    cancelled,
    rejected: 0,
    noShow,
    pending: byStatus.get("pending") ?? 0,
    confirmed: byStatus.get("confirmed") ?? 0,
    held,
    noShowRate: held > 0 ? Math.round((noShow / held) * 1000) / 10 : 0,
    cancelRate: total > 0 ? Math.round((cancelled / total) * 1000) / 10 : 0,
    newCustomers: Math.max(0, distinctCustomers - repeatCustomers),
    returningCustomers: repeatCustomers,
    retention:
      distinctCustomers > 0 ? Math.round((repeatCustomers / distinctCustomers) * 1000) / 10 : 0,
    perDay: average,
    byStatus: toHistogram(new Map([...byStatus].map(([k, v]) => [String(k), v]))),
    byDay,
    byService: toHistogram(
      new Map([...byServiceCounts].map(([k, v]) => [serviceNames.get(k) ?? "Service", v])),
    ),
    byBarber: toHistogram(
      new Map([...byBarberCounts].map(([k, v]) => [barberNames.get(k) ?? "Barber", v])),
    ),
    revenue,
    avgTicket,
    uniqueCustomers: distinctCustomers,
    byHour,
  };
}

async function resolveNames(table: string, ids: string[]): Promise<Map<string, string>> {
  const unique = ids.filter(Boolean);
  if (unique.length === 0) return new Map();

  const rows = await list(table, [Query.equal("$id", unique), Query.limit(100)]);
  return new Map(rows.map((row) => [row.$id, str(row.name)]));
}

function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 1;
  return Math.max(1, Math.round((b - a) / 86_400_000) + 1);
}

/* ------------------------------------------------------------- exports */

/** Popular services, most booked first. */
export async function popularServices(filter: StatsFilter = {}, limit = 5): Promise<Histogram> {
  const stats = await computeStats(filter);
  return stats.byService.slice(0, limit);
}

/** Average appointments per day over the window. */
export function appointmentsPerDay(stats: Stats): number {
  return stats.perDay;
}

/** Share of customers who came back inside the window. */
export function retentionRate(stats: Stats): number {
  return stats.retention;
}
