import "server-only";

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { requireAdmin } from "@/lib/api/guard";
import { TABLES } from "@/lib/appwrite/db";
import { audit } from "@/lib/domain/audit";
import { get } from "@/lib/domain/crud";
import { getBarber } from "@/lib/domain/professional";
import { allDays, clearDay, ownedDay, setDay } from "@/lib/domain/schedule";
import { isDate } from "@/lib/domain/time";
import { apiError, apiOk, isSameOrigin, tooManyRequests } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

const createSchema = z
  .object({
    barber: z.string().trim().min(1).max(36),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date.").refine(isDate, "Pick a real date."),
    open: z.boolean(),
    start: z.number().int().min(0).max(1439),
    end: z.number().int().min(0).max(1440),
    note: z.string().trim().max(128).default(""),
  })
  .refine((value) => !value.open || value.end > value.start, {
    message: "Closing time must be after opening time.",
    path: ["end"],
  });

function firstIssue(error: z.ZodError, fallback: string): string {
  return error.issues[0]?.message ?? fallback;
}

/** GET /api/admin/days — every date override, both schema generations. */
export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const rows = await allDays();
    return apiOk({
      days: rows.map((row) => ({
        id: row.id,
        barber: row.owner,
        date: row.date,
        open: row.open,
        start: row.start,
        end: row.end,
        note: row.note,
      })),
    });
  } catch (error) {
    console.error("[admin] days list failed", error);
    return apiError("Could not load day overrides.", 502, "days_failed");
  }
}

/**
 * POST /api/admin/days — open, close or re-time one date.
 * Existing appointments are never touched; closing a day only stops new ones.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  const limit = await rateLimit(`admin:days:${guard.actor.userId}`, 60, 10 * 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  let body: unknown;
  try { body = await request.json(); } catch { return apiError("Invalid request body.", 400, "invalid_body"); }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return apiError(firstIssue(parsed.error, "Check the day override."), 400, "invalid_day");

  try {
    const barber = await getBarber(parsed.data.barber);
    if (!barber) return apiError("That barber does not exist.", 404, "no_barber");

    await setDay({
      owner: barber.id,
      date: parsed.data.date,
      open: parsed.data.open,
      start: parsed.data.start,
      end: parsed.data.end,
      note: parsed.data.note,
    });
    await audit({ actor: guard.actor.userId, action: "schedule.change", kind: "day", target: barber.id, detail: parsed.data.date });
    return NextResponse.json({ ok: true as const }, { status: 201 });
  } catch (error) {
    console.error("[admin] days create failed", error);
    return apiError("Could not save day override.", 502, "days_failed");
  }
}

/** DELETE /api/admin/days?id=… — remove one override by document id. */
export async function DELETE(request: NextRequest) {
  if (!isSameOrigin(request)) return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const id = request.nextUrl.searchParams.get("id") ?? "";
  if (!id) return apiError("Pick a day to remove.", 400, "invalid_id");

  try {
    const row = await get(TABLES.days, id);
    if (!row) return apiError("That day no longer exists.", 404, "not_found");

    const owned = ownedDay(row);
    if (!owned.owner) return apiError("That override has no owner.", 404, "not_found");

    await clearDay(owned.owner, owned.date);
    await audit({ actor: guard.actor.userId, action: "schedule.change", kind: "day", target: owned.owner, detail: owned.date });
    return apiOk();
  } catch (error) {
    console.error("[admin] days delete failed", error);
    return apiError("Could not remove day override.", 502, "days_failed");
  }
}
