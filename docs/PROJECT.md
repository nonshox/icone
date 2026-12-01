# icone — project map

For the end-to-end behaviour of every actor (customer, professional, team roles,
admin and the automated jobs), see [WORKFLOW.md](WORKFLOW.md) — the system
workflow and mindmap.

icone is a barber booking and business management platform for Uzbekistan. One
person is one Telegram account (`tg_<telegram_id>`); there is no email, SMS,
Login Widget or separate mini app route. Production:
<https://icone-uz.vercel.app>.

## Product surfaces

1. **Customer app** — mobile-first discovery, search, map, public profiles,
   favorites and a complete, server-validated booking flow.
2. **Professional workspace** — one app that adapts to the account:
   - *Model A, independent barber:* profile, services, prices, calendar,
     customers, portfolio, hours, settings and operational statistics, with no
     team interfaces.
   - *Model B, barbershop:* business profile, employees, roles and permissions,
     invitations, branches, shared services with per-employee overrides,
     multiple calendars, CRM, analytics and operational settings.
3. **Platform admin** — separate, guarded application for users, professionals,
   businesses, applications, bookings, reviews, reports, support, reference
   data, settings and audit logs.

A single account is both customer and professional. There is no online payment,
commission, advertising, promotion or mandatory subscription. The architecture
is subscription-ready but the product works fully without billing.

## What exists

- **Domain layer** (`lib/domain/*`): accounts and capabilities, professionals,
  businesses, branches, memberships/invites, catalog, schedules, availability,
  booking, appointments/CRM, discovery, reviews, notifications, Telegram
  reminders, waitlist, onboarding applications, stats and admin operations.
- **Auth:** one-tap phone sharing from web or Telegram; a 4-digit code from the
  bot, verified where it was requested. An HttpOnly cookie holds the request id;
  the code lives briefly in an `otp_<nonce>` user's prefs. Inside the Telegram
  Mini App, signed `initData` signs the member in on any page.
- **Notifications:** booking, reminder, waitlist, application and team-invite
  alerts use Telegram when appropriate. Direct chat stays in the in-app inbox
  without sending a Telegram message for every message.
- **Reminders:** `/api/cron/reminders`, called daily at 06:00 UTC by
  `.github/workflows/reminders.yml` with `CRON_SECRET`. Idempotent.

## Canonical routes and redirects

Old bookmarks and deep links keep working; new links always use one destination.

| Surface | Canonical | Notes / compatibility |
| --- | --- | --- |
| Account home | `/account` | `/customer` redirects there (query string preserved) |
| Profile settings | `/settings` | the only editable profile form |
| Inbox | `/notifications` | `/barber/notifications` redirects there (query preserved) |
| Shareable booking link | `/b/<slug>` | Opens a barber or shop booking draft |
| Public profiles | `/barbers/<id>`, `/shop/<slug>` | Separate pages with profile and booking actions |
| All discovery + booking | `/book` | the only directory, map and service surface |
| Professional application | `/become-barber` | Model A default, Model B is one explicit option |

`/account` is a summary — name, role, sign-in method and links to visits,
saved, messages and settings. It does not repeat the settings form or booking
stats. Customers get one quiet "Become a barber" link; professionals get a
direct return to their workspace. The model choice appears once, inside the
application form.

## Navigation

`lib/navigation.ts` is the single source of truth for links. `navSections` are
filtered by `visibleNavSections()` for the one menu sheet; groups marked
`footerOnly` (help, legal, Telegram) render in `footerSections` only. Discovery
is not a link group: `/book` is the only directory, map and service surface,
reached from the landing controls, the navbar search dialog and the bottom tab.
Labels are dictionary keys, never hard-coded copy. `SiteHeader` is mounted
exactly once, by `app/(site)/layout.tsx`, which also mounts the mobile bottom
bar: every screen except the bare `/sign-in`, `/start`, legacy `/customer` and
`/b/<slug>` redirects lives in that group. There is no role pill in the navbar.

The shared menu sheet renders single-link sections as direct rows (Admin).
Customer-facing links stay available to every account, including professionals;
professionals also get the five-link For barbers group. The group for the
current area opens by default. Professionals get a clear Customer / Barber
workspace switch at the top of the sheet. Help, legal and Telegram are
footer-only — no help/legal/Telegram groups or links in the menu. Theme stays
in the navbar; the UZ/RU/EN selector lives in the sheet and updates the store,
the HTML `lang` attribute and all translated copy in place.

The mobile bottom bar keeps four quick tabs and no second "More" sheet — the
top navbar's one menu sheet is the full link list. Only the active tab expands
into a labelled pill, with its label beside the icon. Customers see Home, Book,
Visits and Account; Saved remains available from Account and the menu.
Professionals see Today, Bookings, Clients and Manage; settings remain in the
menu. Admins keep their four admin tabs.

The workspace is five compact pages, all wrapped in `BarberShell` (page title
and business selector — no second tab strip or redundant workspace/customer
links):
`/barber` (today's work, monthly
statistics, waitlist), `/barber/bookings` (all appointments), `/barber/manage`
(menu, team, branches, portfolio), `/barber/clients` (CRM) and
`/barber/settings` (profile and chair hours). Old `/agenda/*` and single-tool
barber URLs redirect here with their query string; `homeForRole` opens `/barber`.

Profiles share one canonical booking link, `/b/<slug>`: a business slug opens
the "any qualified employee" booking draft, a professional slug opens that
chair's draft. `lib/domain/booking-link.ts` resolves both. Public profile pages
remain separate at `/barbers/<id>` and `/shop/<slug>`; discovery links open
those profiles, while explicit Book actions use `/b/<slug>`.

