import "server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";

import { count, create, first, get, list, remove, str, update, type Row } from "./crud";
import { bookingContactQuery, bookingCustomerQuery, bookingOwnerQuery, bookingTimeData, normalizeSource, normalizeStatus, parseItems, toBooking } from "./booking-record";
import { withBookingLeases, type BookingLeaseGuard } from "./booking-lock";
import { syncRemindersForBooking } from "./reminders";
import {
  HORIZON_DAYS,
  LEAD_MINUTES,
  busyFor,
  getSlots,
  isBookableDate,
  isFree,
} from "./availability";
import { resolveOffer, resolveOffers, servicesFor } from "./catalog";
import { getBarber, isBookable } from "./professional";
import { attachCustomer, customerFor, upsertCustomer } from "./customers";
import { shopClock, today } from "./time";
import { visitPrice, visitTime } from "./pricing";
import {
  HOLDING_STATUSES,
  isHolding,
  type Booking,
  type OfferedService,
  type Source,
  type Status,
} from "./types";

export type BookFailure = {
  ok: false;
  status: number;
  code: string;
  message: string;
};

export type BookResult = { ok: true; booking: Booking } | BookFailure;

const fail = (status: number, code: string, message: string): BookFailure => ({
  ok: false,
  status,
  code,
  message,
});

/** How long the visit occupies, including the longest buffer in play. */
export function visitDuration(offers: OfferedService[], barberBuffer: number): number {
  return visitTime(offers, barberBuffer);
}

/* ------------------------------------------------------------ persistence */

// Record conversion and field precedence live in booking-record.ts. They are
// re-exported so existing callers keep a single booking entry point.
export { normalizeStatus, parseItems, toBooking };

/** Every holding appointment on one professional's day. */
async function holding(barberId: string, date: string): Promise<Booking[]> {
  const rows = await list(TABLES.bookings, [
    bookingOwnerQuery(barberId),
    Query.equal("date", date),
    Query.equal("status", [...HOLDING_STATUSES]),
    Query.limit(200),
  ]);
  return rows.map(toBooking);
}

/**
 * Decide who wins a race for the same interval.
 *
 * Two requests can both pass the availability check and both insert. Ordering
 * by creation time and then document id gives both racers the same answer, so
 * exactly one keeps the slot and the other deletes its own row instead of
 * leaving a double booking behind.
 */
function winnerOf(rows: Booking[], candidate: Booking): boolean {
  const ordered = [...rows].sort(olderFirst);
  return ordered[0]?.id === candidate.id;
}

/* --------------------------------------------------------------- booking */

export type BookInput = {
  /** Signed-in customer. Empty only for walk-ins created by staff. */
  user: string;
  /** Contact record, when there is no account or for CRM link. */
  contact?: string;
  barber: string;
  /** Every service in the visit, in the order they will be performed. */
  services: string[];
  date: string;
  start: number;
  note?: string;
  /** Set by staff routes; customers can never choose this. */
  source?: Source | "walkin" | "phone" | "manual";
  createdby?: string;
  customerName?: string;
  customerPhone?: string;
  /** Staff can book straight into a confirmed state (walk-ins). */
  forceStatus?: Status;
};

/**
 * Create an appointment after re-validating everything server-side.
 *
 * Availability is never trusted from the client: services, prices, durations,
 * working hours, breaks, exceptions and existing appointments are all read
 * again here before a row is written. A short-lived lease serializes writers
 * for the same chair/day (and the same customer/day); the post-insert winner
 * check below remains the final guard if a lease expires mid-flight.
 */
export async function book(input: BookInput): Promise<BookResult> {
  const keys = [
    `chair:${input.barber}:${input.date}`,
    input.user ? `customer:${input.user}:${input.date}` : "",
    input.contact ? `contact:${input.contact}:${input.date}` : "",
  ];
  const locked = await withBookingLeases(keys, (guard) => bookLocked(input, guard));
  if (!locked.ok) {
    return fail(409, "busy", "Another booking is being saved. Try again.");
  }
  return locked.value;
}

