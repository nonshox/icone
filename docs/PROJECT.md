# Project overview

Icone is a Telegram-authenticated booking marketplace for independent barbers
in Uzbekistan. The product has one provider type: a solo barber with their own
profile, service menu, calendar and customers. Customers discover barbers, pick
services and an available time, and book directly.

## Product surfaces

- `/book` is the public discovery and booking flow. Guests can browse the
  active solo-barber directory, choose a service and see live availability;
  sign-in is required only to confirm.
- `/barbers/[id]` is a public solo-barber profile and `/b/[slug]` is its
  shareable booking link.
- Public SEO/marketing pages (indexable): `/about`, `/brand`, `/features` (+ subpages), `/services` (+ service detail pages), `/cities` (+ city pages), `/blogs` (+ blog posts), `/for-barbers` (+ subpages), `/help`, `/support`, and legal pages. Private/auth/app routes remain noindex.
- `/account`, `/bookings`, `/notifications`, and related customer pages support signed-in users (exact routes may evolve).
- Barber workspace: `/workspace`, `/barber-account/*`, `/portfolio`, `/settings` (role-gated) for managing profile, services, schedule, portfolio and bookings.
- `/admin` supports platform moderation, onboarding and settings. It does not manage businesses, branches or teams.

## Solo-barber boundary

New applications, service writes, walk-ins, public discovery and bookings are
for independent barber profiles only. A barber row linked to a legacy business
is not a solo profile and is excluded from new public booking flows. Existing
business, branch, membership and team data is retained for historical
compatibility; this product does not create, administer or expose new team
features. No schema or historical booking data is deleted as part of this
product change.

## Technical map

- `app/`: Next.js App Router pages and thin route handlers.
- `components/`: page features and shared UI.
- `lib/domain/`: Appwrite access, authorization, booking rules and domain logic.
- `lib/api/`: query clients and server route guards.
- `lib/i18n/`: Uzbek, Russian and English dictionaries.
- `docs/`: product, design, engineering, authentication, API and data
  conventions.

All Appwrite document access goes through `lib/domain/*`; route handlers do
not query Appwrite directly. TanStack Query owns server state and Zustand is
for ephemeral UI state only.

## Required checks

Run commands through `cmd /c` on Windows:

```text
cmd /c "npm run check:i18n"
cmd /c "npm run typecheck"
cmd /c "npm run lint"
cmd /c "npm run build"
```

See `docs/ENGINEERING.md` for Next.js and implementation conventions,
`docs/API.md` for route behavior, and `docs/DATA.md` for retained schema and
historical-data rules.
