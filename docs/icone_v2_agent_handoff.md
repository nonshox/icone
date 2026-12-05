# ICONE v2 — Appwrite Database Deployment & Coding-Agent Handoff

**Project:** `icone`  
**Appwrite database ID:** `database`  
**Schema version:** `v2`  
**Deployed replacement:** 17 tables, 25 indexes  
**Machine-readable manifest:** `icone_v2_schema.json`

## 1. What has actually been applied

- Created and verified all 17 replacement tables with IDs beginning `v2_` inside the existing Appwrite `database`.
- Enabled `rowSecurity=true` on all 17 replacement tables. Each currently has empty table-level permissions (`[]`).
- Created 25 secondary indexes; all were verified with status `available`.
- Added the final profile fields `users.name`, `users.phone`, `users.telegram_username`, `users.avatar_url`, and `barbers.verified` before handoff.
- Created the `global` row in `v2_app_settings` with `config="{}"`.

**Plan constraint:** creating a second database called `core` was rejected by Appwrite with `additional_resource_not_allowed` because the current plan permits only one database. Therefore the production database ID remains `database`; the new tables use IDs such as `v2_users`, not a new database called `core`.

**Nothing was deleted or migrated.** The 17 legacy tables and their rows are untouched. The database now has 34 tables (17 legacy + 17 v2). The new v2 tables are empty except for the settings singleton. The application code, Functions, routes, pages and UI have not been changed.

## 2. Full schema

The authoritative machine-readable definition, including every column, type, required flag, default, enum, array setting, and index, is in `icone_v2_schema.json`. Use its `tables` array as the canonical table ID map and schema contract. All fields use `snake_case`.

| v2 table ID | Purpose | Indexes |
|---|---|---:|
| `v2_users` | App profile | 1 |
| `v2_barbers` | Barber profile and discovery | 2 |
| `v2_services` | Barber service catalog | 2 |
| `v2_working_hours` | Weekly schedule and breaks | 1 |
| `v2_day_overrides` | Per-date schedule exceptions | 1 |
| `v2_bookings` | Appointment header and snapshots | 3 |
| `v2_booking_items` | Appointment service snapshots | 1 |
| `v2_reviews` | Booking reviews and replies | 2 |
| `v2_reminders` | Scheduled notifications | 2 |
| `v2_notifications` | User inbox | 1 |
| `v2_portfolio` | Barber gallery | 1 |
| `v2_contacts` | Barber customer book | 2 |
| `v2_support` | Support/feedback tickets | 3 |
| `v2_booking_events` | Booking audit log | 1 |
| `v2_app_settings` | Global configuration | 0 |
| `v2_rate_limits` | Server-side throttling | 0 |
| `v2_auth_challenges` | OTP/verification challenge hashes | 2 |
| **Total** | **17 tables** | **25 indexes** |

### Schema conventions

- `v2_users.$id` is the Appwrite Auth user ID. `v2_barbers.$id` is also the barber owner's Auth user ID. Do not add another `user_id` link to `v2_barbers`.
- IDs such as `barber_id`, `booking_id`, `customer_id`, `service_id` and `user_id` are `varchar(36)` references. Validate them in trusted server code; they are not SQL foreign-key constraints.
- Dates use `YYYY-MM-DD`. Weekday numbers are Monday=1 through Sunday=7. Schedule minute values are local minutes after midnight. Barber timezone is stored in `v2_barbers.timezone`.
- `location` is a point `[longitude, latitude]`. A spatial index was not added because Appwrite rejects spatial indexes on nullable point columns. Keep location nullable; do not make coordinates mandatory just to force an index.
- All `*_at`, `due_at`, `sent_at`, `read_at`, `replied_at`, `occurred_at`, `window_start` and `expires_at` timestamps are Unix milliseconds. Zero means unset for `read_at`, `sent_at`, `replied_at` and `used_at`.
- Money is integer UZS, never floating point. Date/time arithmetic and service duration are handled by the server.
- `working_hours.breaks` and `day_overrides.breaks` are JSON text arrays such as `[ {"start":720,"end":780} ]`.
- `v2_booking_items` is the immutable service snapshot for an appointment. Do not reconstruct old appointments from the current `v2_services` catalog.
- `v2_barbers.status` is lifecycle/moderation (`pending|active|suspended`). `verified` is a separate trust badge. Ratings are calculated from published reviews, not stored as a mutable profile value.
- `v2_app_settings` has singleton row ID `global`; `config` contains JSON config. Treat absent/empty config as `{}`.

