# Data

Appwrite Cloud is the datastore. `scripts/setup-appwrite.mjs` creates schema
and reference-safe setup. `scripts/migrate.mjs` applies forward migrations.

## Access and collections

Collection ids and field keys use lowercase names. All document access goes
through `lib/domain/*`; route handlers do not query Appwrite directly.

| Collection | Purpose |
| --- | --- |
| `users` | Account identity, role, locale, notification prefs (`booking/reminder/business`), state |
| `barbers` | Solo barber profile, contact, geo, booking settings, `verified` + `approved` flags |
| `services` | Barber-owned services (price/time/buffer/category key/active) |
| `hours`, `breaks`, `days` | Barber schedule: weekly windows, recurring breaks, date overrides (`owner` key) |
| `bookings` | Visits (online/walk-in/manual), immutable item snapshots, status lifecycle |
| `events` | Append-only booking timeline (status/reschedule/system events) |
| `contacts` | Barber CRM contacts (`owner`, linked `user`, phone, note, state) |
| `reviews` | Booking-verified ratings and barber reply |
| `portfolio` | Barber gallery images |
| `reminders` | Idempotent reminder queue (`kind`, `date`, `at`, `sentat`) |
| `notifications` | In-app inbox (`state`, `readat`, `source`, `target`) |
| `support` | Single inbox for support requests and reports |
| `settings` | Platform singleton (`platform`) |
| `ratelimit` | Fixed-window counters (deterministic id) |
| `migrations` | Schema version singleton (`schema`) |

Removed from the active model: `applications`, `places`, `categories`, `offers`,
`conversations`, `reports`, `tickets`, `audit`, `customers`, `apptlog`.

## Identity and authorization

One person has one `tg_<telegram_id>` account (customer and/or barber/admin).
Session secret is in HttpOnly `icone_session`. `lib/domain/access.ts` resolves
actor/capabilities. Any user can create a barber profile; admin verifies contact
and sets `barbers.verified` / `barbers.approved`. Public listing requires
`state=active` and `approved=true`.

## Booking integrity

- Dates are `YYYY-MM-DD`; times are minutes from midnight in Asia/Tashkent.
- Prices are whole UZS. Price and duration snapshots are stored on booking
  (`items` authoritative JSON snapshot; `service` is denormalized primary).
- Canonical statuses: `pending`, `confirmed`, `rejected`, `cancelled`, `done`,
  `noshow` (default `pending`).
- `pending` and `confirmed` hold slots. `done` is historical.
- Status changes append to `events`. Booking race checks pick a deterministic
  winner.
- Walk-ins are booking rows (`source=walkin|phone|manual`) and block calendar.

## Setup and migrations

Copy `.env.example` to `.env`, then run `cmd /c "npm run db:setup"` for a fresh
database or `cmd /c "npm run db:migrate"` for an existing database.

- `cmd /c "npm run db:verify"` — read-only schema/config verification.
- `cmd /c "npm run db:migrate -- --dry-run"` — show pending steps.
- `cmd /c "npm run db:backup -- --out backups/<env>-YYYYMMDD-HHmmss.json"` — logical backup.

See [`DB-MIGRATIONS.md`](./DB-MIGRATIONS.md).

Secrets (`APPWRITE_API_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`) are
server-only.
