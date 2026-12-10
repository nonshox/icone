import "server-only";

import { TABLES } from "@/lib/appwrite/db";
import { rateLimitDocumentId } from "@/lib/rate-limit";

import { create, get, num, remove } from "./crud";

/**
 * Short-lived coordination leases for booking writes.
 *
 * Appwrite has no conditional update, so two writers can pass the same
 * availability check. Creating a document with a deterministic id *is* atomic
 * (one create wins, the other gets 409), which is enough to elect one writer
 * per key. The lease lives in the existing `ratelimit` collection as a
 * `{ count: owner, expires }` row: no schema change, and the same collection is
 * already deployed.
 *
 * This is deliberately advisory:
 * - a crashed writer leaves the lease until its TTL expires (30 s);
 * - if a process outlives the TTL another writer may enter, so the booking
 *   post-verification (insert-then-check) remains the final guard;
 * - clock skew between instances must stay small, as with any lease.
 * It turns the common race into a serialized write without pretending to be a
 * database transaction.
 */

const TABLE = TABLES.ratelimit;
const DEFAULT_TTL_MS = 30_000;
const ACQUIRE_ATTEMPTS = 3;

export type BookingLease = {
  /** Appwrite document id of the lease row. */
  id: string;
  /** Random value stored in `count` so only the owner can release it. */
  owner: number;
  /** The exact expiry this owner wrote; a successor has a different one. */
  expires: number;
};

export type BookingLeaseGuard = {
  /** Keys held by this call, in acquisition order. */
  keys: string[];
  /**
   * Re-read every lease and fail if one is no longer ours or has expired.
   * Call immediately before the critical write: the check is not atomic with
   * it, but it closes the window where a crashed/slow writer acts after its
   * lease was taken over.
   */
  assert: () => Promise<void>;
};

export type LockedResult<T> = { ok: true; value: T } | { ok: false; busy: true };

/** Thrown by `guard.assert()`; `withBookingLeases` turns it into `busy`. */
export class BookingLeaseLost extends Error {
  constructor(key: string) {
    super(`booking lease lost: ${key}`);
    this.name = "BookingLeaseLost";
  }
}

function errorCode(error: unknown): number | null {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code: unknown }).code;
    if (typeof code === "number") return code;
  }
  return null;
}

function isConflict(error: unknown): boolean {
  return errorCode(error) === 409;
}

function leaseId(key: string): string {
  return rateLimitDocumentId(`booking-lease:${key}`);
}

/** Take one lease, or return null when somebody else holds a live one. */
export async function acquireBookingLease(
  key: string,
  ttlMs = DEFAULT_TTL_MS,
): Promise<BookingLease | null> {
  const id = leaseId(key);
  const owner = Math.floor(Math.random() * 2_000_000_000) + 1;

  for (let attempt = 0; attempt < ACQUIRE_ATTEMPTS; attempt += 1) {
    const expires = Date.now() + ttlMs;
    try {
      await create(TABLE, { count: owner, expires }, id);
      return { id, owner, expires };
    } catch (error) {
      if (!isConflict(error)) throw error;

      const row = await get(TABLE, id).catch(() => null);
      if (!row) continue;
      if (num(row.expires) > Date.now()) return null;

      // Expired lease: remove first, then race on create again. Only one
      // create can win, so two takers can never both believe they own it.
      await remove(TABLE, id).catch(() => undefined);
    }
  }

  return null;
}

/**
 * Release only if this lease is still ours. `expires` is checked as well as
 * the owner: a successor always writes a different expiry, so an old holder
 * cannot normally delete it. The read-check-delete is still not atomic, so a
 * takeover between the read and the delete remains theoretically possible;
 * `guard.assert()` and the booking post-verification cover that case.
 */
export async function releaseBookingLease(lease: BookingLease): Promise<void> {
  const row = await get(TABLE, lease.id).catch(() => null);
  if (row && num(row.count) === lease.owner && num(row.expires) === lease.expires) {
    await remove(TABLE, lease.id).catch(() => undefined);
  }
}

async function assertOwned(leases: BookingLease[], keys: string[]): Promise<void> {
  const now = Date.now();
  for (const [index, lease] of leases.entries()) {
    const row = await get(TABLE, lease.id).catch(() => null);
    if (!row || num(row.count) !== lease.owner || num(row.expires) <= now) {
      throw new BookingLeaseLost(keys[index] ?? lease.id);
    }
  }
}

/**
 * Run `fn` while holding every key. Keys are sorted so two callers can never
 * deadlock by acquiring them in opposite orders. All leases are released even
 * when `fn` throws, and a lost lease surfaces as `busy` rather than a write
 * from a stale owner.
 */
export async function withBookingLeases<T>(
  keys: string[],
  fn: (guard: BookingLeaseGuard) => Promise<T>,
): Promise<LockedResult<T>> {
  const unique = [...new Set(keys.map((key) => key.trim()).filter(Boolean))].sort();
  const held: BookingLease[] = [];

  try {
    for (const key of unique) {
      const lease = await acquireBookingLease(key);
      if (!lease) return { ok: false, busy: true };
      held.push(lease);
    }

    const guard: BookingLeaseGuard = {
      keys: unique,
      assert: () => assertOwned(held, unique),
    };

    try {
      return { ok: true, value: await fn(guard) };
    } catch (error) {
      if (error instanceof BookingLeaseLost) return { ok: false, busy: true };
      throw error;
    }
  } finally {
    for (const lease of held.reverse()) {
      await releaseBookingLease(lease);
    }
  }
}
