# icone system

How icone works end to end. One Next.js application serves every surface;
Appwrite Cloud is the only backend; Telegram provides identity.

## 1. What icone is

icone is a barber-booking marketplace for Uzbekistan. Tashkent time
(Asia/Tashkent) is the business clock. The same deployment serves:

1. **Public marketplace and SEO pages** — discovery, barber profiles, service
   and city pages, blog, brand/about/help/legal.
2. **Customer surfaces** — booking, visits, notifications, account.
3. **Professional workspace** for solo barbers — agenda, analytics,
   appointments, schedule, services, customers, portfolio, settings.
4. **Admin console** — users, barbers, schedule, appointments, reviews,
   services, support, platform settings.
5. **Telegram Mini App** (the same web app opened inside Telegram) and the
   **Telegram bot webhook** used for passwordless sign-in.

There is no online payment, no platform commission and no platform-owned
salon. Barbers are independent professionals; the marketplace shows their
workspace and passes the agreed price through.

## 2. System context

```
Browser / Telegram Mini App
   │ HTTPS, same origin, HttpOnly session cookie, JSON API
   ▼
Next.js app (app/) on Vercel  ──► Telegram Bot API (messages, webhook)
   │
   ├──► Appwrite Cloud (database, auth users, sessions, storage)
   ├──► Nominatim (reverse geocode, optional)
   └──► OpenStreetMap raster tiles (map)

GitHub Actions (every 15 min) ──► /api/cron/reminders (x-cron-secret)
```

No queue, no cache server, no search index, no payment provider, no SMS or
email provider. Short-lived coordination lives in the Appwrite `ratelimit`
collection.

## 3. Technology

- **Framework:** Next.js 16 App Router with Cache Components and partial
  prefetching, React 19, TypeScript strict. `proxy.ts` is the Next 16
  middleware entry; here it only records context and rewrites legacy workspace
  URLs (it is not authentication).
- **UI:** Tailwind CSS v4 (Turbopack loader), Base UI primitives wrapped
  shadcn-style in `components/ui`, lucide icons, sonner toasts, CVA variants,
  next-themes.
- **Server state:** TanStack Query v5 in the browser; Zustand for locale,
  booking draft and realtime status.
- **Backend:** Appwrite Cloud via `appwrite` (browser) and `node-appwrite`
  (server admin client). The admin client bypasses collection permissions and
  exists only on the server.
- **Identity/notifications:** Telegram bot deep links, Mini App `initData`,
  bot messages for OTP and reminders.
- **Validation:** Zod in every mutating route.
- **Tests:** Vitest (unit), Playwright (e2e smoke and profile-menu flows).

## 4. Layers and dependency direction

```
app/ pages & layouts ──► components ──► lib/api hooks ──► route handlers (app/api)
                                                        │
                                                        ▼
                                              lib/domain (server-only)
                                                        │
                                                        ▼
                                              lib/appwrite + crud.ts ──► Appwrite
lib/auth (sessions, OTP, Telegram)  lib/access (inside domain)  lib/i18n  lib/seo
lib/observability  lib/client (browser helpers)
```

Rules:

- Route handlers orchestrate: origin check, guard, Zod validation, rate limit,
  shared envelope. They contain no business rules.
- Business rules live in `lib/domain`. `lib/domain/*` and `lib/appwrite/*` are
  `server-only`.
- Components never call Appwrite directly and never compute a price or
  duration used for a write.
- Client components import only browser-safe helpers (`lib/client`,
  `lib/store`, `lib/api`, side-effect-free domain helpers).

Every API response uses the shared envelope from `lib/http.ts`:
`{ ok: true, ...data }` or `{ ok: false, error: { message, code } }`.

## 5. Data model

### 5.1 Collections

The code's table registry (`lib/appwrite/db.ts`) names 16 collections:

