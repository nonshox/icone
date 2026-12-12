# Architecture

Status: current implementation, audited from the source tree. Unknowns are
marked explicitly. This document describes the system as it is, not as it was
intended to be. The prioritized plan built on this audit is
[`roadmap/stabilization.md`](./roadmap/stabilization.md). Database work is
tracked in the [schema inventory](./audits/appwrite-schema-inventory.md),
[target schema](./architecture/database-target-schema.md) and
[migration plan](./architecture/database-migration-plan.md).

## 1. What icone is

icone is a barber-booking marketplace for Uzbekistan. It is one Next.js 16
App Router application that serves five surfaces from the same codebase:

1. the public marketplace and SEO pages,
2. the customer booking and visit surfaces,
3. the professional workspace (solo barber),
4. the platform admin console, and
5. the Telegram Mini App plus the Telegram bot webhook (identity and
   notifications).

Appwrite Cloud is the only backend service: database, auth users, sessions and
file storage. Telegram provides identity. There is no payment processing and no
platform commission; the customer pays the barber directly.

## 2. System context

```
Browser / Telegram Mini App
        |
        |  HTTPS (same origin), HttpOnly session cookie, JSON API
        v
Next.js 16 on Vercel  ────────────────►  Telegram Bot API
  app/ pages + /api route handlers        - bot webhook (sign-in, OTP)
  server components                      - sendMessage (notifications)
  lib/domain business logic
        |
        |  Appwrite SDK (admin API key server-side, session secret for auth)
        v
Appwrite Cloud (fra region)
  database "database": users, barbers, services, hours, breaks, days,
  bookings, events, reviews, portfolio, reminders, notifications,
  settings, support, ratelimit, places, categories
  auth users/sessions
  storage bucket "bucket" (images)

GitHub Actions ── every 15 min ──► POST /api/cron/reminders
                └─ daily 06:00 UTC ─► POST /api/cron/reminders?reconcile=1
Vercel / GitHub Actions ── deploy ──► icone.uz
Nominatim (OpenStreetMap) ◄── reverse geocoding, best effort
OSM tile server ◄── map tiles
```

No external queue, cache, search index or payment provider exists. All
persistence is Appwrite.

## 3. Runtime and routing

- `app/layout.tsx` is the root shell: fonts, metadata, JSON-LD (Organization +
  WebSite), `Providers`, Vercel Analytics.
- `app/(site)/layout.tsx` mounts the shared header, breadcrumbs and mobile nav
  for every product page. The root layout also mounts breadcrumbs for the bare
  auth (`/sign-in`) and role redirect (`/start`) routes. The canonical public
  profile `/b/[slug]` is inside the group so it gets the shared shell.
