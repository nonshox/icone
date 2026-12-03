# Product workflows

Icone is a solo-barber booking product. Public flows and new writes target an
independent barber profile; there is no shop, branch, staff or membership
workflow. Business/team collections and historical bookings are retained in
Appwrite for compatibility, not exposed as new product features.

## 1. Sign-in

```mermaid
flowchart LR
  A[Visitor] --> B[Share Telegram phone]
  B --> C[Bot sends short code]
  C --> D[Enter code]
  D --> E[Single tg_id account]
  F[Telegram Mini App] --> G[Verify signed initData]
  G --> E
```

Web phone verification uses a temporary OTP user and an HttpOnly request
cookie. The code expires after five minutes, permits five attempts, and is
deleted after successful sign-in. Mini App authentication works from any page.
The session is stored in the HttpOnly `icone_session` cookie; no browser-side
Appwrite session or local-storage token is used.

## 2. Discover and book

```mermaid
flowchart LR
  A[Open /book] --> B[Search solo barbers]
  B --> C[Choose barber and service]
  C --> D[See live available times]
  D --> E[Review server quote]
  E --> F{Signed in?}
  F -- No --> G[Sign in and restore draft]
  G --> H[Confirm booking]
  F -- Yes --> H
  H --> I[Server revalidates and stores booking]
```

Discovery and availability are public. The server verifies active solo barber,
service eligibility, price, duration, date and slot on submission. A booking
is a single barber appointment; service selections are resolved into one visit
duration. Guests retain their booking draft through sign-in in URL parameters.

`/b/<slug>` resolves to the solo barber and redirects to `/book?barber=<id>`.
Legacy business-linked profiles are not discoverable or bookable, and
business/branch/team parameters are not valid booking targets.

## 3. Become a barber

```mermaid
flowchart LR
  A[Signed-in member] --> B[Submit solo profile application]
  B --> C[Admin review]
  C -->|Approve| D[Publish independent barber profile]
  C -->|Reject or request changes| E[Notify applicant]
  D --> F[Barber workspace]
```

The application has one provider type. Approval publishes a standalone barber
profile; it does not create a business, branch or staff membership. Existing
Telegram authentication and account identity are unchanged.

## 4. Barber workspace

The barber workspace is scoped to the signed-in barber's own row. It supports:

- Appointments, calendar hours, breaks and date exceptions.
- Service menu, price and duration.
- Public profile, portfolio and review replies.
- Customer history, analytics, exports and waitlist.
- Walk-ins, stored as real bookings that block online slots.

All writes are authorized server-side against the actor's own barber id.
Historical booking records are not rewritten when profile or service data
changes.

## 5. Administration

Platform admins review applications and manage independent barber profiles,
moderation, support, audit records, service locations and platform settings.
Admin service creation requires a solo barber. Admin routes do not provide
business, branch, invitation or team management.

## 6. Reminders and history

The daily reminders workflow calls `/api/cron/reminders` with `CRON_SECRET`.
Reminder state is persisted before sending so repeated runs do not send twice.
Booking status changes append to `apptlog`; historical data is preserved.

## 7. Data compatibility

The solo conversion removes team-oriented routes and UI, not historical
Appwrite schema or business records. Business-linked barber rows are excluded
from new public booking flows. No destructive data migration is required.
See `docs/DATA.md` for collection and migration conventions.
