# 0006 — Keep reading/writing both legacy and v2 fields during migration

Status: accepted, migration incomplete

## Context

The application was moved from an older multi-tenant schema (v1) to the current
solo-barber schema (v2) while production data already existed. Renaming columns
in Appwrite is slow and risky, and old rows remain readable.

## Decision

Converters accept both names and write paths often populate both. Examples:

- bookings: `user`/`customer_id`, `barber`/`barber_id`, `start`/`start_minute`,
  `price`/`total_price`, `createdby`/`created_by`;
- services: `barber`/`barber_id`, `time`/`duration_min`, `sort`/`sort_order`;
- barbers: `lat`/`lng` vs `location: [lng, lat]`;
- reviews, notifications, contacts: the same pattern.

Reads prefer the v2 field and fall back to the legacy one
(`start_minute ?? start`).

## Consequences

- Old documents keep working and the app could be deployed incrementally.
- The compatibility layer leaks: some raw admin queries still filter on the
  legacy name and silently return nothing.
- Every new field must be considered in two places; there is no schema
  contract test.
- The deployed collection schema is not in the repository, so the exact set of
  existing columns is unknown.
- The exit condition (a final migration that drops legacy names) has not been
  reached; this record should be superseded by a cleanup decision.
