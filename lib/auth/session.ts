import "server-only";

import { Account, AppwriteException } from "node-appwrite";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { createSessionClient } from "@/lib/appwrite/server";

import { SESSION_COOKIE } from "./cookies";
import type { SessionUser } from "./types";
import { toSessionUser } from "./user";

/**
 * Read the current user from the HttpOnly Appwrite session cookie.
 * Memoised per render pass so layouts, pages and actions can call it freely.
 *
 * Must be rendered behind a <Suspense> boundary when Cache Components is on.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const sessionSecret = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!sessionSecret) return null;

  try {
    const account = new Account(createSessionClient(sessionSecret));
    const user = await account.get();
    return toSessionUser(user);
  } catch (error) {
    // Only treat explicit auth failures as signed out. Transient errors should not delete sessions.
    if (error instanceof AppwriteException && (error.code === 401)) {
      return null;
    }
    console.error("[auth] session lookup failed", error);
    throw error;
  }
});

/** Require a user or redirect to sign-in, preserving the return path. */
export async function requireUser(returnTo = "/account"): Promise<SessionUser> {
  const cookieStore = await cookies();
  const hasSession = Boolean(cookieStore.get(SESSION_COOKIE)?.value);
  const user = await getCurrentUser();

  if (!user) {
    // Stale/revoked cookie: clear it then go to sign-in.
    if (hasSession) {
      redirect(`/api/auth/cleanup?next=${encodeURIComponent(returnTo)}`);
    }
    redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
  }

  return user;
}
