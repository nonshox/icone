# Appwrite schema inventory

Status: **read-only audit**. No attribute, index, collection or document was
created, changed or deleted.

Method:
- Live metadata was read from the configured Appwrite project through the admin
  SDK (`listCollections`, `listAttributes`, `listIndexes`). No credential is
  reproduced here and no document data was read.
- The live database is `database` on the production project. It contains
  **20 collections**.
- Code usage comes from the source tree. Where the code and the deployed schema
  disagree, the deployed schema is the fact and the code is the defect.

The consolidated dump is reproducible with a read-only script; the exact
attributes below are the verified ones.

## 1. Collection summary

| # | Collection id | Purpose | Referenced by current code |
| --- | --- | --- | --- |
| 1 | `users` | Account identity/profile | yes |
| 2 | `barbers` | Professional profile and workspace | yes |
| 3 | `services` | Workspace service menu | yes |
| 4 | `hours` | Weekly working windows (v2) | yes |
| 5 | `days` | Date exceptions (v2) | yes |
| 6 | `bookings` | Appointments | yes |
| 7 | `reviews` | Visit reviews | yes |
| 8 | `reminders` | Reminder queue | yes |
| 9 | `notifications` | In-app inbox | yes |
| 10 | `portfolio` | Gallery images | yes |
| 11 | `breaks` | Recurring breaks (v2) | yes |
| 12 | `settings` | Platform singleton | yes |
| 13 | `ratelimit` | Rate counters + coordination leases | yes |
| 14 | `migrations` | Migration bookkeeping | **no** |
| 15 | `support` | Support inbox | yes |
| 16 | `events` | Booking trail | yes |
| 17 | `contacts` | CRM customers | yes |
| 18 | `working_hours` | Legacy weekly schedule | **no** |
| 19 | `day_overrides` | Legacy date exceptions | **no** |
| 20 | `booking_items` | Legacy item snapshots | **no** |

Collections referenced by code but **absent** from the database:
`applications`, `places`, `categories`. (`customers` is an alias of `contacts`;
`bookingItems` is an alias of `bookings` in `TABLES`.)

## 2. Per-collection inventory

### users
- Purpose: one row per Appwrite auth user; customer/barber/admin identity.
- Attributes (verified):
```
name               string(64)    required
phone              string(32)    optional default ""
role               string(16)    optional default "client"
locale             string(8)     optional default "uz"
state              string(16)    optional default "active"
username           string(64)    optional default ""
booking            boolean       optional default true
reminder           boolean       optional default true
preferences        string(10000) optional default "{}"
telegram_username  string(64)    optional default ""
avatar_url         string(512)   optional default ""
```
- Indexes: `role` (key), `state` (key), `phone` (key), `username` (key).
- Relationships: referenced by `barbers.user`, `bookings.customer_id|user`,
  `contacts.user_id|user`, `reviews.customer_id|user`, `notifications.user_id|user`,
  `support.sender_id|user`.
- Read by: `account.toProfile`, `admin.listUsers`, `access.getActor`.
- Written by: `ensureProfile`, `updateProfile`, `setLocale`, `setPrefs`,
  `setUserState`, `markPhoneVerified`, admin role changes.
- Duplicates/overlap: typed columns (`booking`, `reminder`, `state`) overlap the
  `preferences` JSON; `username` is used as the Telegram handle while
  `telegram_username` exists separately.
- Unused evidence: `telegram_username` and `avatar_url` are not used by the
  customer account model; Telegram handles use `username`, and customer menus
  use an initial instead of a profile image.
- Confirmed defect: `users` has **no `business` attribute**, but `toProfile`
  reads it and `setPrefs` relies on it; the business preference is always true.
- Queries: get by id; admin list by `$createdAt`; role/state filters.

### barbers
- Purpose: professional profile **and workspace**. `$id` = workspace id;
  `user` = owning account.
