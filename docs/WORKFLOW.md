# icone — full product workflow (system map)

This is the **system workflow**: every actor, every state, every trigger, what
happens, in which order and in which place. Think of it as the product's
operating manual. Where a rule is enforced in code, the file is named so the
documentation and the implementation stay in sync.

- Companion docs: [PROJECT.md](PROJECT.md) (what exists), [DATA.md](DATA.md)
  (tables), [API.md](API.md) (endpoints), [AUTH.md](AUTH.md) (identity),
  [ENGINEERING.md](ENGINEERING.md) (conventions),
  [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) (UI rules).

**How to read:** Section 1 is the mindmap. Sections 2–3 define the rules that
never change. Sections 4–13 follow one actor or one job from start to finish.
Sections 14–17 are the lookup tables (notifications, states, routes, failures).

---

## 1. Mindmap — the whole system at a glance

```mermaid
mindmap
  root((icone))
    Guest
      Discovery
        Unified search
        Map and pins
        Public profiles
        Canonical b link
      Public booking
        Pick services
        Live availability
        Confirm gate
      Help and legal
    Member
      Account home
      Settings and language
      My visits
      Favorites
      Inbox
      Messages
      Waitlist
      Reports and support
    Professional
      Become a barber
        Model A independent
        Model B barbershop
        Application review
      Workspace
        Business root
        Calendar
        Appointments
        Services and offers
        Clients CRM
        Portfolio
        Hours breaks days
        Analytics
      Team B
        Invitations
        Roles and permissions
        Branches
        Shared catalogue
      Walk ins
    Admin
      Applications
      Verify and suspend
      Users and bookings
      Reviews and reports
      Tickets
      Places and categories
      Platform settings
      Audit trail
    System
      Reminders cron
      Booking reconciliation
      Waitlist matching
      Notification delivery
      Rate limits
    Platform rules
      Telegram only
      Server owns prices
      No payments
      One account many roles
```

---

## 2. Actors and the surfaces they use

One person is one `tg_<telegram_id>` account. The **same account** is a customer,
and may become a professional or an admin without signing in again. Roles decide
where sign-in lands and which workspace is offered first (`setRole` on approval).

| Actor | Who they are | Entry point | Home after sign-in | Guarded by |
| --- | --- | --- | --- | --- |
| Guest | No session yet | `/`, `/b/<slug>`, `/book` | stays on public page | nothing (`/book` is public until confirm) |
| Customer | Signed-in member, role `client` | `/sign-in?next=…`, Mini App auto sign-in | `/account` (`/customer` redirects) | `proxy.ts` cookie check + `requireUser()` in handlers |
| Independent barber (Model A) | Approved `barbers` row with empty `business` | `/barber` workplace | `/barber` (`homeForRole`) | `getActor()` + `requireCap(cap, { barber })` |
| Shop owner (Model B) | Business + owner membership + own chair | `/barber`, `BusinessSwitcher` | `/barber` of active business | `requireCap(cap, { business })` |
| Manager / reception / barber | Active membership in a business | shared workspace | active business root | role grants + per-member `perms` overrides |
| Platform admin | `users.role = admin` | `/admin` | `/admin` dashboard | `requireAdmin()` inside every `/api/admin/**` |

**Role ladder (most privileged first):** `owner` → `manager` → `reception` →
`barber`. A per-membership `perms` entry overrides the role grant in **either**
direction; an explicit `false` on your own chair still wins.

---

## 3. Invariants — true in every flow below

1. **Telegram only.** No email, SMS, Login Widget, `/mini` route or second
   account. Session secret is the HttpOnly `icone_session` cookie; no client SDK
   session, no tokens in `localStorage`.
2. **The server is the authority.** Availability, prices, durations, business
   state and permissions are re-read on every write. The client draft is only a
   suggestion. Booking prices resolved once in `lib/domain/pricing.ts`, stored
   on the row; no discounts, promotions, commission or online payment.
3. **One status vocabulary** (`lib/domain/types.ts`): `pending`, `confirmed`,
   `rejected`, `cancelled`, `done`, `noshow`. Holding a slot = `isHolding()`
   (`pending`/`confirmed`); a CRM visit = `isVisit()` (also `done`).
