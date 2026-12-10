# 0008 — The URL is the source of truth for the booking draft and discovery

Status: accepted

## Context

The booking flow spans a results feed, a sheet, a sign-in round trip and short
links shared between people. Keeping this state only in React or Zustand would
lose it on reload or after auth.

## Decision

`/book` encodes both discovery filters and the booking draft in the query
string (`barber`, `services`, `date`, `start`, `note`, plus `q`, location ids,
`sort`, bounds, etc.). The `barber` value may be a public slug or a legacy
document id; `BookingForm` resolves it before any API call. `DraftSync` replays
only draft fields into the ephemeral Zustand draft; discovery filters never
overwrite a picked slot. Sign-in returns to the same URL via `safeNextPath`.
`/b/<slug>` is the canonical public profile (ADR 0012), not a booking redirect.

## Consequences

- Refresh, share links and the auth round trip preserve the flow.
- The URL grows and must be treated as untrusted input: every value is validated
  (barber keys up to 64 chars, service ids up to 36, real dates, slot range)
  before use.
- Two sources of state (URL and store) require a careful sync rule; a bug here
  can wipe a selected time.
- Clean `/book` is indexable; query variants canonicalize to `/book` and are
  noindex.
