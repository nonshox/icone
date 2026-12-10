import "server-only";

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { requireAdmin } from "@/lib/api/guard";
import { TABLES } from "@/lib/appwrite/db";
import { audit } from "@/lib/domain/audit";
import { get } from "@/lib/domain/crud";
import { getBarber } from "@/lib/domain/professional";
import { allHours, getHours, ownedHour, setHours } from "@/lib/domain/schedule";
import { apiError, apiOk, isSameOrigin, tooManyRequests } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

const createSchema = z
  .object({
    barber: z.string().trim().min(1).max(36),
    day: z.number().int().min(0).max(6),
    start: z.number().int().min(0).max(1439),
    end: z.number().int().min(1).max(1440),
  })
  .refine((value) => value.end > value.start, {
    message: "Closing time must be after opening time.",
    path: ["end"],
  });

function firstIssue(error: z.ZodError, fallback: string): string {
  return error.issues[0]?.message ?? fallback;
}

/** GET /api/admin/hours — every weekly window, both schema generations. */
export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const rows = await allHours();
    return apiOk({
      hours: rows.map((row) => ({
        id: row.id,
        barber: row.owner,
        scope: "barber",
        day: row.day,
        start: row.start,
        end: row.end,
      })),
    });
  } catch (error) {
    console.error("[admin] hours list failed", error);
    return apiError("Could not load opening hours.", 502, "hours_failed");
  }
}

/** POST /api/admin/hours — add one weekly window to a barber. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  const limit = await rateLimit(`admin:hours:${guard.actor.userId}`, 60, 10 * 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  let body: unknown;
  try { body = await request.json(); } catch { return apiError("Invalid request body.", 400, "invalid_body"); }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return apiError(firstIssue(parsed.error, "Check the opening hours."), 400, "invalid_hours");

  try {
    const barber = await getBarber(parsed.data.barber);
    if (!barber) return apiError("That barber does not exist.", 404, "no_barber");

    const current = await getHours(barber.id);
    await setHours(barber.id, [...current, parsed.data]);
    await audit({ actor: guard.actor.userId, action: "schedule.change", kind: "hours", target: barber.id, detail: String(parsed.data.day) });
    return NextResponse.json({ ok: true as const }, { status: 201 });
  } catch (error) {
    console.error("[admin] hours create failed", error);
    return apiError("Could not save opening hours.", 502, "hours_failed");
  }
}

/** DELETE /api/admin/hours?id=… — remove one window without touching the rest. */
export async function DELETE(request: NextRequest) {
  if (!isSameOrigin(request)) return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const id = request.nextUrl.searchParams.get("id") ?? "";
  if (!id) return apiError("Pick an opening hour to remove.", 400, "invalid_id");

  try {
    const row = await get(TABLES.hours, id);
    if (!row) return apiError("That window no longer exists.", 404, "not_found");

    const owned = ownedHour(row);
    if (!owned.owner) return apiError("That window has no owner.", 404, "not_found");

    const current = await getHours(owned.owner);
    const next = current.filter(
      (window) => !(window.day === owned.day && window.start === owned.start && window.end === owned.end),
    );
    await setHours(owned.owner, next);
    await audit({ actor: guard.actor.userId, action: "schedule.change", kind: "hours", target: owned.owner, detail: "delete" });
    return apiOk();
  } catch (error) {
    console.error("[admin] hours delete failed", error);
    return apiError("Could not remove opening hours.", 502, "hours_failed");
  }
}
