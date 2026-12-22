import "server-only";

import type { NextRequest } from "next/server";
import { z } from "zod";

import { requireUser } from "@/lib/api/guard";
import { bookingAudience, can } from "@/lib/domain/access";
import {
  appointmentDetail,
  cancelByCustomer,
  customerCanCancel,
  toBookingRow,
  transition,
} from "@/lib/domain/appointment";
import { normalizeStatus, reschedule } from "@/lib/domain/booking";
import { customerBooking, staffBooking } from "@/lib/domain/dto";
import { appointmentParams, notify, notifyMany } from "@/lib/domain/notify";
import { getBarber } from "@/lib/domain/professional";
import { reviewForBooking } from "@/lib/domain/review";
import { CANCELLABLE, STATUSES } from "@/lib/domain/types";
import { isValidGuestBookingToken } from "@/lib/guest-booking";
import { apiError, apiOk, isSameOrigin, tooManyRequests } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rate-limit";

/** Legacy status names are accepted so old deep links keep working. */
const bodySchema = z.object({
  status: z.enum([...STATUSES, "accepted", "booked", "cancel"] as const),
});

/** POST moves a visit to a new start; the domain re-checks the target slot. */
const rescheduleSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start: z.number().int().min(0).max(1439),
});

type Context = { params: Promise<{ id: string }> };

/** GET /api/bookings/:id — the owner, staff, or a guest with its signed link. */
export async function GET(request: NextRequest, context: Context) {
  const guarded = await requireUser();
  const actor = guarded.ok ? guarded.actor : null;
  const token = request.nextUrl.searchParams.get("token") ?? "";
  if (!actor && !token) {
    return guarded.ok ? apiError("Sign in to continue.", 401, "signed_out") : guarded.response;
  }

  const { id } = await context.params;
  // Appwrite rejects malformed document ids with a 400 that would surface as a
  // misleading 502; anything over the 36-char id limit cannot exist.
  if (!id || id.length > 36) return apiError("That appointment was not found.", 404, "not_found");

  try {
    const detail = await appointmentDetail(id);
    if (!detail) return apiError("Booking not found.", 404, "not_found");

    // A guest link only proves ownership of an account-less booking.
    const guest = !actor && !detail.booking.user && isValidGuestBookingToken(id, token);
    const audience = actor ? bookingAudience(actor, detail.booking) : "none";
    if (audience === "none" && !guest) {
      return apiError("This booking is not yours.", 403, "forbidden");
    }
    if (
      actor &&
      (audience === "staff" || audience === "admin") &&
      !can(actor, "calendar.read", { barber: detail.booking.barber })
    ) {
      return apiError("You cannot read this calendar.", 403, "forbidden");
    }

    const ownerView = audience === "owner" || guest;
    const review = await reviewForBooking(id);
    const booking = { ...detail.booking, reviewed: Boolean(review) };
    return apiOk({
      booking: ownerView ? customerBooking(booking) : staffBooking(booking),
      // The status trail can hold internal notes and actor ids.
      history: ownerView ? [] : detail.history,
    });
  } catch (error) {
    console.error("[api] booking read failed", error);
    return apiError("Could not load the booking.", 502, "booking_failed");
  }
}

/**
 * POST /api/bookings/:id — move a booking to a new date and start.
 *
 * The customer may move their own upcoming visit inside the cancellation
 * window; staff may move one on a chair they manage. `reschedule()` in the
 * domain re-checks working hours, lead time and collisions, and appends the
 * status history. Both paths notify the customer.
 */
export async function POST(request: NextRequest, context: Context) {
  if (!isSameOrigin(request)) {
    return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  }

  const guarded = await requireUser();
  if (!guarded.ok) return guarded.response;

  const actor = guarded.actor;
  const limit = await rateLimit(`reschedule:${actor.userId}`, 12, 60 * 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  const { id } = await context.params;
  // Appwrite rejects malformed document ids with a 400 that would surface as a
  // misleading 502; anything over the 36-char id limit cannot exist.
  if (!id || id.length > 36) return apiError("That appointment was not found.", 404, "not_found");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("Invalid request body.", 400, "invalid_body");
  }

  const parsed = rescheduleSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Pick a valid date and time.", 400, "invalid_reschedule");
  }

  try {
    const detail = await appointmentDetail(id);
    if (!detail) return apiError("Booking not found.", 404, "not_found");

    const booking = detail.booking;
    const audience = bookingAudience(actor, booking);
    if (audience === "none") {
      return apiError("This booking is not yours.", 403, "forbidden");
    }
    const manager = audience === "staff" || audience === "admin";
    if (audience === "staff" && !can(actor, "appointment.manage", { barber: booking.barber })) {
      return apiError("You cannot change this booking.", 403, "forbidden");
    }
    if (!CANCELLABLE.includes(booking.status)) {
      return apiError("Only an upcoming visit can be moved.", 409, "bad_status");
    }
    if (!manager) {
      const chair = await getBarber(booking.barber).catch(() => null);
      if (!customerCanCancel(booking, chair?.cutoff ?? 120)) {
        return apiError(
          "This visit is too close to move. Please contact the barber.",
          409,
          "too_late",
        );
      }
    }

    const result = await reschedule({
      booking,
      date: parsed.data.date,
      start: parsed.data.start,
      by: actor.userId,
    });
    if (!result.ok) {
      return apiError(result.message, result.status, result.code);
    }

    const row = await toBookingRow(result.booking);
    const review = await reviewForBooking(id);

    const params = appointmentParams({
      date: row.date,
      start: row.start,
      barber: row.barberName,
    });
    if (booking.user) {
      await notify({
        userId: booking.user,
        key: "rescheduled",
        params,
        link: `/bookings/${row.id}`,
      }).catch((error) => console.error("[booking] reschedule notice failed", error));
    }

    // The chair also needs to know when somebody moves a visit.
    const chair = await getBarber(booking.barber).catch(() => null);
    if (chair?.user && chair.user !== actor.userId) {
      await notifyMany([chair.user], {
        key: "rescheduled",
        params,
        link: "/workspace",
      }).catch((error) => console.error("[booking] chair reschedule notice failed", error));
    }

    return apiOk({
      booking: (manager ? staffBooking : customerBooking)({
        ...row,
        reviewed: Boolean(review),
      }),
    });
  } catch (error) {
    console.error("[api] reschedule failed", error);
    return apiError("Could not move the booking.", 502, "reschedule_failed");
  }
}

