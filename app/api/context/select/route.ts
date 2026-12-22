import "server-only";

import { type NextRequest } from "next/server";
import { z } from "zod";

import { requireUser } from "@/lib/api/guard";
import { apiError, apiOk, isSameOrigin, tooManyRequests } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import {
  CONTEXT_COOKIE,
  WORKSPACE_COOKIE,
  preferenceCookieOptions,
  workspaceKey,
} from "@/lib/workspace";

const bodySchema = z.object({
  context: z.enum(["customer", "barber", "admin"]),
  workspace: z.string().trim().max(64).optional(),
});

/**
 * Change the active context in place (no navigation).
 *
 * The cookie is a display preference, never authorization: barber is accepted
 * only for a workspace the account owns and that is not suspended, admin only
 * for a server-confirmed admin, customer always. `getActor()` re-validates the
 * workspace on every later request.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  }

  const guarded = await requireUser();
  if (!guarded.ok) return guarded.response;

  const limit = await rateLimit(`context-select:${guarded.actor.userId}`, 120, 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("Invalid request body.", 400, "invalid_body");
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return apiError("Pick a context.", 400, "invalid_context");

  const { actor } = guarded;
  const context = parsed.data.context;
  let workspace = null;

  if (context === "barber") {
    const usable = actor.workspaces.filter((item) => item.state !== "suspended");
    const requested = parsed.data.workspace ?? "";
    if (requested) {
      workspace = usable.find((item) => item.slug === requested || item.id === requested) ?? null;
      if (!workspace) {
        return apiError("That workspace is not available.", 404, "no_workspace");
      }
    } else {
      workspace = actor.barber ?? usable[0] ?? null;
      if (!workspace) {
        return apiError("No active workspace is available.", 409, "no_workspace");
      }
    }
  }

  if (context === "admin" && actor.profile.role !== "admin") {
    return apiError("Admin access only.", 403, "forbidden");
  }

  const response = apiOk({
    context,
    workspace: workspace ? { id: workspace.id, slug: workspace.slug, name: workspace.name } : null,
  });
  const options = preferenceCookieOptions();
  response.cookies.set(CONTEXT_COOKIE, context, options);
  if (context === "barber" && workspace) {
    response.cookies.set(WORKSPACE_COOKIE, workspaceKey(workspace), options);
  } else if (context !== "barber") {
    // Leaving the professional context must not leave a stale workspace
    // preference behind for the next request.
    response.cookies.set(WORKSPACE_COOKIE, "", { ...options, maxAge: 0 });
  }
  return response;
}