- `proxy.ts` (Next 16's middleware file name) is a **pre-render redirect guard
  only**: if the `icone_session` cookie is absent for a protected path it
  redirects to `/sign-in?next=…`. It is not authentication; pages call
  `requireUser`/`getActor`, which validate the session against Appwrite.
- `next.config.ts` enables Cache Components and partial prefetching, defines
  redirects (`/home`, `/index.html`, `/sign-up`), security headers and the CSP.
- Two pages set `instant = false` to opt into blocking on URL params
  (`/book`, `/services/[slug]`).
- Deployment target is Vercel (`icone.uz`); the repo also carries optional
  GitHub Actions deploy and verification workflows.

## 4. Layers

| Layer | Location | Responsibility |
| --- | --- | --- |
| Pages / layouts | `app/**/page.tsx`, `layout.tsx` | Route composition, server-side gates, metadata, Suspense boundaries |
| Route handlers | `app/api/**/route.ts` | HTTP boundary: origin check, auth guard, Zod validation, rate limit, envelope, call domain |
| UI components | `components/**` | Rendering and interaction only |
| Client API hooks | `lib/api/**` | TanStack Query keys, fetchers, mutations, cache invalidation |
| Client stores | `lib/store/**` | Booking draft (Zustand), locale (Zustand) |
| Domain | `lib/domain/**` | Business rules and all data access (server-only) |
| Booking record | `lib/domain/booking-record.ts` | v1/v2 field precedence, authoritative time representation, item snapshots, dual-schema query helpers |
| Booking write lease | `lib/domain/booking-lock.ts` | Short-lived cross-instance lease that serializes booking mutations |
| Response DTOs | `lib/domain/dto.ts` | Explicit audience allow-lists: public barber/review, customer booking, staff booking, support receipt |
| Persistence | `lib/appwrite/**`, `lib/domain/crud.ts` | Appwrite clients, table ids, row converters, CRUD |
| Identity | `lib/auth/**` | OTP, Telegram verification, session cookie, actor profile |
| Access control | `lib/domain/access.ts`, `lib/api/guard.ts` | Roles, capabilities, admin/workspace guards |
| Integrations | `lib/telegram/**`, `app/api/telegram/webhook` | Bot messages, webhook updates |
| i18n | `lib/i18n/**` | uz/ru/en dictionaries, `<T>` and `useT()` |
| Observability | `lib/observability/**`, `instrumentation.ts` | Structured JSON logs, redaction, client error beacon |
| SEO | `lib/metadata.ts`, `lib/seo/**`, `app/sitemap.ts`, `app/robots.ts`, `app/llms.txt` | Metadata, JSON-LD, static content pages |

The intended dependency direction is: page/component → client hook → API route
→ domain → Appwrite. Client components never import `lib/appwrite` or
`lib/domain` writes. (They do import pure domain helpers such as
`formatPrice`, `shopClock`, `isDate` and status constants, which are
side-effect-free.)

## 5. Frontend surfaces

### Public / customer

| Route | File | Notes |
| --- | --- | --- |
| `/` | `app/(site)/page.tsx` | Discovery hero, search, 3 featured results |
| `/book` | `app/(site)/book/page.tsx` | The main directory: filters, map, results, booking sheet |
| `/b/[slug]` | `app/(site)/b/[slug]/page.tsx` | Canonical public profile. Legacy ids permanently redirect here. |
| `/b/[slug]/portfolio` | `.../b/[slug]/portfolio/page.tsx` | Public gallery |
| `/b/[slug]/services/[serviceId]` | `.../b/[slug]/services/[serviceId]/page.tsx` | Service detail (service ids still appear here) |
| `/barbers` | `app/(site)/barbers/page.tsx` | Public directory, server-rendered from `listBarbers()` |
| `/barbers/[id]` (+ portfolio/services) | `.../barbers/[id]/**` | Permanent redirect shims to the `/b/[slug]` pages |
| `/bookings`, `/bookings/[id]` | `.../bookings/**` | Customer visits and one visit |
| `/account` | `.../account/page.tsx` | Profile sheet, notification prefs, sign out |
| `/notifications` | `.../notifications/page.tsx` | Inbox |
| `/sign-in` | `app/sign-in/page.tsx` | Telegram OTP sign-in |
| `/start` | `app/start/page.tsx` | Role-based redirect after auth |
| Marketing/SEO | `/about`, `/services`, `/services/[slug]`, `/cities`, `/cities/[slug]`, `/blogs`, `/blogs/[slug]`, `/features/**`, `/for-barbers/**`, `/brand`, `/help`, `/support`, `/legal/**` | Mostly static content from dictionaries and `lib/seo` |

### Professional

| Route | File | Notes |
| --- | --- | --- |
| `/workspace` | `app/(site)/workspace/page.tsx` | Workspace overview |
| `/workspace/analytics` | `.../analytics/page.tsx` | Real workspace aggregates (visits, revenue, ticket, retention, service/hour load) |
| `/workspace/appointments` | `.../appointments/page.tsx` | Appointments |
| `/workspace/schedule` | `.../schedule/page.tsx` | Weekly hours, breaks, exceptions |
| `/workspace/services` | `.../services/page.tsx` | Service menu |
| `/workspace/customers` | `.../customers/page.tsx` | CRM customers |
| `/workspace/portfolio` | `.../portfolio/page.tsx` | Gallery management |
| `/workspace/settings` | `.../settings/page.tsx` | Public profile editing, location, booking rules and notification preferences |
| `/workspace/<legacy-slug>/...` | proxy redirect | Rewritten to `/workspace/<tab>?legacy=<slug>`, then validated and normalized |
| `/portfolio`, `/settings` | redirect shims | Legacy destinations mapped to workspace pages |

There is no `/workspace/profile`; the old profile tab maps to `/workspace/settings`.
The obsolete `/barber-account*` pages have been removed; use the independent
`/workspace/...` routes instead.
Every workspace page is independent and no page renders a second workspace tab row (ADR 0021).

The active workspace is a saved, server-validated preference
(`icone_workspace`), not a path segment. `icone_context` remembers
customer/barber/admin. Both are navigation preferences, never authorization
(`lib/workspace.ts`, `lib/workspace-context.ts`, ADR 0020).

### Admin

Admin routes: `/admin` (dashboard), `/admin/users`, `/admin/barbers`,
`/admin/schedule`, `/admin/appointments`, `/admin/support`, `/admin/settings`.
`/admin/moderation` redirects to support.

All admin pages use `AdminFrame` → `AdminGate` (server role check inside
Suspense) and `AdminNav`.

### Navigation and account chrome

- `lib/navigation-context.ts` is the single context model: customer always, workspace when the account owns a non-suspended workspace, admin only when `/api/me` returns the server-derived capability.
- There is one navigation UI per context: the desktop navbar, and on mobile the bottom bar plus a More sheet. Context pages render no second navigation row (ADR 0021).
- The profile switcher is one horizontal row and changes context in place through `/api/context/select`; it does not navigate. Workspace choice uses `/api/workspace/select`.
- The navbar and mobile tabs show the saved context on public pages; private route prefixes update it (`effectiveContext`).
- `SiteNav` (desktop) and `MobileNav` render the same model; neither re-derives roles. Admin mobile navigation includes the canonical `/admin/barbers`.
- `ProfileMenu` owns context switching (only with more than one authorized context), the active role's links (customer: Account; barber: workspace Settings then Customers; admin: Support and Settings), a one-row `UZ | RU | EN` language control, the theme control and the single logout.
- Workspace primary navigation stays focused on Overview, Services and Portfolio. The agenda has History and Schedule quick links; Customers is reached from the profile dropdown below Settings.
- `NotificationMenu` is a popover over the existing `/api/notifications` APIs; the bell never navigates. The full history is linked inside the panel.
- The general menu keeps only marketing/company/blog/legal links.
- `SiteBreadcrumbs` provides the route trail with a history-based back control
  and a separate home-icon link; the home destination remains a real link.
- The active workspace preference is the validated `icone_workspace` cookie from ADR 0020, never a client role; `icone_context` only remembers the last view.

### Public URL model

- `/b/<slug>` is the one canonical professional profile. The slug is generated
  from the barber's name (`slugify` + `uniqueSlug`), never from ids, phone
  numbers or Telegram data. Legacy rows without a slug get one lazily on first
  resolution (`ensureBarberSlug`).
- `/b/<slug>/portfolio` and `/b/<slug>/services/<serviceId>` are the public
  sub-pages. Service detail URLs still carry the service document id because
  services have no public slug yet (see ADR 0012 for the proposed migration).
- `/barbers/<id>` and its sub-pages are 308 redirect shims. `/b/<id>` also
  redirects to the slug. Canonical metadata, Open Graph URLs, JSON-LD, share
  links, QR codes and the sitemap use the slug route only.
- Duplicate slugs resolve deterministically to the oldest non-suspended row
  and log an error; a suspended profile is a 404.
- Slugs are effectively immutable: no product UI changes one. A future rename
  needs a slug-alias table before the change, or old share links break.

## 6. API surface

About 70 route handlers. Grouped:

**Public**

- `GET /api/health` — config + Appwrite auth/database probe.
- `GET /api/search` — discovery query.
- `GET /api/availability` — slots + resolved price/duration for a visit.
- `GET /api/services`, `GET /api/services/[id]`.
- `GET /api/barbers`, `GET /api/barbers/[id]`, `GET /api/barbers/me`.
- `GET /api/places`, `GET /api/geocode`.
- `GET /api/reviews?barber=` (the `POST` is authenticated).
- `GET /llms.txt`, `robots.txt`, `sitemap.xml`, manifest and OG images.

**Member**

- `GET/PATCH /api/me`, `GET/PATCH /api/settings`.
- `GET/PATCH /api/notifications`.
- `GET /api/bookings`, `POST /api/bookings`.
- `GET/POST/PATCH /api/bookings/[id]` (read, reschedule, status change).
- `POST /api/reviews`, `POST /api/support`, `POST /api/uploads`.
- Auth: `/api/auth/phone/start|verify`, `/api/auth/telegram/mini|phone`,
  `/api/auth/cleanup` (GET), `/api/auth/logout` (POST).
- `POST /api/client-errors`.

**Professional** (`app/api/barber/**`, guarded by `requireWorkspace`)

- `/api/barber/services` (menu CRUD), `/api/barber/settings`,
  `/api/barber/portfolio`, `/api/barber/customers`,
  `/api/barber/notifications`, `/api/barber/schedule/hours|days|breaks`,
  `/api/barber/agenda` (the workspace day read model).

**Admin** (`/api/admin/**`, guarded by `requireAdmin`)

`dashboard`, `users`, `barbers`, `appointments`, `appointments/[id]`,
`settings`, `support`, `reviews`, `services`, `portfolio`, `professionals`,
`announcements`, `days`, `hours`, `breaks`.

**Integration**

- `POST /api/telegram/webhook` (secret header).
- `GET/POST /api/cron/reminders` (cron/bearer secret).

Every handler returns `{ ok: true, … }` or
`{ ok: false, error: { message, code } }` via `lib/http.ts`.

## 7. Data model

Appwrite database `database`; collection ids in `lib/appwrite/db.ts`:

| Collection | Meaning | Key relationships |
| --- | --- | --- |
| `users` | Account identity and product profile: role, locale, prefs, state, phone | `$id` = Appwrite auth user id |
| `barbers` | Professional profile **and workspace**: settings, public profile, owner link | `$id` = workspace id; `user` = owning account (missing = legacy owner `$id`, `""` = unlinked) |
| `services` | Barber-owned service menu | `barber_id` (also `barber`) → `barbers.$id` |
| `hours` | Weekly working windows | `owner` → `barbers.$id` |
| `breaks` | Recurring breaks | `owner` |
| `days` | Per-date overrides (open/closed/hours) | `owner` + `date` |
| `bookings` | Appointments, item snapshots, denormalized totals | `barber_id`, `customer_id`/`user` |
| `events` | Append-only booking status/reschedule trail | `booking` / `booking_id` |
| `reviews` | One review per completed booking | `booking_id`, `barber_id`, `customer_id` |
| `portfolio` | Gallery images | `barber_id` |
| `reminders` | Idempotent reminder queue | `booking_id`, `due_at`, `status` |
| `notifications` | In-app inbox | `user_id` (also `user`) |
| `support` | Support messages and replies | `sender_id`, `status` |
| `settings` | Singleton platform settings (`platform`) | `data` JSON |
| `ratelimit` | Fixed-window counters | hashed key as document id |
| `places` | Region/city/district directory (not in `TABLES`) | `parent`, `kind` |
| `categories` | Service category directory (not in `TABLES`) | |

Relationships (simplified):

```
users 1─N barbers (workspaces) 1─N services
                               1─N hours / breaks / days
                               1─N bookings ──N─1 users (customer_id)
                                        |         └─1─N events
                                        |         └─1─0..1 reviews
                               1─N portfolio
users 1─N notifications
bookings 1─N reminders
```

Legacy `contacts` and `applications` documents may still exist in Appwrite,
but the code no longer reads or writes them (ADR 0023).

### The dual schema (v1 vs v2)

The product was migrated from a multi-tenant barbershop model to a solo-barber
marketplace. Converters accept both naming schemes, and write paths often write
both:

- booking: `user`/`customer_id`, `barber`/`barber_id`,
  `start`/`start_minute`, `end`/`end_minute`, `price`/`total_price`,
  `createdby`/`created_by`, `private`/`private_note`.
- service: `barber`/`barber_id`, `note`/`description`, `time`/`duration_min`,
  `image`/`image_id`, `sort`/`sort_order`, `buffer`/`buffer_min`.
- barber: `skills` may be an array or a string; coordinates live in
  `location: [lng, lat]` and/or `lat`/`lng`.
- review and notification rows have the same pattern.

The deployed collection schema and indexes are **not in this repository**
(the schema docs were deleted), so which columns actually exist in production
is unknown. Code is written defensively but some raw queries assume the legacy
name, which is a confirmed source of broken admin screens.

`lib/domain/booking-record.ts` is the single owner of this precedence:
`start_minute`/`end_minute`, `total_price`, `customer_id`, `barber_id` and
`private_note` are authoritative; the v1 columns are read as a fallback and
written as mirrors through `bookingTimeData()`. The owner and customer filters
are built there too (`bookingOwnerQuery`, `bookingCustomerQuery`), so one query
matches both generations (ADR 0013).

Schedule rows (`hours`, `breaks`, `days`) are read through
`lib/domain/schedule.ts`. The live schema of those three collections has only
the v2 fields (`owner/day/start/end/open`); the legacy schedule lives in the
separate `working_hours`, `day_overrides` and `booking_items` collections
(see the schema inventory), not as fallback columns. Weekdays are
`0 = Sunday … 6 = Saturday` and times are shop-local minutes (ADR 0017).

## 8. Booking engine

Business rules: `lib/domain/availability.ts`, `lib/domain/booking.ts`,
`lib/domain/appointment.ts`, `lib/domain/pricing.ts`,
`lib/domain/catalog.ts`, `lib/domain/schedule.ts`.

### Availability

Constants: `LEAD_MINUTES = 30`, `HORIZON_DAYS = 60`, `DEFAULT_STEP = 15`.

For one barber and date (all schedule collections are read through
`lib/domain/schedule.ts`, ADR 0017):

1. A date override (`days`) wins; otherwise weekly `hours` for the weekday.
   If the barber has configured no hours at all, the default is Mon–Sat
   10:00–20:00.
2. Recurring `breaks` for that weekday are subtracted.
3. If the date is today, the window is clipped to `now + 30 min`.
4. Busy time is every booking on that barber/day with status `pending` or
   `confirmed` (paged reads).
5. Slots start on the barber's grid (`step`, 5–60, default 15) and only appear
   when the whole visit (`sum(service time) + max(barber buffer, service
   buffers)`) fits inside a window without overlapping busy time.

`getSlots`, `isFree`, `nextFree`, `firstAvailable`, `openDays` and
`hasFreeSlot` are built on this. Price is `sum(service price)`.

The barber workspace reads `GET /api/barber/agenda?date=…`: a day projection
(`lib/domain/agenda.ts`) that combines bookings with their allowed domain
transitions, service end, buffer, overrun and conflict flags, plus working
windows, breaks, free slots, a seven-day strip and the day summary. The timeline
renders that projection; it does not re-derive booking rules.

### Creating a booking (`book()`)

The whole sequence runs while holding short leases for the chair/day and the
customer/contact day (ADR 0014).

1. Validate date horizon, service list, barber bookable, services resolvable
   and active, start range, lead time.
2. Compute duration and end; check `isFree` (hours + breaks + bookings).
3. Check the customer's other bookings for overlap. An identical replay
   (same barber/start/end) returns the existing booking idempotently.
4. Status = forced (walk-in) or `pending` when the barber confirms manually,
   else `confirmed`.
5. Insert one row with both field generations (`bookingTimeData()`) and an item
   snapshot JSON (`{service,name,price,time}[]`).
6. Re-read the day's holding bookings. If our row overlaps an older one, the
   earliest `$createdAt` (then `$id`) wins. The loser logs an event and deletes
   its own row. The same post-insert check is repeated for the customer's
   overlapping visits at another barber.
7. Reminder queueing; the route then sends the customer and chair notifications.

`reconcileBookings()` (run by the reminder cron) repeats the winner rule for
interrupted races.

### State changes

`appointment.transition()` is the one state machine:

```
pending   -> confirmed | cancelled | no_show
confirmed -> completed | cancelled | no_show
completed/cancelled/no_show -> (terminal)
```

The transition table itself lives in `lib/domain/types.ts`
(`canTransition`/`allowedTransitions`) so the server and the client action
buttons share one rule; `appointment.ts` re-exports it for server callers.

Because Appwrite has no transactions, it appends an `events` row first and uses
the log length as a claim: if another row appeared meanwhile, or the booking
status changed, the caller gets 409. If the log is unavailable it degrades to a
stale-status check. Customers may only cancel (within the cutoff); staff may
perform any allowed transition.

Customer cancellation/reschedule cutoff = `barber.cutoff` (default 120 min),
checked by `canCustomerCancelAt`.

### Rescheduling

`reschedule()` runs under the same coordination lease as creation
(`booking:<id>`, `chair:<barber>:<new date>`, customer/contact day). It re-reads
the booking, revalidates status/date/lead, re-resolves offers, recomputes
duration, checks busy rows excluding itself, verifies the exact start is an
offered slot, re-reads the booking again to detect concurrent changes, writes
both time representations, and appends a `rescheduled` event. After the write
it re-scans the day (and the customer's other visits) and reverts with a
conflict event if an overlap appeared anyway (a lease can expire; the check
does not trust the lease alone). A `guard.assert()` fences the write against a
lease that was taken over during validation. On success it re-syncs the queued
reminder to the new time (ADR 0014).

## 9. Authentication and authorization

Identity stack: `lib/auth/*` + `app/api/auth/*` + `app/api/telegram/webhook`.

- **Appwrite user ids are derived from Telegram:** `tg_<chat id>` is the
  canonical account; an `otp_<nonce>` row only holds a pending web code.
- **Web OTP flow:** `POST /api/auth/phone/start` creates the pending user and a
  signed OTP cookie, returns a `t.me/<bot>?start=phone_<nonce>` link. The bot
  asks for a phone contact, generates a 4-digit code and sends it to the chat.
  `POST /api/auth/phone/verify` compares the code (timing-safe, 5 tries,
  5-minute TTL), promotes the pending user to the canonical `tg_` account,
  creates an Appwrite token → session, and sets the HttpOnly cookie.
- **Mini App flow:** the client reads `Telegram.WebApp.initData`;
  `POST /api/auth/telegram/mini` verifies the HMAC (bot token key,
  `WebAppData`), checks freshness, finds/creates `tg_<id>`, syncs the product
  profile, and sets the session cookie. This is the “already signed in” path;
  there is no ticket or password fallback.
- **Session:** `icone_session` holds the Appwrite session secret (HttpOnly,
  SameSite=Lax, Secure in production). `getCurrentUser()` reads it with a
  session-scoped Appwrite client; `getActor()` loads the product profile and
  barber row.
- **Roles:** `client`, `barber`, `admin` on `users.role`. `can()` grants a
  barber every capability inside their own barber scope; admins bypass all
  checks. `requireUser`, `requireCap`, `requireAdmin` guard APIs;
  `requireWorkspace` in `app/api/barber/_auth.ts` gates professional routes.
  Suspended profiles resolve to no actor.
- **Workspaces:** `users` is the identity and each `barbers` document is a
  workspace owned through `barbers.user` (missing = legacy owner `$id`,
  explicit `""` = unlinked). `getActor()` loads all of them with
  `barbersForUser()`, keeps a deterministic primary `barber`, and exposes
  `workspaces`; `onBarber()` and capability checks use the full set. Admin
  link/unlink never moves the workspace document id, and unlink is refused
  while upcoming holding bookings exist (ADR 0018). The active workspace is
  route-selected: `proxy.ts` forwards `/workspace/<key>` as a request header and
  preference cookie, and `getActor()` validates it against the account's own
  workspaces (ADR 0019).
- `homeForRole()` sends barbers to `/workspace`, admins to `/admin`, everyone
  else to `/account`.

## 10. Telegram integration and reminders

- The bot webhook (`app/api/telegram/webhook/route.ts`) handles
  `/start phone_<nonce>`, shared contacts and plain `/start` (greeting and
  phone prompt). It is protected by `x-telegram-bot-api-secret-token` compared
  timing-safe.
- Outbound messages use `lib/telegram/webhook.ts` (bot replies) and
  `lib/telegram/notify.ts` (scheduled/notification sender). Both force IPv4 DNS
  ordering because Telegram sometimes resets IPv6 connections.
- Reminders are driven by a GitHub Actions workflow every 15 minutes, with a
  daily 06:00 UTC run that also reconciles booking races. It calls
  `POST /api/cron/reminders` with `x-cron-secret`. `runReminders()` plans
  today/tomorrow through the domain record, and delivers only rows with
  `due_at <= now` whose `due_at` still matches the booking's current time.
  A moved booking is re-queued; a cancelled or already-started one is closed;
  legacy rows without `due_at` are settled explicitly. `transition()` cancels
  pending reminders when a visit becomes terminal, and `reschedule()` re-syncs
  them at the write. `shopInstant()` is the single shop-time → instant
  conversion. Delivery is at-most-once and guarded by a per-reminder lease
  (ADR 0016).

## 11. Notifications and inbox

`lib/domain/notify.ts` owns the copy (uz/ru/en) and delivery:

1. Resolve the recipient profile and locale.
2. Respect the category preference (`booking`, `reminder`, `updates`) unless
   forced.
3. Always write a `notifications` row.
4. If the account is a Telegram account and the category is allowed, send a
   Telegram message with an optional web-app button.

Professional inbox: `/api/barber/notifications`; customer inbox:
`/api/notifications`.

Who is notified:

| Event | Customer | Chair owner | Admin |
| --- | --- | --- | --- |
| Online booking created | inbox + Telegram | inbox + Telegram | — |
| Walk-in / phone visit | inbox when it is a member and not an in-person walk-in | inbox + Telegram | — |
| Visit confirmed/cancelled by staff or admin | inbox + Telegram | inbox + Telegram | — |
| Visit rescheduled | inbox + Telegram | inbox + Telegram | — |
| Reminder due | inbox + Telegram | — | — |
| Review posted | — | inbox + Telegram | — |
| Support request | — | — | inbox + Telegram |
| Support reply | inbox + Telegram | — | — |
| Workspace created | — | pending screen | inbox + Telegram |
| Workspace verified | — | inbox + Telegram | — |
| Account suspended/restored | inbox + Telegram | — | — |

### Realtime

The browser never receives the Appwrite session secret (it is HttpOnly), so it
cannot subscribe to the private collections directly. Instead:

1. The server writes one public signal document per account into `signals`
   (document id = HMAC of the account id, payload = kind + timestamp, no PII).
2. `GET /api/realtime/token` returns the caller's own token.
3. `RealtimeSync` subscribes through the official `appwrite` browser SDK and
   invalidates the mounted queries when its token changes.
4. Every `notify()` writes a signal; booking/admin routes also signal when a
   status changes without a message.

Setup: `npm run realtime:setup` creates the collection (public read,
server-only writes), set `SIGNAL_SECRET` (32+ chars), and keep Realtime guest
access enabled in the Appwrite project. Without the secret or collection the
subscription is skipped and the existing polling (10–30 s per screen) remains
the fallback. The Appwrite browser SDK pulls `mqtt` for its push service;
`package.json` pins `@babel/runtime` 7 for that dependency because the hoisted
Babel 8 runtime no longer contains `regenerator`.

## 12. Discovery and search

`lib/domain/discovery.ts` implements `/api/search` and the home feeds.

- Candidate set: all bookable barbers (paged), then their active services
  (chunked `Query.equal` by barber id, grouped in memory).
- Matching: folded text (case, apostrophes, Cyrillic→Latin), service names,
  city/district/ids, verified, price range, rating, radius, map bounds, time
  window and specific date.
- Ranking: `recommended` score (rating, review count, verified, next slot,
  distance), or `nearest`, `rating`, `price`, `soonest`, `reviews`.
- Availability is checked only for a shortlist (6 at a time, max 36), with
  15-second in-process caches. Without live filters the first page is returned
  directly.
- The home page uses `search()` for featured/nearby/available/popular feeds.

Places: `lib/domain/directory.ts` merges the `places` collection with the
bundled `uz-places.json` fallback. Reverse geocoding calls Nominatim (5-second
timeout, 60-second in-memory cache) and maps the result onto those place names.

## 13. Customer identity

`users` is the only customer record. A booking stores the account id
(`user`/`customer_id`) when the customer has an account, plus the name and
phone snapshot taken at booking time. Anonymous walk-ins are grouped by phone
(or per booking when they have none). The professional customers screen derives
its list from the workspace's bookings and joins account profiles; there is no
separate CRM collection (ADR 0023). Private per-customer notes are gone; the
per-visit private note stays on the booking.

## 14. Professional onboarding

`/become-barber` (`BecomeBarberForm`) → `POST /api/barbers` → creates a
`barbers` row in `pending` state (document id = user id when free) and sets the
role to `barber`. An admin verifies/activates it in `/admin/barbers`. This is
the only onboarding path (ADR 0023).

## 15. Admin console

- Dashboard: counts (`overview()`), 30-day stats and histograms.
- Users: role changes, chair linking, suspend/restore (also suspends the
  barber row), last-admin protection.
- Barbers: edit profile fields, feature, activate/suspend, verify, state; plus
  portfolio moderation.
- Appointments: filter/status changes/investigation detail.
- Reviews: hide or restore, which refreshes the stored rating.
- Support: reply through the notification pipeline and close/reopen.
- Settings: featured listings and booking policies (not the platform switches).

## 16. Design system

- Tailwind CSS v4 with theme tokens in `app/globals.css`. Light mode is a clean
  near-white canvas (`#FCFCFB`) with white cards, near-black foreground text, one
  blue primary action color (`#2563EB`), hairline borders (`#EAEAE7`) and
  restrained semantic `success`/`warning`/`info` colors next to the red
  destructive. General text stays neutral; dark mode mirrors the scale.
- Content hierarchy still comes from borders, spacing and typography. Soft
  elevation (`soft-shadow`, `float-shadow`, `lip-shadow`) is reserved for chrome
  that floats over content: the sticky header, breadcrumb strip, mobile dock,
  profile booking bar, sheets, dialogs and menus.
- Glass utilities (`glass`, `glass-panel`, `glass-dock`, `glass-chip`) combine a
  translucent surface with backdrop blur and are used for that same floating
  chrome and the discovery search bar; photos and long lists keep opaque white
  cards.
- The phone dock is a floating, rounded glass bar with four tabs and a raised
  primary Book action. Content clearance is `5.75rem + safe-area`; the profile
  booking bar sits at `5rem + safe-area`, directly above it.
- Type: Geist Sans/Mono with Latin **and Cyrillic** subsets (Russian renders in
  the product font). Shared utilities: `page-title`, `editorial-title`,
  `section-title`, `eyebrow`, `meta`, `numeric`.
- Layout: `PageMain` is the single container (`max-w-7xl`, narrow `max-w-3xl`)
  and shares the header/footer padding; `PageHeader` owns the title,
  description and page actions; `WorkspacePage` and `AdminFrame` build on both.
- Primitives in `components/ui` are shadcn-style wrappers over Base UI
  (`@base-ui/react`), with lucide icons, sonner toasts and
  `class-variance-authority`.
- Shared product surfaces: `app-state.tsx` (skeleton loading, empty, error,
  form error), `StatusBadge` (semantic status mapping), `StatCard`, `PageHeader`.
- i18n rendering uses `<T k="…" />` (client) or `useT()`.

## 17. Internationalization

- Dictionaries: `lib/i18n/locales/{uz,ru,en}.ts` (~860 keys each).
- Uzbek is the default and the only dictionary bundled in the browser; ru/en
  are loaded on demand in `lib/i18n/translate.ts`.
- Locale lives in a Zustand store persisted to localStorage + a cookie; it is
  applied after hydration (`LocaleInitializer`), so server-rendered HTML and
  metadata are always Uzbek.
- There is no locale segment in URLs and no hreflang.
- Parity is enforced by `tests/i18n.test.ts` (key sets, non-empty values and
  `{placeholder}` parity) and `tests/i18n-usage.test.ts` (every literal
  `t("…")` / `<T k="…" />` key exists in the default dictionary).

## 18. Validation, error handling and security boundaries

- **Input:** Zod schemas in each route (body and query), size caps everywhere,
  `idSchema` max 36.
- **Origin/CSRF:** `isSameOrigin()` rejects browser requests whose `Origin`
  host differs from `Host`; requests without Origin are allowed and rely on
  SameSite=Lax.
- **Rate limiting:** a fixed-window counter stored in Appwrite
  (`ratelimit`), keyed by a SHA-256 hash of the caller key (IP or user id).
  Infrastructure failures fail open; app/configuration failures fail closed.
  It is read-modify-write with bounded retries, not atomic.
- **Authorization:** central guards; every API re-checks ownership, not just
  the role (e.g. booking owner or staff on that chair).
- **Secrets:** server-only env validated lazily by `lib/env.ts`; only
  `NEXT_PUBLIC_*` reaches the client. `.env` is real and gitignored;
  `.env.example` is the template.
- **Uploads:** MIME allow-list + magic-byte signature + 5 MB cap; generated
  file names; public read permission on stored files.
- **Responses:** audience-specific DTOs in `lib/domain/dto.ts`; public and
  customer routes never serialize raw domain rows. Booking access is decided by
  one `bookingAudience()` rule (owner, staff on the chair, admin).
- **Headers:** CSP, HSTS, X-Frame-Options SAMEORIGIN, referrer policy,
  permissions policy, nosniff (see `next.config.ts`).
- **Observability:** redaction of token/secret/password/cookie/phone/email-like
  keys before logging.

## 19. Observability

- Server: `instrumentation.onRequestError` emits one JSON line per request
  error; `lib/observability/log.ts` provides info/warn/error/timing with
  redaction.
- Client: `reportClientEvent` sends errors, unhandled rejections, poor Web
  Vitals and API failures to `/api/client-errors` (beacon or keepalive fetch),
  which logs them server-side. Vercel Analytics is mounted in the root layout.
- No external error tracker, metrics store or tracing exists.

## 20. Tests, build and deployment

- `npm run check` = typecheck + lint + unit tests.
- Vitest (50+ files): availability set math, booking-link URL, HTTP helpers,
  i18n parity and key usage, navigation, pricing, redaction, time, status
  helpers, booking records/leases/lifecycle, reminders, agenda, DTO boundaries,
  workspace ownership, schedule, reviews, notifications and the Appwrite
  integration harness (skipped without a dedicated test project).
- Playwright smoke: home, `/book`, `/sign-in` load.
- CI (`.github/workflows/ci.yml`): format check, lint, typecheck, unit tests,
  dictionary parity, production build, Playwright smoke, `npm audit`.
- Deploy: Vercel Git integration is primary; an optional workflow can deploy
  with Vercel CLI secrets. A verification workflow curls public pages and
  `/api/health`. A reminders workflow ticks the cron every 15 minutes (with a daily reconcile run).
- Current local result: typecheck, lint and the full unit suite pass. The last
  full run before this documentation update: 52 test files passed, 1 skipped
  (integration harness), 315 tests passed, 2 skipped. The production build also
  completes.

## 21. Architecture audit

### Resolved since the audit (A4–A6; ADRs 0013–0018)

- Booking time has one authority (`start_minute`/`end_minute`) and one write
  helper; reminders read the domain record instead of raw legacy columns.
- Creation and rescheduling are serialized by coordination leases and still
  verified after the write; customer overlap is enforced on both.
- Past visits display their stored item snapshots, so catalogue edits no
  longer rename history.
- Pending reminders are re-synced on reschedule and cancelled when a visit
  becomes terminal.
- The admin hours/days screens, the professional workspace and availability
  share one schedule interpretation; the admin UI now exists at
  `/admin/schedule` (ADR 0017).
- Workspace ownership is explicit: `barbers.user` is read, link/unlink is
  authorized and validated, transfers need confirmation, and unlinking is
  blocked while future bookings exist without touching history (ADR 0018).

### Residual concurrency limits (A4.1)

These are properties of Appwrite's document primitives, not bugs left by
accident:

- A lease release is read-check-delete. A successor takeover between the read
  and the delete can still remove the successor's lease.
- `guard.assert()` runs immediately before the write, not atomically with it.
  Clock skew or an expiry in that gap can let a stale writer act once.
- Post-write verification is eventual: if a loser delete or a reschedule revert
  fails, a temporary double booking remains until reconciliation.
- Reconciliation skips busy keys; a backlog may take several runs to settle.
- Customer locks use the resolved `customer_id || user` value. A corrupt row
  holding two different ids could race under the other representation, though
  overlap checks read both and both creation and reschedule re-verify the
  customer after writing.
- Reminder delivery is at-most-once: a crash after Telegram accepted a message
  but before the row was marked sent can duplicate that message after the lease
  TTL. GitHub scheduled runs can also be delayed or skipped.

### Maintenance pass (2026-12-11)

Verified fixes made after the audit above, with regression tests:

- Ratings became real: discovery aggregates published reviews (both `barber`
  and `barber_id` owner columns) into a live average and count; the public
  profile renders the same average; `refreshBarberRating()` now stores the
  average when the column exists. Sorting and `minRating` use the live value.
  `toBarber()` reads the stored snapshot instead of hardcoding 0.
- Customer booking reads match both schema generations
  (`bookingCustomerQuery`) and `?scope=workspace` uses the workspace scope.
- Booking detail (`/bookings/[id]`) reads `GET /api/bookings/:id` instead of
  searching the first page of the list.
- Multi-service visits keep their snapshot names and summed duration in
  `BookingRow`, and the single-row converter delegates to the batch one.
- Support replies go through `notify()` (inbox + Telegram) and the recipient is
  resolved from the stored ticket, never from the request body.
- Services, notifications, customer-booking reads and the admin appointment
  filter match both field generations; holding-status queries also match legacy
  `booked`/`accepted` rows.
- The appointment state machine moved to `lib/domain/types.ts`; the
  professional history screen no longer keeps its own copy.
- Admin barber editing no longer sends fields the strict API (and deployed
  schema) do not support; experience years are derived from `started`.
- Two missing dictionary keys were added/fixed, and i18n key usage is tested.
- `getActor()` no longer performs a dead legacy-admin repair read on every
  request.

### Maintenance pass (2026-12-12): one identity, one onboarding path

The remaining parallel structures were removed (ADR 0023):

- The `applications` domain, its three API routes, the Appwrite hook secret,
  the admin queue and the applications settings switch are gone. Direct
  `POST /api/barbers` is the only onboarding path.
- The `contacts` CRM collection and both customer resolvers were removed.
  Customers come from `users` plus the booking's own name/phone snapshot; the
  workspace customer list is derived from bookings.
- Business/branch/team types, filters, scopes, table aliases and the
  `business` notification preference were removed (the category is now
  `updates`), along with the dead `/api/staff/*` re-exports.
- The no-op audit helper, every call site and the empty dashboard activity
  section were removed.
- Reviews now normalize every legacy state to `pending`/`published`/`hidden`,
  a missing rating is no longer treated as five stars, and the aggregate pages
  through every published review instead of the newest 50.
- 827 unused dictionary entries were pruned from all three locales.

### SEO pass (2026-12-12)

- `lib/seo/site.ts` owns the absolute URL builder and `lib/metadata.ts` owns the
  shared metadata builder; hreflang is deliberately absent until locale URLs
  exist (ADR 0024).
- Organization JSON-LD no longer claims a physical address; profile JSON-LD
  emits an address only for a real known place and an offer catalog from the
  visible menu.
- City pages are dynamic and coverage-gated: they list matching professionals
  and are `noindex,follow` when none exist; the sitemap uses the same rule.
- The sitemap no longer stamps synthetic `lastModified` dates and only lists
  indexable content.
- The blog gained a publication status model, categories, author, reading time,
  table of contents, related posts, `dateModified` structured data and
  `/blogs/category/[slug]` listings (indexed at two or more articles).
- Legacy service redirects are permanent; Google/Bing/Yandex verification and
  coarse booking/share analytics events were added.

Still open by design: reminder uniqueness needs a verified index; the rate
limiter is not atomic; OTP attempt counting is read-modify-write. A real audit
store, if wanted later, is a new feature.

### Follow-up pass: performance and interface (2026-12-12)

- Search results are paginated (`offset` in the domain/API, infinite list with
  “Load more” on `/book`).
- A booking deep link resolves its barber directly (`/api/barbers/resolve`)
  instead of depending on the capped directory list, and the booking form loads
  that barber's own service menu.
- “Find another opening” is one server request (`/api/availability/next`)
  instead of one availability call per barber per day from the browser.
- The sitemap batches services and portfolio reads per barber chunk; the
  reminder planner batches reminder and booking reads; the places directory is
  cached; discovery caches `getSlots` once per barber/date/duration.
- `requireWorkspace` exposes the workspace document already loaded by
  `getActor()`, so agenda/settings do not read the same barber twice.
- Workspace routes share one page header; admin pages render their description;
  public identity fields fall back to stored city/district names.
- Geist loads the Cyrillic subset, the unused display serif was removed, and
  the mobile tab bar no longer shifts when a tab becomes active.
- Web auth is only phone-share → code or Mini App `initData`; the ticket flow
  and the `chat_*` helper account are gone.
- The `updates` notification preference is stored in the `preferences` JSON.
- Known API error codes render translated copy instead of always showing the
  generic fallback.
- TanStack Query refetches on mount/reconnect again; polling pauses while
  Appwrite Realtime is connected.

The list below is the original audit; items that remain open still apply.

### Confirmed problems

These are verified in code (or by running the checks), not style preferences.

1. **Dual schema without a schema source of truth.** Almost every entity has
   legacy and v2 column names, and raw queries in admin routes mix them. Example:
   `/api/admin/hours` reads `barber_id/weekday/start_minute`, while
   `lib/domain/schedule.ts` writes `owner/day/start/end`; the admin hours panel
   silently shows nothing. `/api/admin/days` has the same mismatch and its
   `DELETE` clears by an empty `barber_id`. (`/api/admin/appointments?barber=`
   filters on the legacy `barber` name, but current booking writes populate
   both `barber` and `barber_id`, so that filter is fragile rather than
   confirmed broken.)
2. **Rating and review count are effectively dead.** `toBarber()` hardcodes
   `rating: 0`; `refreshBarberRating()` is a no-op; discovery counts reviews
   with `state = "open"` while `createReview()` writes `state = "published"`.
   Rating-based sorting/badges therefore have no real signal.
3. **The audit trail is a no-op.** `lib/domain/audit.ts` returns nothing, yet
   admin routes call `audit()` and the dashboard renders "recent activity".
4. **Broken client actions from small regex/string bugs:**
   - `barber-dashboard.tsx` validates time with `/^d{2}:d{2}$/`, so the
     reschedule sheet's save always returns early.
   - `barber-schedule/breaks` parses ids with `/^break:(d+):(d+):(d+)$/`, so a
     break returned by GET can never be deleted by id from the UI.
   - `professional.slugify()` uses `[^a-z0-9s-]` and `s+`, treating the letter
     "s" as whitespace and dropping non-ASCII characters.
5. **Online bookings lose the stored customer phone.** `book()` accepts
   `customerPhone` but writes `customer_phone: ""`. The agenda still resolves
   the account's phone from `users`, so the call action usually works; any raw
   consumer of the booking column does not. Rescheduling also updates only
   `start_minute`/`end_minute`, while the reminder planner reads the legacy
   `start` field, so a moved visit can be reminded at its old time.
6. **Booking detail is coupled to the list.** `/bookings/[id]` finds the visit
   inside `useBookings()` (first 100 rows) instead of `GET /api/bookings/[id]`;
   a deep link to an older visit renders "not found".
7. **Two customer identities and two onboarding systems.** `contacts` vs
   `users`, `customers.ts` vs `appointment.ts` client resolvers, and
   `applications` vs direct `barbers` creation all coexist with different
   semantics.
8. **Chair identity can be broken by an admin action.** Admin "link chair"
   rewrites `barbers.user`, but `barbers.$id` remains the original user id and
   many routes look up `getBarber(actor.userId)`.
9. **Stub surface.** Many exported domain functions are no-ops kept for
   compatibility (`catalog` business/employee services, `notify.businessAudience`,
   `professional.countView/setRating/parsedLangs`, `review.refreshBarberRating`,
   `stats.byBranch`, `audit`, admin `applicationsQueue` leftovers). Callers can
   believe an action happened when nothing did.
10. **Missing tooling referenced by the project.** `package.json` scripts for
    DB setup/migration/backfill/Telegram and the i18n check point at a deleted
    `scripts/` folder; `.prettierignore` references a deleted `functions/` path;
    code comments reference deleted `docs/`.
11. **Red test suite.** The i18n parity test fails (`ru` missing
    `meta.brand.*`).
12. **Admin surface gaps.** `/admin/applications` has an API but no page;
    `/admin/moderation` is a redirect; `/admin/categories` and `/admin/places`
    APIs are stubs (410/empty) even though places are used by the product.
13. **Customer settings route mismatch.** `/settings` is professional-only
    behind `BarberShell`, but help links all users there; a customer is
    redirected to `/account`.
14. **Support replies bypass the notification system.** The admin support route
    sends Telegram directly instead of using `notify()`, so the reply is not in
    the user's inbox.
15. **Reminder delivery semantics are looser than the constant suggests.**
    A daily cron sends every pending reminder due on/before tomorrow; the
    "120 minutes" lead is not the actual delivery time. `ensureReminder`
    assumes a unique index (it relies on a 409) whose existence is unknown.
16. **Suspension is checked in one place only.** `getActor()` returns null for
    suspended profiles, but APIs that use `requireUser` still go through it,
    while Telegram webhook/auth flows can still operate for a suspended user.

### Added during Phase 2 validation

Confirmed while validating the audit for the roadmap:

- **Booking read scopes are conflated.** `/api/bookings` without a date is
  always customer-scoped, yet `ProfessionalBookings` and the dashboard's
  booked-day navigation consume it as if it were the barber's work list. The
  booking detail page also reads that list instead of its own detail endpoint.
- **Public barber APIs ignored visibility switches.** Fixed: public routes
  now serialize through `lib/domain/dto.ts`; `phone`/`telegram` follow the
  barber's `showPhone`/`showTelegram`.
- **Customer booking responses included the private staff note.** Fixed:
  customer routes return `CustomerBooking`; `StaffBooking` (with the private
  note and CRM ids) is only returned to the chair's staff or an admin.
- **Profile share links used the slug on an id-only route.** Fixed (A3/ADR
  0012): `/b/[slug]` is the canonical profile; `/barbers/[id]` permanently
  redirects to it, and share/QR/sitemap/metadata all use the slug.
- **Two professional actions were disabled by malformed regexes.** Fixed in
  A2: the dashboard reschedule sheet and recurring break deletion now use
  tested parsing.
- **Chair administration is inconsistent.** Linking rewrites `barbers.user`
  without moving the document id (breaking `getBarber(actor.userId)`), while
  unlinking is rejected because the admin barber edit schema is strict and has
  no `user` field.
- **Small display defects.** The account view renders "—" instead of the phone
  number, and the `/book` service filter reads a `categories` field that
  `/api/places` never returns.

### Possible improvements

These are judgment calls or would need more evidence before being called bugs.

- Split the dual-schema converters into one explicit mapping module per entity,
  with a documented "canonical field" and a written migration state.
- Remove dead stubs once callers are verified, rather than leaving misleading
  no-ops.
- Reuse one appointment-authorization helper in `GET/POST/PATCH` of
  `/api/bookings/[id]` (the owner/staff/chair checks are repeated).
- Centralize `same-origin + rate limit + JSON parse` (the barber API already has
  `writeDenied`/`readJson`; the other routes repeat it manually).
- Make `/bookings/[id]` use its dedicated detail endpoint.
- Consolidate `contacts`/`users` resolution into one customer service.
- Replace admin raw queries with domain functions.
- Add a schema snapshot / contract test so legacy fields cannot silently rot.
- Move locale into the URL or a server-readable cookie if localized SSR
  metadata ever matters; today the UI is client-translated but metadata is
  Uzbek-only.
- Consider a real audit store or remove the audit UI.
- Consider an Appwrite Function or a transaction-capable store for atomic
  booking if the marketplace grows beyond the insertion-race heuristic.
- Add integration tests against a disposable Appwrite project (currently none).

### Performance and scaling risks

- `search()` reads every bookable barber and all their services on every
  request, then can perform dozens of sequential availability scans (each with
  multiple Appwrite queries). The 15-second cache is per serverless instance
  and helps only repeated traffic on the same instance.
- `firstAvailable()`/`openDays()` loop day by day (and barber by barber) with no
  parallelism or caching.
- Homepage feeds call `search()` several times per render.
- The rate limiter adds one Appwrite read + write to most requests and can
  contend on the same document under bursts.
- `getMany` chunks 50 documents at a time, which is correct but multiplies
  requests for large lists.
- Availability pages are dynamic and many routes are uncached; Cache
  Components is enabled but most product data is not cached.
- In-memory caches and cooldowns do not survive instance recycling and are not
  shared across instances.

### Fragile integrations and coupling

- Telegram bot webhook is a single handler that mixes sign-in, OTP, contact
  sharing and profile creation.
- OTP cookie, webhook verification and cron all sign with
  `TELEGRAM_WEBHOOK_SECRET` (cron falls back to it) — one secret for several
  trust boundaries.
- Telegram Mini App detection depends on user-agent/webview heuristics.
- Nominatim is used without an API key and can rate-limit or change terms.
- OpenStreetMap tiles are a free external dependency.
- `barbers.$id == users.$id` is assumed across many modules; only comments
  enforce it.
- The `bookings` collection is both the appointment table and the
  `bookingItems` alias; `contacts` is both the CRM table and `customers`.

### Architectural decisions that could make future changes expensive

- The dual-schema compatibility layer is spread across converters and raw
  queries instead of one boundary.
- Identity is stored in Appwrite auth users and mirrored into `users`, with
  Telegram-derived ids; changing identity (e.g. email/password) would touch
  auth, domain, guards and every `tg_` assumption.
- Booking integrity relies on application-level race resolution because
  Appwrite has no transactions; stricter guarantees would require rethinking
  the persistence choice.
- Client i18n with no locale in the URL makes future localized SEO/serving
  more invasive.
- The solo-barber assumption is baked into types (`Scope = "barber"`), tables,
  routes and capabilities, even though team/branch types and stubs remain.

## 22. Unknowns

- The actual Appwrite collection schema, indexes and permissions in production
  (schema documentation was removed from the repo).
- Whether legacy collections (`offers`, `customers`, `conversations`,
  `reports`, `tickets`, `audit`, `apptlog`) still exist in production.
- Whether the `applications` collection/hook is still configured and used.
- Whether `places` and `categories` collections exist in production.
- Telegram bot webhook registration and Mini App menu-button configuration.
- Which Vercel secrets/environment variables are configured.
- Whether the deletion of `scripts/`, `functions/` and `docs/` was intentional.