4. **One business root** (`activeBusiness()` in `lib/domain/access.ts`): owned
   business → owner/manager membership → first membership, each tier sorted.
   Independent barbers have no business root. `BusinessSwitcher` cookies are
   UI-only and never change authorization.
5. **Time in Asia/Tashkent.** Dates `YYYY-MM-DD`, times minutes from midnight;
   server clock `lib/domain/time.ts`, browser clock `lib/client/date.ts`. Lead
   time 30 min, horizon 60 days (constants in `lib/domain/availability.ts`).
6. **Every write is guarded and rate limited.** Same-origin check, `requireUser`
   / `requireCap` / `requireAdmin`, `lib/rate-limit.ts` Appwrite-backed counters.
7. **Every notification is localised and preference-aware.** Inbox row always;
   Telegram only where configured and enabled. Direct chat messages stay inbox
   only to avoid one-message-per-alert delivery (`lib/domain/notify.ts`).
8. **Every data view has** loading skeleton, empty, error and success states;
   sensitive views also a permission state (`docs/DESIGN-SYSTEM.md`).
9. **No fake data in production.** Only real profiles, services and places.

---

## 4. Flow A — Sign-in and identity (every actor)

Same flow everywhere: the web, a deep link, or any page of the Telegram Mini App.
The whole site *is* the Mini App — there is no separate mini route.

```mermaid
flowchart TD
  A[Open a page] --> B{Signed initData from Telegram}
  B -->|yes| C[POST api/auth/telegram/mini]
  C --> D[Resolve tg id and create session]
  B -->|no| E[Sign in page]
  E --> F[Tap Share phone]
  F --> G[POST api/auth/phone/start]
  G --> H[Bot asks for Telegram contact]
  H --> I[Bot stores phone plus 4 digit code on otp user]
  I --> J[icone_otp HttpOnly cookie]
  J --> K[Member enters code where requested]
  K --> L[POST api/auth/phone/verify]
  L --> M{Constant time check}
  M -->|ok| N[Create tg account plus session]
  N --> O[icone_session HttpOnly cookie]
  M -->|fail| P[5 tries then 5 minute expiry]
  O --> Q[Delete temporary otp user]
  Q --> R[Continue to next path]
```

1. **Web / deep link** — `/sign-in` (or `?next=` target) → **Share phone** →
   `POST /api/auth/phone/start` creates a temporary `otp_<nonce>` user, asks the
   bot for the contact with one tap. The bot writes the phone **and** a 4-digit
   code to that temporary user's prefs. Only the opaque request id goes into the
   HttpOnly `icone_otp` cookie; the code never reaches the browser.
2. **Verify** — the code is entered where it was requested →
   `POST /api/auth/phone/verify` checks it in constant time, allows **5 tries**
   within **5 minutes**, then creates the `tg_<id>` account/session and deletes
   the temporary user. Manual phone typing is the same path, only a fallback.
3. **Mini App** — any page receives signed `initData` →
   `POST /api/auth/telegram/mini` signs the member in automatically. The in-app
   contact button (`/api/auth/telegram/phone`) saves the phone on the **same**
   `tg_<id>` account.
4. **Deep links** — `?next=` carries a protected URL through sign-in;
   `lib/next-path.ts` allows local paths only and rejects loops and protocol-
   relative URLs. The canonical booking draft URL survives a full reload.
5. **After sign-in** — `getActor()` resolves profile, barber row, memberships,
   `owns` and `summary.active`. A suspended profile is treated as no session.
   `/api/auth/logout` clears the cookie; historical bookings are never deleted.

---

## 5. Flow B — Customer: discover

1. **Search** — the header dialog and `/book` use the one component
   `components/search/search-results.tsx` (`GET /api/search?q=`). Uzbek/Russian
   aware. Rows link to `/b/<slug>`; "all results" → `/book?q=…`.
2. **One surface** — `/book` holds the venue/professional toggle, filters, day
   tabs, result list, sticky OpenStreetMap (`MapCanvas`) and the booking sheet.
   There is no separate directory, map or service catalogue page.
