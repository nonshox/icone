import "server-only";

import { Query } from "node-appwrite";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { requireAdmin } from "@/lib/api/guard";
import { TABLES } from "@/lib/appwrite/db";
import { audit } from "@/lib/domain/audit";
import { get, list, num, str } from "@/lib/domain/crud";
import { getBarber } from "@/lib/domain/professional";
import { getHours, setHours } from "@/lib/domain/schedule";
import { apiError, apiOk, isSameOrigin, tooManyRequests } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

const createSchema = z.object({
  barber: z.string().trim().min(1).max(36),
  day: z.number().int().min(0).max(6),
  start: z.number().int().min(0).max(1439),
  end: z.number().int().min(1).max(1440),
}).refine((v) => v.end > v.start, { message: "Closing time must be after opening time.", path: ["end"] });

function firstIssue(error: z.ZodError, fallback: string): string { return error.issues[0]?.message ?? fallback; }

export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  try {
    const rows = await list(TABLES.hours, [Query.limit(200)]);
    const out: Array<Record<string, unknown>> = [];
    for (const row of rows) {
      const barber = str(row.barber_id);
      const day = Math.max(1, Math.min(7, num(row.weekday, 1))) - 1;
      const start = num(row.start_minute);
      const end = num(row.end_minute);
      if (barber && row.is_open !== false && end > start) out.push({ id: row.$id, barber, scope: "barber", day, start, end });
    }
    return apiOk({ hours: out });
  } catch (error) {
    console.error("[admin] hours list failed", error);
    return apiError("Could not load opening hours.", 502, "hours_failed");
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  const limit = await rateLimit(`admin:hours:${guard.actor.userId}`, 60, 10 * 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);
  let body: unknown; try { body = await request.json(); } catch { return apiError("Invalid request body.", 400, "invalid_body"); }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return apiError(firstIssue(parsed.error, "Check the opening hours."), 400, "invalid_hours");
  try {
    const barber = await getBarber(parsed.data.barber);
    if (!barber) return apiError("That barber does not exist.", 404, "no_barber");
    const current = await getHours(parsed.data.barber);
    await setHours(parsed.data.barber, [...current.map(({day,start,end}) => ({day,start,end})), { day: parsed.data.day, start: parsed.data.start, end: parsed.data.end }]);
    await audit({ actor: guard.actor.userId, action: "schedule.change", kind: "hours", target: parsed.data.barber, detail: String(parsed.data.day) });
    return NextResponse.json({ ok: true as const }, { status: 201 });
  } catch (error) {
    console.error("[admin] hours create failed", error);
    return apiError("Could not save opening hours.", 502, "hours_failed");
  }
}

export async function DELETE(request: NextRequest) {
  if (!isSameOrigin(request)) return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  let body: unknown; try { body = await request.json(); } catch { return apiError("Invalid request body.", 400, "invalid_body"); }
  const rec = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const id = typeof rec.id === "string" ? rec.id : "";
  if (!id) return apiError("Pick an opening hour to remove.", 400, "invalid_id");
  try {
    const row = await get(TABLES.hours, id);
    if (!row) return apiError("That window no longer exists.", 404, "not_found");
    const owner = str(row.barber_id);
    const day = Math.max(1, Math.min(7, num(row.weekday, 1))) - 1;
    const current = await getHours(owner);
    await setHours(owner, current.filter((r) => !(r.day === day)).map(({day:d,start,end}) => ({day:d,start,end})));
    await audit({ actor: guard.actor.userId, action: "schedule.change", kind: "hours", target: owner, detail: "delete" });
    return apiOk();
  } catch (error) {
    console.error("[admin] hours delete failed", error);
    return apiError("Could not remove opening hours.", 502, "hours_failed");
  }
}
