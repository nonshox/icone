import "server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";

import { withBookingLeases } from "./booking-lock";
import { count, first, getMany, list, num, str, update, type Row } from "./crud";
import { toBooking, logStatus, getBooking } from "./booking";
import { getBarbers } from "./professional";
import { canCustomerCancelAt, shopClock } from "./time";
import {
  canTransition,
  isCancellable,
  isHolding,
  type Booking,
  type BookingRow,
  type Status,
} from "./types";
import { cancelReminders } from "./reminders";

/** Re-exported from the shared state machine so server callers keep one import. */
export { allowedTransitions, canTransition } from "./types";

export type TransitionFailure = {
  ok: false;
  status: number;
  code: string;
  message: string;
};

export type TransitionResult = { ok: true; booking: Booking } | TransitionFailure;

const fail = (status: number, code: string, message: string): TransitionFailure => ({
  ok: false,
  status,
  code,
  message,
});

/** How long before the start a customer may still walk away for free. */
export { CUSTOMER_CANCEL_MINUTES } from "./time";

/**
 * Whether the signed-in customer is allowed to cancel right now.
 *
 * Staff can always cancel on the customer's behalf; the window only stops a
 * customer from vanishing minutes before their slot.
 */
export function customerCanCancel(booking: Booking, cutoffMinutes = 120): boolean {
  if (!isCancellable(booking.status)) return false;
  return canCustomerCancelAt(booking.date, booking.start, shopClock(), cutoffMinutes);
}

/** Length of a booking's append-only status trail. */
async function logLength(bookingId: string): Promise<number | null> {
  try {
    return await count(TABLES.events, [Query.equal("booking", bookingId)]);
  } catch (error) {
    console.error("[domain] appointment log count failed", { bookingId, error });
    return null;
  }
}

/**
 * Move an appointment to its next state, recording who did it and why.
 *
 * Appwrite has no transactions, so safety is layered: a `booking:<id>` lease
 * serializes transitions with reschedule and reconciliation, the booking row
 * is re-read under that lease, and the append-only `events` is used as a
 * deterministic claim. We append our log row, then check that (a) it is the
 * only row added since the trail we read and (b) the booking still has the
 * status we validated. Two staff tapping "complete" and "cancel" at the same
 * moment therefore produce one winner; the loser is refused with 409 and both
 * outcomes are logged. A replay that finds the booking in the target state
 * stays idempotent.
 */
export async function transition(input: {
  booking: Booking;
  to: Status;
  by: string;
  note?: string;
  kind?: string;
}): Promise<TransitionResult> {
  // The same `booking:<id>` lease that reschedule and reconciliation hold:
  // without it, two transitions can pass their checks and the later write
  // clobbers a terminal state, and reconciliation can discard a row that was
  // just completed.
  const locked = await withBookingLeases([`booking:${input.booking.id}`], async (guard) => {
    await guard.assert();
    return transitionLocked(input);
  });
  if (!locked.ok) {
    return fail(409, "busy", "This appointment is being updated. Try again.");
  }
  return locked.value;
}

async function transitionLocked(input: {
  booking: Booking;
  to: Status;
  by: string;
  note?: string;
  kind?: string;
}): Promise<TransitionResult> {
  const { to } = input;
  const current = (await getBooking(input.booking.id)) ?? input.booking;

  if (current.status === to) {
    if (!isHolding(to)) await settleReminders(current.id, to);
    return { ok: true, booking: current };
  }

  if (!canTransition(current.status, to)) {
    return fail(409, "bad_transition", `A ${current.status} appointment cannot become ${to}.`);
  }

  const before = await logLength(current.id);
  const logId = await logStatus(
    current.id,
    current.status,
    to,
    input.by,
    input.kind ?? "status",
    input.note ?? "",
  );

  // The log write itself is best-effort. Without a claim we still write the
  // status, but say so loudly instead of pretending the race was checked.
  if (!logId) {
    console.warn("[domain] transition without log claim", {
      booking: current.id,
      from: current.status,
      to,
    });
    const row = await update(TABLES.bookings, current.id, { status: to });
    await settleReminders(current.id, to);
    return { ok: true, booking: toBooking(row) };
  }

  const after = await logLength(current.id);
  const latest = (await getBooking(current.id)) ?? current;

  // If log counting is unavailable (schema mismatch), do a stale-status guard
  // instead of failing a legitimate action.
  if (before === null || after === null) {
    if (latest.status !== current.status) {
      if (latest.status === to) {
        await settleReminders(current.id, to);
        return { ok: true, booking: latest };
      }
      return fail(
        409,
        "transition_conflict",
        "This appointment was just changed by someone else. Refresh and try again.",
      );
    }
    const row = await update(TABLES.bookings, current.id, { status: to });
    await settleReminders(current.id, to);
    return { ok: true, booking: toBooking(row) };
  }

  if (after !== before + 1 || latest.status !== current.status) {
    console.warn("[domain] transition lost concurrent claim", {
      booking: current.id,
      from: current.status,
      to,
      logRows: { before, after },
      latest: latest.status,
    });
    if (latest.status === to) {
      await settleReminders(current.id, to);
      return { ok: true, booking: latest };
    }
    return fail(
      409,
      "transition_conflict",
      "This appointment was just changed by someone else. Refresh and try again.",
    );
  }

  const row = await update(TABLES.bookings, current.id, { status: to });
  await settleReminders(current.id, to);

  return { ok: true, booking: toBooking(row) };
}

