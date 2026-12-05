import "server-only";

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import {
  businessFailure,
  firstIssue,
  readJson,
  requireWorkspace,
  writeDenied,
} from "@/app/api/barber/_auth";
import { addBreak, getBreaks, removeBreakForDay } from "@/lib/domain/schedule";
import { apiError, apiOk } from "@/lib/http";

const createSchema = z
  .object({
    day: z.number().int().min(0).max(6),
    start: z.number().int().min(0).max(1439),
    end: z.number().int().min(0).max(1440),
    note: z.string().trim().max(64).default(""),
  })
  .refine((value) => value.end > value.start, {
    message: "Closing time must be after opening time.",
    path: ["end"],
  });

function makeId(day: number, start: number, end: number) {
  return `break:${day}:${start}:${end}`;
}

export async function GET() {
  const guarded = await requireWorkspace("calendar.read");
  if (!guarded.ok) return guarded.response;
  const barber = guarded.workspace.barber;
  try {
    const breaks = await getBreaks(barber);
    return apiOk({
      breaks: breaks.map((row) => ({
        ...row,
        id: makeId(row.day, row.start, row.end),
        barber,
      })),
    });
  } catch (error) {
    return businessFailure(error, "Could not load the breaks.", "breaks_failed");
  }
}

export async function POST(request: NextRequest) {
  const guarded = await requireWorkspace("schedule.write");
  if (!guarded.ok) return guarded.response;
  const denied = await writeDenied(request, `staff:breaks:${guarded.actor.userId}`, 60);
  if (denied) return denied;
  const json = await readJson(request);
  if (!json.ok) return json.response;
  const parsed = createSchema.safeParse(json.value);
  if (!parsed.success) {
    return apiError(firstIssue(parsed.error, "Check the break details."), 400, "invalid_break");
  }
  const barber = guarded.workspace.barber;
  const { day, start, end, note } = parsed.data;
  try {
    await addBreak({ owner: barber, scope: "barber", day, start, end, note });
    return NextResponse.json(
      { ok: true as const, break: { id: makeId(day, start, end), barber, day, start, end, note, scope: "barber" } },
      { status: 201 },
    );
  } catch (error) {
    return businessFailure(error, "Could not save the break.", "breaks_failed");
  }
}

export async function DELETE(request: NextRequest) {
  const guarded = await requireWorkspace("schedule.write");
  if (!guarded.ok) return guarded.response;
  const denied = await writeDenied(request, `staff:breaks:${guarded.actor.userId}`, 60);
  if (denied) return denied;
  let selector: { id?: string; day?: number; start?: number; end?: number } = {};
  const idParam = request.nextUrl.searchParams.get("id");
  if (idParam) selector.id = idParam;
  else {
    const json = await readJson(request);
    if (json.ok && typeof json.value === "object" && json.value !== null) {
      const value = json.value as Record<string, unknown>;
      if (typeof value.id === "string") selector.id = value.id;
      else if (typeof value.day === "number" && typeof value.start === "number" && typeof value.end === "number") {
        selector = { day: value.day, start: value.start, end: value.end };
      }
    }
  }
  const barber = guarded.workspace.barber;
  try {
    let day = selector.day, start = selector.start, end = selector.end;
    if (selector.id) {
      const m = String(selector.id).match(/^break:(d+):(d+):(d+)$/);
      if (m) { day = Number(m[1]); start = Number(m[2]); end = Number(m[3]); }
    }
    if (day === undefined || start === undefined || end === undefined) {
      return apiError("Pick a break to remove.", 400, "invalid_id");
    }
    await removeBreakForDay(barber, day, start, end);
    return apiOk();
  } catch (error) {
    return businessFailure(error, "Could not remove the break.", "breaks_failed");
  }
}