3. **Public profile** — `/b/<slug>` is the single shareable booking link.
   `resolveBookingTarget()` (`lib/domain/booking-link.ts`) maps:
   - business slug → `/book?business=<id>&any=1` (+ `branch` when a real primary
     branch exists) — "any qualified employee";
   - professional slug → `/book?barber=<id>` — that chair;
   - unknown / draft / suspended → **404**.
   Legacy `/barbers/<id>` and `/shop/<slug>` still resolve.
4. **Profile content** — bio, services with resolved prices, portfolio, reviews,
   facilities, location and the primary Book action (per-service or per-employee
   links are secondary).
5. **Favorites** — a signed-in member can save/unsave professionals
   (`/favorites`, `/api/favorites`); the list is a quick route back to `/b/<slug>`.

---

## 6. Flow C — Customer: book (public until confirm)

```mermaid
flowchart TD
  S[Open canonical draft URL] --> T[DraftSync restores draft from params]
  T --> U[Browse services and live availability]
  U --> V[Tap Confirm]
  V --> W{Cached api me says signed in}
  W -->|guest or 401| X[Sign in with next equal to draft URL]
  X --> Y[Draft restored from URL]
  Y --> V
  W -->|signed in| Z[POST api bookings]
  Z --> AA[requireUser and revalidate everything]
  AA --> AB{All checks pass}
  AB -->|no| AC[409 or 400 with code, pick another time]
  AB -->|yes| AD[Insert booking row]
  AD --> AE{Post insert race check}
  AE -->|lost| AF[Cancel own row and return slot_taken]
  AE -->|won| AG[Log created and link customer]
  AG --> AH[Notify customer and staff]
  AH --> AI[Booking appears in My visits and staff calendar]
```

**Step by step**

1. **Draft** — `/book?business=<id>&branch=<id>&any=1&services=<id>&services=<id>&date=<YYYY-MM-DD>&start=<minutes>&note=<text>`.
   `DraftSync` (`components/booking/draft-sync.tsx`) hydrates the Zustand draft
   from the URL; client-side hops keep it in the store. No session state in URL.
2. **Services** — one or several, in performance order. Prices shown are the
   employee-specific resolved prices (`offers` first, legacy `empser` fallback).
3. **Availability** — `GET /api/availability`:
   - `?barber=&date=&services=` → real free starts for one chair; multiple
     `services` params are combined into one visit duration;
   - `?any=1&business=&branch=&date=&services=` → first available qualified
     employee, balancing workload across the team.
   Computed server-side from working hours, recurring breaks, date exceptions,
   service duration + buffer, busy `pending`/`confirmed` bookings, employee
   qualification and branch assignment. Inactive professionals and retired
   services are rejected before slot work. `LEAD_MINUTES = 30`, `HORIZON_DAYS = 60`.
4. **Confirm gate** — the form checks cached `/api/me`. A guest, or an expired
   session caught from the `401` on `/api/bookings`, is sent to
   `/sign-in?next=<encoded canonical draft URL>`; after sign-in the draft is
   restored from the params. Browsing never grants booking rights.
5. **Server write** — `POST /api/bookings` → `requireUser` → `book()`
   (`lib/domain/booking.ts`) re-reads date, services, offers, barber, business and
   branch state, recomputes duration/end, rejects too-soon starts, checks
   `isFree()`, and rejects an overlapping visit for the same customer anywhere.
6. **Status at creation** — `forceStatus` for staff walk-ins, otherwise
   `barber.confirm ? "pending" : "confirmed"`. A shop usually opens with
   `any=1`; an explicit `barber=<id>` link opens that chair.
7. **Insert, then verify** — the row stores `user`, `client`, `barber`, `service`,
   `items` (JSON snapshot), `business`, `branch`, `date`, `start`, `end`, `price`,
   `status`, `source`, `note`, `innote`, `createdby`. Because Appwrite has no
   transactions, **every competing insert is written first**, then exactly one
   deterministic winner survives: earliest `created`, then lowest `$id`. Losers
   are set to `cancelled` with an `apptlog` conflict row — never silently deleted.
   The same rule resolves two overlapping visits by one customer at two chairs.
