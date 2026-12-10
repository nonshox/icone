# 0017 — One schedule interpretation: 0–6 weekdays, shop minutes, dual-schema reads

Status: accepted

## Context

The professional workspace, the admin console and the public availability engine each read the `hours`, `breaks` and `days` collections, but they did not agree:

- admin routes read legacy names (`barber_id`, `weekday`, `start_minute`, `is_open`) while the domain wrote v2 names (`owner`, `day`, `start`, `end`, `open`);
- availability only queried `owner`, so legacy rows were invisible;
- breaks could be created outside working hours or overlapping another break;
- replacing the weekly menu deleted every row before recreating it, so one failure could wipe the week;
- there was no admin screen for hours, breaks or date overrides at all.

## Decision

`lib/domain/schedule.ts` is the single interpretation of schedule rows:

- Weekdays are `0 = Sunday … 6 = Saturday`, matching `Date.getUTCDay()` and the `day.N` dictionary keys.
- Times are integer minutes from midnight in Asia/Tashkent. Windows are half-open `[start, end)` and must have `end > start`. Overnight windows are not representable and are rejected, never shifted.
- Reads prefer v2 fields and fall back to legacy ones. Owner queries use `Query.or` on `owner`/`barber_id`; the same applies to breaks and days.
- `normalizeWeeklyHours()` clamps, drops impossible windows and merges overlapping or adjacent windows on a day.
- `setHours()` is diff-based (keep, remove, create) instead of delete-all-then-recreate.
- A recurring break must fit inside one working window for its weekday and must not overlap another break. Existing breaks are kept if hours later change (they simply become inert).
- Date overrides never touch bookings. Closing a day stops new availability; existing appointments stay visible and manageable.
- The admin API and the new `/admin/schedule` screen use the same domain helpers as the professional workspace.

The default week for a barber with no hours rows remains Mon–Sat 10:00–20:00.

## Consequences

- Admin, professional, availability and booking now read one shape; a saved change is visible in all of them.
- No schema change: both column generations stay readable.
- The legacy `weekday` mapping assumes `1 = Sunday` (`weekday - 1`). The production convention is unverified; if it was ISO (`1 = Monday`), legacy rows would be shifted by one day. Inspect real rows before migrating.
- Removing every weekly row restores the default week rather than closing the barber. There is no "closed every day" marker without a schema addition; date overrides are the current tool.
- A break created before an hours change can fall outside the new hours; it is displayed but has no effect.
- The admin screen edits one barber at a time; concurrent admins can still overwrite each other's last change (last write wins).

## Amendment after live schema verification (read-only audit)

The deployed `hours`, `breaks` and `days` collections carry **only** the v2 attributes (`owner/day/start/end/open`). The legacy schedule is stored in separate collections: `working_hours`, `day_overrides` and the `breaks` JSON inside them, plus `booking_items` for old snapshots.

Consequences:
- The `Query.or(owner, barber_id)` added in A5 targets a non-existent attribute on these collections and would be rejected by Appwrite. It must be removed (query `owner` only) before deployment; legacy collections are migration inputs, not runtime fallbacks.
- The legacy `weekday` convention in `working_hours` is still unverified (metadata-only audit, no document reads). Verify real values before importing.
- Importing `working_hours`, `day_overrides` and `booking_items` is part of the database migration plan, not of this runtime path.
