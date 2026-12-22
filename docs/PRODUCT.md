# icone product and API

What each surface does, how a person moves through it, and every HTTP endpoint.

## 1. Shells

- **Root layout** (`app/layout.tsx`): `<html lang="uz">`, Geist fonts, global
  metadata (title template `%s · icone`, OG/Twitter, verification, icons,
  manifest), viewport/theme-color, JSON-LD (Organization, WebSite, Brand),
  `Providers`, `SiteBreadcrumbs bareOnly` for auth pages, Vercel Analytics.
- **`(site)` layout**: the only place product chrome is mounted — `SiteHeader`,
  `SiteBreadcrumbs`, `MobileNav`. Every marketing, customer, workspace and
  admin page lives here.
- **`workspace` layout**: only sets `robots: noindex, nofollow`.
- **No chrome**: `/sign-in` and `/start` sit outside `(site)`.

Access is enforced in pages/components, not layouts: workspace pages through
`prepareWorkspacePage`, admin pages through `AdminGate`, customer pages through
`requireUser`.

## 2. Public marketplace

| Route | Purpose |
| --- | --- |
| `/` | One-screen marketplace entry: hero, discovery search, DB service chips, recommended barbers (DB), service cards, how-it-works, barber CTA. |
| `/book` | Booking flow. Clean URL indexable; query variants noindex and canonical to `/book`. |
| `/barbers` | Public barber directory (indexable). |
| `/b/<slug>` | Canonical public barber profile (services, portfolio, reviews, hours, map, share, next slots, sticky mobile booking bar). Non-canonical keys redirect. |
| `/b/<slug>/portfolio` | Public portfolio gallery. |
| `/b/<slug>/services/<serviceId>` | Public service detail with booking CTA. |
| `/barbers/<id>` and sub-pages | Legacy profile URLs → permanent redirect to `/b/<slug>`. |
| `/blogs`, `/blogs/<slug>`, `/blogs/category/<slug>` | Blog index, article, category (categories noindex under 2 posts). |
| `/cities`, `/cities/<slug>` | City hub and city pages (city page indexable only with real barbers there). |
| `/services`, `/services/<slug>` | Curated service landing pages with FAQs. |
| `/about`, `/brand`, `/features`, `/features/*`, `/for-barbers`, `/for-barbers/increase-income`, `/help`, `/legal`, `/legal/terms`, `/legal/privacy`, `/sitemap`, `/support` | Marketing, brand, help, legal, human sitemap and support. |
| `/become-barber` | Workspace onboarding (form only when signed in). |
| `/portfolio`, `/settings` | Legacy shims → workspace home. |

Machine-readable: `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`,
`/llms.txt`, `/rss.xml`, `/opengraph-image`, `/twitter-image`, per-profile and
per-article OG images.

## 3. Customer surfaces

| Route | What works |
| --- | --- |
| `/book` | Discovery filters entirely in the URL; map is the default full-screen view with a centered switch to list; list mode has compact filters (service categories, max price, open now), sort, active chips and result cards; opening a result opens the booking sheet. Booking sheet: services (≤10), date and real slots, note, server quote, then create. Guests are asked to sign in with the draft preserved in the URL. |
| `/account` | Name edit, verified phone, Telegram link, notification toggles, sign out. |
| `/bookings` | Upcoming/past visits with status, time, price and infinite loading. |
| `/bookings/<id>` | Visit detail: cancel (cutoff), reschedule to a real slot, rebook, calendar `.ics`, one review after completion. Guest manage links with `?token=`. |
| `/notifications` | Inbox: unread badge, mark one/all read, deep links. |

## 4. Professional workspace

All `/workspace/*` pages use `WorkspacePage` (server gate + Suspense).

| Route | Works |
| --- | --- |
| `/workspace` | Day agenda: setup checklist, metrics, date navigation, bookings with status actions, detail sheet, move sheet, walk-in editor. |
| `/workspace/analytics` | 7/30/90-day real aggregates. |
| `/workspace/appointments` | Appointment history with status actions. |
| `/workspace/schedule` | Weekly hours, breaks, date overrides. |
| `/workspace/services` | Service CRUD (price, duration, buffer, category, image, active). |
| `/workspace/customers` | Customers derived from this chair's bookings with history. |
| `/workspace/portfolio` | Portfolio upload, drag ordering, edit, delete, featured/public. |
| `/workspace/settings` | Profile editing (name, title, bio, photo, location, contacts, visibility), booking policy, notification preferences. |