## 3. Access control requirements

Every v2 table currently has Row Security ON and no table-level permissions. This is deliberately restrictive until the application creates row-level permissions. Client SDK users cannot assume they can read these rows by default.

Implement access through trusted Appwrite Functions/server routes using a server API key, with explicit authorization checks on every request. Appwrite server integrations with an API key bypass resource permissions; never assume row ACLs protect a Function from its own mistakes. Never expose the API key in a client bundle.

Recommended row-level policy:

- `v2_barbers`: public read only while `status=active`; owner can edit own profile; admin moderates server-side.
- `v2_services`, `v2_working_hours`, `v2_day_overrides`: public read only for active parent barber and active services; owner writes through server.
- `v2_bookings`, `v2_booking_items`: readable only by customer, barber owner and admin; all creation/status transitions through server.
- `v2_reviews`: public read only when `status=published`; customer may create an eligible review; barber reply/moderation through server.
- `v2_notifications`: recipient only.
- `v2_portfolio`: public read only when `visible=true`; barber owner manages own records.
- `v2_contacts`: barber owner only.
- `v2_support`: sender and authorized support staff only; internal notes are staff-only.
- `v2_reminders`, `v2_booking_events`, `v2_app_settings`, `v2_rate_limits`, `v2_auth_challenges`: server-only.

Create public `read(any)` permission on individual public rows only where needed. Do not grant table-wide public access to private data.

### Existing Storage bucket — do not break it during cutover

The existing bucket ID is `bucket`. It currently has `fileSecurity=false`, bucket-level `read("any")`, and four files. All four files also currently have public read permissions. I intentionally did not change its settings: doing so before the app resolves old filenames/URLs to actual file IDs and assigns per-file ACLs could break live images. Migrate `barbers.photo`, `services.image`, and `portfolio.url` references to real Storage file IDs first. Keep intended public portfolio/service/avatar media public at file level; keep private assets private. Only then tighten bucket permissions.

## 4. Legacy-to-v2 migration map

Create a persistent `legacy_barber_id -> new_barber_auth_id` mapping. New barber row IDs are Auth user IDs, while existing barber row IDs are different; update every related reference through this map. Do not mutate or delete legacy tables during initial copy.

| Legacy table | v2 destination | Mapping instructions |
|---|---|---|
| `users` | `v2_users` | Preserve Auth user IDs. Copy `name`, `phone`, `role`, `username`, `locale`; pack legacy `booking`, `reminder`, `business` booleans into `preferences`; safely copy Telegram username/photo URL into `telegram_username`/`avatar_url`. Never copy tickets, OTPs or secrets. |
| `barbers` | `v2_barbers` | New row ID = legacy `user` Auth ID. Record old barber row ID mapping. Copy profile/contact/address fields; `photo` -> Storage `photo_id` after lookup; coordinates -> `[lng,lat]`; split `skills` into array; `confirm` -> `auto_confirm`; `step` -> `slot_step_min`; `buffer` -> `buffer_min`; `cutoff` -> `booking_cutoff_min`; `state` -> `status`; keep `verified` separately. Generate unique slugs for blank/duplicate values. |
| `services` | `v2_services` | `barber` -> mapped `barber_id`; `time` -> `duration_min`; `image` -> `image_id` after Storage lookup; `sort` -> `sort_order`; preserve price/category/active/featured/buffer. |
| `hours` + `breaks` | `v2_working_hours` | Merge weekly opening hours and break records into one row per barber/weekday. Store break intervals as JSON minute pairs. Do not invent schedule days missing from source. |
| `days` | `v2_day_overrides` | `owner` -> mapped `barber_id`; `open` -> `is_open`; preserve date/start/end/note. |
| `bookings` | `v2_bookings` + `v2_booking_items` | `user` -> customer; map barber ID; parse old JSON `items` into item snapshots; avoid duplicating the old `service` if already present in `items`. Preserve date/start/end/price/status/source/note/private/contact. Backfill and store customer name/phone snapshots from contacts/profile/Auth. Map statuses explicitly to `pending|confirmed|completed|cancelled|no_show`. |
| `reviews` | `v2_reviews` | `rate` -> `rating`; `state` -> `status`; map user/barber/booking IDs. Preserve one review per booking. |
| `reminders` | `v2_reminders` | `tries` -> `attempts`; `sentat` -> `sent_at`; combine legacy date + minute-of-day `at` using barber timezone and convert to UTC epoch milliseconds `due_at`. Preserve booking/user/kind/status. |
| `notifications` | `v2_notifications` | `link` -> `route`; `target` -> `target_id`; `state=new` -> `read_at=0`; otherwise use old `readat` or reliable read/update time. |
| `portfolio` | `v2_portfolio` | Map barber ID; resolve old `url`/filename to real Storage `file_id`; `group` -> `category`; `sort` -> `sort_order`; `public` -> `visible`. |
| `contacts` | `v2_contacts` | `owner` -> mapped `barber_id`; `user` -> `user_id`; preserve name/phone/note; `state` -> `status`. |
| `support` | `v2_support` | `message = old.message || old.body`; `status = old.status || old.state`; preserve sender/name/phone/kind/target/topic/reply/note. Keep one canonical message/status. |
| `events` | `v2_booking_events` | Map booking and actor; `kind` -> `event_type`; `at` -> `occurred_at`; preserve from/to/note. Map unknown legacy event types to `updated` and retain original kind in note. |
| `settings` | `v2_app_settings` | Merge old global config into row ID `global`. |
| `ratelimit` | `v2_rate_limits` | Preserve valid row IDs; `window` -> `window_start`; `expires` -> `expires_at`; keep count. Remove expired rows only after confirming expiry. |
| `migrations` | Git migration history | Stop using a DB table for migration versioning. Retain old table until cutover/rollback is complete, then archive. |
| Auth `prefs` | `v2_users` / `v2_auth_challenges` | Copy safe profile fields only. Do not migrate `webTicket`, `webTicketExp`, raw `otpCode`, `otpExp`, or OTP counters. Expire/rotate outstanding tickets and issue hashed one-time challenges. |