async function bookLocked(input: BookInput, guard: BookingLeaseGuard): Promise<BookResult> {
  if (!isBookableDate(input.date)) {
    return fail(400, "bad_date", `Pick a date inside the next ${HORIZON_DAYS} days.`);
  }

  if (!Array.isArray(input.services) || input.services.length === 0) {
    return fail(400, "no_service", "Choose at least one service.");
  }

  const barber = await getBarber(input.barber);
  if (!barber || !isBookable(barber)) {
    return fail(404, "no_barber", "That barber is not taking bookings.");
  }

  // Resolve every service against this barber; retired or unassigned services
  // never reach the calendar.
  const resolved = await resolveOffers(input.barber, input.services);
  if (!resolved || resolved.some((offer) => !offer.active)) {
    return fail(404, "no_service", "One of those services is no longer offered.");
  }
  const offers: OfferedService[] = resolved;

  const clock = shopClock();
  const start = Math.round(input.start);
  if (start < 0 || start > 1439) {
    return fail(400, "bad_time", "Pick one of the offered times.");
  }

  if (input.date === clock.date && start < clock.minutes + LEAD_MINUTES) {
    return fail(409, "too_soon", `Pick a time at least ${LEAD_MINUTES} minutes from now.`);
  }

  const duration = visitDuration(offers, barber.buffer);
  const end = start + duration;

  const free = await isFree({ barber: barber.id, date: input.date, start, end });
  if (!free) {
    return fail(409, "slot_taken", "That slot just went. Pick another time.");
  }

  // One customer cannot hold two overlapping visits anywhere.
  if (input.user) {
    const mine = await list(TABLES.bookings, [
      bookingCustomerQuery(input.user),
      Query.equal("date", input.date),
      Query.equal("status", [...HOLDING_STATUSES]),
      Query.limit(100),
    ]);
    const same = mine
      .map(toBooking)
      .find(
        (booking) => booking.barber === barber.id && booking.start === start && booking.end === end,
      );
    if (same) {
      // Idempotent replay: same user retried the same slot (e.g. lost response).
      return { ok: true, booking: same };
    }
    const clash = mine.map(toBooking).some((booking) => start < booking.end && booking.start < end);
    if (clash) {
      return fail(409, "already_booked", "You already have an appointment at that time.");
    }
  } else if (input.contact) {
    const mine = await list(TABLES.bookings, [
      bookingContactQuery(input.contact),
      Query.equal("date", input.date),
      Query.equal("status", [...HOLDING_STATUSES]),
      Query.limit(100),
    ]);
    const same = mine
      .map(toBooking)
      .find(
        (booking) => booking.barber === barber.id && booking.start === start && booking.end === end,
      );
    if (same) {
      return { ok: true, booking: same };
    }
    const clash = mine.map(toBooking).some((booking) => start < booking.end && booking.start < end);
    if (clash) {
      return fail(409, "already_booked", "That customer already has an appointment at that time.");
    }
  }

  const status: Status = input.forceStatus ?? (barber.confirm ? "pending" : "confirmed");

  const itemSnapshots = (await import("./booking-items")).snapshotOffers(offers);
  const source = normalizeSource(input.source ?? "online");
  const price = visitPrice(offers);
  // Fence the write: if the lease expired and was taken over while we were
  // validating, this throws and the wrapper returns 409 instead of writing.
  await guard.assert();
  const row = await create(TABLES.bookings, {
    // original required fields
    user: input.user || "",
    barber: barber.id,
    service: offers[0]?.id ?? input.services[0] ?? "",
    date: input.date,
    ...bookingTimeData(start, end),
    price,
    status,
    note: (input.note ?? "").slice(0, 2000),
    items: JSON.stringify(itemSnapshots.map((i) => ({ service: i.service, name: i.name, price: i.price, time: i.time }))),
    source,
    createdby: input.createdby ?? input.user ?? barber.id,
    contact: input.contact ?? "",
    private: "",
    // mixed/v2 fields
    customer_id: input.user || "",
    contact_id: input.contact ?? "",
    barber_id: barber.id,
    customer_name: (input.customerName ?? "Customer").slice(0, 80) || "Customer",
    customer_phone: (input.customerPhone ?? "").slice(0, 32),
    total_price: price,
    created_by: input.createdby ?? input.user ?? barber.id,
    private_note: "",
  });

  const booking = toBooking(row);

  // Verify after the fact. If we lost a race, the oldest insert keeps the
  // slot and we clean up our own row rather than double-book the professional.
  const competing = (await holding(barber.id, input.date)).filter(
    (other) => other.start < booking.end && booking.start < other.end,
  );

  if (competing.length > 0 && !winnerOf(competing, booking)) {
    const winner = [...competing].sort(olderFirst)[0];
    await discardBooking(booking.id, input.createdby ?? input.user, "lost_race", booking.status);
    // If the winner is the same user's same booking (duplicate submit/race), replay it.
    if (
      winner &&
      input.user &&
      winner.user === input.user &&
      winner.start === start &&
      winner.end === end
    ) {
      return { ok: true, booking: winner };
    }
    return fail(409, "slot_taken", "That slot just went. Pick another time.");
  }

  // Two requests from the same customer at different barbers can both pass
  // the pre-flight check. Resolve that after insert as well: the later row
  // loses and is cancelled rather than holding two overlapping visits.
  if (input.user) {
    const mine = await list(TABLES.bookings, [
      bookingCustomerQuery(input.user),
      Query.equal("date", input.date),
      Query.equal("status", [...HOLDING_STATUSES]),
      Query.limit(100),
    ]);
    const rivals = mine
      .filter((row) => row.$id !== booking.id)
      .map(toBooking)
      .filter((row) => start < row.end && row.start < end);
    if (rivals.length > 0 && !winnerOf([...rivals, booking], booking)) {
      await discardBooking(booking.id, input.createdby ?? input.user, "duplicate", booking.status);
      return fail(409, "already_booked", "You already have an appointment at that time.");
    }
  }

  await logStatus(booking.id, "", status, input.createdby ?? input.user, "created");

  // Link the canonical per-business customer record. Best effort: a storage
  // hiccup must never undo a confirmed booking.
  try {
    if (input.user || input.contact) {
      const scope = barber.id;
      const legacy = input.contact
        ? await get(TABLES.contacts, input.contact).catch(() => null)
        : null;
      const phone = str(legacy?.phone) || input.customerPhone || "";
      const name = str(legacy?.name, "Walk-in");
      const found = await customerFor({
        business: scope,
        user: input.user || undefined,
        phone,
      });
      const customer =
        found ??
        (await upsertCustomer({
          business: scope,
          user: input.user || undefined,
          name,
          phone,
        }));
      if (customer) await attachCustomer(booking.id, customer.id);
    }
  } catch (error) {
    console.error(
      "[booking] customer link failed",
      error instanceof Error ? error.message : "unknown",
    );
  }

  await syncRemindersForBooking(booking).catch((error) =>
    console.error("[booking] reminder sync failed", booking.id, error),
  );

  return { ok: true, booking };
}

