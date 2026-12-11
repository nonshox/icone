# Database migration plan

Status: plan only. Do not execute any step in this document without a written
go-ahead and a fresh backup. The schema inventory and target design are in
`../audits/appwrite-schema-inventory.md` and `database-target-schema.md`.

Guiding rule: the application must keep working after every step. At no point
may a booking, reminder, schedule or workspace be readable only through a
dropped field.

## 0. Preconditions

- Appwrite Console access (or an approved read/write key) for the production
  project and a separate staging project.
- A logical export of every collection (documents + metadata) plus an Appwrite
  database backup.
- A written list of the current collection/attribute/index state (the inventory
  in this repository is the baseline).
- A feature-flag mechanism for read-path switches (environment variable or the
  `settings` singleton).
- A migration runner with a checkpoint store (`migrations` is available).
- Downtime is **not** assumed. Appwrite attribute and index changes are online,
  but backfills and verification must be resumable.

## 1. Production backup and export

1. Use the Appwrite Console backup (or `db:backup` if restored from history) to
   snapshot the whole database.
2. Run a read-only logical export of every collection to encrypted storage.
3. Record row counts per collection and a hash of a sorted sample.
4. Verify the restore path in an isolated project before touching production.
5. Keep the export until the final legacy fields are dropped and a second
   verified backup exists.

Never copy production personal data into the repository or test fixtures.

## 2. Duplicate detection (read-only)

Run these checks first, against a production read-only connection, and store
only aggregate counts (not personal rows):

```ts
// Spec, not executed. Each check returns { total, distinct, duplicates }.
bookings:    group by [customer_id, date, start_minute] where status in holding
bookings:    group by [barber_id, date, start_minute] where status in holding
reviews:     group by booking_id
reviews:     group by booking
reminders:   group by [booking_id, kind]
reminders:   group by [booking, kind]
barbers:     group by slug
barbers:     group by user
contacts:    group by [barber_id, phone] where phone != ""
contacts:    group by [owner, phone]
users:       count where business is missing (expected: all)
hours:       group by [owner, day, start, end]
working_hours: count, distinct barber_id, weekday values (to settle the 1=Sunday question)
day_overrides: count
booking_items: count
```

A duplicate is not automatically merged. The plan must record which row wins
(oldest by `$createdAt`, then `$id`) and what happens to the loser's references.

## 3. Data normalization rules

- Statuses: map every legacy value through the domain normalizer
  (`booked|accepted`→`confirmed`, `done`→`completed`, `cancel|rejected`→
  `cancelled`, `noshow`→`no_show`, `open` review→`published` only if it was
  publicly visible).
- Time: if `start_minute` and `start` differ, `start_minute` wins and the
  difference is logged (ADR 0013). Same for end, price, owner.
- Empty strings: keep `""` distinct from missing only where the domain relies
  on it (`barbers.user` unlinked). Everywhere else, prefer null/absence.
- Phones: normalize to the domain phone form before duplicate checks.
- Slugs: keep existing; generate only when missing.
- Schedule: reject overnight windows; merge overlapping windows per weekday.
- Relinking never moves a workspace id.

## 4. New schema creation

Add attributes and indexes **alongside** the old ones, in this order. Appwrite
builds indexes asynchronously; wait for `available` before the next step.

1. `users`: add `business` (boolean, default false) and `phone_verified`
   (boolean, default false). Keep `preferences` for rollback.
2. `barbers`: add `city_id`/`district_id`/`region_id` (string, 64, optional)
   **only if** location filtering stays; otherwise remove those writes from
   the code. Add `cover` only if the discovery card keeps using it.
3. `bookings`: make the v2 fields required (already are) and prepare the v1
   fields to become optional after dual-write is verified.
4. `contacts`: add the canonical `workspace_id`/`account_id` only if the
   collection is renamed; otherwise document `barber_id`/`user_id` as canonical.
5. `reviews`: add `status` canonical values; keep `state`.
6. `reminders`: keep all required fields; add nothing until the writer supplies
   the required legacy fields.
