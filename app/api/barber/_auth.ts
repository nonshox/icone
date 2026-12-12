import "server-only";

import type { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { requireCap, requireUser, type Guarded } from "@/lib/api/guard";
import { type Actor, type Capability, type Scope } from "@/lib/domain/access";
import type { BarberRow } from "@/lib/domain/professional";
import { apiError, isSameOrigin, tooManyRequests } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

export { requireCap, requireUser, isSameOrigin };
export type { Guarded };

/**
 * The workspace a request acts on.
 *
 * `row` is the workspace document already loaded by `getActor()`, so a route
 * does not have to read the same barber again.
 */
export type Workspace = { barber: string; row: BarberRow | null };

export function workspaceOf(actor: Actor): Workspace {
  return { barber: actor.barber?.id ?? "", row: actor.barber };
}

export type WorkspaceGuarded =
  { ok: true; actor: Actor; workspace: Workspace } | { ok: false; response: NextResponse };

/**
 * Resolve the signed-in actor, pick their workspace, then check the capability
 * against that exact scope. Every professional route starts here.
 */
export async function requireWorkspace(capability: Capability): Promise<WorkspaceGuarded> {
  const user = await requireUser();
  if (!user.ok) return user;

  const workspace: Scope = workspaceOf(user.actor);
  if (!workspace.barber) {
    return {
      ok: false,
      response: apiError("A solo barber profile is required.", 403, "no_workspace"),
    };
  }
  const guarded = await requireCap(capability, workspace);
  if (!guarded.ok) return guarded;

  return { ok: true, actor: user.actor, workspace: workspace as Workspace };
}

/** Same-origin check plus a fixed-window limit for write handlers. */
export async function writeDenied(
  request: NextRequest,
  key: string,
  limit = 90,
): Promise<NextResponse | null> {
  if (!isSameOrigin(request)) {
    return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  }
  const check = await rateLimit(key, limit, 10 * 60_000);
  if (!check.ok) return tooManyRequests(check.retryAfter);
  return null;
}

export type JsonResult = { ok: true; value: unknown } | { ok: false; response: NextResponse };

export async function readJson(request: NextRequest): Promise<JsonResult> {
  try {
    return { ok: true, value: await request.json() };
  } catch {
    return {
      ok: false,
      response: apiError("Invalid request body.", 400, "invalid_body"),
    };
  }
}

export function firstIssue(error: z.ZodError, fallback: string): string {
  return error.issues[0]?.message ?? fallback;
}

/** Stable, non-leaking fallback for a failed domain call. */
export function requestFailure(error: unknown, fallback: string, code: string): NextResponse {
  console.error("[barber] request failed", error);
  return apiError(fallback, 502, code);
}

export const idSchema = z.string().trim().min(1, "Pick a row.").max(36);
