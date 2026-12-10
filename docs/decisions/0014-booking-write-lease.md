# 0014 — Serialize booking writes with short coordination leases

Status: accepted

## Context

Appwrite offers no conditional update, so two writers can pass the same
availability check: two bookings for one chair, two reschedules into one slot,
or a booking and a reschedule racing. The existing insert-then-verify scheme
catches creation races after the fact, but a reschedule could overwrite a slot
without any shared row to detect the conflict. The SDK exposes database
transactions (Appwrite 1.8+), but this repository cannot verify that the
deployed Appwrite Cloud instance supports them, and the documented conflict
detection only covers rows a transaction writes: two inserts into an empty
slot would not conflict without a coordination row.

## Decision

Wrap `book()` and `reschedule()` in a short-lived lease:

- lease rows live in the existing `ratelimit` collection
  (`{ count: owner, expires }`), so there is no schema change;
- the document id is a hash of `booking-lease:<key>`;
- `createDocument` with a deterministic id is atomic: one writer wins, the
  other gets 409;
- an expired lease is deleted before the next create, so takeover cannot end
  with two owners;
- locks are acquired in sorted key order (no deadlock) and released in a
  `finally`;
- keys are the chair/day, the customer/contact day, and (for a reschedule) the
  booking id;
- the TTL is 30 seconds; a crashed writer blocks only that long.

The insert-then-verify check and the reschedule's post-write overlap check stay
in place, because a lease can expire or a writer outside the lease can exist.

## Consequences

- Common races are serialized across serverless instances with deployed
  primitives only.
- It is an advisory lock, not a database transaction: clock skew and a lease
  outliving its TTL remain possible. The verification step is the final guard.
- Booking writes for the same chair/day are serialized; throughput per chair is
  one writer at a time, which is far above the product's needs.
- A future migration to Appwrite transactions (a coordination row updated
  inside the transaction, with retry on conflict) would remove the TTL trade-off.
  It is not adopted until the production instance's transaction support and
  isolation are verified.

## Amendment (A4.1 hardening)

- A lease now records the exact `expires` it wrote. Release checks both the
  random owner and that expiry, so a lease taken over by a successor is not
  normally deleted by its predecessor.
- `guard.assert()` re-reads every held lease immediately before the critical
  write and aborts as `busy` when one is no longer ours or has expired. This is
  a fence, not an atomic compare-and-swap: the read and the write are still
  separate operations.
- The release path remains read-check-delete. A takeover that happens between
  the read and the delete can still remove the successor's lease. Plain
  document CRUD cannot eliminate that; a transaction-backed release could.
- `reconcileBookings()` now acquires the chair/day and booking leases for every
  discard and re-evaluates the conflict against fresh rows. It can no longer
  delete a booking that a live reschedule or booking is touching; busy keys are
  skipped until the next run.
- Reminder delivery holds a `reminder:<id>` lease, so overlapping cron runs
  cannot send the same row concurrently.
- Residual windows are documented in `docs/architecture.md`; the post-write
  winner/revert checks remain the final guard for booking overlap.