8. **History & CRM** — `apptlog` gets a `created` row; the canonical per-business
   `customers` record is found or upserted and linked to `bookings.customer`
   (best effort — a storage hiccup cannot undo a confirmed booking).
9. **Notifications** — customer gets `booked` (if pending) or `confirmed`, with
   a link to `/bookings/<id>`. Staff audience is the chair owner plus active
   `owner`/`manager`/`reception` memberships (`businessAudience`) and receives
   `booked`. Delivery failures are logged, never rolled back.
10. **Result** — the booking appears in the customer's **My visits** and in the
    professional's calendar immediately; the slot is now busy for everyone.

---

## 7. Flow D — Customer: manage a visit

| Action | Where | Trigger / rule | What happens |
| --- | --- | --- | --- |
| List visits | `/bookings` | signed-in member | own bookings, holding and history, resolved names |
| Detail | `/bookings/<id>` | owner, staff or admin | booking + append-only `apptlog` trail, review state |
| Cancel | detail / list | owner only; `pending`/`confirmed`; **≥120 min** before start on the same day, or any time on a later day | `cancelByCustomer()` → `cancelled`, `apptlog kind=customer`, slot released, `matchWaitlist()`, notify customer and staff |
| Reschedule | detail | owner or staff | `reschedule()` re-checks target slot with the old row excluded, updates `date`/`start`/`end`, logs `rescheduled` with the previous value, notifies customer |
| Review | detail / public profile | completed visit, signed-in customer | customer selects 1–5 stars and may add a short note; `POST /api/reviews` writes a `reviews` row linked to booking and barber; staff can reply (`/api/barber/reviews`) |
| Too late to cancel | detail | <120 min | `409 too_late` — contact the barber; staff can still cancel on the customer's behalf |

**Staff status machine** (`lib/domain/appointment.ts`, enforced in
`PATCH /api/bookings/<id>`):

```mermaid
flowchart LR
  P[pending] -->|confirm| C[confirmed]
  P -->|reject| R[rejected]
  P -->|cancel| X[cancelled]
  C -->|complete| D[done]
  C -->|no show| N[noshow]
  C -->|cancel| X
```

- `done` is **historical**: real revenue and CRM visit, but it no longer holds a
  slot. `rejected`, `cancelled`, `noshow` are terminal and free the slot.
- Cancelling or rejecting calls `matchWaitlist()` for that chair.
- Transitions re-read the row, then append an `apptlog` claim: only a writer whose
  log row is the sole addition since its read may update the booking; whoever
  loses gets `409 transition_conflict`. A replay already in the target state is
  idempotent. Rejection/cancellation notify the customer (`rejected`/`cancelled`).

---

## 8. Flow E — Customer: the rest of the account

| Job | Route | What happens |
| --- | --- | --- |
| Account home | `/account` | name, role, sign-in method, links to visits / saved / messages / settings. No duplicated form or stats. `/customer` redirects with query preserved. |
| Profile | `/settings` | the **only** editable profile form: name, phone, avatar, locale, notification prefs. `/api/me`, `/api/settings`. |
| Language | header switcher | Uzbek default; Russian and English load as separate chunks. Copy from `lib/i18n/locales/*`, rendered with `<T k>` / `useT()`. |
| Inbox | `/notifications` | the only inbox; list/new/read, links into bookings, applications, invites. `/barber/notifications` redirects here. |
| Messages | `/messages` | conversations between user ids. `?barber=<id>` is resolved to that barber's user id; `?with=<id>` opens a thread directly. Opening clears that participant's unread counter. |
| Waitlist | `/waits`, `/api/waits` | ask for a window (1/3/7/14/30 days, preferred weekday, before-minute, note) instead of a fixed time. One open request per person per chair; row `open → notified → booked/cancelled/expired`. The app **never** books on their behalf — the notice deep-links to `/book` with the real service, date and slot prefilled, and a successful booking closes the notified row as `booked`. |
| Reports | `/api/reports` | report a user, review, booking, business or other → admin moderation queue. |
| Support | `/support`, `/api/tickets` | create a ticket (`open → answered → closed`) and read replies. |
| Help / legal | `/help`, `/legal/terms`, `/legal/privacy`, `/start` | static pages, no session lookup. |

