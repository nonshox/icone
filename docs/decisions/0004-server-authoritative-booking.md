# 0004 — The server owns availability, duration and price

Status: accepted

## Context

The booking UI needs slots, totals and validation, but a client can be stale,
tampered with, or open in two tabs.

## Decision

The browser may display a quote, but every write revalidates from the database.
`book()` and `reschedule()` re-resolve the barber, every service, durations,
buffers, working hours, breaks, date overrides and existing appointments before
inserting or moving a row. Price is `sum(resolved service prices)`; duration is
`sum(service time) + max(barber buffer, service buffers)`. Only ids, date and
start minute are accepted from the request.

The same engine backs the UI (`/api/availability`), search and reminders, via
`lib/domain/availability.ts`.

## Consequences

- A stale slot yields a clean 409 instead of a double booking or wrong price.
- The client must handle "slot taken" and recovery flows.
- Availability is computed with several Appwrite reads; it is the main
  performance cost of the product.
- Two duration helpers exist (`booking.visitDuration()` for writes,
  `pricing.visitTime()` for display fallbacks); they must stay consistent.