/**
 * A row that loses a race was never a booking the customer made — it is an
 * internal artifact. Remove it and keep the decision in the audit log, so the
 * customer's "my visits" list never shows a cancelled appointment they did not
 * cancel. Explicit customer/staff cancellations still use `transition()`.
 */
async function discardBooking(
  id: string,
  by: string,
  reason: string,
  from: Status = "pending",
): Promise<void> {
  await logStatus(id, from, "cancelled", by, "conflict", reason);
  await remove(TABLES.bookings, id);
}

/**
 * Append one row to an appointment's status history. Best effort.
 *
 * Returns the new row id so a caller can verify it won an append-only race;
 * `null` means the log write failed and the caller must degrade gracefully.
 */
export async function logStatus(
  booking: string,
  from: Status | "",
  to: Status,
  by: string,
  kind = "status",
  note = "",
): Promise<string | null> {
  try {
    const row = await create(TABLES.events, {
      booking,
      from: from || "",
      to: to || "",
      kind: kind || "status",
      actor: by || "system",
      note: note.slice(0, 256),
      at: Date.now(),
    });
    return row.$id;
  } catch (error) {
    console.error("[domain] appointment log failed", error);
    return null;
  }
}

/** Deterministic booking order: earliest insert wins, `$id` breaks ties. */
export function olderFirst(a: Pick<Booking, "created" | "id">, b: Pick<Booking, "created" | "id">): number {
  return a.created === b.created ? (a.id < b.id ? -1 : 1) : a.created < b.created ? -1 : 1;
}