---

## 9. Flow F — Become a professional (onboarding lifecycle)

```mermaid
flowchart TD
  A[Apply on become-barber] --> B[Choose model A or B once]
  B --> C[Open draft application]
  C --> D[Save progress any time]
  D --> E[Submit for review]
  E --> F[Admin reviews]
  F -->|approve| G[Publish public record]
  F -->|request info| H[Move to info and resubmit]
  F -->|reject| I[Rejected with reason, may resubmit]
  F -->|suspend| J[Suspended profile]
  G --> K[Role set to barber and workspace unlocked]
  H --> D
  I --> D
```

1. **Entry** — `/become-barber` (protected, `requireUser`). The only "Become a
   barber" entry is in shared navigation and the landing page. The model choice
   appears **once**, inside the application form: **A = independent barber**,
   **B = barbershop with a team**.
2. **Draft** — `openApplication()` creates one row per account (unique index on
   `user`). Everything typed is kept in the JSON `payload`, so an applicant can
   leave and resume. `saveDraft()` may omit any field mid-flow.
3. **Submit** — allowed from `draft`, `info` or `rejected`. State → `submitted`,
   `apptlog`-style `history` step appended, `audit` row written, and an optional
   admin Telegram alert includes the applicant's name/phone and review link.
   States:
   `draft → submitted → review → info → approved / rejected / suspended`
   (`pending` from legacy data reads as `submitted`).
4. **Admin decides** (`decideApplication()`, `/api/admin/applications`):
   - **approve** — the *only* moment a discoverable public record is created.
     Model A reuses an existing chair row or creates one, seeds hours and
     services. Model B creates the business, one primary "Main" branch, the
     owner's chair, shared catalogue assigned to that chair, hours, and an
     `owner` membership. Role is set to `barber`, notification `application.approved`
     (forced), audit row.
   - **request info** → `info` with a note, forced `application.info` notice;
     applicant edits and resubmits.
   - **reject** → `rejected` with reason, forced `application.rejected` notice;
     applicant may resubmit.
   - **suspend** → only from `approved`; public barber/business set to
     `suspended`, `active: false`, application `suspended`.
   `autoVerify` platform setting exists, but the configured default still routes
   applications through review. No verification badge before approval.
   The owner may also set the Appwrite application `state` directly to
   `approved` or `rejected`. After migration 8, the
   `functions/application-review` event function calls the protected internal
   hook, which performs the same publishing, role, audit and applicant
   notification effects. Deploy that function with the
   `databases.<database>.collections.applications.documents.*.update` event,
   `APP_URL=https://icone-uz.vercel.app`, and the same
   `APPWRITE_APPLICATION_HOOK_SECRET` configured in Vercel. Do not edit
   `consoleprocessed`; it is the one-time side-effect latch.

---

## 10. Flow G — Independent professional workspace (Model A)

1. **Root** — `homeForRole()` opens `/barber`, the single professional home.
2. **Workplace** (`/barber`) — today's bookings from `useAgenda`, monthly
   statistics from `/api/barber/analytics`, and the waitlist. Status changes go
   through `PATCH /api/bookings/:id` → `transition()` and the append-only
   `apptlog`.
3. **Bookings** (`/barber/bookings`) — every real appointment in one compact
   daily list with the same accepted status transitions.
4. **New booking** — the workplace button opens the one `AppointmentEditor` in
   a sheet. `POST /api/walkins` creates a real row with `source: walkin` and
   `forceStatus: confirmed`, linked to the canonical customer record.
5. **Manage** (`/barber/manage`) — services (`/api/barber/services`,
   `/api/barber/services/assign`), team, branches and portfolio in one page.
   Writes materialise an `offers` row first; inactive offer = unassignment.
   Image uploads go to `/api/uploads` and rows store file ids.
