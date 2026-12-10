# Product flows

How people actually complete the important tasks, and where each step lives in
the code. This describes the current implementation; where a flow is broken or
half-migrated it is called out in a **Known issue** line.

Roles: guest, customer (`client`), professional (`barber`), admin.

## 1. Sign in

There is no password and no email login. All identity comes from Telegram.

### 1a. Web sign-in with a phone number (OTP)

1. A guest opens `/sign-in` (`app/sign-in/page.tsx`, `PhoneSignInForm`).
2. They press "share phone". The client calls
   `POST /api/auth/phone/start` with the current UI language.
3. The server creates a temporary Appwrite user `otp_<nonce>`, stores an
   expiry in its preferences, sets a signed HttpOnly `icone_otp` cookie and
   returns a `https://t.me/<bot>?start=phone_<nonce>` link. The client opens it
   in a new tab.
4. In the bot, `/start phone_<nonce>` makes the bot ask for the phone with a
   one-tap contact button (`app/api/telegram/webhook/route.ts`).
5. The shared contact links the phone to the pending request, generates a
   4-digit code and the bot sends it to the same chat.
6. The user types the code on the site; `POST /api/auth/phone/verify` checks
   the signed cookie, the code (timing-safe, 5 tries, 5-minute TTL), promotes
   the account to the canonical `tg_<chat id>`, creates an Appwrite session and
   sets `icone_session`.
7. The client navigates to `?next=` (safe local path only) and refreshes.

Failure states: expired cookie ("request a new one"), wrong code with tries
left, rate limits (10 starts / 20 verifies per 10 minutes per IP), Telegram
unreachable (502).

### 1b. Automatic sign-in inside the Telegram Mini App

`TelegramAutoSignIn` (mounted globally in `Providers`) detects Telegram,
loads `telegram-web-app.js` if needed, and posts `WebApp.initData` to
`POST /api/auth/telegram/mini`. The server verifies the HMAC signature and
freshness (`lib/auth/telegram.ts`), creates/uses `tg_<id>`, syncs the product
profile and optional barber profile, mints a web login ticket, and sets the
session cookie. The client refreshes once.

If the account has no phone yet, a banner offers a one-tap contact share
(`POST /api/auth/telegram/phone`) in the Mini App.

### 1c. Bot-to-browser login

Sending `/start` to the bot creates a signed, single-use 5-minute link to
`/api/auth/ticket?ticket=…`, sent as a Mini App button. Redeeming it burns the
ticket, creates a session and redirects to `/start`.

### 1d. Redirect after sign-in

`/start` (`app/start/page.tsx`) resolves the profile and sends
barbers to `/workspace`, admins to `/admin`, everyone else to `/account`.
`proxy.ts` only redirects protected paths to sign-in when the cookie is
missing.

## 2. Find a barber and book

### 2a. Discovery

1. The home page (`/`) shows a hero search, service shortcuts, and three
   featured results (`DiscoveryExperience`, `search()` via
   `useBookingSearch("/api/search?limit=3")`).
2. Submitting the search navigates to `/book?q=…`.
3. `/book` (`BookExperience`) owns its filters entirely in the URL
   (`q`, region/city/district ids, service, date, time window, price, rating,
   sort, map bounds, radius, open-now, verified). Every change is a
   `router.replace` of the same page.
4. Results come from `/api/search`, rendered as `ResultCard`s next to a
   server-driven OSM map. "Search this area" applies the map bounds to the URL.
5. Location preference (city/district) is also stored in an
   `icone_location` cookie by `saveLocationPreference`.
6. A result opens either the canonical public profile (`/b/<slug>`) or the
   booking sheet. The profile shows services, reviews, portfolio, hours, a map,
   and the next available slots.

**Known issue:** rating is always 0 on barber rows and review counts in search
use a state reviews never get, so rating-based ordering and badges have no
real signal.

### 2b. Canonical public profile and booking entry

`/b/<slug>` is the canonical professional profile. The slug is generated from
the barber's name; a legacy document id is accepted only so old links work, and
it permanently redirects to the slug URL. The profile renders the barber,
services, reviews, portfolio, hours, map and next slots. `/b/<slug>/portfolio`
and `/b/<slug>/services/<serviceId>` are the public sub-pages, and
`/barbers/<id>` (plus its sub-pages) are permanent redirect shims.

The booking entry is `/book?barber=<slug-or-id>`: `DraftSync` accepts both,
`BookingForm` resolves the key against `/api/barbers`, and availability and the
booking API always receive the document id. The old `/b/<slug>` booking
redirect is gone; an old link lands on the profile, which offers booking.

### 2c. Booking sheet

1. Opening "Book" on a result writes `barber`, clears the previous draft
   services/slot, seeds the Zustand draft synchronously and opens the sheet
   (`openBooking`).