/**
 * Settlement sweep for insert-then-verify races that were interrupted (a
 * worker died after insert, before the loser could be discarded). Keeps one
 * deterministic winner per overlapping interval and removes the rest, always
 * with an audit row — never a silent delete.
 *
 * Every discard is decided again while holding the same chair/day and booking
 * leases as live writes, so this job cannot delete a row that is being
 * rescheduled or a slot that is being booked concurrently. A busy key is
 * skipped until the next run.
 */
export async function reconcileBookings(): Promise<number> {
  const rows: Row[] = [];
  const page = 200;
  for (let offset = 0; offset < 4000; offset += page) {
    const batch = await list(TABLES.bookings, [
      Query.greaterThanEqual("date", today()),
      Query.limit(page),
      Query.offset(offset),
    ]);
    rows.push(...batch);
    if (batch.length < page) break;
  }

  const groups = new Map<string, Booking[]>();
  for (const row of rows) {
    const booking = toBooking(row);
    if (!isHolding(booking.status)) continue;
    const key = `${booking.barber}|${booking.date}`;
    const list = groups.get(key) ?? [];
    list.push(booking);
    groups.set(key, list);
  }

  // Cheap first pass: identify candidates from the snapshot.
  const losers: Array<{ id: string; barber: string; date: string }> = [];
  for (const candidates of groups.values()) {
    const kept: Booking[] = [];
    for (const row of [...candidates].sort((a, b) => a.start - b.start || a.end - b.end)) {
      const overlap = kept.filter((other) => row.start < other.end && other.start < row.end);
      if (overlap.length === 0) {
        kept.push(row);
        continue;
      }
      const winner = [...overlap, row].sort(olderFirst)[0];
      if (winner.id === row.id) kept.push(row);
      else losers.push({ id: row.id, barber: row.barber, date: row.date });
    }
  }

  let closed = 0;
  for (const loser of losers) {
    const locked = await withBookingLeases(
      [`chair:${loser.barber}:${loser.date}`, `booking:${loser.id}`],
      async (guard) => {
        await guard.assert();
        const fresh = await holding(loser.barber, loser.date);
        const current = fresh.find((row) => row.id === loser.id);
        if (!current) return 0;

        const overlapping = fresh.filter(
          (other) =>
            other.id !== current.id && current.start < other.end && other.start < current.end,
        );
        if (overlapping.length === 0) return 0;
        if ([current, ...overlapping].sort(olderFirst)[0]?.id === current.id) return 0;

        await discardBooking(current.id, "reconcile", "conflict", current.status);
        return 1;
      },
    );
    if (locked.ok) closed += locked.value;
  }
  return closed;
}

/* ------------------------------------------------------- staff-side entry */

/**
 * Register a customer who walked in or phoned, blocking the calendar exactly
 * like an online booking would.
 */
