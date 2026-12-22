import "server-only";

import { databaseId, TABLES } from "@/lib/appwrite/db";
import { getCurrentUser } from "@/lib/auth/session";
import { apiOk, tooManyRequests } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { signalToken } from "@/lib/signals";

/**
 * GET /api/realtime/token
 *
 * Hands the signed-in browser the opaque token of its own signal document so it
 * can subscribe through Appwrite Realtime. The session secret never leaves the
 * HttpOnly cookie; the token only identifies a public, PII-free signal row.
 */
export async function GET() {
  // Only the session is needed here: no profile or workspace reads.
  const user = await getCurrentUser();
  if (!user) return apiOk({ realtime: null });

  const limit = await rateLimit(`realtime-token:${user.id}`, 60, 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  const token = signalToken(user.id);
  return apiOk({
    realtime: token ? { token, databaseId: databaseId(), collectionId: TABLES.signals } : null,
  });
}