`/workspace/profile` is retired (404): profile editing lives in settings.

## 5. Admin console

`/admin` (gate: role admin) with independent pages: `/admin/users`,
`/admin/barbers`, `/admin/schedule`, `/admin/appointments`, `/admin/reviews`,
`/admin/services`, `/admin/support`, `/admin/settings`. `/admin/moderation`
redirects to support.

Capabilities: user roles/status, workspace link/unlink, barber verify/feature/
suspend/edit, schedules, appointment triage, review moderation, service
catalogue, support replies, platform notice/auto-verify, dashboard counts.

## 6. Auth surfaces

- `/sign-in` — Telegram-only passwordless sign-in (phone OTP or Mini App).
- `/start` — restores the saved context and redirects
  (`/workspace`, `/admin` or `/account`).

## 7. API reference

Conventions: every response uses `{ ok: true, ... }` or
`{ ok: false, error: { message, code } }`. Writes require same-origin. Guards
are noted per group. Rate limits are fixed windows.

### 7.1 Public

| Endpoint | Methods | Limit | Purpose |
| --- | --- | --- | --- |
| `/api/health` | GET | — | Readiness: config + Appwrite auth/DB reachability (200/503). |
| `/api/search` | GET | 60/min/IP | Discovery search (q, place ids/names, service, verified, open, sort, bbox, lat/lng/radius, price, rating, date, limit, offset). |
| `/api/availability` | GET | 120/min/IP | Free slots for a barber/date/services; server resolves duration and price. |
| `/api/availability/next` | GET | 60/min/IP | First opening across barbers within 14 days. |
| `/api/barbers` | GET | 60/min/IP | Active public barber list. |
| `/api/barbers/resolve` | GET | 120/min/IP | Slug-or-id → public barber for deep links. |
| `/api/barbers/<id>` | GET | 120/min/IP | Public profile bundle (hours, reviews, menu, portfolio). |
| `/api/services` | GET | 60/min/IP | Active services globally or for one barber. |
| `/api/services/<id>` | GET | — | One active service of a bookable barber. |
| `/api/reviews` | GET | — | Published reviews for a barber. |
| `/api/places` | GET | 120/min/IP | Region/city/district/category directory. |
| `/api/geocode` | GET | 30/min/IP | Reverse geocode (Nominatim, cached). |

### 7.2 Member / customer

| Endpoint | Methods | Guard | Purpose |
| --- | --- | --- | --- |
| `/api/me` | GET, PATCH | GET public; PATCH user | Current account or guest payload; rename. |
| `/api/settings` | GET, PATCH | user | Profile + notification prefs (phone edits ignored; Telegram-verified only). |
| `/api/notifications` | GET, PATCH, DELETE | user | Inbox + unread; mark one/all; delete read. |
| `/api/bookings` | GET, POST | GET user; POST optional session (guests) | Member bookings (staff agenda, workspace/upcoming/past scopes) or create a booking via `book()`. |
| `/api/bookings/<id>` | GET, POST, PATCH | session or guest token | Visit detail; reschedule; cancel/transition. |
| `/api/reviews` | POST | user | Review a completed visit (1–5). |
| `/api/support` | POST | user | Support ticket. |
| `/api/uploads` | POST | user | Image upload (5 MB, validated). |
| `/api/walkins` | POST | capability appointment.create | Register a walk-in/phone/manual visit. |
| `/api/realtime/token` | GET | optional session | Realtime signal token. |
| `/api/context/select` | POST | user | Save context preference (customer/barber/admin). |
| `/api/workspace/select` | GET, POST | user | Save active workspace preference. |
| `/api/client-errors` | POST | same-origin | Client error/vital reporting. |

### 7.3 Auth

| Endpoint | Methods | Purpose |
| --- | --- | --- |
| `/api/auth/phone/start` | POST | Begin Telegram phone login; returns bot link. |
| `/api/auth/phone/verify` | POST | Verify 4-digit code; create session. |
| `/api/auth/telegram/mini` | POST | Mini App `initData` sign-in. |
| `/api/auth/telegram/phone` | POST | Save phone shared inside Mini App. |
| `/api/auth/logout` | POST | Revoke session, clear cookies. |
| `/api/auth/cleanup` | GET | Clear a stale session cookie and redirect. |
| `/api/telegram/webhook` | GET, POST | Bot webhook (secret header required on POST). |
| `/api/cron/reminders` | GET, POST | Reminder job (cron secret). |

