import "server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";

import { create, get, list, num, str, update, type Row } from "./crud";
import { shopInstant } from "./time";
import type { Booking } from "./types";

/**
 * Reminder queue.
 *
 * A reminder is one row per booking and kind. `due_at` is the authoritative
 * epoch instant; `status` moves pending -> sent | cancelled | failed. Rows are
 * kept (not deleted) so a repeated run and an audit can both see what happened.
 */

/** Remind this many minutes before the appointment starts. */
export const REMINDER_LEAD_MINUTES = 120;

export type Reminder = {
  id: string;
  user: string;
  booking: string;
  date: string;
  at: number;
  state: string;
  tries: number;
  dueAt: number;
  kind: string;
};

function toReminder(row: Row): Reminder {
  const dueAt = num(row.due_at);
  const d = dueAt > 0 ? new Date(dueAt) : null;
  // Derived Tashkent date/minute for legacy callers; `dueAt` is authoritative.
  const uz = d ? new Date(d.getTime() + 5 * 60 * 60 * 1000) : null;
  const date = str(row.date) || (uz ? uz.toISOString().slice(0, 10) : "");
  const at = num(row.at) || (uz ? uz.getUTCHours() * 60 + uz.getUTCMinutes() : 0);
  return {
    id: row.$id,
    user: str(row.user_id) || str(row.user),
    booking: str(row.booking_id) || str(row.booking),
    date,
    at,
    state: str(row.status, "pending"),
    tries: num(row.attempts ?? row.tries),
    dueAt,
    kind: str(row.kind, "reminder"),
  };
}

/** The instant a reminder for this appointment time is due. */
export function reminderDueAt(date: string, atMinute: number): number {
  return shopInstant(date, atMinute);
}

/** Due instant for a booking's current time. */
export function dueForBooking(booking: Pick<Booking, "date" | "start">): number {
  return reminderDueAt(booking.date, booking.start - REMINDER_LEAD_MINUTES);
}

/**
 * Does a queued reminder still describe the booking's current time?
 * `due_at` is compared, not the derived display date, so an appointment just
 * after midnight (due the previous evening) is not treated as stale.
 */
export function reminderMatchesBooking(
  reminder: Pick<Reminder, "dueAt">,
  booking: Pick<Booking, "date" | "start">,
): boolean {
  return reminder.dueAt === dueForBooking(booking);
}

function errorCode(error: unknown): number | null {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code: unknown }).code;
    if (typeof code === "number") return code;
  }
  return null;
}

/** Fields every reminder read needs; the row carries both schema generations. */
const REMINDER_FIELDS = Query.select([
  "$id",
  "user",
  "user_id",
  "booking",
  "booking_id",
  "date",
  "at",
  "status",
  "state",
  "attempts",
  "tries",
  "due_at",
  "kind",
]);

async function rowsForBooking(booking: string, extra: string[] = []): Promise<Row[]> {
  // Legacy rows used `booking`/`user`; current rows use `booking_id`/`user_id`.
  // Read both so a reschedule or cancellation cannot miss an old reminder.
  const [current, legacy] = await Promise.all([
    list(TABLES.reminders, [Query.equal("booking_id", booking), REMINDER_FIELDS, ...extra]),
    list(TABLES.reminders, [Query.equal("booking", booking), REMINDER_FIELDS, ...extra]),
  ]);
  const byId = new Map([...current, ...legacy].map((row) => [row.$id, row]));
  return [...byId.values()];
}

/**
 * Persisted shape of one reminder.
 *
 * The deployed collection still requires the v1 columns, so every write sets
 * both generations from one input. `due_at` is authoritative; `date`+`at` are
 * compatibility mirrors (the minute is clamped to a day for the legacy field).
 */
function reminderFields(data: {
  user: string;
  booking: string;
  date: string;
  at: number;
  dueAt: number;
}) {
  return {
    // v1 (still required by the deployed schema)
    user: data.user,
    booking: data.booking,
    date: data.date,
    at: Math.max(0, Math.min(1439, Math.round(data.at))),
    // v2 (authoritative)
    user_id: data.user,
    booking_id: data.booking,
    due_at: data.dueAt,
    kind: "reminder",
  };
}