| Collection | Meaning |
| --- | --- |
| `users` | Account identity and profile (name, phone, role, preferences, Telegram id). |
| `barbers` | Workspace / public professional profile. `$id` = workspace id, `user` = owning account. |
| `services` | A barber's service menu (name, price, duration, buffer, category, image, active). |
| `hours` | Weekly opening windows. |
| `breaks` | Recurring breaks inside working hours. |
| `days` | Date overrides (open/closed/custom window). |
| `bookings` | Visits: customer, barber, date, start/end, status, price, item snapshot, notes. |
| `events` | Append-only status/audit log and concurrency claim. |
| `reviews` | One review per completed booking, state `pending|published|hidden`. |
| `portfolio` | Portfolio images (url, note, group, featured, public, order). |
| `reminders` | One canonical reminder row per booking, `due_at` authoritative. |
| `notifications` | In-app inbox rows (title, body, kind, link, read state). |
| `support` | Support tickets and replies. |
| `settings` | Platform settings (notice, auto-verify, featured listings). |
| `ratelimit` | Fixed-window counters and booking/reminder coordination leases. |
| `signals` | Opaque Realtime change signals (HMAC id, no personal data). |

Two more collections are queried directly without being in the registry:
`places` (region/city/district directory) and `categories` (service
categories). The bundled place dataset `lib/domain/uz-places.json` is the
fallback when `places` is empty or absent.

Legacy collections may still exist in the deployed database: `contacts`
(customer records, no longer read/written), `working_hours`, `day_overrides`,
`booking_items` (pre-v2 schedule/items), `migrations`, and historical
`applications`/`audit` documents. The code ignores them; it does not delete
them.

### 5.2 Relationships

- `users 1 ── 0..N barbers` (ownership through `barbers.user`; a user may own
  several workspaces).
- `barbers 1 ── N services / portfolio / hours / breaks / days / bookings /
  reviews`.
- `users 1 ── N bookings` (customer side, through `customer_id`/`user`).
- `bookings 1 ── 1 reminders`, `bookings 1 ── 0..1 reviews`,
  `bookings 1 ── N events`.
- `notifications`, `support`, `events`, `signals` reference users/bookings by id.

There are no foreign keys or transactions in Appwrite; referential integrity
and races are handled in application code.

### 5.3 Dual schema (v1/v2)

The database was migrated incrementally, so many collections carry both old and
new attribute names. Examples: `bookings` (`start`/`start_minute`,
`end`/`end_minute`, `price`/`total_price`, `user`/`customer_id`,
`barber`/`barber_id`, `private`/`private_note`), `services`
(`time`/`duration_min`, `barber`/`barber_id`), schedule rows
(`owner`/`barber_id`, `day`/`weekday`, `start`/`start_minute`), reviews,
notifications, reminders, portfolio.

The rule: **v2 names are authoritative; v1 names are read as fallback and
written as mirrors.** `lib/domain/booking-record.ts` owns the precedence for
bookings and exposes the only time-write helper (`bookingTimeData`). Queries
that must work across both generations use `Query.or` (for example
`bookingOwnerQuery`, `bookingCustomerQuery`). Schedule, catalogue, portfolio,
reviews, notifications and reminders each have their own converter with the
same rule.

The deployed production schema is not stored in the repository. Where the
schema and the code disagree, the schema is fact and the code is the defect.
Remaining discrepancies are listed in `docs/OPERATIONS.md`.

## 6. Identity, workspaces and access

### 6.1 Identity

`users` is the only identity record. Appwrite user ids are derived from
Telegram: `tg_<chat id>` is canonical; `otp_<nonce>` is a transient user during
web sign-in. Profile fields live on the same row (name, phone, role,
preferences). There is no separate customer/CRM collection: a booking stores
the account id plus a name/phone snapshot; anonymous walk-ins are grouped by
phone.

### 6.2 Workspaces

A `barbers` document is a workspace, not a person:

- `$id` is the workspace id and never changes.
- `user` is the ownership link: missing means the legacy implicit owner
  `$id`; `""` means unlinked; otherwise it is the owning account id.
