import "server-only";

import { createHmac } from "node:crypto";

import { AppwriteException } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";

import { create, update } from "./domain/crud";

/**
 * Opaque change signals for Appwrite Realtime.
 *
 * The browser never receives the session secret (it is HttpOnly), so it cannot
 * subscribe to the real collections. Instead the server writes one public
 * signal document per account, identified by an HMAC token that only that
 * account's `/api/realtime/token` response reveals. The document carries a kind
 * and a timestamp, never personal data. Clients subscribe to the collection and
 * refresh when their own token changes; polling stays as the fallback when the
 * collection or `SIGNAL_SECRET` is absent.
 */

export function signalSecret(): string {
  // Same minimum as the env schema: a too-short secret must not silently
  // produce weak HMAC ids (and Realtime simply stays off).
  const secret = (process.env.SIGNAL_SECRET ?? "").trim();
  return secret.length >= 32 ? secret : "";
}

/** Stable, non-reversible document id for one account's signal. */
export function signalToken(userId: string): string {
  const secret = signalSecret();
  if (!secret || !userId) return "";
  return createHmac("sha256", secret).update(`user:${userId}`).digest("hex").slice(0, 36);
}

/** Bump one account's signal. Failures never break the caller's write. */
export async function signalUser(userId: string, kind: string): Promise<void> {
  const token = signalToken(userId);
  if (!token) return;

  const data = { kind: kind.slice(0, 32) || "change", at: Date.now() };
  try {
    await update(TABLES.signals, token, data);
  } catch (error) {
    if (!(error instanceof AppwriteException) || error.code !== 404) {
      console.error("[signals] update failed", error);
      return;
    }
    try {
      await create(TABLES.signals, data, token);
    } catch (createError) {
      // A concurrent writer created it between our update and create.
      if (!(createError instanceof AppwriteException) || createError.code !== 409) {
        console.error("[signals] create failed", createError);
      }
    }
  }
}
