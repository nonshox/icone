# Appwrite database architecture audit

Status: discovery only. Nothing in this document has been migrated.
Evidence: the source tree (converters, writers, raw queries, types). The deployed
collection schema and indexes are **not in this repository**, so requiredness,
defaults and indexes below are inferred and marked as such. Confirm them against
the Appwrite console before any migration.

## 1. Collection inventory

`TABLES` in `lib/appwrite/db.ts` is the code-level source of names; `places` and
`categories` are queried as raw strings. Attribute types are inferred from how
values are read/written (`str`, `num`, `bool`, JSON strings, arrays).

### users
- Purpose: account identity and product profile. `$id` is the Appwrite auth user id.
- Attributes: `name` (string), `phone` (string), `username` (string), `role`
  (string `client|barber|admin`), `locale` (`uz|ru|en`), `state`
  (`active|suspended`), `booking` (bool), `reminder` (bool), `business`
  (bool, read but not written by `setPrefs`), `preferences` (JSON string:
  `phoneVerified`, sometimes `state`, `business`), system timestamps.
- Relationships: referenced by `barbers.user`, `bookings.customer_id|user`,
  `contacts.user_id|user`, `reviews.customer_id|user`,
  `notifications.user_id|user`, `applications.user`, `support.sender_id|user`.
- Duplicated/semantic: `state` top-level vs `preferences.state`;
  `business` top-level vs `preferences.business`; `username` doubles as the
  Telegram handle in `toProfile`.
- Confirmed defect: `setPrefs()` never writes the top-level `business` column,
  while `toProfile()` reads it from there. Turning business notifications off
  does not stick.
- Legacy: `preferences` JSON overlaps typed columns.

### barbers
- Purpose: professional profile **and workspace**. `$id` is the workspace id;
  `user` is the owning account (missing = legacy implicit owner `$id`, `""` =
  unlinked). See ADR 0018.
- Attributes: `user`, `name`, `title`, `slug`, `bio`, `photo`, `phone`,
  `telegram`, `social`, `address`, `entrance`, `city`, `district`, `cityId`,
  `districtId`, `regionId`, `location` (array `[lng,lat]`) or `lat`/`lng`,
  `skills` (string or legacy array), `policy`, `timezone`, `state`, `status`,
  `featured`, `confirm`, `step`, `buffer`, `cutoff`, `showPhone`, `showTelegram`,
  `verified`, `cover` (read, never written), `rating` (read as 0; not
  authoritative), system timestamps.
- Relationships: `bookings.barber_id`, `services.barber_id`,
  `hours/breaks/days.owner`, `portfolio.barber_id`, `reviews.barber_id`,
  `contacts.barber_id`, `applications.target`.
- Duplicated/semantic: `state`/`status`; `photo`/`photoId` (same column in
  practice); `lat`/`lng` vs `location`; `user` vs `$id` for legacy rows.
- Confirmed gaps: `cover`, `years` and `langs` are read but not written by
  `updateBarber()`; `views` and `rating` are not real stored signals.

### services
- Purpose: services offered by one workspace.
- Attributes: `barber_id` and `barber`, `name`, `description` and `note`,
  `price`, `duration_min` and `time`, `buffer_min` and `buffer`, `active`,
  `image_id` and `image`, `category`, `featured`, `sort_order` and `sort`.
- Relationships: `bookings.service`, booking item snapshot `service`.
- Duplicated: every pair above is written on create/update.

### hours / breaks / days
- Purpose: weekly windows, recurring breaks, date exceptions.
- Attributes: `owner` and `barber_id`; `hours` also `day` and `weekday`,
  `start`/`start_minute`, `end`/`end_minute`; `breaks` the same plus `note`;
  `days` `date`, `open`/`is_open`, `start`/`start_minute`, `end`/`end_minute`,
  `note`.
- Canonical interpretation: ADR 0017 (0 = Sunday, shop minutes, end > start,
  overnight unsupported).
- Risk: the legacy `weekday` convention is unverified.

### bookings
- Purpose: appointments and their denormalized snapshot.
- Attributes: `user`/`customer_id`, `contact`/`contact_id`/`client`/`customer`,
  `barber`/`barber_id`, `service`, `items` (JSON array of id strings or
  `{service,name,price,time}` snapshots), `date`, `start`/`start_minute`,
  `end`/`end_minute`, `price`/`total_price`, `status`, `source`, `note`,
  `private`/`private_note`/`innote`, `createdby`/`created_by`, `customer_name`,
  `customer_phone`, system timestamps.
- Authoritative (ADR 0013): `start_minute`, `end_minute`, `total_price`,
  `customer_id`, `contact_id`, `barber_id`, `private_note`; the older columns
  are mirrors.
- Relationships: barber workspace, customer account, CRM contact, events,
  reminders, reviews.
- Risks: many equivalent fields; no transaction; overlap is resolved in app
  code; `items` is an untyped JSON string.

### events
- Purpose: append-only booking trail and concurrency claim.
- Attributes: `booking`/`booking_id`, `from`, `to`, `kind`, `actor`, `note`,
  `at`, system timestamps.
