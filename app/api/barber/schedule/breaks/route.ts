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
import {
  addBreak,
  getBreaks,
  parseBreakKey,
  removeBreakForDay,
  removeBreakForOwner,
} from "@/lib/domain/schedule";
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
        id: row.id ?? makeId(row.day, row.start, row.end),
        barber,
      })),
    });
  } catch (error) {
    return requestFailure(error, "Could not load the breaks.", "breaks_failed");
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
    const result = await addBreak({ owner: barber, day, start, end, note });
    if (!result.ok) {
      const message =
        result.code === "overlap"
          ? "That break overlaps another break."
          : result.code === "outside_hours"
            ? "The break must fit inside your working hours for that day."
            : "Check the break details.";
      return apiError(message, 400, result.code);
    }
    return NextResponse.json(
      { ok: true as const, break: { id: result.id, barber, day, start, end, note } },
      { status: 201 },
    );
  } catch (error) {
    return requestFailure(error, "Could not save the break.", "breaks_failed");
  }
}

export async function DELETE(request: NextRequest) {
  const guarded = await requireWorkspace("schedule.write");
  if (!guarded.ok) return guarded.response;
  const denied = await writeDenied(request, `staff:breaks:${guarded.actor.userId}`, 60);
  if (denied) return denied;

  let rawId = request.nextUrl.searchParams.get("id") ?? "";
  let day: number | undefined;
  let start: number | undefined;
  let end: number | undefined;

  if (!rawId) {
    const json = await readJson(request);
    if (!json.ok) return json.response;
    if (json.value && typeof json.value === "object") {
      const value = json.value as Record<string, unknown>;
      if (typeof value.id === "string") rawId = value.id;
      if (typeof value.day === "number") day = value.day;
      if (typeof value.start === "number") start = value.start;
      if (typeof value.end === "number") end = value.end;
    }
  }

  const barber = guarded.workspace.barber;
  try {
    if (rawId.startsWith("break:")) {
      const key = parseBreakKey(rawId);
      if (!key) return apiError("Pick a break to remove.", 400, "invalid_id");
      await removeBreakForDay(barber, key.day, key.start, key.end);
      return apiOk();
    }

    if (rawId) {
      const removed = await removeBreakForOwner(barber, rawId);
      if (!removed) return apiError("That break no longer exists.", 404, "not_found");
      return apiOk();
    }

    if (day === undefined || start === undefined || end === undefined) {
      return apiError("Pick a break to remove.", 400, "invalid_id");
    }
    if (
      !Number.isInteger(day) ||
      day < 0 ||
      day > 6 ||
      !Number.isInteger(start) ||
      start < 0 ||
      start > 1439 ||
      !Number.isInteger(end) ||
      end <= start ||
      end > 1440
    ) {
      return apiError("Pick a valid break.", 400, "invalid_id");
    }
    await removeBreakForDay(barber, day, start, end);
    return apiOk();
  } catch (error) {
    return requestFailure(error, "Could not remove the break.", "breaks_failed");
  }
}
