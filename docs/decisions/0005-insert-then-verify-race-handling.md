# 0005 — Booking races are resolved by insert-then-verify

Status: accepted

## Context

Appwrite has no transactions or cross-document uniqueness enforcement that we
can rely on. Two customers can pass the same availability check and both insert
an overlapping booking.

## Decision

`book()` performs the pre-flight check, inserts the row, then re-reads all
holding bookings for that barber and day. A deterministic winner is chosen by
`$createdAt` then `$id`. The loser deletes its own row and writes an `events`
entry explaining the conflict. The same post-insert check runs for a customer's
overlapping visits at different barbers. `reconcileBookings()` sweeps
interrupted cases from the reminder cron.

Status changes use the append-only `events` trail as a claim: append, compare
log counts and re-read the booking; a concurrent change yields 409.

## Consequences

- Works without database support and never leaves a silent double booking once
  the verification runs.
- Brief overbooking is visible between insert and cleanup, and a crashed
  worker can leave a stray row until reconciliation.
- No strict serializability: the guarantee is "eventually one winner", not a
  database-level constraint.
- Any future migration to a transactional store should keep the same domain
  contract.
