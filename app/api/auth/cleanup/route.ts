import "server-only";

import { Account } from "node-appwrite";
import { NextRequest, NextResponse } from "next/server";

import { createSessionClient } from "@/lib/appwrite/server";
import { SESSION_COOKIE, clearSessionCookieOptions } from "@/lib/auth/cookies";
import {
  CONTEXT_COOKIE,
  WORKSPACE_COOKIE,
  preferenceCookieOptions,
} from "@/lib/workspace";

function safeNext(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/sign-in";
  return value;
}

/** GET /api/auth/cleanup - clear stale session cookie and redirect to sign-in. */
export async function GET(request: NextRequest) {
  const sessionSecret = request.cookies.get(SESSION_COOKIE)?.value;
  if (sessionSecret) {
    try {
      await new Account(createSessionClient(sessionSecret)).deleteSession({ sessionId: "current" });
    } catch {
      // already invalid
    }
  }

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
