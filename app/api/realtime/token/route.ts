import "server-only";

import { databaseId, TABLES } from "@/lib/appwrite/db";
import { requireUser } from "@/lib/api/guard";
import { apiOk } from "@/lib/http";
import { signalToken } from "@/lib/signals";

/**
 * GET /api/realtime/token
 *
 * Hands the signed-in browser the opaque token of its own signal document so it
 * can subscribe through Appwrite Realtime. The session secret never leaves the
 * HttpOnly cookie; the token only identifies a public, PII-free signal row.
 */
export async function GET() {
  const guarded = await requireUser();
  // Guests have nothing to subscribe to; this is not an error worth reporting.
  if (!guarded.ok) return apiOk({ realtime: null });

  const token = signalToken(guarded.actor.userId);
  return apiOk({
    realtime: token ? { token, databaseId: databaseId(), collectionId: TABLES.signals } : null,
  });
}
