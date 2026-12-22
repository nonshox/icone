import "server-only";

import { NextRequest, NextResponse } from "next/server";

import { SESSION_COOKIE, clearSessionCookieOptions } from "@/lib/auth/cookies";
import { CONTEXT_COOKIE, WORKSPACE_COOKIE, preferenceCookieOptions } from "@/lib/workspace";

function safeNext(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/sign-in";
  return value;
}

/**
 * GET /api/auth/cleanup - clear a stale session cookie and redirect to sign-in.
 *
 * This is a navigable GET reached from a redirect, so it must stay
 * side-effect-free on the server: it never revokes the Appwrite session (a
 * cross-site link could otherwise force a logout). It only drops the local
 * cookie; signing out for real is the POST logout route.
 */
export async function GET(request: NextRequest) {
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  const url = new URL("/sign-in", request.url);
  url.searchParams.set("next", next);
  const response = NextResponse.redirect(url, 303);
  response.cookies.set(SESSION_COOKIE, "", clearSessionCookieOptions());
  const cleared = { ...preferenceCookieOptions(), maxAge: 0 };
  response.cookies.set(CONTEXT_COOKIE, "", cleared);
  response.cookies.set(WORKSPACE_COOKIE, "", cleared);
  return response;
}
