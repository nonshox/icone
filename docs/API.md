# API conventions

Route handlers validate requests, resolve actors through `lib/api/guard.ts`,
call `lib/domain/*`, and return `{ ok: true, ... }` or a standard
`{ ok: false, error: { message, code } }` response. They never query Appwrite
directly or export `runtime`. Mutations check same-origin and use rate limits.

## Public and member routes

| Route | Purpose |
| --- | --- |
| `GET /api/barbers`, `GET /api/barbers/:id` | Active solo-barber directory and public profile |
| `GET /api/services` | Active service catalogue |
| `GET /api/places` | Uzbekistan location hierarchy (regions; `?parent=<id>` loads districts/cities/villages) + service categories |
| `GET /api/availability?barber=&date=&services=` | Server-computed availability and quote for one barber |
| `GET /api/health` | Readiness probe |
| `POST /api/client-errors` | Rate-limited client error/perf telemetry intake (sanitized; no secrets/tokens) |
| `POST /api/auth/phone/start`, `POST /api/auth/phone/verify` | Telegram phone-code sign-in |
| `POST /api/auth/telegram/mini`, `POST /api/auth/telegram/phone` | Mini App sign-in and phone save |
| `GET/POST /api/bookings`, `GET/POST/PATCH /api/bookings/:id` | List, create, read, cancel and reschedule bookings |
| `POST /api/reviews`, `GET /api/reviews?barber=` | Booking-verified reviews |
| `GET/PATCH /api/me`, `/api/settings`, `/api/favorites`, `/api/notifications`, `/api/messages` | Account, preferences and inbox |
| `GET/POST /api/applications` | Solo-barber onboarding |
| `POST /api/hooks/applications` | Protected Appwrite application event bridge |
| `GET /api/search?q=` | Solo-barber discovery |

`/book` is public until confirmation. Availability, service eligibility,
duration, price and slot contention are checked on the server. Booking history
and status transitions remain intact. A walk-in is a real booking row that
blocks the same calendar as an online booking.

## SEO & AI-SEO (non-`/api`)
- `GET /sitemap.xml`, `GET /robots.txt` (AI crawlers allowed on public content; private/admin disallowed). Includes public `/barbers/[id]/services/[serviceId]` + `/barbers/[id]/portfolio`.
- **Public SEO routes**: `GET /barbers/[id]/services/[serviceId]` (`Service`+`Offer`+`BarberShop`+`BreadcrumbList`, canonical/OG/Twitter) and `GET /barbers/[id]/portfolio` (`ImageGallery`, canonical/OG/Twitter); `GET /barbers/[id]`, `GET /services/[slug]`, `GET /blogs/[slug]`.
- `GET /llms.txt` — AI/LLM (GEO/LLMO) markdown index of canonical public pages + services + schema links.
- `GET /opengraph-image`, `GET /twitter-image`, `GET /barbers/[id]/opengraph-image` — Next.js `next/og` generated 1200×630 images.
- `GET /manifest.webmanifest`.

## Barber workspace

Barber routes are capability-gated against the signed-in barber's own profile.
The workspace supports the barber's services, hours, breaks, appointments,
walk-ins, customers, reviews, analytics, profile and portfolio. `/api/staff`
routes that remain operate only on the current solo barber's calendar.

Business/team/branch endpoints and interfaces have been removed. Legacy
business-linked profiles cannot be used to create solo-barber bookings,
walk-ins or services.

## Platform admin

`/api/admin/**` calls `requireAdmin()` first. Admin operations include
applications, independent barber verification/state, places, moderation,
support, audit and platform settings. New service rows must belong to a solo
barber. Existing legacy business data is retained but is not managed by the
solo product.

## Booking links and URL state

`/b/<slug>` resolves a published solo barber and redirects to `/book` with
`barber=<id>`. The booking URL can carry repeated `services`, `date`, `start`
and optional `note`, along with discovery filters such as `q`, `city`,
`district` and `sort`. Invalid draft fields are discarded. `barber` is the only
provider target; business, branch and team-selection parameters are not part
of the booking contract.

Guests can choose services and view real availability. On confirmation, a
guest is redirected through `/sign-in` with the current booking URL preserved.
The booking API requires a session and revalidates the target, price and slot.

## Other routes

| Route | Purpose |
| --- | --- |
| `POST /api/support`, `GET/PATCH /api/admin/support` | Support requests and moderation |
| `GET/PATCH /api/admin/settings` | Platform settings |
| `GET /api/admin/places` | Location directory |

| `POST /api/walkins` | Solo-barber walk-in booking |
| `GET/POST/DELETE /api/barber/schedule/hours`, `GET/POST/DELETE /api/barber/schedule/breaks`, `GET/POST/DELETE /api/barber/schedule/days` | Own calendar hours, breaks and day overrides |
| `POST /api/uploads` | Authenticated Appwrite Storage upload |
| `GET /api/geocode?lat=&lng=` | Reverse geocoding |
| `GET /api/cron/reminders` | Protected, idempotent reminder job |

There are no payment, commission or subscription endpoints.
