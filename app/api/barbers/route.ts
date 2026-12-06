import "server-only";

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { requireUser } from "@/lib/api/guard";
import { createBarber, getBarber } from "@/lib/domain/professional";
import { setRole } from "@/lib/domain/account";
import { apiError, apiOk, isSameOrigin, tooManyRequests } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(24).optional().default(""),
  city: z.string().trim().max(64).optional().default("Tashkent"),
  district: z.string().trim().max(64).optional().default(""),
  address: z.string().trim().max(160).optional().default(""),
  bio: z.string().trim().max(1024).optional().default(""),
  telegram: z.string().trim().max(64).optional().default(""),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

/** GET /api/barbers - the active chair list. */
export async function GET(request: NextRequest) {
  const { listBarbers } = await import("@/lib/domain/professional");
  const ip = request.headers.get("x-forwarded-for") ?? "local";
  const limited = await rateLimit(`barbers:${ip}`, 60, 60000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  try {
    return apiOk({ barbers: await listBarbers() });
  } catch (error) {
    console.error("[api] barbers failed", error);
    return apiError("Could not load barbers.", 502, "barbers_failed");
  }
}

/** POST /api/barbers - create the signed-in user's barber profile (pending). */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  const guarded = await requireUser();
  if (!guarded.ok) return guarded.response;
  const limit = await rateLimit(`barber-create:${guarded.actor.userId}`, 10, 60 * 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  const existing = await getBarber(guarded.actor.userId);
  if (existing) return apiOk({ barber: existing, created: false });

  let body: unknown;
  try { body = await request.json(); } catch { return apiError("Invalid request body.", 400, "invalid_body"); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return apiError("Check the details and try again.", 400, "invalid_barber");

  try {
    const barber = await createBarber({
      user: guarded.actor.userId,
      name: parsed.data.name,
      phone: parsed.data.phone || guarded.actor.profile.phone || "",
      city: parsed.data.city || "Tashkent",
      district: parsed.data.district || "",
      address: parsed.data.address || "",
      bio: parsed.data.bio || "",
      telegram: parsed.data.telegram || guarded.actor.profile.telegramUsername || "",
      lat: parsed.data.lat,
      lng: parsed.data.lng,
      state: "pending",
    });
    // Mark account as barber role (does not grant admin; admin still verifies/approves).
    if (guarded.actor.profile.role === "client") {
      await setRole(guarded.actor.userId, "barber").catch(() => undefined);
    }
    return NextResponse.json({ ok: true as const, barber, created: true }, { status: 201 });
  } catch (error) {
    console.error("[api] barber create failed", error);
    return apiError("Could not create barber account.", 502, "barber_create_failed");
  }
}