6. **Clients** (`/barber/clients`) — canonical customers per business with visit
   counts and private notes; review replies via `/api/barber/reviews`.
7. **Settings** (`/barber/settings`) — profile/business settings, buffer,
   auto-confirm, export, plus weekly hours, breaks and dated exceptions
   (`/api/staff/*`) in the same page at `#schedule`.

---

## 11. Flow H — Barbershop workspace (Model B)

```mermaid
flowchart TD
  A[Approved business] --> B[Business root resolved]
  B --> C[Switcher for owners and managers]
  C --> D[Branches and branch hours]
  A --> E[Shared service catalogue]
  E --> F[Assign to employees with price overrides]
  A --> G[Invite team members]
  G --> H[Invite pending 14 days]
  H --> I[Accept token or account invite]
  I --> J[Membership active with role and perms]
  J --> K[Workspace adapts to role]
  A --> L[Book by link with any=1]
  L --> M[First available qualified employee, workload balanced]
```

1. **Business root** — `activeBusiness(actor)` picks owned business → owner/
   manager membership → first membership, each sorted explicitly. Owners and
   managers see `BusinessSwitcher`; the choice lives only in plain
   `icone_business` / `icone_branch` cookies and never changes authorization,
   membership, booking context or price. Stale cookie values are ignored.
2. **Branches** (`/barber/manage`, `/api/barber/branches`) — locations with
   address, coordinates, primary flag, sort order and active flag; owner-managed
   branch hours through `/api/barber/branches/hours`. Bookings carry `branch`.
3. **Team** (`/barber/manage`, `/api/barber/team`) — owner/manager sends an invite
   addressed to an account or by phone/name. `createInvite()` issues an
   unguessable 48-hex token, `expires` after **INVITE_DAYS = 14**. The invitee sees
   account-addressed invites in `/invites`; a phone-only invite is claimed with
   its token. Accepting creates an **active membership** with a role and a chair/
   branch assignment; nobody ever shares credentials. Roles can change, perms
   can be overridden, members can be suspended/removed (`state: removed`,
   `active: false`) without touching historical bookings.
4. **Permissions** (`lib/domain/access.ts`) — every `/api/barber/**` and
   `/api/staff/**` call goes through `requireCap(capability, scope)`. Own =
   full chair control; shop staff are limited by role grants + `perms`.
   Independent barbers never see team, branch or business tools.
5. **Shared catalogue** — one business service list; each employee's effective
   price/time comes from `offers` (legacy `empser` mirror). The customer sees and
   pays the assigned employee's price at the shop — there is no platform-wide
   price, discount or commission.
6. **Booking** — business `/b/<slug>` opens `any=1`, so availability picks the
   first qualified employee and balances workload; an explicit barber slug
   targets one chair. Shops may set `confirm: true` so requests start `pending`.
7. **Waitlist** (`/api/barber/waits`) — staff see open requests for their
   chair/business and can act on them; automated matching runs in the cron.

---

## 12. Flow I — Platform admin

Every `/api/admin/**` route calls `requireAdmin()` first and writes `audit` for
sensitive changes. `/admin` is a separate, guarded application.

| Queue | Route | Decision / action |
| --- | --- | --- |
| Dashboard | `/admin`, `/api/admin/dashboard` | counts and overview |
| Applications | `/admin/applications`, `/api/admin/applications` | approve / reject / request info / suspend via `decideApplication()` |
| Professionals | `/admin/barbers`, `/admin/professionals`, `/api/admin/professionals` | verification badge, suspension, state |
| Users | `/admin/users`, `/api/admin/users` | account view/suspend; history kept |
| Bookings | `/admin/appointments`, `/api/admin/appointments` | cross-platform view and decisions (`?days=` keeps analytics view) |
| Reviews | `/admin/reviews`, `/api/admin/reviews` | hide/reveal, state |
| Reports | `/admin/reports`, `/admin/moderation`, `/api/admin/reports` | `open → review → resolved/rejected`, with `?state=` filter |
| Tickets | `/api/admin/tickets` | reply and close support requests |
| Reference data | `/api/admin/places`, `/api/admin/categories`, `/api/admin/services` | regions/cities/districts, categories, catalog oversight |
| Settings | `/admin/settings`, `/api/admin/settings` | only `applicationsOpen`, `autoVerify`, `notice` |
| Announcements | `/api/admin/announcements` | platform notices |
| Audit | `/api/admin/audit` | append-only trail with filters |