- A user may own several workspaces. `barbersForUser()` resolves all;
  `barberForUser()` returns a deterministic primary.
- Bookings, reviews and portfolio reference the workspace id and never move
  on relink. Unlinking is refused while the workspace holds future bookings.
- Suspension suspends the account and all its workspaces.

The active workspace is a saved preference (cookie `icone_workspace`) validated
by `getActor()` against the actor's workspaces. It is **never authorization**.
Private URLs are stable (`/workspace/...`), not slug-addressed. The
`icone_context` cookie only remembers the last view (customer/barber/admin).

### 6.3 Roles and capabilities

`users.role` is `client | barber | admin`. `lib/domain/access.ts` turns a
session into an `Actor` with a capability set: calendar read/write, appointment
create/manage, service read/write, customer read/write, analytics read, settings
profile, portfolio write, schedule write, export. Barbers get capabilities in
their own workspace scope; admins bypass. Suspended profiles resolve to no
actor. Guards: `requireUser`, `requireCap`, `requireWorkspace` (in
`app/api/barber/_auth.ts`), `requireAdmin`.

## 7. Authentication

Passwordless, Telegram-first.

### 7.1 Web phone OTP

1. `/sign-in` → `POST /api/auth/phone/start` creates an `otp_<nonce>` user, a
   signed `icone_otp` cookie (nonce + expiry only, never the code) and returns a
   bot deep link `t.me/<bot>?start=phone_<nonce>`.
2. The user opens the bot and shares their phone; the bot sends a 4-digit code.
3. `POST /api/auth/phone/verify` checks the code timing-safely (5 tries,
   5-minute TTL, serialized by a lease), promotes the user to `tg_<chat id>`,
   creates an Appwrite token/session and sets the `icone_session` cookie.
4. `?next=` is sanitized by `safeNextPath` (local paths only, no open redirect).

### 7.2 Telegram Mini App

`TelegramAutoSignIn` sends `initData` to `POST /api/auth/telegram/mini`, which
verifies the HMAC signature with the bot token (timing-safe, 24 h max age,
5 min future skew), signs in the `tg_<id>` user and sets the session.

### 7.3 Bot webhook

`POST /api/telegram/webhook` requires the
`x-telegram-bot-api-secret-token` header to equal `TELEGRAM_WEBHOOK_SECRET`.
It handles `/start`, `/start phone_<nonce>`, and contact sharing (one-tap
phone button, rejecting foreign `user_id`). It always answers Telegram with
`{ ok: true }` after handling.

### 7.4 Sessions

`icone_session` holds the Appwrite session secret: HttpOnly, SameSite=Lax,
Secure in production. Sign-out revokes the session and clears the session,
context and workspace cookies. `proxy.ts` only performs a pre-render cookie
presence check for redirects; every server gate re-validates the session.

## 8. Booking engine

### 8.1 Availability

Constants in `lib/domain/availability.ts`:

- `LEAD_MINUTES = 30` (minimum notice)
- `HORIZON_DAYS = 60` (how far ahead bookings open)
- `DEFAULT_STEP = 15` (slot grid)
- default schedule when none is configured: Mon–Sat 10:00–20:00

For a date:

1. A date override (`days`) wins over weekly `hours`; otherwise the weekly
   windows apply (default schedule if empty).
2. Subtract breaks.
3. Clip today to now + 30 minutes in shop time.
4. Mark busy intervals from bookings whose status holds a slot (`pending`,
   `confirmed`, including legacy stored spellings).
5. A start is available only if the whole visit fits:
   `sum(service time) + max(barber buffer, service buffers)`.

The same engine backs the UI, `/api/availability`, `/api/availability/next`
(`firstOpening` across barbers) and the server-side write path.

### 8.2 `book()`

`lib/domain/booking.ts`:

