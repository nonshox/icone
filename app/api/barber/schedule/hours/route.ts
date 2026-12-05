import "server-only";

import { Query } from "node-appwrite";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import {
  businessFailure,
  firstIssue,
  readJson,
  requireWorkspace,
  writeDenied,
} from "@/app/api/barber/_auth";
import { TABLES } from "@/lib/appwrite/db";
import { list, num } from "@/lib/domain/crud";
import { ensureBarber } from "@/lib/domain/professional";
import { getHours, setHours } from "@/lib/domain/schedule";
import { apiError, apiOk } from "@/lib/http";

const createSchema = z
  .object({
    day: z.number().int().min(0, "Pick a weekday.").max(6, "Pick a weekday."),
    start: z.number().int().min(0).max(1439),
    end: z.number().int().min(1).max(1440),
  })
  .refine((value) => value.end > value.start, {
    message: "Closing time must be after opening time.",
    path: ["end"],
  });

async function ownerId(actorUserId: string, name: string): Promise<string> {
  const barber = await ensureBarber(actorUserId, { name });
  return barber.id;
}

function key(day: number, start: number, end: number): string {
  return `${day}:${start}:${end}`;
}

export async function GET() {
  const guarded = await requireWorkspace("calendar.read");
  if (!guarded.ok) return guarded.response;
  try {
    const owner = guarded.actor.barber?.id;
    if (!owner) return apiOk({ hours: [] });
    const rows = await getHours(owner);
    const stored = await list(TABLES.hours, [Query.equal("owner", owner), Query.limit(100)]);
    const ids = new Map(stored.map((row) => [key(num(row.day), num(row.start), num(row.end)), row.$id]));
    return apiOk({
      hours: rows.map((row) => ({ ...row, id: ids.get(key(row.day, row.start, row.end)) ?? "", barber: owner })),
    });
  } catch (error) {
    return businessFailure(error, "Could not load the opening hours.", "hours_failed");
  }
}

export async function POST(request: NextRequest) {
  const guarded = await requireWorkspace("schedule.write");
  if (!guarded.ok) return guarded.response;
  const denied = await writeDenied(request, `staff:hours:${guarded.actor.userId}`, 60);
  if (denied) return denied;
  const json = await readJson(request);
  if (!json.ok) return json.response;
  const parsed = createSchema.safeParse(json.value);
  if (!parsed.success) return apiError(firstIssue(parsed.error, "Check the opening hours."), 400, "invalid_hours");
  try {
    const owner = await ownerId(guarded.actor.userId, guarded.actor.profile.name);
    const current = await getHours(owner);
    await setHours(owner, [...current, parsed.data]);
    const stored = await list(TABLES.hours, [
      Query.equal("owner", owner),
      Query.equal("day", parsed.data.day),
      Query.equal("start", parsed.data.start),
      Query.equal("end", parsed.data.end),
      Query.limit(1),
    ]);
    return NextResponse.json({ ok: true as const, hour: { id: stored[0]?.$id ?? "", barber: owner, ...parsed.data } }, { status: 201 });
  } catch (error) {
    return businessFailure(error, "Could not save the opening hours.", "hours_failed");
  }
}

export async function DELETE(request: NextRequest) {
  const guarded = await requireWorkspace("schedule.write");
  if (!guarded.ok) return guarded.response;
  const denied = await writeDenied(request, `staff:hours:${guarded.actor.userId}`, 60);
  if (denied) return denied;
  const idParam = request.nextUrl.searchParams.get("id");
  let body: Record<string, unknown> = {};
  if (!idParam) {
    const json = await readJson(request);
    if (json.ok && typeof json.value === "object" && json.value) body = json.value as Record<string, unknown>;
  }
  const id = idParam || (typeof body.id === "string" ? body.id : "");
  const day = typeof body.day === "number" ? body.day : undefined;
  const start = typeof body.start === "number" ? body.start : undefined;
  if (!id && day === undefined) return apiError("Pick opening hours to remove.", 400, "invalid_id");
  try {
    const owner = await ownerId(guarded.actor.userId, guarded.actor.profile.name);
    const stored = await list(TABLES.hours, [Query.equal("owner", owner), Query.limit(100)]);
    const row = id ? stored.find((r) => r.$id === id) : stored.find((r) => num(r.day) === day && num(r.start) === start);
    if (!row) return apiError("Those opening hours no longer exist.", 404, "not_found");
    const current = await getHours(owner);
    await setHours(owner, current.filter((w) => !(w.day === num(row.day) && w.start === num(row.start) && w.end === num(row.end))));
    return apiOk();
  } catch (error) {
    return businessFailure(error, "Could not remove the opening hours.", "hours_failed");
  }
}