### 7.4 Workspace (`requireWorkspace(capability)`)

| Endpoint | Methods | Capability | Purpose |
| --- | --- | --- | --- |
| `/api/barber/agenda` | GET | calendar.read | Day read model (bookings, transitions, windows, breaks, slots, summary). |
| `/api/barber/analytics` | GET | analytics.read | 7/30/90-day aggregates. |
| `/api/barber/customers` | GET | customer.read | Derived customers + history. |
| `/api/barber/notifications` | GET, PATCH | settings.profile | Workspace inbox; mark read. |
| `/api/barber/portfolio` | GET, POST, PATCH, DELETE | settings.profile / portfolio.write | Portfolio CRUD and ordering (max 30). |
| `/api/barber/services` | GET, POST, PATCH, DELETE | service.read / service.write | Menu CRUD (retire, never delete history). |
| `/api/barber/settings` | GET, PATCH | settings.profile | Profile + prefs. |
| `/api/barber/schedule/hours` | GET, POST, DELETE | calendar.read / schedule.write | Weekly windows. |
| `/api/barber/schedule/breaks` | GET, POST, DELETE | calendar.read / schedule.write | Recurring breaks. |
| `/api/barber/schedule/days` | GET, POST, DELETE | calendar.read / schedule.write | Date overrides. |

### 7.5 Admin (`requireAdmin`)

| Endpoint | Methods | Purpose |
| --- | --- | --- |
| `/api/admin/dashboard` | GET | Counts + 30-day stats. |
| `/api/admin/users` | GET, PATCH, DELETE | List; role/status/workspace link; unlink owner. |
| `/api/admin/barbers` | GET, POST, PATCH | List/create; activate, feature, verify, edit. |
| `/api/admin/professionals` | GET, PATCH | Verification queue; verify/state. |
| `/api/admin/services` | GET, POST, PATCH | Menu administration. |
| `/api/admin/hours` | GET, POST, DELETE | Weekly windows for any barber. |
| `/api/admin/breaks` | GET, POST, DELETE | Breaks. |
| `/api/admin/days` | GET, POST, DELETE | Date overrides. |
| `/api/admin/appointments` | GET, PATCH | Filter all bookings; transition one. |
| `/api/admin/appointments/<id>` | GET | Detail + review + customer history. |
| `/api/admin/reviews` | GET, DELETE, PATCH | Moderate (hide/set state), refresh rating. |
| `/api/admin/portfolio` | GET, DELETE | Portfolio moderation. |
| `/api/admin/support` | GET, PATCH | Inbox; reply/note/close. |
| `/api/admin/announcements` | GET, POST, PATCH | Platform notice. |
| `/api/admin/settings` | GET, PATCH | Platform settings. |

## 8. End-to-end flows

### Find and book
Home/search → `/book` (URL holds every filter) → result card or `/b/<slug>` →
booking sheet → services → date and real slots → server quote → confirm.
Signed-in or guest. `POST /api/bookings` re-validates everything server-side,
returns 201 with the visit, and the client opens `/bookings/<id>`. Failures are
400/404/409/429 with translated messages.

### Manage a visit
`/bookings` → `/bookings/<id>`: cancel before the cutoff, reschedule to a real
slot, rebook, download `.ics`, review once after completion. Status changes
append events and are race-checked.

### Become a barber
Signed-in user → `/become-barber` → pick location on the map →
`POST /api/barbers` creates a pending workspace and sets the role → admin
verifies in `/admin/barbers` → workspace is bookable.

### Professional day
`/workspace` agenda → confirm/complete/no-show/cancel rows → walk-in editor for
phone or in-person visits → independent pages for schedule, services,
customers, portfolio, settings.

### Admin operations
`/admin` dashboard → users (roles, workspace links, suspend), barbers (verify,
feature, edit), appointments triage, reviews moderation, support replies,
platform settings.

### Telegram
`/start` in the bot: greet, ask for phone. `phone_<nonce>`: one-tap phone
button. Contact share: send the OTP (web login) or save the phone. The Mini App
signs in automatically via `initData`.

### Notifications and reminders
Every relevant event writes an inbox row and (for Telegram accounts) a bot
message subject to preferences. Reminders queue for today/tomorrow, deliver
only when `due_at` matches the current booking time, and are at-most-once.
