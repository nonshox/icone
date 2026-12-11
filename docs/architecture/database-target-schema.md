# Target database schema

Status: proposal. Nothing has been migrated. This is the design that the
migration plan in `database-migration-plan.md` implements in verified stages.

Evidence: `docs/audits/appwrite-schema-inventory.md` (live metadata, 20
collections) plus the source tree.

## 1. Design principles

1. One authoritative field per concept. Compatibility mirrors are temporary and
   named as such.
2. `users` is the account identity; `barbers` documents are workspaces. Never
   merge the customer account into the workspace.
3. Every reference is explicit and ends in `_id`.
4. Time is `*_min` from midnight in the workspace timezone; dates are
   `YYYY-MM-DD`; money is integer `*_uzs`.
5. Snapshots are immutable historical facts; catalogues are mutable.
6. An index exists because a query needs it, not because a field looks
   important.
7. Renames are the last step. Semantic cleanup and dual-write come first.

## 2. Physical versus logical names

The deployed collection ids are `users` and `barbers`. Renaming them to
`accounts` and `workspaces` would touch every module, every raw query, every
route and every integration while adding no data value. The target therefore
uses:

- **Logical model:** `account`, `workspace`.
- **Physical phase 1:** keep `users`, `barbers`.
- **Optional phase 2 (after all code uses the logical accessors):** rename to
  `accounts`, `workspaces` with a compatibility view or code-level alias.

Other collection ids are already clear enough (`bookings`, `services`,
`reviews`, `portfolio`, `reminders`, `notifications`, `support`, `events`,
`contacts`, `hours`, `days`, `breaks`, `settings`, `ratelimit`).

## 3. Target collections

### users (logical: accounts)
- Purpose: Appwrite auth identity + product profile.
- Canonical attributes: `name` (required), `phone`, `role`
  (`client|barber|admin`), `locale`, `state` (`active|suspended`), `username`
  (Telegram handle), `booking` (bool), `reminder` (bool), `business` (bool),
  `phone_verified` (bool), timestamps.
- Remove: `preferences` JSON (replace with typed `phone_verified`; keep a small
  JSON only for genuinely free-form extras), `telegram_username` (use
  `username`).
- Indexes: `role`, `state`; keep `phone` if CRM lookup by phone is real; drop
  `username` if no query uses it.
- Why: today `business` is missing and `preferences` duplicates typed columns.
- Modules: `account.ts`, `access.ts`, admin users, auth.
- Data affected: every account row; a backfill can read the JSON and write the
  typed field without loss.

### barbers (logical: workspaces)
- Purpose: professional profile and workspace.
- Canonical attributes: `user` (owner account, non-unique key), `name`,
  `title`, `slug` (unique), `bio`, `photo`, `phone`, `telegram`, `social`,
  `placeId` (the one address key, most specific places row), `entrance`,
  `location` (point), `timezone`, `state` (`pending|active|suspended`),
  `verified`, `featured`, `confirm`, `step`, `buffer`, `cutoff`, `showPhone`,
  `showTelegram`, `started`, timestamps.
- Removed: `address`, `city`, `district` (backfilled into `placeId`),
  `status` (duplicate of `state`), together with the `city`, `district` and
  `browse(status,city,district,featured)` indexes. `scripts/barbers-location-schema.mjs`
  performs the backfill and the drop.
- Remove after backfill: `rating` (derive from published reviews), `views`
  (analytics only if ever implemented).
- Add only if the product needs them: `cover` (the discovery card reads it;
  either add it or remove the read).
- Derive: `region`/`city`/`district` names from `placeId` (`placeNames()`);
  `years` from `started`; keep `slug` permanent.
- Indexes: `slug` unique, `user` **key (not unique)**, `state`, `featured`.
- Why: `user` unique blocks multiple workspaces and unlinked rows; one address
  key plus one map point replaces the string columns; `state` and `status`
  disagreed.