7. `coordination` (optional): create `owner` (integer), `expires` (integer),
   `kind` (string 16); move leases out of `ratelimit`.
8. Indexes: create the missing `events(booking_id)` and the booking customer
   indexes **after** duplicates are resolved.
9. Do **not** drop the unique `barbers(user)` index yet. It blocks
   multi-workspace and unlink; drop it only when the workspace switcher ships
   and duplicate users are resolved.

## 5. Dual-write period

The application writes both representations while the old read path stays
available:

- Booking writes already use `bookingTimeData()` for both time pairs; extend
  the same rule to the customer/contact pairs and price.
- Services, reviews, reminders, notifications, portfolio and support writes
  mirror v1 and v2 (they already do in most writers; the gaps are the
  `contacts.createClient` fields and the reminder required fields).
- Schedule writes mirror `hours`/`breaks`/`days` and, during the transition,
  the legacy `working_hours`/`day_overrides` rows if they are still read.
- Workspace ownership writes `barbers.user` only; `$id` never changes.

Every dual-write must be covered by a unit test that asserts both fields were
written with the same value.

## 6. Idempotent backfill

Runner specification:

```ts
// Spec only. Runs per collection, in production/staging, with a checkpoint.
type Step = { id: string; run: (cursor: string | null, limit: number) => Promise<{ next: string | null; changed: number; seen: number }> };

const steps: Step[] = [
  backfillUsersBusiness,
  backfillBarberStateFromStatus,
  backfillServiceV2,
  backfillBookingV2,
  backfillContactsOwner,
  backfillReviewStatus,
  backfillReminderLegacy,
  importWorkingHours,
  importDayOverrides,
  importBookingItems,
];

for (const step of steps) {
  let cursor = await readCheckpoint(step.id);
  while (cursor !== null) {
    const before = await readCheckpoint(step.id);
    if (before !== cursor) break; // another runner owns it
    const result = await step.run(cursor, 100);
    await writeCheckpoint(step.id, result.next, result.changed, result.seen);
    cursor = result.next;
  }
}
```

Rules:
- Page by `$id` ascending (not offset) for stability.
- Read the old field, compute the canonical value, write only when it differs.
- Skip rows already equal; count changed/seen.
- On error, stop and keep the checkpoint; the step is resumable.
- Never delete a source row during the backfill.
- Dry-run mode prints the first 20 differences with personal fields redacted.

Collection-specific notes:
- `working_hours`: convert `weekday` with the convention verified from real
  rows (see the inventory; the code currently assumes 1=Sunday). Import the
  `breaks` JSON into `breaks` rows if it parses; otherwise log the row id.
- `day_overrides`: one `days` row per (`barber_id`,`date`); on conflict keep the
  `days` row and log the legacy difference.
- `booking_items`: compare with `bookings.items`; if the booking snapshot is
  absent, assemble from the item rows in `sort_order`; never overwrite a
  non-empty snapshot.
- `reminders`: fill the required legacy fields from the canonical row before
  the writer creates new rows.

## 7. Verification

Per collection:
- row count equals the source count (after accounting for intentional deletes);
- zero rows where the canonical field differs from the migrated source;
- zero duplicate keys that a unique index will enforce;
- sample of 20 random rows (redacted) checked by a human;
- query smoke: the app's actual list/get queries return the same totals before
  and after the read switch.

Application:
- targeted tests plus the full suite, lint, typecheck and build;
- a staging booking for each scenario: create, overlap, reschedule, cancel,
  complete, reminder due, admin schedule edit, workspace relink/unlink;
- the opt-in Appwrite integration harness
  (`tests/integration/appwrite.integration.test.ts`) once a dedicated test
  project exists.

Only then switch a read path.

## 8. Read migration

Order (least risky first):
1. Internal admin lists.
2. Professional workspace lists.
3. Customer booking lists.
4. Availability and booking creation (highest risk; requires the integration
   harness).
5. Reminder planning and delivery.
6. Public profile and search.

For each: deploy with the new read, keep the old fields populated, watch errors
and compare totals for at least one business day. Roll back by flipping the
flag, not by redeploying data.

