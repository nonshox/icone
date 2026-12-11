# 0023 · One identity, one onboarding path, no audit mirror

Status: accepted (2026-12-12)

## Context

The product started as a multi-tenant barbershop platform and was narrowed to
a solo-barber marketplace. Several structures from the old model survived as
parallel implementations:

- two onboarding paths (`applications` and direct `barbers` creation),
- two customer identities (`users` accounts and `contacts` CRM rows),
- business/branch/team types and filters,
- an audit helper that was a no-op while the admin dashboard still rendered
  its (always empty) activity list,
- review states with four vocabularies (`open`, `published`, `hidden`,
  `pending`) and aggregates that read only the newest page.

Keeping both sides of each pair made every screen guess which one was real.

## Decision

1. **Onboarding is direct.** A signed-in account creates a `barbers` row
   through `POST /api/barbers`; an admin verifies or activates it. The
   `applications` domain, API routes, hook, admin queue and settings switch are
   removed.
2. **`users` is the only customer record.** A booking stores the account id
   when there is one, plus the name/phone snapshot. Anonymous walk-ins are
   grouped by phone (or by booking when they have no phone). The `contacts`
   collection and its resolvers are no longer read or written.
3. **No business, branch or team model.** The professional workspace is the
   unit. Types, filters, scopes and the `business` preference were removed; the
   notification category is now `updates`.
4. **No audit mirror.** The no-op audit helper, its call sites and the empty
   dashboard activity section are removed. A real audit store would be a new
   feature with its own schema and retention decision.
5. **Reviews have one vocabulary.** Raw states are normalized to `pending`,
   `published` or `hidden` (`open`/`approved` become `published`). Ratings are
   aggregated from every published page, and a review without a rating is not
   counted as five stars.

## Consequences

- Historical `contacts`, `applications` and audit documents may still exist in
  Appwrite. They are ignored, not deleted; removing them needs a separate,
  verified migration.
- Private per-customer notes (stored on contacts) are gone. A per-visit note
  remains on the booking.
- Anonymous walk-ins without a phone number are separate customers per visit.
- `Query.or` owner filters keep legacy booking rows readable until the columns
  are merged in a migration.
