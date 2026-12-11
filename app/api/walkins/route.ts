import "server-only";

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { requireUser } from "@/lib/api/guard";
import { can } from "@/lib/domain/access";
import { getProfile } from "@/lib/domain/account";
import { bookWalkin } from "@/lib/domain/booking";
import { getBarber } from "@/lib/domain/professional";
import { notify } from "@/lib/domain/notify";
import { apiError, isSameOrigin, tooManyRequests } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { signalUser } from "@/lib/signals";
import { label } from "@/lib/domain/time";

const schema = z.object({
  barber: z.string().trim().min(1).max(36),
  services: z.array(z.string().trim().min(1).max(36)).min(1).max(8),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start: z.number().int().min(0).max(1439),
  /** Signed-in member this visit belongs to, when the customer has an account. */
  user: z.string().trim().min(1).max(36).optional(),
  name: z.string().trim().max(64).default(""),
  phone: z.string().trim().max(32).default(""),
  note: z.string().trim().max(200).default(""),
  source: z.enum(["walkin", "phone", "manual"]).default("walkin"),
});

/**
 * POST /api/walkins — register an arrival as a real, slot-blocking booking.
 *
 * There is no separate CRM row: a member is the `users` account, and an
 * anonymous walk-in is the name/phone snapshot stored on the booking itself.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  }
  const session = await requireUser();
  if (!session.ok) return session.response;

  const actor = session.actor;
  const limit = await rateLimit(`walkin:${actor.userId}`, 12, 60 * 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("Invalid request body.", 400, "invalid_body");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return apiError("Check the visit details and try again.", 400, "invalid_walkin");
  }

  try {
    const barber = await getBarber(parsed.data.barber);
    if (!barber) {
      return apiError("Professional not found.", 404, "no_barber");
    }

    const permitted = can(actor, "appointment.create", {
      barber: barber.id,
    });
    if (!permitted) {
      return apiError("You cannot create visits for this professional.", 403, "forbidden");
    }

    let user = "";
    let name = parsed.data.name;
    let phone = parsed.data.phone;
    if (parsed.data.user) {
      const profile = await getProfile(parsed.data.user);
      if (!profile) return apiError("That member does not exist.", 404, "no_user");
      user = profile.id;
      name = name || profile.name;
      phone = phone || profile.phone;
    }

    const result = await bookWalkin({
      staff: actor.userId,
      barber: barber.id,
      user: user || undefined,
      customerName: name,
      customerPhone: phone,
      services: parsed.data.services,
      date: parsed.data.date,
      start: parsed.data.start,
      note: parsed.data.note,
      source: parsed.data.source,
    });
    if (!result.ok) {
      return apiError(result.message, result.status, result.code);
    }

    const booking = result.booking;
    const params = {
      date: booking.date,
      time: label(booking.start),
      barber: barber.name,
    };

    if (barber.user) {
      await notify({
        userId: barber.user,
        key: "booked",
        params,
        link: "/workspace",
      }).catch((error) => console.error("[walkin] notice failed", error));
    }

    // A phone/manual booking for a member also tells the member. An in-person
    // walk-in is already standing there, so it stays quiet.
    if (booking.user && parsed.data.source !== "walkin") {
      await notify({
        userId: booking.user,
        key: "booked",
        params,
        link: `/bookings/${booking.id}`,
      }).catch((error) => console.error("[walkin] customer notice failed", error));
    }

    // Even a quiet in-person visit changes the member's booking list.
    if (booking.user) await signalUser(booking.user, "booking");

    return NextResponse.json({ ok: true as const, booking }, { status: 201 });
  } catch (error) {
    console.error("[api] walk-in failed", error);
    return apiError("Could not register the visit.", 502, "walkin_failed");
  }
}