## 9. Rollback

- Code: flip the read flag back; dual-write has kept the old fields current.
- Data: restore the Appwrite backup only if a backfill corrupted a canonical
  field. Restoring loses writes after the backup, so prefer a reverse mapping
  from the new field to the old one.
- Indexes: re-create the old index if a query regresses; keep the new one until
  the old is proven unnecessary.
- Never roll back by deleting the new collection; the old one is the mirror.

## 10. Retirement of legacy fields

A field may be dropped only when:
- no read or write in the repository references it (grep plus a runtime log);
- one full release cycle has passed since the read switch;
- the verification report shows zero differences;
- a second verified backup exists.

Order: legacy collections (`working_hours`, `day_overrides`, `booking_items`)
first, then v1 field pairs, then unused attributes (`telegram_username`,
`avatar_url`, `rating`, `views`), then redundant indexes, then the optional
collection rename.

## 11. Essential versus optional

Essential (correctness blockers):
- Fix the code/schema mismatches first: schedule owner query against
  non-existent `barber_id`; reminder required legacy fields; `contacts`
  `business`/`active`; `barbers` place-id writes; `users.business`.
- `barbers.user` unique index decision (multi-workspace/unlink).
- Canonical booking time/price and reminders.
- Missing booking customer indexes.

Optional (cleanliness/perf):
- Collection renames.
- `coordination` separation.
- Dropping unused `telegram_username`, `avatar_url`, `rating`, `views`.
- Retiring duplicate indexes.

## 12. What needs production access to verify

- Actual row counts and duplicates per collection.
- Whether `working_hours.weekday` is 1=Sunday or ISO 1=Monday.
- `barbers.user` duplicates or empty values: verified clean at migration time
  (1 workspace, 1 populated owner, no duplicates/empty).
- How many contacts share an empty phone per barber.
- Whether `booking_items` matches the `bookings.items` snapshots.
- The size of `bookings`, `events` and `notifications` for batching.
- Whether `applications`, `places` or `categories` were ever created in another
  project/database (they are absent here).

## 13. Risk register

| Risk | Mitigation |
| --- | --- |
| Backfill writes a wrong canonical value | Dry run, field-difference report, keep the source |
| Unique index creation fails on duplicates | Dedupe and record decisions first |
| Read switch misses a legacy field | Per-collection verification and a flag |
| Reminder creation still fails on required fields | Fix the writer before relying on reminders |
| Production data volume breaks a batch | Cursor paging, small batches, resumable checkpoint |
| Rollback loses writes | Dual-write until retirement; restore only as last resort |
| Collection rename breaks links | Defer the rename; redirect/alias at the code level |

## 14. Workspace ownership index migration (EXECUTED 2026-12-10)

Before: `barbers.user` had one index, `user`, type **unique**, attributes
`["user"]`. `user` is an optional string(36) with default `""`. Ownership
aggregate: 1 workspace, 1 populated owner, 0 missing/null/empty, 0 duplicate
owners, `$id === user` for the existing row.

Code paths that resolve ownership (none requires uniqueness):
`barbersForUser`, `barberForUser`, `getActor`, `onBarber`, `readableBarbers`,
`requireWorkspace`, `linkBarberOwner`, `unlinkBarberOwner`, `setUserState`,
`admin.listProfessionals`, `/api/barbers`, `/api/barbers/me`.

Executed steps (with the configured admin SDK):
1. Re-read attributes and indexes; preflight confirmed no duplicate owners.
2. Created `user_key`: type `key`, attributes `["user"]`, order `ASC`.
3. Waited until `user_key.status === "available"`. The unique index was still
   enforcing ownership during this window, so there was no unsafe interval.
4. Deleted the `user` unique index.
5. Re-read: only `user_key` remains on `user` (key, available); the workspace
   count and owner aggregates are unchanged (1 document, 1 populated owner).

Rollback procedure (only if required):
1. Stop workspace creation/linking.
2. Aggregate `user` values; if any account has more than one workspace or any
   empty/missing owner would collide, transfer/unlink until every non-empty
   owner is unique (and at most one empty value remains).