- Attributes (verified):
```
name          string(64)  required
title         string(64)  optional default ""
bio           string(512) optional default ""
photo         string(512) optional default ""
rating        double      optional default 0
user          string(36)  optional default ""
address       string(128) optional default ""
city          string(64)  optional default "Tashkent"
skills        string(256) optional default ""
phone         string(32)  optional default ""
social        string(256) optional default ""
policy        string(512) optional default ""
confirm       boolean     optional default false
featured      boolean     optional default false
district      string(64)  optional default ""
slug          string(64)  optional default ""
verified      boolean     optional default false
state         string(16)  optional default "active"
buffer        integer     optional default 0
step          integer     optional default 15
views         integer     optional default 0
entrance      string(160) optional default ""
cutoff        integer     optional default 120
telegram      string(64)  optional default ""
showPhone     boolean     optional default true
showTelegram  boolean     optional default true
started       string(7)   optional default ""
location      point       optional
timezone      string(40)  optional default "Asia/Tashkent"
status        string      optional default "pending"
```
- Indexes: `city` (key), `state` (key), `user_key` (key on `user`), `slug`
  (**unique**), `district` (key), `featured` (key),
  `browse` (status, city, district, featured). The former unique `user` index
  was replaced in Phase 4.
- Relationships: workspace id referenced by bookings, services, hours, days,
  breaks, reviews, portfolio, contacts, events, reminders, notifications.
- Read by: `professional.toBarber`, `access`, `public-profile`, discovery,
  availability, booking, admin.
- Written by: `createBarber`, `updateBarber`, `linkBarberOwner`,
  `unlinkBarberOwner`, admin routes.
- Duplicates: `state`/`status`; `user` vs `$id` for legacy rows.
- Missing attributes the code writes: `cityId`, `districtId`, `regionId`.
  `createBarber`/`updateBarber` send them when present; Appwrite will reject
  those writes. `cover`, `years`, `langs` are read by code but do not exist.
- Unused/derived: `rating` is read as 0 by `toBarber`; `views` is never
  incremented.
- Ownership constraint: `user` was **unique** until Phase 4, which limited an
  account to one workspace and made an unlinked `""` row collide with any other.
  It is now a non-unique key index (`user_key`); see §10 and the migration plan.
- Queries: get by id; slug lookup; `user` lookup; list active by status;
  city/district/featured filters.

### services
- Attributes:
```
name          string(64)    required
note          string(256)   optional default ""
price         integer       optional
time          integer       optional
active        boolean       optional default true
image         string(512)   optional default ""
category      string(32)    optional default "Hair"
featured      boolean       optional default false
barber        string(36)    optional default ""
sort          integer       optional default 0
buffer        integer       optional default 0
barber_id     string(36)    required
description   string(10000) optional default ""
duration_min  integer       required
buffer_min    integer       optional default 0
image_id      string(36)    optional default ""
sort_order    integer       optional default 0
```
- Indexes: `owner` (barber), `category`, `barber`, `active` (barber,active),
  `sort` (barber,sort), `barber_active_sort` (barber_id,active,sort_order),
  `barber_category_active` (barber_id,category,active).
- Relationships: `barber_id`/`barber` → `barbers.$id`; referenced by booking
  items.
- Duplicates: barber/barber_id, note/description, time/duration_min,
  image/image_id, sort/sort_order, buffer/buffer_min (6 pairs).
- Index overlap: `owner` = `barber`; `active` and `barber_active_sort` overlap.
- Reads/writes: `catalog.ts`, booking, discovery, admin.

### hours
- Attributes:
```
day    integer optional
start  integer optional
end    integer optional
owner  string(36) optional default ""
```
- Index: `week` (owner,day).
- Relationships: `owner` → `barbers.$id`.
- Reads/writes: `schedule.getHours/setHours`, availability, booking, professional.
- Compatibility: this collection has **no legacy attributes**. The legacy
  schedule lives in `working_hours`.
- Missing index: `barber_id` does not exist here; code that queries it would
  fail (see findings).