1. Validate the date horizon and the request shape.
2. Re-resolve services with `resolveOffers` (they must all belong to the
   barber and be active); the barber must be bookable.
3. Check start range, slot grid, lead time, working window and breaks.
4. Compute duration and price server-side (`visitTime`, `visitPrice`); the
   request never supplies them.
5. Check the customer's own overlapping bookings.
6. Choose status: forced for walk-ins; otherwise `pending` unless the barber
   explicitly enabled auto-confirm (`barbers.confirm === false`). A missing
   setting means the barber confirms each request.
7. Acquire short leases (`withBookingLeases`) for chair/day and customer/day.
8. `guard.assert()` re-reads the leases immediately before the write.
9. Insert the row writing both field generations plus the item snapshot.
10. Re-read the day and decide the winner deterministically (`$createdAt`,
    then `$id`). A loser logs an `events` row and deletes itself.
11. Queue the reminder and notify customer and barber.

### 8.3 Leases

`lib/domain/booking-lock.ts` stores advisory leases in the existing
`ratelimit` collection (`{ count: owner, expires }`, hashed document id, 30 s
TTL). Acquisition is sorted to avoid deadlock; a deterministic-id create is
atomic (the loser gets 409); expired leases are removed before takeover;
release happens in `finally`. Leases serialize writers, but the
insert-then-verify check remains the final guard because a lease can expire.

### 8.4 Status machine

`lib/domain/types.ts` owns the transition table:

```
pending   → confirmed | cancelled | no_show
confirmed → completed | cancelled | no_show
terminal states never hold a slot
```

`appointment.transition()` re-reads the booking, validates the transition,
appends an `events` claim and verifies it won; a concurrent change returns 409.
Customers may only cancel before the cutoff (`barber.cutoff`, default 120
minutes). Every transition is audited in `events`.

### 8.5 Reschedule and reconcile

`reschedule()` runs under the same leases, validates the target day excluding
itself, refuses stale rows, calls `guard.assert()` before the critical write,
writes both time representations, appends an event, re-scans for overlap after
the write and reverts on conflict, then resyncs the reminder.
`reconcileBookings()` repeats the winner rule for interrupted races while
holding the same leases.

### 8.6 Item snapshots

`bookings.items` stores `{ service, name, price, time }[]` at booking time.
History always reads the snapshot (names and the agreed total), falling back to
the live catalogue only for legacy rows. A catalogue change never re-prices an
old visit.

## 9. Shop time and schedule

`lib/domain/time.ts` is the only time source:

- Dates are `YYYY-MM-DD`; times are integer minutes from midnight in
  Asia/Tashkent; ends may be 1440.
- Intervals are half-open `[start, end)`.
- `shopClock()`, `today()`, `shopInstant(date, minutes)` (fixed UTC+5, no DST),
  `addDays()`, `weekday()`, `label()`, `parseTime()`, `isDate()` (round-trip
  validation), `isPast()`, `hasStarted()`, `canCustomerCancelAt()`,
  `formatDate()`, `formatPrice()`.
- Never use the server's local timezone or `Date` string parsing for business
  decisions.

`lib/domain/schedule.ts` is the only schedule interpreter:

- Weekdays are `0 = Sunday … 6 = Saturday`.
- Windows are shop-local minutes, half-open, `end > start`; overnight windows
  are not representable.
- `normalizeWeeklyHours()` clamps, drops impossible windows and merges
  overlapping/adjacent ones.
- `setHours()` replaces by diff (never wipe-then-recreate).
- Breaks must fit one working window and not overlap another.
- Date overrides never touch existing bookings: closing a day stops new
  availability, existing visits remain manageable.
- Admin and professional screens use the same helpers.
- Reads prefer v2 field names with legacy fallback.

## 10. Reminders

`lib/domain/reminders.ts` + `reminder-run.ts`:

- One canonical reminder row per booking (`kind = "reminder"`), with legacy
  duplicates reconciled.