Row counts seen during inspection (recount just before migration): users 2; barbers 1; services 2; hours 7; days 0; bookings 13; reviews 1; reminders 4; notifications 36; portfolio 1; breaks 0; settings 0; ratelimit 59; migrations 1; support 1; events 28; contacts 0. Storage bucket `bucket` had 4 files.

## 5. Backend behavior the new schema requires

1. **Profile sync:** after authentication, upsert `v2_users` by exact Auth ID. Keep role server-controlled; never accept a client-supplied `admin`/`barber` role change.
2. **Barber onboarding:** create `v2_barbers` with `status=pending`; admin approval changes status to `active`. `verified` remains independent. Generate a unique slug server-side.
3. **Discovery:** query active barbers and their active services. Filter by city/district/featured. Load visible portfolio ordered by `sort_order`; show verified badge separately. Calculate rating from published reviews.
4. **Availability:** barber timezone applies. Day override takes precedence over weekly hours. Subtract breaks; include service duration and buffer; enforce booking cutoff and existing confirmed/pending appointments.
5. **Booking creation:** client sends service IDs and requested time only. Server reloads services, validates ownership/active status, calculates price/duration/buffer, checks availability and creates the booking, item snapshots and audit event. Never trust client totals.
6. **Concurrency:** prevent overlapping appointments with a server-side atomic per-barber/day reservation guard or transaction-safe lock. A client-side availability check or plain check-then-create is not enough. Release/expire abandoned locks.
7. **Booking transitions:** validate a status state machine on server; append `v2_booking_events` for every meaningful change. Keep booking item snapshots immutable.
8. **Reviews:** only the customer of a completed booking can create one; unique `booking_id` enforces one review per booking.
9. **Reminders:** worker queries pending due rows (`status=pending`, `due_at<=now`), sends idempotently and updates status/attempts/sent_at. Cancel reminders when booking is cancelled.
10. **Notifications:** unread means `read_at=0`; mark read with current timestamp.
11. **Support:** one canonical message and status. Sender can see own ticket; only staff can see `internal_note`.
12. **Admin:** server-side admin checks for barber moderation, verification, review moderation, support assignment and app settings.
13. **Rate limits:** use deterministic hashed row IDs and expiry cleanup; avoid storing raw IP where a hash suffices.
14. **Auth challenges:** store code hashes only; enforce expiry, attempt cap and one-time use; only server Functions may access this table.

## 6. Pages, features and UI that must be adapted

### Customer/public pages

