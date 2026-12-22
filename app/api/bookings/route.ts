import "server-only";

import { Query } from "node-appwrite";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { requireUser } from "@/lib/api/guard";
import { normalizePhone } from "@/lib/auth/phone";
import { TABLES } from "@/lib/appwrite/db";
import { can, onBarber, readableBarbers } from "@/lib/domain/access";
import { toBooking, book } from "@/lib/domain/booking";
import { toBookingRow, toBookingRows } from "@/lib/domain/appointment";
import { list } from "@/lib/domain/crud";
import { bookingCustomerQuery, bookingOwnerQuery } from "@/lib/domain/booking-record";
import { customerBooking, staffBooking } from "@/lib/domain/dto";
import { appointmentParams, notify, notifyMany } from "@/lib/domain/notify";
import { getBarber } from "@/lib/domain/professional";
import { isDate } from "@/lib/domain/time";
import { HOLDING_STATUS_VALUES, TERMINAL_STATUS_VALUES } from "@/lib/domain/types";
import { guestBookingPath } from "@/lib/guest-booking";
import { apiError, apiOk, isSameOrigin, tooManyRequests } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rate-limit";

const bodySchema = z
  .object({
    barber: z.string().trim().min(1).max(36),
    /** Every service in the visit, in the order they will be performed. */
    services: z.array(z.string().trim().min(1).max(36)).min(1).max(10).optional(),
    /** Legacy single-service field, still accepted by older deep links. */
    service: z.string().trim().min(1).max(36).optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    start: z.number().int().min(0).max(1439),
    note: z.string().trim().max(200).default(""),
    /** Guest checkout: name and phone replace the account identity. */
    name: z.string().trim().max(64).optional(),
    phone: z.string().trim().max(32).optional(),
  })
  .refine((body) => Boolean(body.services?.length || body.service), {
    message: "Choose at least one service.",
    path: ["services"],
  });

/** Booking rows with the flag both visit views use for the review form. */
async function withReviewed(bookings: Awaited<ReturnType<typeof toBookingRows>>) {
  if (bookings.length === 0) return bookings;
  const ids = new Set(bookings.map((booking) => booking.id));
  const rows = await list(TABLES.reviews, [
    Query.or([Query.equal("booking", [...ids]), Query.equal("booking_id", [...ids])]),
    Query.limit(100),
  ]);
  const reviewed = new Set(rows.map((row) => String(row.booking_id ?? row.booking)));
  return bookings.map((booking) => ({
    ...booking,
    reviewed: reviewed.has(booking.id),
  }));
}

/**
 * GET /api/bookings — the member's bookings.
 * GET /api/bookings?date=YYYY-MM-DD — a staff agenda for one day.
 */
export async function GET(request: NextRequest) {
  const guarded = await requireUser();
  if (!guarded.ok) return guarded.response;

  const actor = guarded.actor;
  const params = request.nextUrl.searchParams;
  const date = params.get("date");

  try {
    if (date) {
      if (!isDate(date)) {
        return apiError("Pick a valid date.", 400, "bad_date");
      }

      const staff = actor.profile.role === "admin" || actor.summary.staff;
      if (!staff) {
        return apiError("You do not have access to this.", 403, "forbidden");
      }

      let barberId = params.get("barber") ?? undefined;
      if (barberId && actor.profile.role !== "admin") {
        const requested = await getBarber(barberId);
        if (!requested) {
          return apiError("Professional not found.", 404, "no_barber");
        }
        const permitted = onBarber(actor, barberId);
        if (!permitted) {
          return apiError("You do not have access to this calendar.", 403, "forbidden");
        }
        const readable = can(actor, "calendar.read", { barber: barberId });
        if (!readable) {
          return apiError("You cannot read this calendar.", 403, "forbidden");
        }
      }
      if (actor.profile.role === "barber" && !barberId) {
        if (!actor.barber) {
          return apiError("Your account is not linked to a chair yet.", 403, "no_chair");
        }
        barberId = actor.barber.id;
      }

      const candidates = barberId ? [barberId] : await readableBarbers(actor);
      const allowed = candidates.filter((id) => can(actor, "calendar.read", { barber: id }));
      if (allowed.length === 0 && actor.profile.role !== "admin") {
        return apiOk({ bookings: [] });
      }

      const queries = [Query.equal("date", date)];
      if (actor.profile.role !== "admin") {
        // Match both owner columns: bookings written before the v2 rename
        // only carry `barber`, and they must still appear in the agenda.
        queries.push(
          Query.or([Query.equal("barber_id", allowed), Query.equal("barber", allowed)]),
        );
      } else if (barberId) {
        queries.push(bookingOwnerQuery(barberId));
      }

      const rows = await list(TABLES.bookings, [
        ...queries,
        Query.orderAsc("start_minute"),
        Query.limit(200),
      ]);
      return apiOk({ bookings: (await toBookingRows(rows.map(toBooking))).map(staffBooking) });
    }

    const scope = params.get("scope");
    const pageSize = Math.min(
      100,
      Math.max(1, Math.trunc(Number(params.get("limit") ?? 30)) || 30),
    );
    const pageOffset = Math.min(
      10_000,
      Math.max(0, Math.trunc(Number(params.get("offset") ?? 0)) || 0),
    );
    if (scope === "workspace") {
      const staff = actor.profile.role === "admin" || actor.summary.staff;
      if (!staff) {
        return apiError("You do not have access to this.", 403, "forbidden");
      }
      const requested = params.get("barber") ?? actor.barber?.id ?? "";
      if (!requested) return apiOk({ bookings: [] });
      if (!can(actor, "calendar.read", { barber: requested })) {
        return apiError("You cannot read this calendar.", 403, "forbidden");
      }

      const rows = await list(TABLES.bookings, [
        bookingOwnerQuery(requested),
        Query.orderDesc("date"),
        Query.orderDesc("start_minute"),
        Query.limit(200),
      ]);
      return apiOk({
        bookings: (await toBookingRows(rows.map(toBooking))).map(staffBooking),
      });
    }
    if (scope === "upcoming") {
      const from = params.get("from");
      if (!from || !isDate(from)) {
        return apiError("Pick a valid date.", 400, "bad_date");
      }
      const rows = await list(TABLES.bookings, [
        bookingCustomerQuery(actor.userId),
        Query.equal("status", [...HOLDING_STATUS_VALUES]),
        Query.greaterThanEqual("date", from),
        Query.orderAsc("date"),
        Query.orderAsc("start_minute"),
        Query.limit(pageSize),
        Query.offset(pageOffset),
      ]);
      const bookings = await toBookingRows(rows.map(toBooking));
      return apiOk({ bookings: bookings.map(customerBooking) });
    }

    if (scope === "past") {
      const from = params.get("from");
      if (!from || !isDate(from)) {
        return apiError("Pick a valid date.", 400, "bad_date");
      }
      // Past by date or already finished/cancelled, so the filter stays in the
      // query and the page can be paginated without gaps.
      const rows = await list(TABLES.bookings, [
        bookingCustomerQuery(actor.userId),
        Query.or([
          Query.lessThan("date", from),
          Query.equal("status", [...TERMINAL_STATUS_VALUES]),
        ]),
        Query.orderDesc("date"),
        Query.orderDesc("start_minute"),
        Query.limit(pageSize),
        Query.offset(pageOffset),
      ]);
      const bookings = await toBookingRows(rows.map(toBooking));
      return apiOk({ bookings: bookings.map(customerBooking) });
    }

    const rows = await list(TABLES.bookings, [
      bookingCustomerQuery(actor.userId),
      Query.orderDesc("$createdAt"),
      Query.limit(pageSize),
      Query.offset(pageOffset),
    ]);
    const bookings = await withReviewed(await toBookingRows(rows.map(toBooking)));
    return apiOk({ bookings: bookings.map(customerBooking) });
  } catch (error) {
    console.error("[api] bookings list failed", error);
    return apiError("Could not load bookings.", 502, "bookings_failed");
  }
}