/** Mark one row as consumed so it can never be delivered. */
async function retire(rowId: string): Promise<void> {
  const now = Date.now();
  await update(TABLES.reminders, rowId, {
    status: "cancelled",
    state: "cancelled",
    sent_at: now,
    sentat: now,
  });
}

async function writeReminder(
  rowId: string,
  data: { user: string; booking: string; date: string; at: number; dueAt: number },
): Promise<void> {
  await update(TABLES.reminders, rowId, {
    ...reminderFields(data),
    status: "pending",
    state: "pending",
    attempts: 0,
    tries: 0,
    sent_at: 0,
    sentat: 0,
  });
}

/**
 * Ensure exactly one pending reminder exists for the booking's current time.
 *
 * Returns true when a row was created. Any existing row for the booking is
 * reconciled into the canonical `kind = "reminder"` row: a moved booking resets
 * its due instant, and duplicate legacy rows are retired so one visit can
 * never produce two messages. All writes populate the v1 columns the deployed
 * schema still requires; a real Appwrite failure is thrown, never reported as
 * success.
 */
export async function ensureReminder(data: {
  user: string;
  booking: string;
  date: string;
  at: number;
  kind?: string;
}): Promise<boolean> {
  const rows = await rowsForBooking(data.booking, [Query.limit(10)]);
  return ensureWithRows(rows, data);
}

type ReminderInput = { user: string; booking: string; date: string; at: number };

/** Load reminders for many bookings in two chunked reads per 50 ids. */
async function remindersForBookings(ids: string[]): Promise<Map<string, Row[]>> {
  const unique = [...new Set(ids.filter(Boolean))];
  const out = new Map<string, Row[]>();
  for (let offset = 0; offset < unique.length; offset += 50) {
    const chunk = unique.slice(offset, offset + 50);
    const [current, legacy] = await Promise.all([
      list(TABLES.reminders, [Query.equal("booking_id", chunk), REMINDER_FIELDS, Query.limit(500)]),
      list(TABLES.reminders, [Query.equal("booking", chunk), REMINDER_FIELDS, Query.limit(500)]),
    ]);
    const byId = new Map([...current, ...legacy].map((row) => [row.$id, row]));
    for (const row of byId.values()) {
      const key = str(row.booking_id) || str(row.booking);
      const bucket = out.get(key) ?? [];
      bucket.push(row);
      out.set(key, bucket);
    }
  }
  return out;
}

/**
 * Reconcile many bookings with one batched read instead of two reads each.
 * Used by the reminder cron; writes only happen for stale or missing rows.
 */
export async function ensureReminders(inputs: ReminderInput[]): Promise<number> {
  if (inputs.length === 0) return 0;
  const unique = new Map(inputs.map((input) => [input.booking, input]));
  const existing = await remindersForBookings([...unique.keys()]);

  let created = 0;
  for (const input of unique.values()) {
    if (await ensureWithRows(existing.get(input.booking) ?? [], input)) created += 1;
  }
  return created;
}

async function ensureWithRows(
  rows: Row[],
  data: {
    user: string;
    booking: string;
    date: string;
    at: number;
    kind?: string;
  },
): Promise<boolean> {
  const dueAt = reminderDueAt(data.date, data.at);
  const fields = { ...data, dueAt };
  const canonical = rows.find((row) => str(row.kind) === "reminder") ?? null;
  const legacy = rows.filter((row) => row.$id !== canonical?.$id);

  if (canonical) {
    // Re-queue only when the reminder no longer describes this visit. A row
    // that is already sent/failed for the same due time must stay closed:
    // planning runs every 15 minutes and resurrecting it would re-deliver the
    // reminder until the appointment starts.
    const moved = num(canonical.due_at) !== dueAt || str(canonical.user_id) !== data.user;
    if (moved) await writeReminder(canonical.$id, fields);
    for (const row of legacy) await retire(row.$id);
    return false;
  }

  const [promote, ...rest] = legacy;
  if (promote) {
    try {
      // Promote a v1 "before" row instead of leaving two reminders for one
      // booking. The unique indexes are per kind, and no canonical row exists.
      await writeReminder(promote.$id, fields);
      for (const row of rest) await retire(row.$id);
      return false;
    } catch (error) {
      if (errorCode(error) !== 409) throw error;
      const winner =
        (await rowsForBooking(data.booking, [Query.limit(10)])).find(
          (row) => str(row.kind) === "reminder",
        ) ?? null;
      if (winner) await writeReminder(winner.$id, fields);
      await retire(promote.$id);
      return false;
    }
  }

  try {
    await create(TABLES.reminders, {
      ...reminderFields(fields),
      status: "pending",
      state: "pending",
      attempts: 0,
      tries: 0,
      sent_at: 0,
      sentat: 0,
    });
    return true;
  } catch (error) {
    if (errorCode(error) !== 409) throw error;
    // A concurrent planner created it first: converge on its row.
    const row =
      (await rowsForBooking(data.booking, [Query.limit(10)])).find(
        (candidate) => str(candidate.kind) === "reminder",
      ) ?? null;
    if (row) await writeReminder(row.$id, fields);
    return false;
  }
}