export async function bookWalkin(input: {
  staff: string;
  barber: string;
  contact?: string;
  client?: string;
  user?: string;
  services: string[];
  date: string;
  start: number;
  note?: string;
  privateNote?: string;
  source?: "walkin" | "phone" | "manual";
}): Promise<BookResult> {
  const result = await book({
    user: input.user ?? "",
    contact: input.contact ?? input.client ?? "",
    barber: input.barber,
    services: input.services,
    date: input.date,
    start: input.start,
    note: input.note,
    source: normalizeSource(String(input.source ?? "walkin")),
    createdby: input.staff,
    forceStatus: "confirmed",
  });

  if (result.ok && input.privateNote) {
    await update(TABLES.bookings, result.booking.id, {
      private_note: input.privateNote.slice(0, 2000),
    });
  }

  return result;
}

/* -------------------------------------------------------------- reschedule */

/**
 * Move an appointment to a new time, re-checking the target slot first and
 * releasing the old one in the same call.
 */
export async function reschedule(input: {
  booking: Booking;
  date: string;
  start: number;
  by: string;
}): Promise<BookResult> {
  const keys = [
    `booking:${input.booking.id}`,
    `chair:${input.booking.barber}:${input.date}`,
    input.booking.user ? `customer:${input.booking.user}:${input.date}` : "",
    input.booking.contact ? `contact:${input.booking.contact}:${input.date}` : "",
  ];
  const locked = await withBookingLeases(keys, (guard) => rescheduleLocked(input, guard));
  if (!locked.ok) {
    return fail(409, "busy", "That slot is being updated. Try again.");
  }
  return locked.value;
}

