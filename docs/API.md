# API conventions

Route handlers are thin: validate input, resolve the actor through
`lib/api/guard.ts`, call a `lib/domain/*` function, return JSON. They never query
Appwrite directly and never export `runtime`. Errors use `lib/http.ts` as
`{ ok: false, error: { message, code } }`; success is `{ ok: true, ... }`.
Writes check the same-origin header and are rate limited.

## Public reads

| Route | Purpose |
| --- | --- |
| `GET /api/barbers`, `GET /api/barbers/:id` | bookable professionals and one public profile |
| `GET /api/services` | active services with resolved prices |
| `GET /api/places` | active regions, legacy cities, districts and service categories |
| `GET /api/availability?barber=&date=&services=` | real free slot starts for one professional; several `services` params are combined into one visit duration |
| `GET /api/availability?any=1&business=&branch=&date=&services=` | picks the first available qualified employee and balances workload across the team |
| `GET /api/health` | readiness probe |
| `GET /robots.txt`, `GET /sitemap.xml`, `GET /manifest.webmanifest` | crawler/PWA files |

Availability is computed on the server from working hours, breaks, date
exceptions, service duration and buffer, busy bookings (pending and confirmed),
employee qualifications and branch assignment. It rejects inactive
professionals and retired services before doing any slot work.

## Members

| Route | Purpose |
| --- | --- |
| `POST /api/auth/phone/start`, `POST /api/auth/phone/verify` | one-tap phone sign-in |
| `POST /api/auth/telegram/mini`, `POST /api/auth/telegram/phone` | in-app sign-in and phone save |
| `GET/POST /api/bookings`, `GET/POST/PATCH /api/bookings/:id` | create (one or several services), list, read, cancel and reschedule |
| `POST /api/reviews`, `GET /api/reviews?barber=` | write and read ratings |
| `GET/PATCH /api/me`, `/api/settings`, `/api/favorites`, `/api/notifications`, `/api/messages` | account and inbox (`GET /api/me` returns a clean guest payload, not 401) |
| `GET/POST /api/applications` | professional onboarding with save/resume |
| `POST /api/hooks/applications` | server-only Appwrite event bridge; requires `APPWRITE_APPLICATION_HOOK_SECRET` |

Members may cancel their own future bookings inside the cancellation window.
Only authorized staff can accept, reject, complete or mark a no-show. Status
history is appended to `apptlog` and never rewritten.
Customers can leave a one-to-five-star review with an optional short note only
after a completed booking. The note is limited to 280 characters, and each
booking can be reviewed once.

## Professional workspace

`/api/barber/**` and `/api/staff/**` are capability-gated through
`requireCap(capability, scope)`. An independent barber always controls their own
professional row; a team member is limited by their role and per-membership
overrides. Walk-ins are created through `bookWalkin` as real booking rows and
block online availability immediately.

## Platform admin

`/api/admin/**` calls `requireAdmin()` first. Every sensitive change writes an
entry to `audit`. Applications are decided through `decideApplication()`; no
verification badge appears before approval.

## Scheduled work

`/api/cron/reminders` is protected by `CRON_SECRET` and is idempotent: a
reminder row moves to `sent` before the Telegram message is attempted, so a
repeated run cannot send it twice.

## Booking deep links

There is one booking page, `/book`, and one shareable short link, `/b/<slug>`.
`resolveBookingTarget()` in `lib/domain/booking-link.ts` resolves a published
business by slug (or a bookable professional by slug, with a legacy document-id
fallback); unknown, draft or suspended targets return 404. Public result cards
and profile pages use `/b/<slug>` as their primary Book action and keep
per-service or per-employee links as secondary.

`bookingRedirectHref()` owns the only `/b/<slug>` → `/book` grammar. A shop
always redirects to `business=<id>&any=1` (plus `branch=<id>` when a real
primary branch exists); a professional redirects to `barber=<id>`. The short
link may carry draft fields — `services`, legacy `service`, `date`, `start`
and `note` — plus discovery context — `q`, `city`, `district`, `lat`, `lng`,
`radius`, `from`, `to`, `sort` — all forwarded unchanged so a shared link
arrives fully seeded in the same results view. Target scope wins: a `barber`
query on a short link is ignored.

`/book` now serves discovery and booking in one view, so its canonical URL
carries two groups of params in a single grammar:

```
/book?q=<text>&city=<label>&district=<label>&lat=<number>&lng=<number>&radius=<km>&from=<minutes>&to=<minutes>&date=<YYYY-MM-DD>&type=all|barber|shop&sort=<key>&limit=<n>&business=<id>&branch=<id>&any=1&services=<id>&services=<id>&start=<minutes>&note=<text>
```

Rules:

- The discovery group is the home screen's exact `/api/search` grammar:
  `q`, `city`, `district`, `lat`, `lng`, `radius`, `from`, `to`, `date`,
  `type`, `sort` and `limit`. Unknown or invalid values are ignored by the
  endpoint. `from`/`to` are minute-of-day bounds (0..1439) and both are
  required; one alone is ignored. The response remains
  `{ ok: true, results: SearchResult[] }` for every combination of filters.
  `date` also seeds the booking draft; day tabs write it into the query.
- `business`/`branch` scope the server's "any qualified employee" lookup;
  `any=1` is forced for a shop so availability works as soon as a service is
  picked. A draft target in the URL (or seeded via rebook) opens the booking
  sheet automatically; clicking a result card writes the same target params.
- `barber=<id>` is the legacy chair link and still opens that exact chair. An
  explicit barber wins over the shop's `any=1` default.
- `services` is repeatable (comma-separated values are also accepted); the
  older single `service=<id>` form stays supported.