- **Home/discovery:** use active `v2_barbers`; update city/district/featured filters; show `verified` as a separate badge; stop reading stored rating/views.
- **Barber detail:** load barber by slug, active services, visible portfolio, published reviews, weekly hours and day overrides. Use Storage file IDs for images.
- **Booking flow:** multi-service picker writes `v2_booking_items` snapshots. Date/time picker uses weekly hours, overrides, breaks and existing bookings. Price and duration are confirmed by server. Display pending/confirmed result based on server policy and `auto_confirm`.
- **My bookings:** query by `customer_id + date`; display historical service snapshots, not current service catalog. Cancel/reschedule only through server rules and cutoff.
- **Reviews:** enable after completion; display moderation status and barber reply.
- **Notifications:** use `read_at=0` for unread state and `route`/`target_id` for navigation.
- **Profile/settings:** edit `name`, `phone`, `username`, `locale`, Telegram username/avatar and notification preferences.
- **Support:** one consistent message form and one status model; ticket view uses `message`, `reply`, `internal_note`, `status`.

### Barber dashboard

- **Onboarding/profile editor:** new `v2_barbers` fields; pending/active/suspended lifecycle, separate verified badge, unique slug and `photo_id` upload.
- **Service manager:** CRUD by `barber_id`; manage price, duration, buffer, category, active, featured and sort order.
- **Calendar/schedule:** weekly `v2_working_hours` editor with break intervals; date exceptions in `v2_day_overrides`; UI uses minute-of-day values.
- **Booking manager:** query by barber/date/status; display customer and service snapshots; perform status changes only through server transitions.
- **Contacts:** use `v2_contacts`; deduplicate by barber+phone; archive rather than delete.
- **Portfolio:** upload to Storage, save file ID in `v2_portfolio`, manage visible/featured/sort order.
- **Reviews:** published/pending views and authorized replies.

### Admin pages

- Barber approval and suspension; separate verification management.
- Support inbox with status filters, assignment and staff-only notes.
- Review moderation; booking history/event inspection; global settings editor.
- Operational view for reminder failures, expired auth challenges and rate-limit cleanup.

## 7. Code architecture and release sequence

- Put table IDs in one typed constants/schema module. Do not scatter strings across pages.
- Implement typed repositories and validation schemas for all v2 tables. One server-side service layer owns privileged reads/writes; client pages must not access server-only tables directly.
- Generate/maintain TypeScript types from the canonical JSON manifest. Update server validators, DTOs, tests and UI models together.
- Use cursor pagination, select only needed fields, and avoid N+1 reads. Match query filters/order to the declared composite indexes.
- Add idempotency for booking creation, reminders and notification side effects.
- Commit current code and export/backup legacy rows and Storage metadata.
- Build v2 repositories/Functions behind a feature flag while current UI still uses legacy.
- Dry-run data migration; retain ID maps; reconcile row counts, values, booking totals, item snapshots, timezones and file IDs.
- Test as customer, barber, admin and guest. Verify row permissions and cross-account denial.
- Switch UI flows to v2 gradually; keep legacy as read-only rollback source.
- Only after a verified rollback window, archive and remove legacy tables in a separate approved cleanup release. Do not delete old tables during this task.

## 8. Acceptance criteria

- [ ] All 17 v2 tables and 25 indexes are available and match `icone_v2_schema.json`.
- [ ] All legacy rows are migrated or explicitly documented as skipped; old data remains available for rollback.
- [ ] Auth IDs stay stable; barber ID map is applied to services, schedules, bookings, reviews, portfolio, contacts and events.
- [ ] No duplicate username, slug, barber+weekday, barber+date, booking review, booking+reminder kind or barber+phone.
- [ ] Multi-service totals and historical item snapshots are correct.
- [ ] Concurrent requests cannot create overlapping active bookings.
- [ ] Timezone, breaks, day overrides and booking cutoff are tested.
- [ ] Customer A cannot read Customer B's bookings, notifications, contacts or tickets.
- [ ] Barber A cannot edit Barber B's profile, services, schedule, portfolio, bookings or contacts.
- [ ] Public pages expose only active barbers, active services, visible portfolio and published reviews.
- [ ] Existing public images still load; Storage ACL migration is verified before bucket settings change.
- [ ] No raw OTP or bearer ticket is copied into v2; outstanding old credentials are expired/rotated.
- [ ] Smoke tests cover discovery, barber detail, booking, cancellation, barber calendar, services, reviews, notifications, support and admin moderation.

**Agent instruction:** treat `icone_v2_schema.json` as the canonical deployed contract. Do not rename table IDs or silently change columns. Every schema change must update this manifest, migration, server validators, generated types and tests together.