### days
- Attributes:
```
date   string(10) required
open   boolean    optional default false
start  integer    optional default 0
end    integer    optional default 0
note   string(64)  optional default ""
owner  string(36)  optional default ""
```
- Index: `day` (**unique** owner,date).
- Relationships: `owner` → `barbers.$id`.
- Reads/writes: schedule, availability, admin/professional routes.
- Compatibility: legacy equivalent is `day_overrides`.

### bookings
- Attributes:
```
user           string(36)    required
barber         string(36)    required
service        string(36)    required
date           string(10)    required
start          integer       optional
end            integer       optional
price          integer       optional
status         string(12)    optional default "booked"
note           string(256)   optional default ""
items          string(2048)  optional default "[]"
source         string(16)    optional default "online"
createdby      string(36)    optional default ""
contact        string(36)    optional default ""
private        string(512)   optional default ""
customer_id    string(36)    optional default ""
barber_id      string(36)    required
contact_id     string(36)    optional default ""
customer_name  string(80)    required
customer_phone string(24)    required
start_minute   integer       required
end_minute     integer       required
total_price    integer       required
created_by     string(36)    required
private_note   string(10000) optional default ""
```
- Indexes: `slot` (barber,date,status), `mine` (user,date), `shop` (date),
  `place` (date), `day` (barber,date), `status`, `contact`,
  `barber_date_status_start` (barber_id,date,status,start_minute),
  `customer_date` (customer_id,date), `date_status` (date,status).
- Relationships: barber workspace, customer account, contact, events,
  reminders, reviews.
- Duplicates: 8 pairs (see §4).
- Missing index: no index covers `customer_id + date + status` or
  `contact_id + date + status` fully; `customer_date` lacks status.
- Reads/writes: booking domain, availability, appointment, admin, reminders.

### reviews
- Attributes:
```
user        string(36)    required
barber      string(36)    required
booking     string(36)    required
rate        integer       optional
note        string(512)   optional default ""
state       string(16)    optional default "open"
reply       string(512)   optional default ""
booking_id  string(36)    required
customer_id string(36)    required
barber_id   string(36)    required
rating      integer       required
comment     string(10000) optional default ""
status      string        optional default "pending"
replied_at  integer       optional default 0
```
- Indexes: `about` (barber), `once` (**unique** booking),
  `state` (key), `barber` (key), `user` (key),
  `booking_once` (**unique** booking_id), `barber_status` (barber_id,status).
- Duplicates: 6 pairs; two unique indexes enforce the same one-review rule.

### reminders
- Attributes:
```
user       string(36) required
booking    string(36) required
date       string(10) required
at         integer    required
state      string(12) optional default "pending"
tries      integer    optional default 0
kind       string(16) optional default "before"
sentat     integer    optional default 0
booking_id string(36) required
user_id    string(36) required
due_at     integer    required
status     string     optional default "pending"
attempts   integer    optional default 0
sent_at    integer    optional default 0
```
- Indexes: `once` (**unique** booking,kind), `due` (date,state,at),
  `booking` (booking), `booking_kind_once` (**unique** booking_id,kind),
  `status_due` (status,due_at).
- Duplicates: user/user_id, booking/booking_id, state/status,
  tries/attempts, sentat/sent_at; `date`+`at` is a derived form of `due_at`.
- Two unique indexes on equivalent pairs, but `kind` defaults differ
  (`before` legacy vs `reminder` written by code), so one booking can hold both
  a legacy and a new reminder.
- Confirmed defect: current `ensureReminder()` writes only the v2 fields. The
  schema requires `user`, `booking`, `date`, `at` and `booking_id`, `user_id`,
  `due_at`. Missing required legacy values make creation fail (the booking flow
  catches and hides that failure).

### notifications
- Attributes:
```
user     string(36)  required
title    string(96)  required
body     string(512) optional default ""
kind     string(24)  optional default "info"
state    string(12)  optional default "new"
link     string(256) optional default ""
source   string(24)  optional default ""
target   string(36)  optional default ""
readat   integer     optional default 0
user_id  string(36)  required
route    string(256) optional default ""
target_id string(36) optional default ""
read_at  integer     optional default 0
```
- Indexes: `inbox` (user,state), `user`, `user_read` (user_id,read_at).
- Duplicates: 4 pairs.

