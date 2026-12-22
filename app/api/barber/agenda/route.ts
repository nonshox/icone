import "server-only";

import { Query } from "node-appwrite";
import type { NextRequest } from "next/server";

import { requireWorkspace } from "@/app/api/barber/_auth";
import { TABLES } from "@/lib/appwrite/db";
import { buildAgenda } from "@/lib/domain/agenda";
import { allowedTransitions, toBookingRows } from "@/lib/domain/appointment";
import { getDayWindows } from "@/lib/domain/availability";
import { bookingOwnerQuery, toBooking } from "@/lib/domain/booking-record";
import { list } from "@/lib/domain/crud";
import { getBreaks } from "@/lib/domain/schedule";
import { isDate, shopClock, weekday } from "@/lib/domain/time";
import { apiError, apiOk, tooManyRequests } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

/**
 * GET /api/barber/agenda?date=YYYY-MM-DD
 *
 * One read for the workspace day: bookings with allowed actions and derived
 * buffer/overrun/conflict data, working windows, breaks, free slots, a small
 * week strip and the day summary. The client no longer has to infer any of it.
 */
export async function GET(request: NextRequest) {
  const guarded = await requireWorkspace("calendar.read");
  if (!guarded.ok) return guarded.response;

  const limit = await rateLimit(`barber:agenda:${guarded.actor.userId}`, 120, 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  const param = request.nextUrl.searchParams.get("date") ?? "";
  const clock = shopClock();
  // A malformed date is a client error, not "show me today".
  if (param && !isDate(param)) return apiError("Pick a valid date.", 400, "bad_date");
  const date = param || clock.date;

  try {
    // getActor() already resolved this workspace for the request.
    const barber = guarded.workspace.row;
    if (!barber) return apiError("Workspace not found.", 404, "no_workspace");

    const [windows, breakRows, bookingRows] = await Promise.all([
      // Past days and far dates still render a timetable; booking keeps its
      // own horizon checks in getWindows()/book(). The agenda shows the whole
      // day (utilization must not exceed 100% as the clock advances).
      getDayWindows(barber, date, { clipToNow: false }),
      getBreaks(barber.id),
      list(TABLES.bookings, [
        bookingOwnerQuery(barber.id),
        Query.equal("date", date),
        Query.orderAsc("start_minute"),
        Query.limit(200),
      ]),
    ]);

    const day = weekday(date);
    const breaks = breakRows.filter((row) => row.day === day && row.end > row.start);
    const rows = await toBookingRows(bookingRows.map(toBooking));

    return apiOk(
      buildAgenda({
        date,
        today: clock.date,
        nowMinutes: clock.minutes,
        workspace: {
          id: barber.id,
          name: barber.name,
          step: barber.step,
          buffer: barber.buffer,
          cutoff: barber.cutoff,
        },
        windows,
        breaks,
        bookings: rows,
        allowed: allowedTransitions,
      }),
    );
  } catch (error) {
    console.error("[barber] agenda failed", error);
    return apiError("Could not load the agenda.", 502, "agenda_failed");
  }
}
