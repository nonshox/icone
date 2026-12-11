import "server-only";

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { requireUser } from "@/lib/api/guard";
import { createBarber } from "@/lib/domain/professional";
import { setRole } from "@/lib/domain/account";
import { apiError, apiOk, isSameOrigin, tooManyRequests } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { publicBarber } from "@/lib/domain/dto";
import { notifyAdmins } from "@/lib/domain/notify";

const schema = z.object({
  placeId: z.string().trim().min(1).max(64),
  lat: z
    .number()
    .min(-90)
    .max(90)
    .refine((value) => value !== 0),
  lng: z
    .number()
    .min(-180)
    .max(180)
    .refine((value) => value !== 0),
  /** Explicit intent to add another workspace instead of returning the first. */
  createNew: z.boolean().optional().default(false),
});

/** GET /api/barbers - the active chair list. */
export async function GET(request: NextRequest) {
  const { listBarbers } = await import("@/lib/domain/professional");
  const ip = clientIp(request);
  const limited = await rateLimit(`barbers:${ip}`, 60, 60000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  try {
    const barbers = await listBarbers();
    return apiOk({ barbers: barbers.map(publicBarber) });
  } catch (error) {
    console.error("[api] barbers failed", error);
    return apiError("Could not load barbers.", 502, "barbers_failed");
  }
}

/** POST /api/barbers - create a barber workspace owned by the signed-in user. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request))
    return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  const guarded = await requireUser();
  if (!guarded.ok) return guarded.response;
  const limit = await rateLimit(`barber-create:${guarded.actor.userId}`, 10, 60 * 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("Invalid request body.", 400, "invalid_body");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return apiError("Check the details and try again.", 400, "invalid_barber");

  // Backward compatible: asking without `createNew` returns the existing
  // workspace. The explicit flag is the only way to add a second one.
  const existing = guarded.actor.barber;
  if (existing && !parsed.data.createNew) {
    return apiOk({ barber: existing, created: false });
  }

  try {
    const barber = await createBarber({
      // Owner always comes from the session, never from the request body.
      user: guarded.actor.userId,
      name: guarded.actor.profile.name.trim() || "Barber",
      phone: guarded.actor.profile.phone,
      placeId: parsed.data.placeId,
      bio: "",
      telegram: guarded.actor.profile.username,
      lat: parsed.data.lat,
      lng: parsed.data.lng,
      state: "pending",
    });
    // Mark account as barber role (does not grant admin; admin still verifies/approves).
    if (guarded.actor.profile.role === "client") {
      await setRole(guarded.actor.userId, "barber").catch(() => undefined);
    }

    // Admins own the verification queue, so they hear about a new workspace.
    await notifyAdmins(
      { key: "workspace.new", params: { name: barber.name }, link: "/admin/barbers" },
      guarded.actor.userId,
    ).catch((error) => console.error("[api] admin workspace notice failed", error));

    return NextResponse.json({ ok: true as const, barber, created: true }, { status: 201 });
  } catch (error) {
    console.error("[api] barber create failed", error);
    return apiError("Could not create barber account.", 502, "barber_create_failed");
  }
}
