import "server-only";

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import {
  requestFailure,
  firstIssue,
  readJson,
  requireWorkspace,
  writeDenied,
} from "@/app/api/barber/_auth";
import { getHours, hoursWithIds, setHours } from "@/lib/domain/schedule";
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
    const stored = await hoursWithIds(owner);
    const ids = new Map(stored.map((row) => [key(row.day, row.start, row.end), row.id]));
    return apiOk({
      hours: rows.map((row) => ({
        ...row,
        id: ids.get(key(row.day, row.start, row.end)) ?? "",
        barber: owner,
      })),
    });
  } catch (error) {
    return requestFailure(error, "Could not load the opening hours.", "hours_failed");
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
  if (!parsed.success)
    return apiError(firstIssue(parsed.error, "Check the opening hours."), 400, "invalid_hours");
  try {
    const owner = guarded.workspace.barber;
    const current = await getHours(owner);
    await setHours(owner, [...current, parsed.data]);
    const stored = (await hoursWithIds(owner)).find(
      (row) =>
        row.day === parsed.data.day &&
        row.start === parsed.data.start &&
        row.end === parsed.data.end,
    );
    return NextResponse.json(
      { ok: true as const, hour: { id: stored?.id ?? "", barber: owner, ...parsed.data } },
      { status: 201 },
    );
  } catch (error) {
    return requestFailure(error, "Could not save the opening hours.", "hours_failed");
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
    if (json.ok && typeof json.value === "object" && json.value)
      body = json.value as Record<string, unknown>;
  }
  const id = idParam || (typeof body.id === "string" ? body.id : "");
  const day = typeof body.day === "number" ? body.day : undefined;
  const start = typeof body.start === "number" ? body.start : undefined;
  if (!id && day === undefined) return apiError("Pick opening hours to remove.", 400, "invalid_id");
  try {
    const owner = guarded.workspace.barber;
    const stored = await hoursWithIds(owner);
    const row = id
      ? stored.find((r) => r.id === id)
      : stored.find((r) => r.day === day && r.start === start);
    if (!row) return apiError("Those opening hours no longer exist.", 404, "not_found");
    const current = await getHours(owner);
    await setHours(
      owner,
      current.filter((w) => !(w.day === row.day && w.start === row.start && w.end === row.end)),
    );
    return apiOk();
  } catch (error) {
    return requestFailure(error, "Could not remove the opening hours.", "hours_failed");
  }
}