/** Re-sync the queued reminder after a booking is moved. */
export async function syncRemindersForBooking(booking: Booking): Promise<void> {
  if (!booking.user.startsWith("tg_")) return;
  await ensureReminder({
    user: booking.user,
    booking: booking.id,
    date: booking.date,
    at: booking.start - REMINDER_LEAD_MINUTES,
  });
}

/** Drop every pending reminder for a booking that will no longer happen. */
export async function cancelReminders(booking: string): Promise<number> {
  const rows = await rowsForBooking(booking, [
    Query.or([Query.equal("status", "pending"), Query.equal("state", "pending")]),
    Query.limit(50),
  ]);
  const now = Date.now();
  await Promise.all(
    rows.map((row) =>
      update(TABLES.reminders, row.$id, {
        status: "cancelled",
        state: "cancelled",
        sent_at: now,
        sentat: now,
      }),
    ),
  );
  return rows.length;
}

/** One queued row, or null when it was already consumed. */
export async function getReminder(id: string): Promise<Reminder | null> {
  const row = await get(TABLES.reminders, id).catch(() => null);
  return row ? toReminder(row) : null;
}

/**
 * Pending rows whose due instant has passed, oldest first. No lower bound:
 * a backlog (cron outage) is drained instead of being stranded, and each row
 * is checked against its booking before anything is sent.
 */
export async function listDueNow(now = Date.now()): Promise<Reminder[]> {
  const rows = await list(TABLES.reminders, [
    Query.equal("status", "pending"),
    Query.lessThanEqual("due_at", now),
    REMINDER_FIELDS,
    Query.orderAsc("due_at"),
    Query.limit(100),
  ]);
  return rows.map(toReminder);
}

/**
 * Pending legacy rows without a usable `due_at` (null or 0). They are settled
 * explicitly by the runner: re-queued from the booking, or closed.
 */
export async function listUnsettled(limit = 100): Promise<Reminder[]> {
  const rows = await list(TABLES.reminders, [
    Query.equal("status", "pending"),
    Query.or([Query.isNull("due_at"), Query.lessThanEqual("due_at", 0)]),
    REMINDER_FIELDS,
    Query.limit(limit),
  ]);
  return rows.map(toReminder);
}

/**
 * Claim a reminder immediately before the Telegram call.
 *
 * `listDueNow()` only selects `pending`, so a row stuck in `sending` (process
 * died, close failed) is never delivered twice. Losing one message is better
 * than spamming the customer, and Telegram has no idempotency key.
 */
export async function markSending(id: string): Promise<void> {
  await update(TABLES.reminders, id, { status: "sending", state: "sending" });
}

export async function markSent(id: string): Promise<void> {
  const now = Date.now();
  await update(TABLES.reminders, id, {
    status: "sent",
    state: "sent",
    sent_at: now,
    sentat: now,
  });
}

export async function markFailed(id: string, tries: number, maxTries: number): Promise<boolean> {
  const next = tries + 1;
  const final = next >= maxTries;
  await update(TABLES.reminders, id, {
    attempts: next,
    tries: next,
    ...(final ? { status: "failed", state: "failed" } : {}),
  });
  return final;
}
