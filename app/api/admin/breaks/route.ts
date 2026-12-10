import "server-only";

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { requireAdmin } from "@/lib/api/guard";
import { TABLES } from "@/lib/appwrite/db";
import { audit } from "@/lib/domain/audit";
import { get } from "@/lib/domain/crud";
import { getBarber } from "@/lib/domain/professional";
import { addBreak, allBreaks, ownedBreak, removeBreak } from "@/lib/domain/schedule";
import { apiError, apiOk, isSameOrigin, tooManyRequests } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

const createSchema = z
  .object({
    barber: z.string().trim().min(1).max(36),
    day: z.number().int().min(0).max(6),
    start: z.number().int().min(0).max(1439),
    end: z.number().int().min(1).max(1440),
    note: z.string().trim().max(64).default(""),
  })
  .refine((value) => value.end > value.start, {
    message: "Closing time must be after opening time.",
    path: ["end"],
  });

function firstIssue(error: z.ZodError, fallback: string): string {
  return error.issues[0]?.message ?? fallback;
}

/** GET /api/admin/breaks — every recurring break, both schema generations. */
export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  try {
    const rows = await allBreaks();
    return apiOk({
      breaks: rows.map((row) => ({
        id: row.id,
        barber: row.owner,
        scope: "barber",
        day: row.day,
        start: row.start,
        end: row.end,
        note: row.note,
      })),
    });
  } catch (error) {
    console.error("[admin] breaks list failed", error);
    return apiError("Could not load breaks.", 502, "breaks_failed");
  }
}

/** POST /api/admin/breaks — add a break inside the barber's working hours. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  const limit = await rateLimit(`admin:breaks:${guard.actor.userId}`, 60, 10 * 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  let body: unknown;
  try { body = await request.json(); } catch { return apiError("Invalid request body.", 400, "invalid_body"); }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return apiError(firstIssue(parsed.error, "Check the break details."), 400, "invalid_break");

  try {
    const barber = await getBarber(parsed.data.barber);
    if (!barber) return apiError("That barber does not exist.", 404, "no_barber");

    const result = await addBreak({ owner: barber.id, scope: "barber", ...parsed.data });
    if (!result.ok) {
      const message =
        result.code === "overlap"
          ? "That break overlaps another break."
          : result.code === "outside_hours"
            ? "The break must fit inside the working hours for that day."
            : "Check the break details.";
      return apiError(message, 400, result.code);
    }

    await audit({ actor: guard.actor.userId, action: "schedule.change", kind: "break", target: barber.id, detail: String(parsed.data.day) });
    return NextResponse.json({ ok: true as const, id: result.id }, { status: 201 });
  } catch (error) {
    console.error("[admin] break create failed", error);
    return apiError("Could not save the break.", 502, "breaks_failed");
  }
}

/** DELETE /api/admin/breaks?id=… */
export async function DELETE(request: NextRequest) {
  if (!isSameOrigin(request)) return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const id = request.nextUrl.searchParams.get("id") ?? "";
  if (!id) return apiError("Pick a break to remove.", 400, "invalid_id");

  try {
    const row = await get(TABLES.breaks, id);
    if (!row) return apiError("That break no longer exists.", 404, "not_found");
    const owned = ownedBreak(row);
    await removeBreak(id);
    await audit({ actor: guard.actor.userId, action: "schedule.change", kind: "break", target: owned.owner, detail: "delete" });
    return apiOk();
  } catch (error) {
    console.error("[admin] break delete failed", error);
    return apiError("Could not remove the break.", 502, "breaks_failed");
  }
}