### portfolio
- Attributes:
```
barber    string(36)  required
url       string(512) required
note      string(128) optional default ""
group     string(64)  optional default ""
sort      integer     optional default 0
featured  boolean     optional default false
public    boolean     optional default true
barber_id string(36)  required
file_id   string(36)  required
caption   string(128) optional default ""
category  string(32)  optional default ""
sort_order integer    optional default 0
visible   boolean     optional default true
```
- Indexes: `owner` (barber,sort), `gallery` (barber,public,sort),
  `barber_visible_sort` (barber_id,visible,sort_order).
- Duplicates: 6 pairs.

### breaks
```
day    integer    optional
start  integer    optional
end    integer    optional
note   string(64) optional default ""
owner  string(36) optional default ""
```
- Index: `week` (owner,day). Relationships/uses: schedule domain.
- Legacy equivalent: the JSON `working_hours.breaks`.

### settings
```
data      string(4096) optional default "{}"
updatedby string(36)   optional default ""
```
- No indexes. Singleton `platform`.

### ratelimit
```
count   integer optional default 0
expires integer optional default 0
window  integer optional default 0
```
- No indexes. Used for throttling **and** A4 coordination leases.

### migrations
```
version integer optional default 0
at      integer optional default 0
note    string(128) optional default ""
```
- No indexes. Not referenced by current code.

### support
- Attributes: 23 fields, v1/v2 pairs:
```
user          string(36)    optional
name          string(80)    optional
phone         string(32)    optional
message       string(1000)  required
status        string(16)    optional default "open"
note          string(1000)  optional
kind          string(16)    optional default "support"
target        string(36)    optional default ""
topic         string(64)    optional default ""
body          string(1024)  required
reply         string(1024)  optional default ""
state         string(16)    optional default "open"
actor         string(36)    optional default ""
sender_id     string(36)    optional default ""
sender_name   string(80)    optional default ""
sender_phone  string(24)    optional default ""
target_id     string(36)    optional default ""
assigned_to   string(36)    optional default ""
internal_note string(10000) optional default ""
replied_at    integer       optional default 0
```
- Indexes: `state`, `user`, `kind` (kind,state), `target` (target,kind),
  `status`, `sender` (sender_id), `target_kind_status` (target_id,kind,status).
- Duplicates: 7 pairs.

### events
```
booking string(36) required
from    string(12) optional default ""
to      string(12) required
kind    string(16) optional default "status"
actor   string(36) optional default ""
note    string(256) optional default ""
at      integer    required
```
- Indexes: `booking` (booking,at), `kind` (kind,at).
- Missing: index on `booking_id` (code still queries it as a fallback).
- No `booking_id` attribute exists; the fallback query would fail if the first
  query throws for a schema reason (it catches and tries the next field).

### contacts
```
owner     string(36) optional? required
user      string(36) optional default ""
name      string(64) required
phone     string(32) optional default ""
note      string(512) optional default ""
state     string(16) optional default "active"
barber_id string(36) required
user_id   string(36) optional default ""
status    string     optional default "active"
```
- Indexes: `owner`, `ownerphone` (owner,phone), `owneruser` (owner,user),
  `ownername` (owner,name), `barber_phone` (**unique** barber_id,phone),
  `barber_user` (barber_id,user_id).
- Duplicates: owner/barber_id; user/user_id; state/status.
- Code/schema mismatch: `appointment.createClient` writes `business` and
  `active`, which do not exist; `customers.upsertCustomer` writes the v2 names.
- The unique `(barber_id, phone)` index rejects a second customer with an empty
  phone for the same barber.