- Modules: `professional.ts`, `directory.ts`, `access.ts`, `public-profile.ts`,
  discovery, booking, admin.
- Data affected: all barber rows; the `user` index must be recreated
  non-unique, which requires a schema operation and a rollback point.

### services
- Canonical attributes: `barber_id` (required), `name`, `description`, `price`,
  `duration_min`, `buffer_min`, `image_id`, `category`, `featured`,
  `sort_order`, `active`.
- Remove: `barber`, `note`, `time`, `image`, `sort`, `buffer`.
- Indexes: `(barber_id, active, sort_order)`, `(category)`.
- Why: six duplicate pairs and overlapping indexes.
- Modules: `catalog.ts`, booking, discovery, admin services.
- Data: copy each v1 value into its v2 field only when the v2 field is empty,
  then verify equality before making v1 optional.

### hours
- Canonical: `owner`, `day` (0–6), `start`, `end`.
- Add: unique `(owner, day, start, end)` after deduplication; key `(owner)`.
- Import from `working_hours` (`barber_id`, `weekday`, `is_open`,
  `start_minute`, `end_minute`), then retire that collection.
- Why: `working_hours` is a parallel schedule the app never reads.

### breaks
- Canonical: `owner`, `day`, `start`, `end`, `note`.
- Keep `(owner, day)`. Migrate the JSON `working_hours.breaks` and
  `day_overrides.breaks` into rows.

### days
- Canonical: `owner`, `date`, `open`, `start`, `end`, `note`.
- Keep unique `(owner, date)`. Import `day_overrides`, merge duplicates
  deterministically (prefer the v2 `days` row on conflict), then retire the
  legacy collection.

### bookings
- Canonical required fields: `barber_id`, `customer_id` (or `contact_id`),
  `service`, `date`, `start_minute`, `end_minute`, `total_price`, `status`,
  `source`, `note`, `private_note`, `created_by`, `customer_name`,
  `customer_phone`, `items` (snapshot JSON).
- Keep temporarily required by the deployed schema: `user`, `barber`,
  `customer_name`, `customer_phone`, `created_by`, `barber_id`,
  `start_minute`, `end_minute`, `total_price`.
- Make optional then remove: `start`, `end`, `price`, `contact`, `createdby`,
  `private`, `customer_id`/`user` pair (choose `customer_id`), `contact_id`.
- `status` is canonical (`pending|confirmed|completed|cancelled|no_show`);
  legacy `booked|done|...` are normalized on read.
- `items`: keep as the immutable snapshot. Add a typed parser/serializer in the
  domain. Do **not** create a normalized `booking_items` collection unless
  analytics or per-item queries require it: the legacy collection exists but is
  unused, and a join would slow every visit read.
- Indexes to keep: `(barber_id,date,status,start_minute)`, `(date,status)`,
  `(customer_id,date,status)`, `(contact_id,date,status)`.
- Indexes to retire after the v1 columns go: `slot`, `mine`, `day`,
  `barber_date_status_start` duplicates of the above.
- Why: eight duplicate pairs and a high-volume collection; the time pair must
  never disagree (ADR 0013).

### events
- Canonical: `booking` (workspace booking id), `from`, `to`, `kind`, `actor`,
  `note`, `at`.
- Keep `(booking, at)`; the `booking_id` fallback should be removed after
  verifying no rows use it (it does not exist in the schema).
- Add a retention policy (e.g. keep terminal events 24 months) before the
  collection grows unbounded.

### contacts (logical: customers)
- Canonical: `workspace_id`, `account_id`, `phone`, `name`, `note`, `status`.
- Map `barber_id`→`workspace_id`, `user_id`→`account_id`, `state`/`status`→
  one `status`.
- The unique `(barber_id, phone)` index must become non-unique (or only apply
  when phone is non-empty). Appwrite has no partial unique index, so use a
  non-unique index plus an application-level dedupe.
- Why: `createClient` writes non-existent fields today and two phoneless
  customers for one workspace collide.