- Risk: unbounded growth, no retention policy; also used as a claim log.

### contacts (aliased as customers)
- Purpose: per-workspace CRM record.
- Attributes: `owner`/`business`/`barber_id`, `user`/`user_id`, `phone`, `name`,
  `note`, `state`/`status`, `active`.
- Duplicated: three owner fields and two user fields. Two different resolvers
  (`customers.ts`, `appointment.ts`) query different fields.

### applications
- Purpose: parallel professional onboarding queue.
- Attributes: `user`, `model`, `state`, `consoleprocessed`, `target`, `name`,
  `city`, `district`, `address`, `phone`, `bio`, `note`, `reason`, `history`
  (JSON), `payload` (JSON).
- Relationship: `user` → account, `target` → barbers.
- Status: no current admin page; `/become-barber` now creates a barber directly.

### reviews
- Attributes: `user`/`customer_id`, `barber`/`barber_id`, `booking`/`booking_id`,
  `rate`/`rating`, `note`/`comment`, `reply`, `state`/`status`, `replied_at`.
- Problem: states `open`, `pending`, `published`, `hidden` coexist; discovery
  counts `open` while creation writes `published`.

### portfolio
- Attributes: `barber`/`barber_id`, `url`/`file_id`, `note`/`caption`,
  `group`/`category`, `sort`/`sort_order`, `featured`, `public`/`visible`.

### reminders
- Attributes: `user_id`/`user`, `booking_id`/`booking`, `kind`, `due_at`,
  `status`, `attempts`/`tries`, `sent_at`, maybe `date`/`at`.
- Assumed unique index on (`booking_id`,`kind`) by `ensureReminder`; unverified.

### notifications
- Attributes: `user_id`/`user`, `title`, `body`, `kind`, `state`, `route`/`link`,
  `source`, `target_id`/`target`, `read_at`/`readat`, system timestamps.

### support
- Attributes: `sender_id`/`user`, `sender_name`/`name`, `sender_phone`/`phone`,
  `message`/`body`, `status`/`state`, `internal_note`/`note`, `reply`, `kind`,
  `target_id`/`target`, `topic`, `actor`, `assigned_to`, `replied_at`.

### settings
- Singleton `platform`: `data` (JSON string), `updatedby`, timestamps.

### ratelimit
- `count` (number), `expires` (epoch ms). Also used for coordination leases.

### places / categories
- `places`: `name`, `ru`, `en`, `kind`, `parent`, `lat`, `lng`, `sort`, `active`.
- `categories`: `name`, `active` (admin routes are stubs).

### Legacy collections (unknown in production)
`offers`, `customers` (now `contacts`), `conversations`, `reports`, `tickets`,
`audit`, `apptlog`, `migrations`. The old `docs/DATA.md` listed migrations and
removed several; the deployed database may still contain them. A console export
is required before migration.

## 2. Indexes and uniqueness

The repository does not define indexes. The code's query patterns imply these
must exist (confirm in Appwrite):

- `barbers(slug)` unique; `barbers(user)`; `barbers(status)`.
- `services(barber_id, active)`, `services(barber)`.
- `hours(owner)`, `breaks(owner)`, `days(owner, date)`.
- `bookings(barber_id, date, status)`, `bookings(customer_id, date, status)`,
  `bookings(contact_id, date, status)`, `bookings(date)`.
- `events(booking)`, `events(booking_id)`.
- `contacts(barber_id, user_id)`, `contacts(barber_id, phone)`.
- `reviews(barber_id, state)`, `reviews(booking_id)`.
- `portfolio(barber_id, visible, sort_order)`.
- `reminders(booking_id, kind)` unique (assumed), `reminders(status, due_at)`.
- `notifications(user_id, read_at)`.
- `applications(user)` unique (assumed), `applications(state)`.
- `support(status)`, `places(parent, kind)`.

Without these, the paged and equality queries either fail or scan. A unique
index on `barbers.slug` and `reminders(booking_id, kind)` is also a correctness
requirement (duplicate slugs, duplicate reminders).

## 3. Raw Appwrite queries in route handlers

Queries outside `lib/domain` appear in: `app/api/bookings/route.ts`,
`app/api/admin/appointments/route.ts`, `app/api/admin/services/route.ts`,
`app/api/admin/reviews/route.ts`, `app/api/admin/portfolio/route.ts`,
`app/api/admin/users/route.ts`, `app/api/admin/barbers/route.ts`,
`app/api/admin/{hours,days,breaks}/route.ts`, `app/api/barber/customers/route.ts`,
and the auth routes (`lib/auth` is allowed). This is the main reason schema
knowledge leaks into HTTP code. The target is: routes call domain functions
only.

## 4. Integrity risks

1. Production schema unknown; required fields/defaults cannot be proven.
2. Duplicate attributes can disagree (mitigated for bookings by ADR 0013, not
   for services/contacts/notifications).
3. No unique indexes are defined in the repo; duplicates are possible.
4. No cross-document transactions in the current code; booking integrity is
   application-level (ADR 0014).
