import "server-only";

import { NextResponse, type NextRequest } from "next/server";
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
  workspace: z.string().trim().min(1).max(64),
  next: z.string().trim().max(512).optional(),
});

/** Only private workspace paths may be a redirect target. */
function safeNext(value: string | null | undefined): string {
  const next = (value ?? "").trim();
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return "/workspace";
  }
  try {
    // Normalize first: "/workspace/../admin" must not pass a prefix check.
    const url = new URL(next, "http://workspace.local");
    if (url.pathname !== "/workspace" && !url.pathname.startsWith("/workspace/")) {
      return "/workspace";
    }
    return `${url.pathname}${url.search}`;
  } catch {
    return "/workspace";
  }
}

/**
 * Persist the active workspace after validating ownership.
 *
 * GET is the redirect form used by legacy URLs and stale-preference
 * normalization; POST is the switcher/API form. The cookie is a navigation
 * preference, never authorization: `getActor()` re-validates it on every
 * request against the account's own workspaces and skips suspended ones.
 */
export async function GET(request: NextRequest) {
  const guarded = await requireUser();
  if (!guarded.ok) {
    const signIn = new URL("/sign-in", request.url);
    signIn.searchParams.set("next", safeNext(request.nextUrl.searchParams.get("next")));
    return NextResponse.redirect(signIn, 307);
  }

  const limit = await rateLimit(`workspace-select:${guarded.actor.userId}`, 60, 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  const requested = request.nextUrl.searchParams.get("workspace") ?? "";
  const workspace = guarded.actor.workspaces.find(
    (item) => (item.slug === requested || item.id === requested) && item.state !== "suspended",
  );
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  if (!workspace) return NextResponse.redirect(new URL(next, request.url), 307);

  const response = NextResponse.redirect(new URL(next, request.url), 307);
  const options = preferenceCookieOptions();
  response.cookies.set(WORKSPACE_COOKIE, workspaceKey(workspace), options);
  response.cookies.set(CONTEXT_COOKIE, "barber", options);
  return response;
}

/** POST form for the compact workspace switcher. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  }

  const guarded = await requireUser();
  if (!guarded.ok) return guarded.response;

  const limit = await rateLimit(`workspace-select:${guarded.actor.userId}`, 60, 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("Invalid request body.", 400, "invalid_body");
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return apiError("Pick a workspace.", 400, "invalid_workspace");

  const workspace = guarded.actor.workspaces.find(
    (item) =>
      (item.slug === parsed.data.workspace || item.id === parsed.data.workspace) &&
      item.state !== "suspended",
  );
  if (!workspace) {
    return apiError("That workspace is not available.", 404, "no_workspace");
  }

  const response = apiOk({
    workspace: { id: workspace.id, slug: workspace.slug, name: workspace.name },
  });
  const options = preferenceCookieOptions();
  response.cookies.set(WORKSPACE_COOKIE, workspaceKey(workspace), options);
  response.cookies.set(CONTEXT_COOKIE, "barber", options);
  return response;
}
