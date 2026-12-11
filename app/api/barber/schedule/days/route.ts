import "server-only";

import { type NextRequest } from "next/server";
import { z } from "zod";

import {
  requestFailure,
  firstIssue,
  readJson,
  requireWorkspace,
  writeDenied,
} from "@/app/api/barber/_auth";
import { clearDay, daysWithIds, listDays, setDay } from "@/lib/domain/schedule";
import { isDate } from "@/lib/domain/time";
import { apiError, apiOk } from "@/lib/http";

const createSchema = z
  .object({
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date as YYYY-MM-DD.")
      .refine(isDate, "Pick a real date."),
    open: z.boolean(),
    start: z.number().int().min(0).max(1440),
    end: z.number().int().min(0).max(1440),
    note: z.string().trim().max(64, "Keep the note under 64 characters.").default(""),
  })
  .refine((value) => !value.open || value.end > value.start, {
    message: "Closing time must be after opening time.",
    path: ["end"],
  });

export async function GET() {
  const guarded = await requireWorkspace("calendar.read");
  if (!guarded.ok) return guarded.response;
  try {
    const owner = guarded.workspace.barber;
    const rows = await listDays(owner);
    const stored = await daysWithIds(owner);
    const ids = new Map(stored.map((row) => [row.date, row.id]));
    return apiOk({
      days: rows.map((row) => ({ ...row, id: ids.get(row.date) ?? "", barber: owner })),
    });
  } catch (error) {
    return requestFailure(error, "Could not load the date overrides.", "days_failed");
  }
}

export async function POST(request: NextRequest) {
  const guarded = await requireWorkspace("schedule.write");
  if (!guarded.ok) return guarded.response;
  const denied = await writeDenied(request, `staff:days:${guarded.actor.userId}`, 60);
  if (denied) return denied;
  const json = await readJson(request);
  if (!json.ok) return json.response;
  const parsed = createSchema.safeParse(json.value);
  if (!parsed.success)
    return apiError(firstIssue(parsed.error, "Check the date override."), 400, "invalid_day");
  try {
    const owner = guarded.workspace.barber;
    await setDay({ owner, ...parsed.data });
    const rows = await daysWithIds(owner);
    const row = rows.find((r) => r.date === parsed.data.date);
    return apiOk({ day: { id: row?.id ?? "", barber: owner, ...parsed.data } });
  } catch (error) {
    return requestFailure(error, "Could not save the date override.", "days_failed");
  }
}

export async function DELETE(request: NextRequest) {
  const guarded = await requireWorkspace("schedule.write");
  if (!guarded.ok) return guarded.response;
  const denied = await writeDenied(request, `staff:days:${guarded.actor.userId}`, 60);
  if (denied) return denied;
  const idParam = request.nextUrl.searchParams.get("id");
  let body: Record<string, unknown> = {};
  if (!idParam) {
    const json = await readJson(request);
    if (json.ok && typeof json.value === "object" && json.value)
      body = json.value as Record<string, unknown>;
  }
  const id = idParam || (typeof body.id === "string" ? body.id : "");
  const date = typeof body.date === "string" ? body.date : "";
  if (!id && !date) return apiError("Pick an override to remove.", 400, "invalid_id");
  try {
    const owner = guarded.workspace.barber;
    const stored = await daysWithIds(owner);
    const row = id ? stored.find((r) => r.id === id) : stored.find((r) => r.date === date);
    if (!row) return apiError("That override no longer exists.", 404, "not_found");
    await clearDay(owner, row.date);
    return apiOk();
  } catch (error) {
    return requestFailure(error, "Could not remove the date override.", "days_failed");
  }
}