- `due_at = shopInstant(booking.date, booking.start - 120)` is authoritative;
  the display date/time are mirrors.
- A moved booking resets `due_at`; a stale reminder is never sent.
- Delivery happens only if `due_at` still matches the booking and it has not
  started; each delivery holds a per-reminder lease.
- Delivery is **at-most-once**: the row is closed after any attempt because
  Telegram has no idempotency key.
- Only Telegram-backed (`tg_`) accounts get Telegram reminders; the in-app
  queue is still maintained.
- Triggered by GitHub Actions every 15 minutes plus a daily 06:00 UTC run with
  `?reconcile=1`, authorized by `x-cron-secret`/Bearer compared timing-safely.

## 11. Notifications and realtime

`lib/domain/notify.ts` owns all copy (uz/ru/en) and delivery:

- Every event writes a `notifications` inbox row (title, body, kind, link) and
  sends a Telegram message when the recipient is a `tg_` account and the
  category (`booking`, `reminder`, `updates`) is enabled.
- Events include booking created, walk-in, status changes, reschedule,
  reminders, reviews, support requests/replies, workspace created/verified,
  suspension/restoration and welcomes.
- Nothing sensitive (tokens, OTPs, phones) is logged or sent.

Realtime: the server writes an opaque `signals` document whose id is an HMAC of
the account id (`SIGNAL_SECRET`), containing no personal data.
`GET /api/realtime/token` returns the caller's token plus database/collection
ids. `RealtimeSync` subscribes with the Appwrite browser SDK and invalidates
the matching query roots (notifications, bookings, agenda, reviews, barbers,
admin, platform, walk-in). When realtime is unavailable, queries fall back to
10–30 s polling (`usePolling`). `npm run realtime:setup` creates the collection.

## 12. Discovery and search

`lib/domain/discovery.ts` powers `/api/search` and the home feeds:

- Candidate set: bookable barbers and their active services, loaded in chunks.
- Text matching folds case, apostrophes and Cyrillic to Latin, so Uzbek and
  Russian spellings match.
- Filters: text, place (region/city/district ids or names), service, open now,
  verified, price range, rating, date, bounding box or radius, pagination.
- Sorts: `recommended`, `nearest`, `rating`, `price`, `soonest`, `reviews`.
- Availability is checked only for a bounded shortlist (6 at a time, max 36)
  with 15 s in-process caches keyed by barber and shop date.
- Stored `barbers.rating` is a cache; search and profile pages use the live
  average of published reviews.

Places come from the `places` collection merged with the bundled
`lib/domain/uz-places.json` (SOATO-based regions, cities, districts with
ru/en names and coordinates). `/api/geocode` reverse-geocodes via Nominatim
(5 s timeout, 60 s cache, in-flight dedupe) and falls back to the nearest seeded
place.

## 13. Response boundaries

`lib/domain/dto.ts` is the only serializer for public and customer responses:

- `publicBarber()` — contact fields follow the barber's `showPhone` /
  `showTelegram` switches.
- `publicReview()` — no account id or booking id.
- `publicBarberProfile()` — the public profile bundle.
- `customerBooking()` — no private notes, CRM ids or creator.
- `staffBooking()` — adds staff-only fields (account, source, private note).
- `supportReceipt()`.

New domain fields stay private until deliberately published.

## 14. Internationalization

- Flat key/value dictionaries in `lib/i18n/locales/{uz,ru,en}.ts`.
- Uzbek is the default and the only bundled dictionary; Russian and English
  are dynamic imports loaded on selection.
- Locale lives in Zustand + localStorage + an `icone_locale` cookie and is
  applied after hydration, so SSR and metadata are always Uzbek.
- `useT()` / `<T k="...">` on the client; `dictionaries` is the full server map.
- Every user-visible string is a key present in all three locales; the parity
  test (`tests/i18n.test.ts`) enforces it, and a usage test checks keys that are
  referenced.
- There is no locale URL segment and no hreflang.

## 15. SEO