async function rescheduleLocked(input: {
  booking: Booking;
  date: string;
  start: number;
  by: string;
}, guard: BookingLeaseGuard): Promise<BookResult> {
  const current = (await getBooking(input.booking.id)) ?? input.booking;
  const booking = current;
  if (!isHolding(booking.status)) {
    return fail(409, "bad_status", "Only an upcoming visit can be moved.");
  }
  if (!isBookableDate(input.date)) {
    return fail(400, "bad_date", "That date is too far away.");
  }
  if (!Number.isInteger(input.start) || input.start < 0 || input.start > 1439) {
    return fail(400, "bad_time", "Pick a valid start time.");
  }
  const clock = shopClock();
  if (
    input.date < clock.date ||
    (input.date === clock.date && input.start - clock.minutes < LEAD_MINUTES)
  ) {
    return fail(400, "too_soon", "That time is too soon.");
  }

  const offers: OfferedService[] = [];
  for (const serviceId of booking.items.length > 0 ? booking.items : [booking.service]) {
    const offer = await resolveOffer(booking.barber, serviceId);
    if (offer) offers.push(offer);
  }
  if (offers.length === 0) {
    return fail(404, "no_service", "That service no longer exists.");
  }

  const barber = await getBarber(booking.barber);
  if (!barber || !isBookable(barber)) {
    return fail(404, "no_barber", "That barber is not available.");
  }

  const duration = visitDuration(offers, barber.buffer);
  const end = input.start + duration;

  // Working hours, breaks, date exceptions and every other holding booking are
  // checked with the old row excluded. `isFree` alone would count this row.
  const busy = (await busyFor(barber.id, input.date)).filter((row) => row.id !== booking.id);
  const overlaps = busy.some((row) => input.start < row.end && row.start < end);
  if (overlaps) {
    return fail(409, "slot_taken", "That time is already taken.");
  }
  const slot = (await getSlots({ barber: barber.id, date: input.date, time: duration })).find(
    (candidate) => candidate.start === input.start,
  );
  if (!slot) {
    return fail(409, "slot_taken", "That time is not available.");
  }

  // A customer cannot hold two overlapping visits, wherever they are booked.
  // `book()` enforces this on creation; moving a visit must enforce it too.
  if (booking.user) {
    const mine = await list(TABLES.bookings, [
      bookingCustomerQuery(booking.user),
      Query.equal("date", input.date),
      Query.equal("status", [...HOLDING_STATUSES]),
      Query.limit(100),
    ]);
    const clash = mine
      .filter((row) => row.$id !== booking.id)
      .map(toBooking)
      .some((row) => input.start < row.end && row.start < end);
    if (clash) {
      return fail(409, "already_booked", "You already have an appointment at that time.");
    }
  }

  const previous = `${booking.date} ${booking.start}`;

  // Narrow race window: refuse if the appointment changed since we read it.
  const latest = await getBooking(booking.id);
  if (
    !latest ||
    latest.status !== booking.status ||
    latest.date !== booking.date ||
    latest.start !== booking.start ||
    latest.barber !== booking.barber
  ) {
    return fail(
      409,
      "reschedule_conflict",
      "This appointment was just changed. Refresh and try again.",
    );
  }

  // Fence the write against an expired/taken-over lease.
  await guard.assert();

  // Keep the legacy pair in sync: some readers (e.g. the reminder planner) still
  // read `start`/`end` directly instead of the v2 columns.
  const row = await update(TABLES.bookings, booking.id, {
    date: input.date,
    ...bookingTimeData(input.start, end),
  });

  // Verify after the write as well. The lease should have serialized this
  // write, but a lease can expire or a writer outside the lease can exist, so
  // never leave a double booking behind: revert and report the lost slot.
  const after = (await busyFor(barber.id, input.date)).filter((other) => other.id !== booking.id);
  const chairConflict = after.some((other) => input.start < other.end && other.start < end);

  let customerConflict = false;
  if (!chairConflict && booking.user) {
    const mine = await list(TABLES.bookings, [
      bookingCustomerQuery(booking.user),
      Query.equal("date", input.date),
      Query.equal("status", [...HOLDING_STATUSES]),
      Query.limit(100),
    ]);
    customerConflict = mine
      .filter((other) => other.$id !== booking.id)
      .map(toBooking)
      .some((other) => input.start < other.end && other.start < end);
  }

  if (chairConflict || customerConflict) {
    await update(TABLES.bookings, booking.id, {
      date: booking.date,
      ...bookingTimeData(booking.start, booking.end),
    }).catch((error) => {
      console.error("[booking] could not revert a lost reschedule", booking.id, error);
    });
    await logStatus(
      booking.id,
      booking.status,
      booking.status,
      input.by,
      "reschedule-conflict",
      previous,
    );
    return chairConflict
      ? fail(409, "slot_taken", "That time was just taken. Pick another.")
      : fail(409, "already_booked", "You already have an appointment at that time.");
  }

  await logStatus(booking.id, booking.status, booking.status, input.by, "rescheduled", previous);

  const moved = toBooking(row);
  await syncRemindersForBooking(moved).catch((error) =>
    console.error("[booking] reminder resync failed", booking.id, error),
  );
  return { ok: true, booking: moved };
}

/* ---------------------------------------------------------------- queries */

export async function getBooking(id: string): Promise<Booking | null> {
  const row = await first(TABLES.bookings, [Query.equal("$id", id)]);
  return row ? toBooking(row) : null;
}

export async function countBookings(queries: string[]): Promise<number> {
  return count(TABLES.bookings, queries);
}

/** Slots still offered for a professional, used to re-render after a booking. */
export async function refreshSlots(
  barberId: string,
  date: string,
  time: number,
): Promise<Array<{ start: number; end: number; label: string }>> {
  return getSlots({ barber: barberId, date, time });
}

/** Services that were booked together, resolved for display. */
export async function bookingOffers(booking: Booking): Promise<OfferedService[]> {
  const ids = booking.items.length > 0 ? booking.items : [booking.service];
  const all = await servicesFor(booking.barber);
  const byId = new Map(all.map((offer) => [offer.id, offer]));
  return ids.map((id) => byId.get(id)).filter((offer): offer is OfferedService => !!offer);
}