### working_hours (legacy, document security enabled)
```
barber_id   string(36)    required
weekday     integer       required
is_open     boolean       optional default true
start_minute integer      optional default 600
end_minute   integer      optional default 1260
breaks       string(10000) optional default "[]"
```
- Unique index `barber_weekday` (barber_id,weekday).
- Not referenced by current code. Superseded by `hours` + `breaks`.
- `breaks` is a JSON array inside a row.

### day_overrides (legacy, document security enabled)
```
barber_id    string(36) required
date         string(10) required
is_open      boolean    optional default false
start_minute integer    optional default 0
end_minute   integer    optional default 0
breaks       string(10000) optional default "[]"
note         string(128) optional default ""
```
- Unique `barber_date` (barber_id,date). Superseded by `days`.

### booking_items (legacy, document security enabled)
```
booking_id          string(36) required
service_id          string(36) optional default ""
name_snapshot       string(64) required
price_snapshot      integer    required
duration_min_snapshot integer  required
buffer_min_snapshot integer    optional default 0
sort_order          integer    optional default 0
```
- Index `booking_sort` (booking_id,sort_order). Superseded by the
  `bookings.items` JSON snapshot. Not referenced by current code.

## 3. Collections referenced by code but absent

- `applications`: the whole onboarding domain, `/api/applications` and the admin
  hook target this collection. It does not exist. The `applications` route
  returns 502; the admin queue catches and returns empty.
- `places`: `directory.loadPlaces()` queries it and falls back to the bundled
  `uz-places.json` on error. Admin places API is a stub.
- `categories`: `directory.loadCategories()` queries it; admin categories API
  is a stub.

## 4. Confirmed duplicate attribute pairs

| Collection | Pairs |
| --- | --- |
| barbers | state/status; (user vs $id is a legacy identity overlap) |
| users | username/telegram_username; typed prefs vs preferences JSON |
| services | barber/barber_id, note/description, time/duration_min, image/image_id, sort/sort_order, buffer/buffer_min |
| bookings | user/customer_id, barber/barber_id, contact/contact_id, start/start_minute, end/end_minute, price/total_price, createdby/created_by, private/private_note |
| reviews | user/customer_id, barber/barber_id, booking/booking_id, rate/rating, note/comment, state/status |
| reminders | user/user_id, booking/booking_id, state/status, tries/attempts, sentat/sent_at (+ date+at vs due_at) |
| notifications | user/user_id, link/route, target/target_id, readat/read_at |
| portfolio | barber/barber_id, url/file_id, note/caption, group/category, sort/sort_order, public/visible |
| contacts | owner/barber_id, user/user_id, state/status |
| support | user/sender_id, name/sender_name, phone/sender_phone, message/body, status/state, note/internal_note, target/target_id |

Count: **45 attribute pairs** (about 90 attributes), plus three
collection-level overlaps (`hours`↔`working_hours`, `days`↔`day_overrides`,
`bookings.items`↔`booking_items`).

## 5. Index findings

Missing (evidence in queries):
- `events(booking_id)` while `appointment.logLength` queries it.
- `bookings(customer_id,date,status)` and `bookings(contact_id,date,status)`
  for customer-overlap checks (the existing `customer_date` lacks status).
- `hours(barber_id)`, `days(barber_id)`, `breaks(barber_id)` only if legacy
  fields remain (they do not exist in these collections today).
- `barbers(state)` exists; `barbers(slug)` unique exists; good.

Questionable/redundant:
- `barbers.user` was unique; it is now `user_key` (key) after the Phase 4
  migration.
- `services.owner` duplicates `services.barber`; `active` overlaps
  `barber_active_sort`.
- `reviews.once` and `reviews.booking_once` are the same rule.
- `reminders.once` and `reminders.booking_kind_once` are the same rule;
  `due` overlaps `status_due`.
- `notifications.inbox` overlaps `user` + `user_read`.
- `support.state`/`status` and `target`/`target_kind_status` overlap.
- `portfolio.owner` overlaps `barber_visible_sort`.

## 6. Query hotspots outside the domain layer