---

## 13. Flow J — Automated / system jobs

### 13.1 Reminders — `/api/cron/reminders`

Called daily at **06:00 UTC** by `.github/workflows/reminders.yml` with the
`CRON_SECRET` repo secret. Handler never exports `runtime`. `runReminders()`
(`lib/domain/reminder-run.ts`):

1. Find tomorrow's `pending`/`confirmed` bookings; skip non-Telegram users.
2. `ensureReminder()` queues one row per booking with a **unique index on the
   booking**. A reschedule refreshes the existing row instead of adding a second.
3. Deliver every still-pending reminder due by tomorrow: `notify()` writes the
   localised inbox row, attempts Telegram if the member's `reminder` preference
   is on, then `markSent()` closes the row **immediately**. Repeated runs cannot
   send twice; a cancelled booking is closed and skipped.
4. `reconcileBookings()` sweeps interrupted insert-then-verify races and closes
   all but the deterministic winner, with an audit row.
5. `expireWaits()` closes expired waitlist rows; `matchWaitlist()` announces
   newly satisfied windows.

### 13.2 Notification delivery — `lib/domain/notify.ts`

Inbox row first, Telegram second. Four preference categories: `booking`,
`reminder`, `waitlist`, `business`. Application decisions and invites are
**forced** (always delivered). Copy lives in 3 languages in one place; Telegram
messages carry an absolute deep link built from `NEXT_PUBLIC_APP_URL` and never
extra personal data.

### 13.3 Concurrency and no-double-booking

- Appwrite has no transactions: insert-then-verify with a deterministic winner,
  then cancel the losers (never delete).
- Status transitions use the append-only `apptlog` as a best-effort claim;
  concurrent writers get `409`, replays are idempotent.
- `reconcileBookings()` is the safety net for a worker that died mid-insert.

---

## 14. Notification matrix — trigger → who → what

| Trigger | Key | Recipient | Where it shows |
| --- | --- | --- | --- |
| Booking created, auto-confirmed | `confirmed` | customer | inbox + Telegram (booking pref) |
| Booking created, awaiting approval | `booked` | customer + chair owner + owner/manager/reception | inbox + Telegram |
| Staff confirms | `confirmed` | customer | inbox + Telegram |
| Staff rejects | `rejected` | customer | inbox + Telegram |
| Customer or staff cancels | `cancelled` | customer (+ staff when customer cancels) | inbox + Telegram |
| Reschedule | `rescheduled` | customer | inbox + Telegram |
| Tomorrow's visit (cron) | `reminder` | customer | inbox + Telegram (reminder pref) |
| Slot opened in waitlist window | `waitlist` | waiting customer | inbox + Telegram (waitlist pref) |
| Application approved/rejected/info | `application.approved` / `.rejected` / `.info` | applicant | forced inbox + Telegram |
| Team invitation | `invite` | invitee | forced inbox + Telegram |
| Invite accepted | `team.joined` | new member | inbox + Telegram |
| New barber application | best-effort alert | configured admin chat | Telegram alert with applicant details and review link (optional `TELEGRAM_ADMIN_CHAT_ID`) |
| New direct message | `message` | thread partner | in-app inbox only |
| New professional, welcome | `welcome` | approved member | inbox + Telegram |

---

## 15. State dictionaries (the single source is `lib/domain/types.ts`)

