import "server-only";

import { type NextRequest } from "next/server";

import {
  businessFailure,
  requireWorkspace,
  writeDenied,
} from "@/app/api/barber/_auth";
import { cloneWeek } from "@/lib/domain/schedule";
import { apiOk } from "@/lib/http";

/** POST /api/staff/clone — copy the barber's weekly template onto next week. */
export async function POST(request: NextRequest) {
  const guarded = await requireWorkspace("schedule.write");
  if (!guarded.ok) return guarded.response;

  const denied = await writeDenied(request, `staff:clone:${guarded.actor.userId}`, 12);
  if (denied) return denied;

  try {
    await cloneWeek(guarded.workspace.barber, "barber");
    return apiOk();
  } catch (error) {
    return businessFailure(error, "Could not copy the week to next week.", "clone_failed");
  }
}
