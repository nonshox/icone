# 0016 — Reminder delivery is due-time based on a frequent cron

Status: accepted (supersedes 0011)

## Context

ADR 0011 scheduled reminders once a day. Because the runner drained everything
due by the end of tomorrow, it sent most reminders a day early: the 120-minute
lead constant only shaped `due_at`, it did not gate delivery. A daily run also
cannot remind an appointment made later the same day, and a delayed run pushed
every reminder back by a day.

## Decision

- The GitHub Actions workflow runs every 15 minutes (`*/15 * * * *`) and keeps
  one daily 06:00 UTC invocation for the reconciliation sweep
  (`?reconcile=1`).
- Delivery selects `status = pending AND due_at <= now`, never "end of
  tomorrow". `due_at` is `shopInstant(appointment date, start - 120 min)`.
- A reminder is delivered only when its `due_at` still matches the booking's
  current time; a moved booking is re-queued instead, and a cancelled or
  already-started one is closed.
- Each delivery holds a per-reminder lease (`reminder:<id>`), so overlapping
  cron runs cannot both send the same row.
- Legacy rows with a null/zero `due_at` are settled explicitly: re-queued from
  the booking or closed.
- Delivery is **at-most-once**: the row is closed after an attempt, success or
  failure, because Telegram has no idempotency key and a retry could duplicate
  a message whose response was lost.

## Consequences

- Reminders are sent at or after the 120-minute mark, never before it: the
  first tick after `due_at`, so 105–120 minutes before the visit in the normal
  case, later if GitHub delays the run.
- GitHub scheduled workflows are best effort and can be delayed or skipped;
  this is not real-time delivery.
- A crash between a successful Telegram send and closing the row can duplicate
  that one reminder after the lease expires. There is no way to eliminate this
  without provider-side idempotency.
- Failed sends are not retried automatically; they are counted and closed.
- The route no longer has a per-instance cooldown; leases provide the overlap
  protection instead.
