# 0013 — v2 booking columns are authoritative, v1 columns are mirrors

Status: accepted

## Context

The bookings collection still holds two naming generations: `start`/`end` and
`start_minute`/`end_minute`, `user` and `customer_id`, `barber` and `barber_id`,
`price` and `total_price`. Readers had grown inconsistent: some used the v2
field, some the legacy one (the reminder planner read `row.start`), and writes
occasionally updated only one side. A reschedule could therefore leave a
booking with two different times.

## Decision

`lib/domain/booking-record.ts` is the only module that knows the precedence:

- authoritative when present: `start_minute`, `end_minute`, `total_price`,
  `customer_id`, `contact_id`, `barber_id`, `private_note`;
- legacy fallback: `start`, `end`, `price`, `user`, `contact`, `barber`,
  `private`;
- `bookingTimeData(start, end)` is the only time writer and always sets all
  four columns;
- `bookingOwnerQuery`, `bookingCustomerQuery` and `bookingContactQuery` use
  `Query.or` so one query matches either generation;
- `toBooking()` returns `itemDetails` from the stored snapshot as well as the
  service ids.

Every caller imports through `booking.ts`, which re-exports the record
helpers. The reminder planner and availability engine use the same helpers.

## Consequences

- Two representations can no longer disagree after a write through the domain.
- Legacy rows remain readable; no schema migration was required.
- Raw queries outside the domain must still be migrated (some admin screens
  still read the old names).
- The dual-write costs a few bytes per row and must be kept until a final
  migration retires the v1 columns.
- The deployed schema is unknown, so we cannot yet prove every legacy column
  exists; the write path mirrors what `book()` already wrote.
