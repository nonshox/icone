# 0007 — Shop time is Asia/Tashkent, stored as date + minute-of-day

Status: accepted

## Context

Barbers and customers are in Uzbekistan (UTC+5, no daylight saving), while
servers and visitors can be anywhere. Storing timestamps invites timezone and
DST mistakes and makes schedule math harder.

## Decision

Business time is represented as:

- a date string `YYYY-MM-DD`,
- an integer minute of day `0..1439` (end times may be `1440`).

`lib/domain/time.ts` provides the Asia/Tashkent clock (`shopClock`), date
arithmetic, weekday, labels, parsing and validation. Availability, bookings,
pricing and reminders all use this representation. Intervals are half-open
`[start, end)` for overlap checks.

## Consequences

- No timezone drift in bookings or working hours; simple interval math.
- Any conversion to a real instant (reminders, Telegram) must add the +5 offset
  explicitly.
- The server's own timezone and locale are irrelevant by design; tests pin the
  conversion.
- A future multi-timezone product would need a timezone per barber
  (`barbers.timezone` is already written as Asia/Tashkent).
