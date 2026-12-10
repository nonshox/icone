import "server-only";

import { Users } from "node-appwrite";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { requireUser } from "@/lib/api/guard";
import { createAdminClient } from "@/lib/appwrite/server";
import { getCurrentUser } from "@/lib/auth/session";
import { updateProfile } from "@/lib/domain/account";
import { getActor } from "@/lib/domain/access";
import { apiError, apiOk, isSameOrigin, tooManyRequests } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { CONTEXT_COOKIE, contextHome, resolveAppContext } from "@/lib/workspace";

const bodySchema = z.object({
  name: z.string().trim().min(1).max(64).optional(),
  phone: z
    .string()
    .trim()
    .max(32)
    .regex(/^[+\d\s()-]*$/, "Use digits and + ( ) - only.")
    .optional(),
});

/**
 * GET /api/me — the current account, or a clean guest payload. Guests are an
 * expected state, not an API failure: returning 401 made every public page log
 * a console error and made "guest" indistinguishable from a network error.
 */
export async function GET() {
  const actor = await getActor();
  if (!actor) {
    return apiOk({
      profile: null,
      user: null,
      professional: false,
      workspaces: [],
      activeWorkspace: null,
      capabilities: [],
      context: null,
      home: "/",
    });
  }

  const user = await getCurrentUser();
  const saved = (await cookies()).get(CONTEXT_COOKIE)?.value;
  const context = resolveAppContext({
    saved,
    hasWorkspace: actor.barber !== null,
    admin: actor.profile.role === "admin",
  });

  return apiOk({
    profile: actor.profile,
    user,
    /** The real signal for an approved solo barber profile. */
    professional: actor.summary.professional,
    /** Only the caller's own workspaces, for the profile switcher. */
    workspaces: actor.workspaces.map((workspace) => ({
      id: workspace.id,
      slug: workspace.slug,
      name: workspace.name,
      state: workspace.state,
    })),
    activeWorkspace: actor.barber
      ? { id: actor.barber.id, slug: actor.barber.slug, name: actor.barber.name }
      : null,
    /** Server-derived capability list; the client never checks role strings. */
    capabilities: actor.profile.role === "admin" ? ["admin"] : [],
    /** Restored context (validated) and where it leads. */
    context,
    home: contextHome(context),
  });
}

/** PATCH /api/me — update display name and phone. */
export async function PATCH(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  }

  const guarded = await requireUser();
  if (!guarded.ok) return guarded.response;

  const limit = await rateLimit(`me:${guarded.actor.userId}`, 30, 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("Invalid request body.", 400, "invalid_body");
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Check your name and phone.", 400, "invalid_profile");
  }

  try {
    const profile = await updateProfile(guarded.actor.userId, parsed.data);

    if (parsed.data.name && parsed.data.name !== guarded.actor.profile.name) {
      await new Users(createAdminClient())
        .updateName({ userId: guarded.actor.userId, name: parsed.data.name })
        .catch((error) => {
          console.error("[api] could not sync auth name", error);
        });
    }

    return apiOk({ profile });
  } catch (error) {
    console.error("[api] profile update failed", error);
    return apiError("Could not save your profile.", 502, "profile_failed");
  }
}