- Canonical URL per public record: `/b/<slug>` for barbers (slug permanent),
  with sub-pages `/portfolio` and `/services/<serviceId>`. `/barbers/<id>` and
  `/b/<id>` are permanent redirects.
- Metadata builders live in `lib/metadata.ts`; `lib/seo/site.ts` is the single
  URL source for canonical/OG/JSON-LD/sitemap.
- Static registries: services (`lib/seo/services.ts`), cities
  (`lib/seo/cities.ts`), blog (`lib/seo/blog.ts`), brand (`lib/seo/brand.ts`),
  JSON-LD builders (`lib/seo/schema.ts`).
- City pages are indexable only with real barber coverage; blog categories only
  with 2+ published posts.
- `/book` is indexable only as the clean URL; query variants are
  `noindex, follow` and canonicalize to `/book`.
- Private routes are noindex and disallowed in `robots.ts`.
- `sitemap.ts` lists only canonical indexable URLs; `llms.txt` and `rss.xml`
  are generated routes; OG/Twitter images are generated.
- Structured data only where true: Organization, WebSite + SearchAction,
  Brand, BreadcrumbList, BarberShop/ProfilePage with real aggregate ratings,
  Article/BlogPosting, Service, FAQPage, ItemList.
- No hreflang because one URL serves three languages.

## 16. Security

- Secrets are server-only (`lib/env.ts`, Zod-validated lazily); only
  `NEXT_PUBLIC_*` values reach the browser (`lib/public-config.ts`).
- The Appwrite admin client (API key) is used only in `lib/domain`, `lib/auth`
  and route handlers.
- Every mutating route checks `isSameOrigin()` (CSRF), a guard, Zod input
  limits and a rate limit where defined.
- Rate limiting is a fixed window in Appwrite keyed by SHA-256 of the key (no
  raw key or PII stored). It fails open on infrastructure errors and closed on
  application errors; it is not atomic.
- Uploads: MIME allow-list, magic-byte check, 5 MB cap, server-generated
  names.
- Headers (`next.config.ts`): CSP, HSTS, X-Frame-Options SAMEORIGIN,
  X-Content-Type-Options, Referrer-Policy, Permissions-Policy,
  Cross-Origin-Opener-Policy.
- Logs are redacted (`lib/observability/redact.ts`): tokens, secrets, cookies,
  OTPs, phones and emails never reach logs.
- Guest manage links are HMAC-signed (`GUEST_SECRET`), timing-safe.

## 17. Observability

- Server: structured JSON errors through `instrumentation.onRequestError` and
  `logWarn` from `lib/observability/log.ts`, always redacted.
- Client: `reportClientEvent` posts errors, unhandled rejections and only poor
  Web Vitals to `/api/client-errors` (rate limited), plus Vercel Analytics.
- No external tracker, metrics service or tracing.

## 18. Design system

Tokens live in `app/globals.css` (Tailwind v4 `@theme` and shadcn variables):

- Neutral theme-aware surfaces; a single blue primary for primary actions,
  selected states and focus; semantic success/warning/info/destructive for
  state only.
- Hierarchy comes from hairline borders, spacing and typography, not shadows.
- Soft elevation and glass utilities (`glass`, `glass-panel`, `glass-dock`,
  `glass-chip`) are reserved for floating chrome (header, dock, sticky bar,
  sheets, menus, overlays).
- Typography utilities: `page-title`, `editorial-title`, `section-title`,
  `eyebrow`, `meta`, `numeric`.
- Shared primitives in `components/ui` (button, card, input, dialog, sheet,
  select, dropdown, badge, status badge, table, calendar, date picker, popover,
  checkbox, label, separator, skeleton, sonner, textarea, stat card, app-state).
  Feature folders never fork a second button/card/empty state.
- One navigation per context (`lib/navigation-context.ts`): desktop header and
  one mobile bar + More sheet; no second tab row inside workspace/admin/customer
  pages.