3. Create index `user` (unique, attributes `["user"]`, ASC) and wait until
   available.
4. Optionally delete `user_key` afterwards; do not delete it first.
5. Re-verify `barbersForUser()` and the profile switcher.

Do not re-run the forward migration; it is recorded here and the unique index is
gone. The preflight and migration scripts were temporary and are not kept in the
repository.


## 15. Booking query index proposals (not created)

Observed query patterns:
- chair overlap: `barber_id = ? AND date = ? AND status IN (…)` ordered/read by
  `start_minute` (existing `barber_date_status_start`).
- customer overlap: `(customer_id = ? OR user = ?) AND date = ? AND status IN (…)`.
- CRM contact overlap: `(contact_id = ? OR contact = ?) AND date = ? AND status IN (…)`.
- date/status dashboards: `date = ? AND status = ?` (existing `date_status`).
- event claim/history: `events.booking = ?` ordered by `at` (existing
  `booking(at)`).

Proposed composite indexes (attribute order matters: equality fields first,
range/order field last):

```
bookings_customer_date_status_start:
  customer_id ASC, date ASC, status ASC, start_minute ASC

bookings_contact_date_status_start:
  contact_id ASC, date ASC, status ASC, start_minute ASC
```

Keep `barbers_date_status_start` / `date_status`. Do not add `events(booking_id)`:
the code now queries only `booking`, and the attribute does not exist.

Before creating:
- run the duplicate and row-count checks (a full scan tells you whether the
  index would help);
- verify Appwrite's per-collection index limit;
- measure the current query latency in staging;
- remember that `Query.or(customer_id,user)` cannot use one composite index for
  both branches; the index helps the `customer_id` branch and the planner may
  still scan for legacy `user` rows. If legacy rows are significant, migrate
  `user` into `customer_id` first.

## 16. Phase 2 code compatibility (completed before any migration)

The following were fixed in code against the verified deployed schema and are
covered by tests: schedule owner query, reminder dual-generation writer and
identity reconciliation, single CRM resolver with the phoneless-contact rule,
`users.business` preference location, removal of undeployed place-id writes,
events log lookup, and discovery's name fallback for absent place ids.

No database attribute, index or document was changed.

## 17. Maintenance pass recommendations (2026-12-11, not executed)

The code now matches both field generations and normalizes review/notification
state in memory. These database-side follow-ups would let it use one indexed
branch again. None of them is required for the current code to work, and none
was applied.

1. `notifications`: backfill `user → user_id` and `readat → read_at`, then rely
   on one canonical pair. Verify the existing `user_read`/`inbox` indexes cover
   `user_id, read_at`; after the backfill the `Query.or` owner/unread filters
   can become simple equality queries.
2. `reviews`: choose one state vocabulary (`published`, `hidden`, `pending`).
   `open` is the legacy default and is currently treated as not visible. The
   `barber_status` index already supports per-chair counts; verify a key index on
   `barber_id` for the v2 owner filter.
3. `services`: no new index is needed. `barber_active_sort` covers the v2 read
   and the legacy `barber` index covers the fallback read.
4. `bookings`: the §15 composite indexes remain the right proposal.
   `Query.or(user, customer_id)` cannot use one index for both branches, so
   backfilling `user` into `customer_id` is the durable fix.
5. `barbers`: keep the unique `slug` index. Do not add `years`/`cover` columns
   unless a product surface needs them: experience is now derived from
   `started`, and the cover editor that could not persist was removed.
6. `users`: the `updates` notification toggle has no column. Either add an
   `updates` boolean or store it in the `preferences` JSON; today the toggle
   cannot be persisted. This is a product decision, not a code bug to guess at.
7. Legacy `working_hours`, `day_overrides` and `booking_items` are still
   migration inputs. Do not drop them until the backfill and verification in
   §6–§7 are complete.
8. `contacts` and `applications` are no longer read or written by the code
   (ADR 0023). Keep the documents until a verified export exists, then archive
   or delete them in a separate, reversible migration. No code depends on them.