`/` is one focused screen: a short headline, one subtitle and one compact card
with the shared discovery location and time controls plus a single **Find
barbers** CTA. The CTA links to `/book` with `q`, `city`, `district`, `lat`,
`lng`, `radius`, `from`, `to` and `date` encoded; `/` renders no results,
rails, steps or FAQ. Header search and the embedded picker on `/book` use the
one query/result component in `components/search/search-results.tsx`: result
rows link to the public profile, and "all results" opens `/book?q=…`. The home
search bar sends the service or barber query to the same `/book` results.

## Source map

| Area | Files |
| --- | --- |
| App routes | `app/` |
| Shared UI | `components/ui/` (stock), `components/` (app-specific) |
| Home screen | `components/discovery/` — location/time controls and the `/book` link |
| Server data | `lib/domain/` — all Appwrite access goes through here |
| Client queries/state | `lib/api/`, `lib/store/` |
| Authorization | `lib/domain/access.ts`, `lib/api/guard.ts` |
| Auth | `lib/auth/`, `app/api/auth/`, `lib/domain/account.ts` |
| Translations | `lib/i18n/locales/*.ts` (copy), `lib/i18n/dictionaries.ts` (server map), `lib/i18n/translate.ts` (runtime), `components/i18n/t.tsx` |
| Schema setup | `scripts/setup-appwrite.mjs` |
| Telegram scripts | `scripts/telegram-*.mjs` |

## Metadata and language

Static metadata is resolved at build time and cannot see the visitor's stored
locale, so `lib/metadata.ts` and the root layout always use the Uzbek
dictionary. Page bodies switch language at runtime through `<T>`/`useT()`.
The browser bundle only contains the default locale; Russian and English load
as separate chunks on demand.

## Done means

`cmd /c "npm run typecheck"`, `cmd /c "npm run check:i18n"`,
`cmd /c "npm run lint"` and `cmd /c "npm run build"` all pass; light and dark
are checked; 390px is checked; every major workflow works end to end with real
data; no secrets or throwaway data remain; no decorative buttons or invented
analytics.

## Fresha stage 3 — business-root defaults (additive)

The professional workspace now treats the **business**, not the chair, as its
default root. `lib/domain/access.ts` exposes one stable resolver,
`activeBusiness(actor)` → `{ id, name, branch? }` (owned business, then
owner/manager membership, then first membership, each tier explicitly sorted),
plus the id-only helper `activeBusinessId(actor)`. `getActor().summary.active`
carries the resolved root. Owners and managers see a compact `BusinessSwitcher`
in the workspace header; its choice is stored only in plain
`icone_business` / `icone_branch` cookies and never mutates server data or
authorization.

Employee services are now read from `offers` first with the legacy
`services`/`empser` calculation as fallback; write paths materialise the offer
before mirroring to `empser`. Response shapes are unchanged. `scripts/migrate.mjs`
gains a read-only business-root report (businesses without an active owner
membership; barber rows whose business/branch disagrees with memberships). No
historical row is rewritten or deleted. See `docs/DATA.md` for the full rule.

## Customer surfaces — clean, minimal, customer-only

Customer screens are plain white (`bg-card`) cards with hairline borders,
generous spacing and quiet accents; no glass panels, gradients or workspace
tiles. One shared empty/error/loading style comes from
`components/ui/app-state.tsx` (`EmptyState`, `ErrorState`, `LoadingRows`).

`/account` is the customer home: next visit, recent visits, saved, messages,
waitlist and settings, with one quiet "Become a barber" text link and no
workspace links. Profile editing stays only on `/settings`, and the single
review form stays on the visit detail route. `/book` guides customers through service → professional ("Any available
professional" is the default for a shop link) → date/time → review and optional
details → confirmation; browsing is public and sign-in happens at confirm. The
progress steps allow returning to completed choices, and the summary stays
sticky above the mobile bottom bar. Discovery, map and
the service picker live on `/book`; public profiles (`/barbers/<id>`,
`/shop/<slug>`) show Book, Message, Favorite and Share and link back to
`/book?q=…`. Result cards show distance, price, next slot and directions. A
clicked map marker opens a Fresha-style card with rating, reviews, price and a
photo carousel (public portfolio images load on demand for professionals).
Support shows one ticket form plus public channels; the report form is a
secondary collapsed section.

## Home — one line, three things

`/` is deliberately a single screen: header, a short headline and subtitle, one
rounded search bar and a trust line, then the footer. The bar holds exactly
three segments in one row on desktop (stacked on mobile):

- **Service** — a plain input with five live suggestions from
  `/api/search?q=…&limit=5`; clicking one sets the query.
- **Location** — device position or a manual region/district pick. A successful
  fix is resolved through `/api/geocode?lat=&lng=`; if that lookup fails the
  nearest seeded place is used. The trigger always shows a place label, never
  raw coordinates. Radius is optional; when selected it uses the region center
  or more precise device coordinates. Barber applications and professional
  settings use the shared region/district picker and a draggable map center to
  save exact profile coordinates; submitting a new application requires a
  valid map pin.
- **Time** — Today/Tomorrow and the 08–12, 12–17, 17–22 windows.

A charcoal **Search** button is the only way out: it links to `/book` with
`q`, `city`, `district`, `lat`, `lng`, `radius`, `from`, `to` and `date` encoded.
The date comes from `useShopDate()`, so no clock is read during render. There
are no results, rails, steps or FAQ on the home screen. `components/discovery/`
owns the main component, its three pickers and the local shadcn-style popover
wrapper (the stock `components/ui` set is unchanged).