### reviews
- Canonical: `barber_id`, `customer_account_id`, `booking_id`, `rating`,
  `comment`, `reply`, `status` (`pending|published|hidden`), `replied_at`.
- One unique `(booking_id)`. Drop `(booking)` after backfill.
- Index `(barber_id, status)`.
- Why: two unique indexes and six duplicates; the state vocabulary conflicts.

### reminders
- Canonical: `booking_id`, `user_id`, `kind` (`reminder`), `due_at`, `status`,
  `attempts`, `sent_at`.
- Keep temporarily required: `user`, `booking`, `date`, `at`.
- Migrate legacy `kind="before"` rows to `kind="reminder"` after resolving
  collisions, then keep one unique `(booking_id, kind)`.
- Why: the current code omits required fields, so no reminder is created; two
  unique indexes and two representations exist.

### notifications
- Canonical: `user_id`, `title`, `body`, `kind`, `route`, `target_id`,
  `read_at`.
- Keep `user` required until the schema can drop it.
- Index `(user_id, read_at)`, drop the overlapping `inbox`/`user` pair after.

### portfolio
- Canonical: `barber_id`, `file_id`, `caption`, `category`, `sort_order`,
  `featured`, `visible`.
- Keep `(barber_id, visible, sort_order)`; drop `owner`/`gallery` after.

### support
- Canonical: `sender_id`, `sender_name`, `sender_phone`, `body`, `status`,
  `internal_note`, `target_id`, `assigned_to`, `replied_at`.
- Keep `message`/`body` both required until the schema changes.
- Index `(status)` and `(sender_id)`; retire the duplicate state/target indexes.

### settings
- Keep the `platform` singleton (`data` JSON, `updatedby`). Move schedule or
  feature flags into it only deliberately; do not use it as a lock or counter.

### ratelimit
- Keep `count`, `expires`, `window` for throttling.
- **Separate coordination leases** into a `coordination` collection
  (`owner`, `expires`, `kind`) or at minimum add a `kind` attribute and never
  let a rate-limit cleanup delete lease rows. Justification: leases have
  different lifecycle and TTL semantics, and mixing them in a counter table is
  an operational hazard. This is optional until the transaction/lease design is
  finalized.

### migrations
- Keep as bookkeeping for the migration runner (`version`, `at`, `note`), or
  retire it if the new migration tooling uses its own checkpoint store.

### working_hours / day_overrides / booking_items
- Migrate into `hours`/`breaks`, `days`, and the booking `items` snapshot
  respectively; verify counts; then retire. They are not referenced by code.

## 4. Naming conventions

- Collections plural snake_case; attributes snake_case.
- References end in `_id` (`barber_id`, `customer_id`, `workspace_id`).
- Booleans read as predicates: `open`, `verified`, `visible`, `active`.
- Money `*_uzs` (integer); durations `*_min` (integer); dates `YYYY-MM-DD`;
  instants epoch milliseconds `*_at`.
- No camelCase in new attributes (`showPhone` and `showTelegram` are legacy;
  the target is `show_phone`, `show_telegram` with a compatibility alias or a
  one-time rename).
- One status vocabulary per entity, documented in the domain.

## 5. Authoritative fields

| Concept | Authority | Mirrors to retire |
| --- | --- | --- |
| Account identity | `users.$id` (auth id) | — |
| Workspace owner | `barbers.user` | `$id` legacy assumption |
| Workspace state | `barbers.state` | `status` |
| Workspace location | `placeId` + `location` (point) | `address`/`city`/`district`, `lat`/`lng` code fields |
| Service | `services.barber_id` + v2 fields | six v1 pairs |
| Weekly schedule | `hours` | `working_hours` |
| Breaks | `breaks` | `working_hours.breaks`, `day_overrides.breaks` |
| Date exception | `days` | `day_overrides` |
| Booking time | `start_minute`/`end_minute` | `start`/`end` |
| Booking price | `total_price` | `price` |
| Booking customer | `customer_id` / `contact_id` | `user` / `contact` |
| Booking service history | `items` JSON snapshot | `booking_items` |
| Booking status | `status` | legacy names |
| Review | `booking_id` unique | `booking` unique |
| Reminder | `due_at` + `(booking_id,kind)` | `date`+`at`, `(booking,kind)` |
| Notification | `user_id`, `read_at` | `user`, `readat` |
| Portfolio | `barber_id`, `file_id`, `visible` | six v1 pairs |
| Support | `sender_id`/`body`/`status` | seven v1 pairs |

