import "server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";
import { reconcileBookings } from "@/lib/domain/booking";
import { toBooking } from "@/lib/domain/booking-record";
import { withBookingLeases } from "@/lib/domain/booking-lock";
import { getMany, list } from "@/lib/domain/crud";
import { notify } from "@/lib/domain/notify";
import { getBarbers } from "@/lib/domain/professional";
import {
  ensureReminder,
  ensureReminders,
  getReminder,
  listDueNow,
  listUnsettled,
  markSending,
  markSent,
  reminderMatchesBooking,
  REMINDER_LEAD_MINUTES,
} from "@/lib/domain/reminders";
import { addDays, hasStarted, label, today } from "@/lib/domain/time";
import { HOLDING_STATUS_VALUES, isHolding, type Booking } from "@/lib/domain/types";

export type ReminderCounts = {
  created: number;
  sent: number;
  skipped: number;
  failed: number;
  reconciled: number;
};

export type ReminderOptions = {
  /** Run the booking reconciliation sweep. It is expensive; schedule it rarely. */
  reconcile?: boolean;
};

/**
 * Plan upcoming appointments, then deliver everything that is due.
 *
 * Runs frequently (the workflow cron is every 15 minutes), so delivery is
 * selected by `due_at <= now`, never by "end of tomorrow": a reminder is not
 * sent before its lead time. Each delivery is guarded by a per-reminder lease,
 * so two overlapping cron runs cannot both send the same row. Delivery is
 * at-most-once: the row is closed after an attempt, successful or not, because
 * Telegram offers no idempotency key and a retry could duplicate a message
 * whose first response was lost.
 */
export async function runReminders(options: ReminderOptions = {}): Promise<ReminderCounts> {
  const date = today();
  const tomorrow = addDays(date, 1);
  const counts: ReminderCounts = {
    created: 0,
    sent: 0,
    skipped: 0,
    failed: 0,
    reconciled: 0,
  };

  const plan = async (day: string) => {
    // Page the whole day: a busy chair can hold more than one Appwrite page of
    // bookings, and the rest would silently never get a reminder.
    const rows: Awaited<ReturnType<typeof list>> = [];
    const page = 100;
    for (let offset = 0; offset < 5000; offset += page) {
      const batch = await list(TABLES.bookings, [
        Query.equal("date", day),
        Query.equal("status", [...HOLDING_STATUS_VALUES]),
        Query.orderAsc("$id"),
        Query.limit(page),
        Query.offset(offset),
      ]);
      rows.push(...batch);
      if (batch.length < page) break;
    }

    const inputs: Array<{ user: string; booking: string; date: string; at: number }> = [];
    for (const row of rows) {
      const booking = toBooking(row);
      if (!booking.user.startsWith("tg_") || hasStarted(booking.date, booking.start)) {
        counts.skipped += 1;
        continue;
      }
      inputs.push({
        user: booking.user,
        booking: booking.id,
        date: booking.date,
        at: booking.start - REMINDER_LEAD_MINUTES,
      });
    }

    // One batched read for every booking instead of two per booking.
    counts.created += await ensureReminders(inputs);
  };

  await plan(date);
  await plan(tomorrow);

  /** Resolve the bookings behind a reminder page in one chunked read. */
  const bookingsById = async (ids: string[]): Promise<Map<string, Booking>> => {
    const unique = [...new Set(ids.filter(Boolean))];
    if (unique.length === 0) return new Map();
    const rows = await getMany(TABLES.bookings, unique);
    return new Map(rows.map((row) => [row.$id, toBooking(row)]));
  };

  // Rows written before `due_at` existed cannot be selected by a due query.
  // Settle them explicitly: re-queue from the booking, or close them.
  const unsettled = await listUnsettled();
  const unsettledBookings = await bookingsById(unsettled.map((row) => row.booking));
  for (const reminder of unsettled) {
    const booking = unsettledBookings.get(reminder.booking) ?? null;
    if (
      !booking ||
      !isHolding(booking.status) ||
      !booking.user.startsWith("tg_") ||
      hasStarted(booking.date, booking.start)
    ) {
      await markSent(reminder.id);
      counts.skipped += 1;
      continue;
    }

    await ensureReminder({
      user: booking.user,
      booking: booking.id,
      date: booking.date,
      at: booking.start - REMINDER_LEAD_MINUTES,
    });
    counts.skipped += 1;
  }

  const due = await listDueNow();
  const dueBookings = await bookingsById(due.map((row) => row.booking));
  for (const reminder of due) {
    const booking = dueBookings.get(reminder.booking) ?? null;

    if (!booking || !isHolding(booking.status) || hasStarted(booking.date, booking.start)) {
      // Cancelled, deleted, or already started: never remind now.
      await markSent(reminder.id);
      counts.skipped += 1;
      continue;
    }

    if (!reminderMatchesBooking(reminder, booking)) {
      // The visit moved after this row was queued. Re-queue for the new time
      // instead of sending a reminder for a time that no longer exists.
      await ensureReminder({
        user: booking.user,
        booking: booking.id,
        date: booking.date,
        at: booking.start - REMINDER_LEAD_MINUTES,
      });
      counts.skipped += 1;
      continue;
    }

    if (!booking.user.startsWith("tg_")) {
      await markSent(reminder.id);
      counts.skipped += 1;
      continue;
    }

    const locked = await withBookingLeases([`reminder:${reminder.id}`], async (guard) => {
      await guard.assert();

      // Another run may have delivered it between the list and the lease.
      const latest = await getReminder(reminder.id);
      if (!latest || latest.state !== "pending") return "skipped" as const;

      // Claim before sending: if the send or the close below dies, the row
      // stays out of the pending query instead of being delivered again.
      await markSending(reminder.id);

      let delivered = false;
      try {
        const barbers = await getBarbers([booking.barber]);
        delivered = await notify({
          userId: booking.user,
          key: "reminder",
          params: {
            date: booking.date,
            time: label(booking.start),
            barber: barbers.get(booking.barber)?.name ?? "",
          },
          link: `/bookings/${booking.id}`,
        });
      } catch (error) {
        console.error(
          "[reminders] send failed",
          reminder.id,
          error instanceof Error ? error.message : "unknown",
        );
      }

      // Close the row even after a failure: a retry could duplicate a message
      // that Telegram accepted but whose response we never saw. If this close
      // fails the row stays `sending`, which is equally undeliverable.
      await markSent(reminder.id).catch(() => undefined);
      return delivered ? ("sent" as const) : ("failed" as const);
    });

    if (!locked.ok) counts.skipped += 1;
    else if (locked.value === "sent") counts.sent += 1;
    else if (locked.value === "skipped") counts.skipped += 1;
    else counts.failed += 1;
  }

  counts.reconciled = options.reconcile ? await reconcileBookings() : 0;

  return counts;
}