5. No cascade or referential integrity: deleting a workspace would orphan
   bookings, reviews, portfolio and contacts.
6. `items` snapshots are untyped JSON.
7. Review state vocabulary is inconsistent.
8. `contacts` owner/user fields are ambiguous.
9. No retention policy for events, reminders or notifications.
10. The `ratelimit` collection carries both throttling and coordination leases.

## 5. Proposed canonical schema

Names are illustrative; the migration matters more than the rename.

```
accounts            (was users)            $id = auth user id
  name, phone, locale, state, created_at
account_roles        optional              account_id, role, granted_by

workspaces          (was barbers)          $id = workspace id
  slug (unique), name, title, bio, photo, cover, phone, telegram, social,
  address, entrance, city, district, city_id, district_id, region_id,
  lat, lng, timezone, state, verified, featured, confirm, step, buffer,
  cutoff, show_phone, show_telegram, created_at
workspace_members   replaces barbers.user
  workspace_id, account_id, role (owner|manager|barber), state
  unique(workspace_id, account_id)

services
  workspace_id, name, note, price_uzs, duration_min, buffer_min, active,
  image, category, featured, sort_order

schedule_windows
  workspace_id, weekday (0-6), start_min, end_min
schedule_breaks
  workspace_id, weekday, start_min, end_min, note
schedule_exceptions
  workspace_id, date, open, start_min, end_min, note
  unique(workspace_id, date)

bookings
  workspace_id, customer_account_id, customer_contact_id, date,
  start_min, end_min, total_price_uzs, status, source, note,
  private_note, created_by, customer_name, customer_phone
booking_items
  booking_id, service_id, name, price_uzs, duration_min
booking_events
  booking_id, from_status, to_status, kind, actor_account_id, note, at

customers            (CRM, was contacts)
  workspace_id, account_id, phone, name, note, state
  unique(workspace_id, phone) where phone is not empty

reviews
  workspace_id, customer_account_id, booking_id, rating, note, reply,
  state (pending|published|hidden), replied_at
  unique(booking_id)

portfolio
  workspace_id, file_id, caption, group, sort_order, featured, visible

reminders
  booking_id, account_id, kind, due_at, status, attempts, sent_at
  unique(booking_id, kind)

notifications
  account_id, title, body, kind, route, read_at, created_at

applications
  account_id, state, payload, reason, history, created_at

support_threads / support_messages
  thread: account_id, status, topic, assigned_to
  message: thread_id, sender_account_id, body, internal_note, created_at

places / categories / platform_settings / rate_limits / coordination_leases
```

### Naming conventions

- collections plural snake_case; attributes snake_case.
- ids end in `_id`; booleans read as predicates (`open`, `verified`).
- money `*_uzs` integer; durations `*_min`; dates `YYYY-MM-DD`; times
  `*_min` from midnight in the workspace timezone.
- one field per concept, one owner field per relationship.

### Authoritative fields

| Concept | Field |
| --- | --- |
| Workspace owner | `workspace_members` role owner (today `barbers.user`) |
| Booking time | `start_min` / `end_min` |
| Booking price | `total_price_uzs` |
| Booking service history | `booking_items` snapshot |
| Booking customer | `customer_account_id` / `customer_contact_id` |
| Schedule | `schedule_windows` / `schedule_breaks` / `schedule_exceptions` |
| Reminder time | `reminders.due_at` |

### Migration sequence

1. Export and inventory the production database (collections, attributes,
   indexes, counts, sample rows). Do not delete anything.
2. Add the new collections/attributes alongside the old ones. Appwrite allows
   adding attributes and collections without downtime; wait for index builds.
3. Dual-write from the domain layer (new fields first, old fields as mirrors).
4. Backfill in idempotent batches (scripts/queue), with a dry run and counts.
5. Verify: per-collection counts, field-difference reports (time, price,
   owner), orphan references, duplicate detection.
6. Switch reads collection by collection behind a flag; keep the old read path
   for rollback.
7. Freeze the old path for writes only after a full booking/reminder cycle has
   passed.
8. Create unique indexes after duplicates are resolved (they will fail
   otherwise).
9. Keep the old columns and a backup for at least one release cycle; drop only
   with a second verified backup.

### Compatibility and rollback

- Dual-write and dual-read keep the app working at every step.
- Rollback is: flip reads back, keep writing both, restore from backup only if
  a backfill corrupted data.
- New writes after rollback must still land in the old fields (dual-write until
  the final drop).
- The JSON snapshots and `events` history must be copied verbatim, not
  recomputed.

### Risks involving production data

- The real schema is unknown; the first migration step may reveal required
  fields the code never writes.
- Duplicate slugs/reminders/contacts can block unique index creation.
- Very large `bookings`/`events` collections may exceed Appwrite query/page
  limits during backfill.
- Appwrite has per-collection attribute and index limits; splitting collections
  may be required.
- A failed partway backfill needs resumable, idempotent jobs and a checkpoint.
- Any read-path switch that forgets a legacy field repeats the admin hours bug
  at a larger scale.