/** Reminder rows must not outlive the appointment they describe. */
async function settleReminders(booking: string, to: Status): Promise<void> {
  if (isHolding(to)) return;
  try {
    await cancelReminders(booking);
  } catch (error) {
    console.error("[domain] could not cancel reminders", booking, error);
  }
}

/* ------------------------------------------------------------ customer side */

/** Cancel from the customer's own account, respecting the policy window. */
export async function cancelByCustomer(
  booking: Booking,
  by: string,
  cutoffMinutes = 120,
): Promise<TransitionResult> {
  if (!customerCanCancel(booking, cutoffMinutes)) {
    return fail(
      409,
      "too_late",
      "This appointment is too close to cancel. Please contact the barber.",
    );
  }
  return transition({ booking, to: "cancelled", by, kind: "customer" });
}

/* ---------------------------------------------------------------- reads */

/** Resolve a booking into everything the calendar and inbox need to render. */
export async function toBookingRow(booking: Booking): Promise<BookingRow> {
  const [row] = await toBookingRows([booking]);
  return row;
}

/** Resolve a batch of bookings in a handful of requests. */
export async function toBookingRows(bookings: Booking[]): Promise<BookingRow[]> {
  const barberIds = [...new Set(bookings.map((row) => row.barber))];
  const [barbers, userRows, serviceRows] = await Promise.all([
    getBarbers(barberIds),
    getMany(
      TABLES.users,
      bookings.filter((row) => row.user).map((row) => row.user),
    ),
    getMany(TABLES.services, bookings.map((row) => row.service).filter(Boolean)),
  ]);

  const usersById = new Map(userRows.map((row) => [row.$id, row]));
  const servicesById = new Map(serviceRows.map((row) => [row.$id, row]));

  return bookings.map((booking) => {
    const customer = booking.user ? usersById.get(booking.user) : undefined;
    const service = servicesById.get(booking.service);
    // A visit can hold several services. The stored snapshot is the truth for
    // its names and durations; the catalog row is only the fallback.
    const items = booking.itemDetails;
    const itemTime = items.reduce((total, item) => total + Math.max(0, item.time), 0);

    return {
      ...booking,
      barberName: barbers.get(booking.barber)?.name ?? "Barber",
      serviceName:
        items.length > 0
          ? items
              .map((item) => item.name)
              .filter(Boolean)
              .join(" + ")
          : service
            ? str(service.name)
            : "",
      serviceTime:
        itemTime > 0 ? itemTime : service ? num(service.duration_min ?? service.time) : 0,
      customerName:
        booking.customerName ||
        (customer
          ? str(customer.name, booking.user ? "Customer" : "Walk-in")
          : booking.user
            ? "Customer"
            : "Walk-in"),
      customerPhone: booking.customerPhone || (customer ? str(customer.phone) : ""),
    };
  });
}

/** One appointment plus its status history, for the detail drawer. */
export async function appointmentDetail(
  bookingId: string,
): Promise<{ booking: BookingRow; history: Row[] } | null> {
  const row = await first(TABLES.bookings, [Query.equal("$id", bookingId)]);
  if (!row) return null;

  const booking = toBooking(row);
  const history = await list(TABLES.events, [
    Query.equal("booking", bookingId),
    Query.orderAsc("at"),
    Query.limit(100),
  ]);

  return { booking: await toBookingRow(booking), history };
}
