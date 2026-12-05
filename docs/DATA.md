# Data

Appwrite Cloud is the datastore. `scripts/setup-appwrite.mjs` creates schema
and seeds reference data. Live user, barber and service data is never seeded
with fake or QA records.

## Access and collections

Collection ids and field keys use lowercase names. All document access goes
through `lib/domain/*`; route handlers do not query Appwrite directly.

| Collection | Purpose |
| --- | --- |
| `users` | `tg_<id>` accounts, temporary OTP users, roles and preferences |
| `barbers` | Solo-barber profiles; legacy business-linked rows are retained |
| `services`, `offers` | Catalogue and barber-specific service, price and duration |
| `hours`, `breaks`, `days` | Barber weekly hours, breaks and date exceptions |
| `bookings`, `apptlog`, `clients` | Visits, append-only status history and customer records |
| `reviews`, `favorites`, `portfolio` | Ratings, saved barbers and image galleries |
| `categories`, `places` | Service categories and location directory |
| `reminders`, `notifications`, `messages` | Waitlist and member communications |
| `applications`, `reports`, `tickets`, `audit`, `settings` | Onboarding, moderation, support and platform config |

Historic `businesses`, `branches`, `memberships`, `invites` and employee-service
records are not deleted. The solo-barber product no longer writes or
administers these records and excludes business-linked barber profiles from
public discovery and new booking flows. Historical bookings and related
records remain readable. Payment and promotion collections from the prior
product are unused.

## Identity and authorization

One person has one `tg_<telegram_id>` account, used as both customer and
barber. The session secret is held in the HttpOnly `icone_session` cookie.
`lib/domain/access.ts` resolves the actor and capabilities; barber workspace
access is scoped to the actor's independent barber profile.

The `business` field on a legacy barber row identifies historical business
association. A non-empty value means the row is not a solo barber. New
applications publish independent barber profiles only.

## Booking integrity

- Dates are `YYYY-MM-DD`; times are minutes from midnight in Asia/Tashkent.
- Prices are whole UZS. Price and duration are resolved server-side and stored
  with the booking so later service edits do not rewrite history.
- Canonical statuses are `pending`, `confirmed`, `rejected`, `cancelled`,
  `done` and `noshow`; historical values are normalized on read, never
  rewritten.
- `pending` and `confirmed` hold slots. `done` remains historical and does not
  block future availability.
- Status transitions append to `apptlog`. Booking race checks select a
  deterministic winner and record failed contenders without exposing them as
  cancelled bookings.
- Walk-ins are booking records and occupy the same solo-barber calendar.
- Historical booking rows and Appwrite schema are preserved by the solo-only
  cleanup.

## Setup and migrations

Copy `.env.example` to `.env`, then run `cmd /c "npm run db:setup"` for a fresh
database or `cmd /c "npm run db:migrate"` for an existing database. Existing
business and team data is retained; no destructive migration is part of the
solo-barber conversion.

- `cmd /c "npm run db:verify"` — read-only schema/config verification (no writes, no secrets printed).
- `cmd /c "npm run db:migrate -- --dry-run"` — show pending migration steps without applying.
- `cmd /c "npm run db:backup -- --out backups/<env>-YYYYMMDD-HHmmss.json"` — logical JSON export (may contain personal data; store securely, never commit).

See [`DB-MIGRATIONS.md`](./DB-MIGRATIONS.md) for backup/restore, schema versioning, destructive-change safeguards, and rollback/recovery procedures.

Secrets such as `APPWRITE_API_KEY`, `TELEGRAM_BOT_TOKEN` and
`TELEGRAM_WEBHOOK_SECRET` are server-only. See `.env.example` for the
environment-variable inventory.