- `date` must be a real `YYYY-MM-DD` and `start` an integer number of minutes
  from midnight inside a day; invalid values are dropped, never trusted.
- `note` is optional, capped at 200 characters, and carries the whole draft
  through sign-in.

`/book` is public until confirm: results, the map, services and live
availability work for guests. Only the final submit needs a session — a guest
goes to `/sign-in?next=<encoded /book?…>` and returns with the draft and the
discovery filters restored from those params (the ephemeral store keeps the
draft during client-side hops). All booking writes stay behind `requireUser`
in `/api/bookings`; the endpoint revalidates the target, prices and slot and
never trusts the draft.

## Moderation, support and platform operations

| Route | Purpose |
| --- | --- |
| `POST /api/reports` | member reports a user, review, booking or business |
| `GET/PATCH /api/admin/reports` | moderation queue (`?state=`) and decisions (`?days=` keeps the analytics view) |
| `POST /api/tickets`, `GET/PATCH /api/admin/tickets` | support requests and replies |
| `GET /api/admin/audit` | append-only audit trail with filters |
| `GET/PATCH /api/admin/settings` | platform switches and notice |
| `GET/PATCH /api/admin/professionals` | verification and suspension of professionals/businesses |
| `GET/POST/PATCH /api/admin/places` | regions, cities and districts |
| `POST/PATCH /api/barber/reviews` | public replies to reviews |
| `GET/POST/PATCH/DELETE /api/barber/team` | invitations, roles, permissions, members |
| `GET/POST/PATCH/DELETE /api/barber/branches` | locations and branch settings |
| `GET /api/barber/analytics` | scoped operational statistics |
| `GET /api/invites`, `POST/DELETE /api/invites` | invitations for the signed-in account |
| `GET/POST/DELETE /api/waits` | waitlist requests |
| `POST /api/walkins` | slot-blocking walk-in visits |
| `POST /api/staff/clone` | copy the weekly hours template onto next week |
| `GET/POST/DELETE /api/staff/breaks` | recurring weekly breaks for the actor's chair |
| `GET/POST/PATCH/DELETE /api/barber/services/assign` | employee service assignment and per-employee price/duration overrides |
| `GET /api/barber/waits` | waitlist requests for the actor's chair/business |
| `GET/POST/DELETE /api/barber/branches/hours` | owner-managed branch working hours |
| `GET /api/search?q=` | unified Uzbek/Russian-aware discovery for barbers and shops |

### `GET /api/search` query grammar

All filters are optional query params; unknown params and invalid numbers are
ignored, never rejected. The response is `{ ok: true, results: SearchResult[] }`
with the same result shape for every combination of filters.

| Param | Meaning |
| --- | --- |
| `q` | fuzzy text over name, title, skills, address and city (Uzbek/Russian spellings fold together) |
| `city`, `district` | canonical region and district labels; a region includes matching known legacy city names |
| `service` | service id or category/name text |
| `type` | `all` (default), `barber` (independent chairs) or `shop` (businesses with staff) |
| `verified` | `1` keeps only verified professionals |
| `open` | `1` keeps only professionals with a free 30-minute slot right now |
| `minPrice`, `maxPrice` | inclusive price bounds in UZS |
| `minRating` | inclusive lower rating bound |
| `lat`, `lng` | visitor coordinates; also enable distance scoring and `sort=nearest` |
| `radius` | km ceiling around `lat`/`lng`; ignored without a usable origin or when not positive |
| `from`, `to` | minute-of-day bounds (0..1439) for a real free slot on the next available date; both required, one alone is ignored |
| `sort` | `recommended` (default), `nearest`, `rating`, `price`, `soonest` or `reviews` |
| `limit` | page size, clamped to 1..100 (default 40) |

`radius` and `from`/`to` are hard filters: they remove rows, they do not change
the response shape. See `docs/DATA.md` ("Discovery filters") for exact semantics.
Selecting a region supplies its center for radius filtering; device location
provides a more precise center. Candidates without valid coordinates are
excluded from radius-limited results.

## Image uploads

`POST /api/uploads` accepts `multipart/form-data` (`file`, `folder`), requires a
session, checks the origin and rate limit, and returns
`{ ok: true, id, url }`. The `id` is stored in the row; the `url` is only a
preview hint. Storage is Appwrite; no image is ever passed through JSON.

## No payment endpoints

There is no `/api/payments`, no commission and no subscription check. Customers
settle directly with the barbershop in cash or by a private arrangement.

## Reverse geocoding

`GET /api/geocode?lat=<number>&lng=<number>` identifies a location without an
API key. Both coordinates are required and must be in range (`lat` -90..90,
`lng` -180..180); anything else returns
`400 { ok: false, error: { message, code: "invalid_coordinates" } }`.

The handler calls OpenStreetMap Nominatim server-side with an identifying
User-Agent built from public config and a five-second timeout. It folds the
returned `city`/`town`/`village`, state and district names against `/api/places`
(case, diacritics, apostrophes and Uzbek/Russian
spellings are ignored), so `Toshkent`, `Tashkent` and `Ташкент` all resolve to
the canonical region/city hierarchy. The response is
`{ ok: true, city, district, label, lat, lng }`: `city` and `district` are
canonical place names, ready to use as `/api/search` filters, `label` is a
short human-readable description, and `lat`/`lng` echo the validated input.
When no place matches, `city` and `district` are empty rather than guessed —
even for real addresses outside our dataset.

If Nominatim is unavailable or returns no address, the nearest seeded region
within 250 km is used instead; beyond that the response is still `ok: true`
with empty `city`/`district` and a descriptive `label`. Results are cached in
memory for 60 seconds by coordinates rounded to three decimals, and concurrent
requests for the same rounding share one upstream call. No key, token or
personal data is logged.
