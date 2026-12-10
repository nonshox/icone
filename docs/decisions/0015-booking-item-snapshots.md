# 0015 — Booking item snapshots are the historical truth

Status: accepted

## Context

A booking stores its services as a JSON snapshot in `items`
(`{ service, name, price, time }[]`), but the UI resolved names from the live
catalogue. Editing or deleting a service therefore renamed or hid past visits,
and the stored snapshot was never displayed.

## Decision

`toBooking()` parses the stored items into `itemDetails` (and keeps `items` as
the service ids). The customer and staff booking DTOs include `itemDetails`.
Display code (`use-service-names`) prefers the snapshot name and only falls
back to the live catalogue for legacy rows whose snapshot has no real name.
The booking's `price`/`total_price` remains the agreed total; the catalogue is
never used to re-price a past visit.

## Consequences

- Historical visits keep the name, duration and price agreed at booking time.
- Editing a service no longer changes history.
- Legacy rows without snapshots still show ids until the catalogue resolves
  them; a backfill could improve that but needs production data access.
- The snapshot is stored in one JSON column, so a future schema migration can
  promote it to typed columns without changing this rule.