| Thing | States | Meaning |
| --- | --- | --- |
| Booking | `pending`, `confirmed`, `rejected`, `cancelled`, `done`, `noshow` | holding = pending/confirmed; visit = pending/confirmed/done; dismissed = cancelled/rejected/noshow |
| Appointment source | `online`, `walkin`, `phone`, `manual` | walk-ins/phone/manual are real blocking rows |
| Application | `draft`, `submitted`, `review`, `info`, `approved`, `rejected`, `suspended` | editable again from draft/info/rejected |
| Professional / business | `draft`, `active`, `suspended` (business also `review`) | only active + verified is discoverable/bookable |
| Membership | `invited`, `active`, `suspended`, `removed` | only active memberships grant access |
| Team role | `owner`, `manager`, `reception`, `barber` | grants plus per-member `perms` overrides |
| Invite | `pending`, `accepted`, `declined`, `revoked`, `expired` | `expired` computed after 14 days |
| Waitlist | `open`, `notified`, `booked`, `cancelled`, `expired` | never auto-books |
| Reminder | `pending`, `sent` | closed before send attempt for idempotency |
| Notification | `new`, `read` | inbox state |
| Report | `open`, `review`, `resolved`, `rejected` | moderation queue |
| Ticket | `open`, `answered`, `closed` | support lifecycle |
| User | `active`, `suspended` | suspended cannot sign in or receive new bookings |

---

## 16. Route map — where it happens

### Public pages
`/` · `/start` · `/help` · `/legal/terms` · `/legal/privacy` · `/sign-in` ·
`/book` · `/b/<slug>` · `/barbers/<id>` · `/shop/<slug>`

### Member pages
`/account` (`/customer` redirects) · `/settings` · `/bookings` ·
`/bookings/<id>` · `/favorites` · `/notifications` (`/barber/notifications`
redirects) · `/messages` · `/waits` · `/support` · `/invites` · `/become-barber`

### Professional workspace
`/barber` · `/barber/bookings` · `/barber/manage` · `/barber/clients` ·
`/barber/settings`

Legacy `/agenda/*`, `/barber/services`, `/barber/customers`, `/barber/portfolio`,
`/barber/team`, `/barber/branches` and `/barber/analytics` forward to these five
with their query string; `/barber/notifications` forwards to `/notifications`.

### Admin
`/admin` · `/admin/users` · `/admin/barbers` · `/admin/applications` ·
`/admin/appointments` · `/admin/reports` · `/admin/moderation` · `/admin/settings`

### API families
`/api/auth/*` · `/api/bookings/*` · `/api/availability` · `/api/barbers/*` ·
`/api/services/*` · `/api/reviews` · `/api/search` · `/api/me` ·
`/api/settings` · `/api/favorites` · `/api/notifications` · `/api/messages` ·
`/api/applications` · `/api/waits` · `/api/walkins` · `/api/invites` ·
`/api/reports` · `/api/tickets` · `/api/uploads` · `/api/barber/*` ·
`/api/staff/*` · `/api/admin/*` · `/api/telegram/webhook` ·
`/api/cron/reminders` · `/api/health`

---

## 17. Failure and edge-case rules

| Situation | Result |
| --- | --- |
| Guest taps Confirm | redirect to `/sign-in?next=<draft URL>`, draft restored |
| Session expired mid-booking | `401` from `/api/bookings` → same sign-in path |
| Slot taken between load and submit | `409 slot_taken` → pick another time; post-insert loser cancelled |
| Two overlapping bookings for one customer | `409 already_booked`; later insert cancelled |
| Two staff change one booking at once | one wins, other `409 transition_conflict` |
| Cancel <120 min before visit | `409 too_late`; contact the barber |
| Unknown / draft / suspended `/b/` target | 404 |
| Inactive professional, retired or unassigned service, closed branch | not bookable |
| Date outside 60-day horizon or start <30 min away | `400 bad_date` / `409 too_soon` |
| Missing capability | `403 forbidden` from `requireCap` |
| Suspended account or professional | no session / no new bookings; history preserved |
| Invite older than 14 days | `expired`; token must be reissued |
| Telegram delivery failure | inbox row still written; reminder row closed; failure logged |
| Appwrite hiccup linking customer | booking stands; error logged, best effort |
| Unknown legacy booking status | normalised on read (`booked`/`accepted` → `confirmed`, `cancel` → `cancelled`); history never rewritten |
| Stored `icone_business` / `icone_branch` cookie no longer valid | silently ignored; stable root rule wins |
