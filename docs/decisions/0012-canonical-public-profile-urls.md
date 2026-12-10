# 0012 — Canonical public profile URLs under `/b/[slug]`

Status: accepted

## Context

Profiles were rendered at `/barbers/[id]`, where `id` is the Appwrite document id
and, in this product, the Telegram-derived auth user id (`tg_…`). That exposed a
personal identifier in every shared link, QR code, sitemap entry and structured
data block. Sharing was also broken: the share dialog built `/barbers/<slug>`,
but the route only resolved document ids. `/b/[slug]` existed as a booking
redirect, which made the naming even more confusing.

## Decision

- `/b/<slug>` is the single canonical public profile. The slug is generated from
  the barber's name, never from ids, phones or Telegram data.
- `/b/<slug>/portfolio` and `/b/<slug>/services/<serviceId>` are the public
  sub-pages.
- `/barbers/<id>` and its sub-pages are permanent (308) redirect shims.
  `/b/<id>` also redirects to the slug. A canonical key never redirects again,
  so there is no loop.
- Legacy rows without a slug get one lazily on first resolution
  (`ensureBarberSlug`). Duplicate slugs resolve deterministically to the oldest
  non-suspended row and are logged for an admin.
- Share, QR, canonical metadata, Open Graph, JSON-LD and the sitemap all use
  the slug route. The sitemap skips rows that still have no slug.
- Booking stays at `/book?barber=<slug-or-id>`; the booking form resolves
  either key to the document id before calling availability or the booking API.

## Consequences

- Public profile URLs no longer contain Telegram-derived or Appwrite ids.
- Old profile URLs keep working through one permanent redirect; old `/b/<slug>`
  booking links now land on the profile, where booking is one tap away.
- Slugs are effectively permanent. No UI changes one today; a future rename
  needs a slug-alias record first or every shared link breaks.
- Service detail URLs still contain the service document id because services
  have no public slug. The proper fix is a `slug` column on services (schema
  migration) and a resolver that maps it within a barber's menu; until then
  these URLs are canonical but not fully id-free.
- Lazy slug generation writes during a public read for legacy rows. It is
  idempotent in the common case but concurrent first visits can race; a
  one-time backfill is the cleaner long-term fix.
