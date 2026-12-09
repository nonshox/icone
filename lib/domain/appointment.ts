import "server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";

import { bool, count, create, first, getMany, list, num, str, update, type Row } from "./crud";
import { toBooking, logStatus, getBooking } from "./booking";
import { getBarbers } from "./professional";
import { canCustomerCancelAt, shopClock } from "./time";
import { isCancellable, isHolding, type Booking, type BookingRow, type Status } from "./types";

/** Statuses a transition may start from. */
const FROM: Record<Status, readonly Status[]> = {
  pending: ["confirmed", "cancelled", "no_show"],
  confirmed: ["completed", "cancelled", "no_show"],
  completed: [],
  cancelled: [],
  no_show: [],
};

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
  for (const field of ["booking", "booking_id"] as const) {
    try {
      return await count(TABLES.events, [Query.equal(field, bookingId)]);
    } catch {
      // try next field name
    }
  }
  console.error("[domain] appointment log count failed", { bookingId });
  return null;
}

/**
 * Move an appointment to its next state, recording who did it and why.
 *
 * Appwrite has no transactions, so safety is best-effort with two guards:
 * the booking row is re-read immediately before the write (the caller's copy
 * may be stale), and the append-only `events` is used as a deterministic
 * claim. We append our log row first, then check that (a) it is the only row
 * added since the trail we read and (b) the booking still has the status we
 * validated. Two staff tapping "complete" and "cancel" at the same moment
 * therefore produce exactly one winner; the loser is refused with 409 and
 * both outcomes are logged for diagnosis. A replay that finds the booking
 * already in the target state stays idempotent.
 */
export async function transition(input: {
  booking: Booking;
  to: Status;
  by: string;
  note?: string;
  kind?: string;
}): Promise<TransitionResult> {
  const { to } = input;
  const current = (await getBooking(input.booking.id)) ?? input.booking;

  if (current.status === to) {
    return { ok: true, booking: current };
  }

  if (!FROM[current.status].includes(to)) {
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
    return { ok: true, booking: toBooking(row) };
  }

  const after = await logLength(current.id);
  const latest = (await getBooking(current.id)) ?? current;

  // If log counting is unavailable (schema mismatch), do a stale-status guard
  // instead of failing a legitimate action.
  if (before === null || after === null) {
    if (latest.status !== current.status) {
      if (latest.status === to) return { ok: true, booking: latest };
      return fail(
        409,
        "transition_conflict",
        "This appointment was just changed by someone else. Refresh and try again.",
      );
    }
    const row = await update(TABLES.bookings, current.id, { status: to });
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
    if (latest.status === to) return { ok: true, booking: latest };
    return fail(
      409,
      "transition_conflict",
      "This appointment was just changed by someone else. Refresh and try again.",
    );
  }

  const row = await update(TABLES.bookings, current.id, { status: to });

  return { ok: true, booking: toBooking(row) };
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

/* ------------------------------------------------------------- walk-in CRM */

export type ClientRow = {
  id: string;
  business: string;
  barber: string;
  user: string;
  name: string;
  phone: string;
  note: string;
  active: boolean;
};

export function toClient(row: Row): ClientRow {
  return {
    id: row.$id,
    business: str(row.business),
    barber: "",
    user: str(row.user),
    name: str(row.name),
    phone: str(row.phone),
    note: str(row.note),
    active: bool(row.active, true),
  };
}

/**
 * Find the customer record a staff member should attach a walk-in to.
 *
 * Matching is deliberately narrow: the same phone number inside the same
 * business, so two unrelated barbershops never share a customer just because
 * the person used the same number.
 */
export async function findClient(input: {
  business: string;
  phone: string;
  user?: string;
}): Promise<ClientRow | null> {
  if (input.user) {
    const byUser = await first(TABLES.contacts, [
      Query.equal("business", input.business),
      Query.equal("user", input.user),
    ]);
    if (byUser) return toClient(byUser);
  }

  if (!input.phone) return null;

  const rows = await list(TABLES.contacts, [
    Query.equal("business", input.business),
    Query.equal("phone", input.phone),
    Query.limit(5),
  ]);
  return rows.length > 0 ? toClient(rows[0]) : null;
}

export async function createClient(input: {
  business: string;
  barber?: string;
  user?: string;
  name: string;
  phone?: string;
  note?: string;
}): Promise<ClientRow> {
  const existing = await findClient({
    business: input.business,
    phone: input.phone ?? "",
    user: input.user,
  });
  if (existing) return existing;

  const row = await create(TABLES.contacts, {
    business: input.business,
    user: input.user ?? "",
    name: input.name.slice(0, 64) || "Walk-in",
    phone: (input.phone ?? "").slice(0, 32),
    note: (input.note ?? "").slice(0, 512),
    active: true,
  });
  return toClient(row);
}

/* ---------------------------------------------------------------- reads */

/** Resolve a booking into everything the calendar and inbox need to render. */
export async function toBookingRow(booking: Booking): Promise<BookingRow> {
  const [barbers, customers] = await Promise.all([
    getBarbers([booking.barber]),
    booking.user || booking.contact
      ? getMany(booking.user ? TABLES.users : TABLES.contacts, [booking.user || booking.contact])
      : Promise.resolve([]),
  ]);

  const customer = customers[0];
  const barber = barbers.get(booking.barber);

  return {
    ...booking,
    barberName: barber?.name ?? "Barber",
    serviceName: "",
    serviceTime: 0,
    customerName: booking.customerName || (customer
      ? str(customer.name, booking.user ? "Customer" : "Walk-in")
      : booking.user
        ? "Customer"
        : "Walk-in"),
    customerPhone: booking.customerPhone || (customer ? str(customer.phone) : ""),
  };
}

/** Resolve a batch of bookings in a handful of requests. */
export async function toBookingRows(bookings: Booking[]): Promise<BookingRow[]> {
  const barberIds = [...new Set(bookings.map((row) => row.barber))];
  const [barbers, userRows, clientRows, serviceRows] = await Promise.all([
    getBarbers(barberIds),
    getMany(
      TABLES.users,
      bookings.filter((row) => row.user).map((row) => row.user),
    ),
    getMany(
      TABLES.contacts,
      bookings.filter((row) => !row.user && row.contact).map((row) => row.contact),
    ),
    getMany(TABLES.services, bookings.map((row) => row.service).filter(Boolean)),
  ]);

  const usersById = new Map(userRows.map((row) => [row.$id, row]));
  const clientsById = new Map(clientRows.map((row) => [row.$id, row]));
  const servicesById = new Map(serviceRows.map((row) => [row.$id, row]));

  return bookings.map((booking) => {
    const customer = booking.user ? usersById.get(booking.user) : clientsById.get(booking.contact);
    const service = servicesById.get(booking.service);

    return {
      ...booking,
      barberName: barbers.get(booking.barber)?.name ?? "Barber",
      serviceName: service ? str(service.name) : "",
      serviceTime: service ? num(service.duration_min ?? service.time) : 0,
      customerName: booking.customerName || (customer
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

/** Cancelled, rejected, no-show and completed visits are not current workload. */
export function isOccupied(booking: Booking): boolean {
  return isHolding(booking.status);
}
