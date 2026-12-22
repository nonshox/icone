import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE } from "@/lib/auth/cookies";
import {
  CONTEXT_COOKIE,
  contextFromPath,
  preferenceCookieOptions,
  workspaceRoute,
} from "@/lib/workspace";

/**
 * Cheap pre-render guard plus navigation preferences.
 *
 * This is **not** authentication: it only checks that a session cookie exists
 * so anonymous visitors get a real HTTP redirect instead of the account shell
 * plus a streamed client redirect. The page itself still validates the session
 * against Appwrite (`requireUser`), which handles revoked and expired cookies.
 *
 * It records the last entered context (`icone_context`) and redirects legacy
 * `/workspace/<slug>/...` URLs to the stable `/workspace/...` routes with the
 * slug in `?legacy=`, so the page can validate ownership and preserve the tab.
 * The workspace preference itself is only written after server-side ownership
 * validation (`/api/workspace/select`), never from this path.
 *
 * Kept dependency-free on purpose: proxy runs before the app and must not
 * import server-only modules or the Appwrite SDK.
 */
export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  // A guest manage link carries its own signed token; the page validates it.
  const guestManageLink =
    /^\/bookings\/[^/]+$/.test(pathname) && request.nextUrl.searchParams.has("token");

  if (!request.cookies.has(SESSION_COOKIE) && !guestManageLink) {
    const signIn = new URL("/sign-in", request.url);
    signIn.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(signIn, 307);
  }

  if (pathname === "/workspace" || pathname.startsWith("/workspace/")) {
    const segments = pathname.split("/").filter(Boolean).slice(1);
    const { legacy, tab } = workspaceRoute(segments);
    if (legacy) {
      const target = new URL(`/workspace${tab.length ? `/${tab.join("/")}` : ""}`, request.url);
      for (const [key, value] of request.nextUrl.searchParams) {
        if (key !== "legacy") target.searchParams.append(key, value);
      }
      target.searchParams.set("legacy", legacy);
      return NextResponse.redirect(target, 307);
    }
  }

  const response = NextResponse.next();
  const context = contextFromPath(pathname);
  if (context) {
    response.cookies.set(CONTEXT_COOKIE, context, preferenceCookieOptions());
  }
  return response;
}

export const config = {
  matcher: [
    "/account",
    "/account/:path*",
    "/bookings",
    "/bookings/:path*",
    "/admin",
    "/admin/:path*",
    "/workspace",
    "/workspace/:path*",
    "/portfolio",
    "/notifications",
    "/settings",
  ],
};