/** POST /api/bookings — reserve a slot. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  }

  // Guests may book too; they get a signed manage link instead of an account.
  const guarded = await requireUser();
  const actor = guarded.ok ? guarded.actor : null;

  const limit = await rateLimit(
    actor ? `book:${actor.userId}` : `book:${clientIp(request)}`,
    actor ? 12 : 6,
    60 * 60_000,
  );
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("Invalid request body.", 400, "invalid_body");
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Check the booking details and try again.", 400, "invalid_booking");
  }

  let guestName = "";
  let guestPhone = "";
  if (!actor) {
    guestName = parsed.data.name?.trim() ?? "";
    guestPhone = normalizePhone(parsed.data.phone ?? "") ?? "";
    if (guestName.length < 2 || !guestPhone) {
      return apiError("Enter your name and phone number.", 400, "invalid_guest");
    }
  }

  // keep the legacy primary service first; `book()` resolves every id against
  // this barber and computes one duration and one price for the whole visit.
  const services = [
    ...new Set([
      ...(parsed.data.service ? [parsed.data.service] : []),
      ...(parsed.data.services ?? []),
    ]),
  ].slice(0, 10);

  try {
    const result = await book({
      user: actor?.userId ?? "",
      customerName: actor ? actor.profile.name : guestName,
      customerPhone: actor ? actor.profile.phone : guestPhone,
      barber: parsed.data.barber,
      services,
      date: parsed.data.date,
      start: parsed.data.start,
      note: parsed.data.note,
    });

    if (!result.ok) {
      return apiError(result.message, result.status, result.code);
    }

    const row = await toBookingRow(result.booking);
    const params = appointmentParams({
      date: row.date,
      start: row.start,
      barber: row.barberName,
    });
    const link = `/bookings/${row.id}`;

    // Notifications are best effort: a confirmed chair is never rolled back.
    // An idempotent replay of the same request must not notify twice.
    if (!result.replayed) {
      if (actor) {
        await notify({
          userId: actor.userId,
          key: result.booking.status === "pending" ? "booked" : "confirmed",
          params,
          link,
        }).catch((error) => console.error("[booking] customer notice failed", error));
      }

      const chair = await getBarber(result.booking.barber).catch(() => null);
      const staff = new Set<string>(chair?.user ? [chair.user] : []);
      if (staff.size > 0) {
        await notifyMany([...staff], { key: "booked", params, link: "/workspace" }).catch(
          (error) => console.error("[booking] staff notice failed", error),
        );
      }
    }

    const managePath = actor ? undefined : guestBookingPath(result.booking.id);
    return NextResponse.json(
      {
        ok: true as const,
        booking: customerBooking({ ...row, reviewed: false }),
        ...(managePath ? { managePath } : {}),
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("[api] booking failed", error);
    return apiError("Could not save the booking.", 502, "booking_failed");
  }
}