Raw Appwrite queries still appear in route handlers: `app/api/bookings/route.ts`,
`app/api/admin/appointments/route.ts`, `app/api/admin/services/route.ts`,
`app/api/admin/reviews/route.ts`, `app/api/admin/portfolio/route.ts`,
`app/api/admin/users/route.ts`, `app/api/admin/barbers/route.ts`,
`app/api/admin/{hours,days,breaks}/route.ts`, `app/api/barber/customers/route.ts`
and the auth routes. Every one of them is a place where a schema change can
break a screen silently.

## 7. Data volume

Not measured: this audit read metadata only. Document counts, collection size
and duplicate contents require a separate read-only data pass.

## 8. Limits and sizes

No collection is close to Appwrite's attribute-count limits (the largest,
`bookings`, has 23 attributes; `support` has 23). The largest string fields are
`preferences` (10 000), `private_note` (10 000), `services.description` (10 000),
`support.internal_note` (10 000) and `reviews.comment` (10 000). Document size is
dominated by these strings, not by row count; measure actual sizes before
migration.

## 9. Resolved in Phase 2 (code compatibility)

These code/schema mismatches were fixed without changing the database:

| Mismatch | Resolution | Test |
| --- | --- | --- |
| Schedule queried `Query.or(owner, barber_id)` on collections without `barber_id` | `ownerQueries()` now filters `owner` only; the legacy schedule stays in `working_hours`/`day_overrides` as a migration input | `schedule.test.ts` asserts generated queries contain `owner` and no undeployed attribute |
| Reminder writer omitted required `user`, `booking`, `date`, `at` columns | Every reminder write fills both generations from one input; `due_at` stays authoritative | `reminders.test.ts` |
| Two reminder identity representations (`kind` `before`/`reminder`) could create two rows | Existing rows are promoted/reconciled into one canonical row; duplicate legacy rows are retired | `reminders.test.ts` |
| Reminder failures could be swallowed | Non-409 Appwrite failures now propagate; only the caller's deliberate resilience logs them | `reminders.test.ts` |
| `createClient` wrote missing `business`/`active` attributes | It now delegates to the single CRM resolver, which writes `owner`, `barber_id`, `user`, `user_id`, `state`, `status` | `contacts.test.ts` |
| Two competing contact resolvers (`appointment.ts`, `customers.ts`) | `findClient`/`createClient` delegate to `customerFor`/`upsertCustomer` | `contacts.test.ts` |
| New phoneless contacts collided with unique `(barber_id, phone)` | No new phoneless contact is created; an existing account contact is reused and the API returns a clear `phone_required` error where a note needs one | `contacts.test.ts` |
| `users.business` was read from a non-existent column | It is read from the existing `preferences` JSON | `account-prefs.test.ts` |
| `cityId`/`districtId`/`regionId` were written to non-existent columns | The persistence boundary no longer sends them; the picker still persists `city`/`district` names | `workspaces.test.ts` |
| Discovery filtered strictly by absent place ids | Location matching accepts an id when present and falls back to resolved place names | `discovery-location.test.ts` |
| `logLength` queried a non-existent `booking_id` on `events` | It queries the deployed `booking` column only | reviewed code path |

## 10. Still blocked by production data or Appwrite configuration

- `barbers.user` no longer has a unique index (Phase 4); multi-workspace
  ownership is supported by the index. The UI switcher exists (ADR 0019).
- `contacts` unique `(barber_id, phone)` still prevents multiple phoneless
  contacts per workspace. The code avoids creating them; changing the index is
  a later decision.
- Structured place ids are not stored, so city/district filtering is by name
  until a schema migration adds columns.
- `applications`, `places` and `categories` collections are still absent.
- `working_hours`, `day_overrides` and `booking_items` are still unmigrated.
- The legacy `weekday` convention is still unverified.
- Document counts, duplicates and empty-owner rows were not read (metadata-only
  audit).
- Writing `location: null` to an optional point attribute has not been verified
  against the live API.
