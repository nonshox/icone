import "server-only";

import { Query } from "node-appwrite";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import {
  businessFailure,
  firstIssue,
  idSchema,
  readJson,
  requireWorkspace,
  writeDenied,
} from "@/app/api/barber/_auth";
import { TABLES } from "@/lib/appwrite/db";
import { get, list, num, str, type Row } from "@/lib/domain/crud";
import { addBreak, getBreaks, removeBreak } from "@/lib/domain/schedule";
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

function key(day: number, start: number, end: number, note = ""): string {
  return `${day}:${start}:${end}:${note}`;
}

async function findBreakId(
  barber: string,
  day: number,
  start: number,
  end: number,
  note: string,
): Promise<string> {
  const rows = await list(TABLES.breaks, [
    Query.equal("barber", barber),
    Query.equal("kind", "barber"),
    Query.equal("day", day),
    Query.equal("start", start),
    Query.equal("end", end),
    Query.limit(10),
  ]);
  return rows.find((row) => str(row.note) === note)?.$id ?? rows[0]?.$id ?? "";
}

/** GET /api/staff/breaks — recurring breaks on the barber's own schedule. */
export async function GET() {
  const guarded = await requireWorkspace("calendar.read");
  if (!guarded.ok) return guarded.response;

  const barber = guarded.workspace.barber;
  try {
    const [breaks, rows] = await Promise.all([
      getBreaks(barber, "barber"),
      list(TABLES.breaks, [
        Query.equal("barber", barber),
        Query.equal("kind", "barber"),
        Query.limit(40),
      ]),
    ]);
    const ids = new Map(
      rows.map((row) => [
        key(num(row.day), num(row.start), num(row.end), str(row.note)),
        row.$id,
      ]),
    );
    return apiOk({
      breaks: breaks.map((row) => ({
        ...row,
        id: ids.get(key(row.day, row.start, row.end, row.note)) ?? "",
        barber,
      })),
    });
  } catch (error) {
    return businessFailure(error, "Could not load the breaks.", "breaks_failed");
  }
}

/** POST /api/staff/breaks — add a recurring break to the barber's schedule. */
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
      {
        ok: true as const,
        break: {
          id: await findBreakId(barber, day, start, end, note),
          barber,
          day,
          start,
          end,
          note,
          scope: "barber",
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return businessFailure(error, "Could not save the break.", "breaks_failed");
  }
}

/** DELETE /api/staff/breaks — remove one break by id or its time window. */
export async function DELETE(request: NextRequest) {
  const guarded = await requireWorkspace("schedule.write");
  if (!guarded.ok) return guarded.response;

  const denied = await writeDenied(request, `staff:breaks:${guarded.actor.userId}`, 60);
  if (denied) return denied;

  const selector: { id?: string; day?: number; start?: number; end?: number } = {};
  const idParam = request.nextUrl.searchParams.get("id");
  if (idParam) {
    selector.id = idParam;
  } else {
    const json = await readJson(request);
    if (json.ok && typeof json.value === "object" && json.value !== null) {
      const value = json.value as Record<string, unknown>;
      if (typeof value.id === "string") selector.id = value.id;
      else if (
        typeof value.day === "number" &&
        typeof value.start === "number" &&
        typeof value.end === "number"
      ) {
        selector.day = value.day;
        selector.start = value.start;
        selector.end = value.end;
      }
    }
  }
  if (!selector.id && selector.day === undefined) {
    return apiError("Pick a break to remove.", 400, "invalid_id");
  }

  const barber = guarded.workspace.barber;
  try {
    let row: Row | null = null;
    if (selector.id) {
      const parsed = idSchema.safeParse(selector.id);
      if (!parsed.success) return apiError("Pick a break to remove.", 400, "invalid_id");
      row = await get(TABLES.breaks, parsed.data);
    } else {
      const found = await list(TABLES.breaks, [
        Query.equal("barber", barber),
        Query.equal("kind", "barber"),
        Query.equal("day", selector.day!),
        Query.equal("start", selector.start!),
        Query.equal("end", selector.end!),
        Query.limit(1),
      ]);
      row = found[0] ?? null;
    }

    if (!row || str(row.barber) !== barber || str(row.kind, "barber") !== "barber") {
      return apiError("That break no longer exists.", 404, "not_found");
    }

    await removeBreak(row.$id);
    return apiOk();
  } catch (error) {
    return businessFailure(error, "Could not remove the break.", "breaks_failed");
  }
}