/**
 * PATCH /api/bookings/:id
 * Members may cancel their own upcoming booking. Staff may move a booking on
 * their own chair through its lifecycle.
 */
export async function PATCH(request: NextRequest, context: Context) {
  if (!isSameOrigin(request)) {
    return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  }

  const guarded = await requireUser();
  const actor = guarded.ok ? guarded.actor : null;
  const token = request.nextUrl.searchParams.get("token") ?? "";
  if (!actor && !token) {
    return guarded.ok ? apiError("Sign in to continue.", 401, "signed_out") : guarded.response;
  }

  const limitKey = actor ? `booking:${actor.userId}` : `booking-guest:${clientIp(request)}`;
  const limited = await rateLimit(limitKey, actor ? 60 : 30, 10 * 60_000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const { id } = await context.params;
  // Appwrite rejects malformed document ids with a 400 that would surface as a
  // misleading 502; anything over the 36-char id limit cannot exist.
  if (!id || id.length > 36) return apiError("That appointment was not found.", 404, "not_found");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("Invalid request body.", 400, "invalid_body");
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Unknown booking status.", 400, "bad_status");
  }
  const target = normalizeStatus(parsed.data.status);

  try {
    const detail = await appointmentDetail(id);
    if (!detail) return apiError("Booking not found.", 404, "not_found");

    const booking = detail.booking;
    const guest = !actor && !booking.user && isValidGuestBookingToken(id, token);
    const audience = actor ? bookingAudience(actor, booking) : "none";
    if (audience === "none" && !guest) {
      return apiError("This booking is not yours.", 403, "forbidden");
    }
    const manager = actor ? audience === "staff" || audience === "admin" : false;
    if (!manager && target !== "cancelled") {
      return apiError("You can only cancel your own booking.", 403, "forbidden");
    }
    if (
      actor &&
      audience === "staff" &&
      !can(actor, "appointment.manage", { barber: booking.barber })
    ) {
      return apiError("You cannot change this booking.", 403, "forbidden");
    }

    const by = actor?.userId ?? "guest";
    const chairForCancel = manager ? null : await getBarber(booking.barber).catch(() => null);
    const result = manager
      ? await transition({ booking, to: target, by })
      : await cancelByCustomer(booking, by, chairForCancel?.cutoff ?? 120);

    if (!result.ok) {
      return apiError(result.message, result.status, result.code);
    }

    const row = await toBookingRow(result.booking);
    const review = await reviewForBooking(id);
    const params = appointmentParams({
      date: row.date,
      start: row.start,
      barber: row.barberName,
    });
    const link = `/bookings/${row.id}`;

    const customerKey =
      target === "cancelled" ? "cancelled" : target === "confirmed" ? "confirmed" : null;
    if (customerKey && booking.user) {
      await notify({
        userId: booking.user,
        key: customerKey,
        params,
        link,
      }).catch((error) => console.error("[booking] status notice failed", error));
    }

    if (!manager && target === "cancelled") {
      const chair = await getBarber(booking.barber).catch(() => null);
      const staffIds = new Set<string>(chair?.user ? [chair.user] : []);
      if (staffIds.size > 0) {
        await notifyMany([...staffIds], {
          key: "cancelled",
          params,
          link,
        }).catch((error) => console.error("[booking] cancel notice failed", error));
      }
    }

    return apiOk({
      booking: (manager ? staffBooking : customerBooking)({
        ...row,
        reviewed: Boolean(review),
      }),
    });
  } catch (error) {
    console.error("[api] booking update failed", error);
    return apiError("Could not update the booking.", 502, "update_failed");
  }
}