## 6. Relationships and index matrix

```
users 1─N barbers (user)
users 1─N bookings (customer_id)
users 1─N contacts (user_id)
barbers 1─N services (barber_id)
barbers 1─N hours/breaks/days (owner)
barbers 1─N bookings (barber_id)
barbers 1─N portfolio (barber_id)
barbers 1─N reviews (barber_id)
barbers 1─N contacts (barber_id)
bookings 1─N events (booking)
bookings 1─N reminders (booking_id)
bookings 1─0..1 reviews (booking_id)
```

Required indexes (minimum):

```
users(role), users(state)
barbers(slug) unique, barbers(user), barbers(state), barbers(placeId)
services(barber_id, active, sort_order)
hours(owner, day), breaks(owner, day), days(owner, date) unique
bookings(barber_id, date, status, start_minute)
bookings(customer_id, date, status)
bookings(contact_id, date, status)
bookings(date, status)
events(booking, at)
contacts(barber_id, phone), contacts(barber_id, user_id)
reviews(booking_id) unique, reviews(barber_id, status)
reminders(booking_id, kind) unique, reminders(status, due_at)
notifications(user_id, read_at)
portfolio(barber_id, visible, sort_order)
support(status), support(sender_id)
```

## 7. Change rationale table

| Change | Why | Replaces | Depends on | Production data affected |
| --- | --- | --- | --- | --- |
| `barbers.user` unique → key | multi-workspace, unlink | unique index | A6 model | index rebuild; duplicate check |
| Drop `barbers.state` | one state | `state` | backfill | every barber row |
| One `barbers.placeId` | code/schema mismatch | `cityId`/`districtId`/`regionId` writes | done | location edits |
| Canonical service v2 fields | six duplicates | v1 fields | backfill | all services |
| Merge `working_hours` | legacy schedule | `working_hours` | weekday convention | legacy rows |
| Merge `day_overrides` | legacy exceptions | `day_overrides` | dual rows | legacy rows |
| Canonical booking v2 | 8 duplicates, integrity | v1 fields | dual-write | all bookings |
| Typed item snapshots | history | `items` parser | none | none (read-only change) |
| Contacts owner/user cleanup | competing fields | `business`, `owner` | resolver | all contacts |
| Review single unique | duplicate rule | `unique(booking)` | dedupe | reviews |
| Reminder required v1 fields | creation fails | v1 fields | code fix | new reminders |
| Split coordination | operational clarity | `ratelimit` leases | lease design | lease rows |

## 8. Compatibility and rollback

- Every renamed/dropped field must first be dual-written and backfilled.
- Keep old attributes and old indexes until the read path has used the new
  ones for a full booking/reminder cycle.
- Rollback = flip reads back to the old fields; dual-write continues.
- Never delete the legacy collections until their row counts and samples match
  the imported data.
- Keep a logical export before each destructive step.

## 9. Risks

- The deployed schema is verified, but document data is not: duplicates,
  conflicting values and empty required fields are unknown until a read-only
  data pass.
- Changing a unique index (`barbers.user`, `contacts.phone`) can fail if
  duplicates already exist.
- Dropping required legacy booking/reminder fields can break writes from old
  clients during a deploy window.
- Renaming collections is a large cross-cutting change; defer it.
- `items` JSON has no schema enforcement; a malformed row must degrade, not
  crash.
- The `weekday` convention in `working_hours` is still unverified; inspect real
  values before importing.