2. `DraftSync` replays the URL into the draft (barber, services, date, start,
   note) whenever a draft field changes. Discovery filters in the URL never
   overwrite the draft.
3. `BookingForm` has three steps:
   - **Services:** active services compatible with the chosen barber
     (`/api/services`), multi-select up to 10.
   - **Date and time:** a 7-day strip + date picker; slots and totals come
     from `/api/availability?barber=&date=&services=…` (`useAvailabilityQuote`).
   - **Review:** optional note, summary of services, barber, time, total price
     and duration, then confirm.
4. A guest pressing confirm is sent to
   `/sign-in?next=` with the whole draft encoded in the `/book` URL. After
   sign-in the draft is restored from the URL.
5. Signed-in confirm calls `POST /api/bookings`.

### 2d. Server-side booking

`POST /api/bookings` → `book()` (`lib/domain/booking.ts`):

- re-validates the barber, every service (still offered and active), the date
  horizon (60 days), lead time (30 minutes), and that the requested interval is
  inside working hours and free;
- computes duration and price itself;
- checks the customer is not double-booked; an identical retry returns the
  existing booking;
- creates the row with status `pending` if the barber requires approval, else
  `confirmed` (walk-ins are forced `confirmed`);
- resolves insert races by keeping the earliest row and deleting the loser
  with an `events` entry;
- links a CRM contact best-effort;
- sends in-app/Telegram notifications best-effort.

The API returns 201 with the enriched booking, then the client resets the
draft and navigates to `/bookings/<id>`.

Failure states: 400 invalid body/date/time, 404 no barber/service, 409 slot
taken / too soon / already booked, 429 rate limited (12 per hour), 502 storage.

## 3. Manage a visit

### 3a. List

`/bookings` (`BookingsView`) shows "Upcoming" and "History" tabs from
`GET /api/bookings?scope=upcoming|past&from=<shop date>`. Each card links to the
detail page.

### 3b. Detail

`/bookings/[id]` (`BookingDetail`) shows the service names, barber, date/time,
duration, price, location with Google/Yandex links, note and status. From here
the customer can:

- **Cancel** while the status is pending/confirmed and the cutoff (default
  120 minutes before start, or the barber's own `cutoff`) has not passed.
  `PATCH /api/bookings/[id]` with `{status:"cancelled"}`.
- **Reschedule** while inside the same window: pick a date and a real slot from
  `/api/availability`, then `POST /api/bookings/[id]` with `{date,start}`.
- **Rebook**: seed the draft from the past visit (`RebookButton`) and go to
  `/book`.
- **Review** a completed visit once: 1–5 stars + note → `POST /api/reviews`.
  The server verifies the booking belongs to the caller and is completed.

**Known issue:** the detail view reads the first page of the bookings list
instead of `GET /api/bookings/[id]`; older visits show "not found".

### 3c. State machine

Only `pending`/`confirmed` are active. Customers may only cancel. Staff can
confirm, complete, mark no-show or cancel. Every transition appends an
`events` row and is protected against concurrent changes
(`lib/domain/appointment.ts`).

## 4. Become a barber

1. A signed-in customer opens `/become-barber`. Guests see a sign-in button.
2. `BecomeBarberForm` shows the signed-in account name, phone and Telegram
   handle, then asks only for a work location (region/city/district + map pin).
   The account identity fields are taken from the authenticated profile.
3. Submitting calls `POST /api/barbers` (`app/api/barbers/route.ts`), which
   validates the map pin, creates the caller's `barbers` row with account
   contact details and `state = "pending"`, and sets the account role to
   `barber` if it was `client`.
4. The form then shows "pending review" until an admin verifies the profile in
   `/admin/barbers` (or sets it active). Once active/verified, the workspace
   link appears.

**Known issue:** a second, parallel onboarding system exists in
`lib/domain/application.ts` + `/api/applications` + `/api/admin/applications`
(+ the Appwrite hook). It can also approve applications and publish profiles,
but no current admin page links to it.

## 5. Professional workspace (solo barber)

Entry: `/workspace` behind `BarberShell` → `BarberGate` (signed in and has an
approved barber profile; admins are allowed too).

### 5a. Agenda

`BarberDashboard`:

- day navigation (prev/next, date picker, jump to next/previous booked day);
- History and Schedule quick links alongside the walk-in action;
- pending requests section, then the day's confirmed and other visits;
- each row: time, customer, status, service, note, call link, reschedule
  button, and the next allowed status actions
  (`pending → confirmed/cancelled`, `confirmed → completed/no_show/cancelled`);
- "+ Register visit" opens the walk-in editor.

Agenda data: `GET /api/bookings?date=` for staff. Status changes:
`PATCH /api/bookings/<id>`.

**Known issue:** the reschedule sheet's time validation regex is malformed, so
its save button returns early.

### 5b. Walk-in / phone / manual visit

`AppointmentEditor` (sheet) selects services from `/api/barber/services?barber=`,
a real slot from `/api/availability`, and the customer (anonymous walk-in,
existing customer or new name), then calls `POST /api/walkins`.

`/api/walkins` finds/creates a `contacts` row and calls `bookWalkin()`, which
books with `forceStatus: "confirmed"` and `source: walkin|phone|manual`. The
slot is immediately blocked for online bookings. Notifications go to the barber
owner.

### 5c. Barber workspace

Professional work is split across independent /workspace/... pages. Profile
and booking preferences live at /workspace/settings; services, appointments,
customers, schedule and portfolio each have their own route. The retired
/barber-account* routes are removed.

`/workspace/schedule` separates weekly hours, recurring breaks and date
overrides into tabs. On desktop, each tab keeps its schedule beside the editing
form; dates follow the selected interface language.

### 5d. Portfolio

`/portfolio` (`BarberPortfolio`): multi-image upload (client-side resize then
`/api/uploads`), drag-and-drop ordering, edit caption/group/featured/public,
delete. Server rules live in `lib/domain/portfolio.ts` + `/api/barber/portfolio`
(max 30 items, ownership checks).

### 5e. Professional settings

`/workspace/settings` combines the professional's public profile and workspace
preferences. The profile summary offers a public-profile link and an edit sheet
for contact, bio, location and visibility details. Workspace settings group
the region/city/district picker and map with booking confirmation/policy and
notification preferences. On desktop, location sits beside the booking and
notification controls; on mobile, the sections stack. Selecting a map point
saves its location immediately; the save action applies the other settings.
The old `/settings` path is a redirect shim, not the workspace settings page.

## 6. Admin operations

All pages are behind `AdminGate` (role must be `admin`).

- **Dashboard** (`/admin`): platform counts, status/day/service charts, recent
  activity. **Known issue:** activity comes from the disabled audit log, so it
  is always empty.
- **Users** (`/admin/users`): search/filter; change role; link/unlink a chair;
  suspend/restore an account (also suspends the barber row). Last-admin and
  self-change protections exist.
- **Barbers** (`/admin/barbers`): edit profile, feature, activate/suspend,
  verify; moderate portfolio images; a verification table for professionals.
  First-time verification notifies the barber in the app and by Telegram and
  displays a verified badge on their workspace and public profile.
- **Appointments** (`/admin/appointments`): filter by status/date/barber,
  change status, open an investigation panel with the customer's recent visits.
  **Known issue:** the barber filter queries the legacy column.
- **Support** (`/admin/support`): read messages, reply in Telegram, close or
  reopen.
- **Settings** (`/admin/settings`): featured listings and booking policies.
- **Moderation** redirects to support.
- **Applications** queue is reachable only through the API/hook, not the UI.

## 7. Telegram bot flows

`app/api/telegram/webhook/route.ts` (secret header required):

- `/start` → ensure `tg_<chat>` user + profile, create a web login link and
  send it as a Mini App button; ask for a phone if missing.
- `/start phone_<nonce>` → remember the nonce for this chat and show the
  one-tap phone button.
- Contact share → if a pending nonce exists, send the OTP; otherwise save the
  phone to the `tg_` profile.
- `/start otp_<nonce>_<phone>` → send the pending OTP to this chat.
- Anything else → ignored (200 always, to avoid Telegram retries).

## 8. Notifications and reminders

- In-app inbox: `/notifications` for customers; workspace notification data is served via `/api/barber/notifications` for professionals.
- Telegram delivery happens for `tg_` accounts if the category is enabled.
- Reminders: a GitHub Actions workflow posts to `/api/cron/reminders` daily at
  06:00 UTC. The job queues tomorrow's reminders for `tg_` accounts, sends
  everything pending due on/before tomorrow, marks rows sent, and reconciles
  booking races. Only one run per minute per instance is allowed.

**Known issue:** non-Telegram accounts never get reminders; delivery is daily,
not exactly two hours before the visit; the unique index assumed by
`ensureReminder` is not documented in the repo.

## 9. Support

- Guest: `/support` shows sign-in and public channels (Telegram bot, email).
- Member: a short form → `POST /api/support` → a `support` row.
- Admin: `/admin/support` reads the queue; a reply is sent directly through the
  Telegram bot and the row is closed.
- **Known issue:** support replies bypass the notification/inbox pipeline.

## 10. Account settings

`/account` (`AccountView`): edit display name (also synced to the Appwrite auth
user), see the verified phone, open the Telegram profile, toggle booking and
reminder notifications, sign out. Phone changes are intentionally not allowed
here; the number is verified through Telegram.
