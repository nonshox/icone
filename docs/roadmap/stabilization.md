# Stabilization roadmap

Status: historical proposal. Many Phase A and B items were implemented after it
was written; see the maintenance notes in `docs/architecture.md` for what is
current and what remains open.

Scope: turn the repository audit into an ordered, low-risk plan. The application
is functional and must stay working after every step. There is no rewrite, no
backend replacement and no schema change without a migration plan in this
roadmap.

How to read it: every item has a severity, an effort (S ≤ half a day, M 1–3
days, L 1–2 weeks, XL more for one engineer), a regression risk, a type and the
tests it needs. Verdicts in §1 use exactly these labels: **confirmed bug**,
**confirmed architectural problem**, **technical debt**, **potential issue
requiring further investigation**, **outdated/incorrect finding**.

## 0. Executive summary

The audit's core conclusion holds: icone is a working product whose main
weakness is the unfinished v1→v2 migration, not its feature set. Phase 2
validation refined that conclusion:

- 15 findings are confirmed bugs or confirmed architectural problems with
  direct user impact (broken professional actions, wrong booking data scopes,
  broken share links, hidden ratings, dead admin panels).
- 6 are technical debt (no-op audit, stubs, deleted tooling, duplicated
  helpers).
- 4 are potential issues that need investigation before any code is written
  (reminder uniqueness, rate-limit atomicity, secret reuse, pending-barber
  workspace access).
- 1 earlier finding was overstated: the admin appointments barber filter is
  not confirmed broken, because new bookings are written with both `barber` and
  `barber_id`. The public phone/telegram exposure and the workspace/customer
  booking scope bug found during validation are more serious than that item.

The recommended order is: fix dead-end actions and public sharing (A2, A3),
restore the green test baseline (A1), then make booking data honest (A4, A9)
before touching the larger schema and identity consolidation (B3–B5).

## 1. Finding validation

Reproduced against the current source tree on the audit date. "Earlier claim"
means what the first audit said; "verdict" is what re-reading the code
supports.

| # | Finding | Verdict | Evidence | Roadmap |
| --- | --- | --- | --- | --- |
| 1 | i18n parity test fails | **Confirmed bug (small)** | `tests/i18n.test.ts` fails: `ru` misses `meta.brand.title`/`meta.brand.description`; `en` and `uz` have them | A1 |
| 2 | Admin hours query uses legacy fields | **Confirmed bug** | `app/api/admin/hours/route.ts` reads `barber_id/weekday/start_minute`; `lib/domain/schedule.ts` writes `owner/day/start/end`; GET hides every row and DELETE clears by an empty id | A5 |
| 3 | Admin days query uses legacy fields | **Confirmed bug** | `app/api/admin/days/route.ts` reads `barber_id/is_open/start_minute` and deletes with `str(row.barber_id)`; `setDay` writes `owner/date/open/start/end` | A5 |
| 4 | Admin appointments barber filter broken | **Outdated/incorrect finding** | The filter uses `Query.equal("barber", …)`, but `book()` writes both `barber` and `barber_id`. It is fragile, not confirmed broken. Downgrade; fold into B3 | B3 |
| 5 | Ratings are dead | **Confirmed architectural problem** | `toBarber()` hardcodes `rating: 0`; `refreshBarberRating()` is a no-op | B1 |
| 6 | Review counts never match | **Confirmed bug** | `discovery.ts` counts reviews with `state = "open"`; `createReview()` writes `state = "published"` | B1 |
| 7 | Audit trail is a no-op | **Confirmed technical debt** | `lib/domain/audit.ts` is an empty stub; admin dashboard still renders its rows | B6 |
| 8 | Many domain stubs | **Confirmed technical debt** | `catalog.ts` (business/employee services), `notify.businessAudience`, `professional.countView/setRating/parsedLangs`, `stats.byBranch`, `review.refreshBarberRating` | B9 |
| 9 | Dashboard reschedule never saves | **Confirmed bug** | `components/barber/barber-dashboard.tsx`: `/^d{2}:d{2}$/` does not match `HH:MM` | A2 |
| 10 | Portfolio breaks cannot be deleted by id | **Confirmed bug** | `app/api/barber/schedule/breaks/route.ts`: `/^break:(d+):(d+):(d+)$/` never matches `break:<day>:<start>:<end>`; the UI always sends that id | A2 |
| 11 | Slug generation mangles names | **Confirmed bug** | `lib/domain/professional.ts` `slugify()`: `[^a-z0-9s-]` and `/s+/g` treat the letter "s" as whitespace and drop non-ASCII | A7 |
| 12 | Online booking loses the customer phone | **Confirmed data bug, impact overstated** | `book()` accepts `customerPhone` but writes `customer_phone: ""`. The agenda still shows a number because `toBookingRows()` resolves the account's phone from `users`. The stored booking field and any raw consumer are wrong | A4 |
| 13 | Booking detail depends on the list | **Confirmed architectural problem** | `BookingDetail` reads `useBookings()` (first 100 rows) instead of `GET /api/bookings/[id]`; old visits render "not found" | A9 |
| 14 | Missing scripts and docs | **Confirmed technical debt** | `package.json` runs `scripts/*` (absent); `.prettierignore` names a deleted `functions/` path; `lib/domain/types.ts` cites deleted `docs/`; `README.md` is one word | D4 |
| 15 | Two onboarding systems | **Confirmed architectural problem** | `/become-barber` → `POST /api/barbers`; `applications` domain + `/api/applications` + admin hook still exist | B5 |
| 16 | Two customer identity models | **Confirmed architectural problem** | `contacts` vs `users`; `customers.ts` and `appointment.ts` both resolve clients with different fields; `/api/walkins` uses `business: ""` while `book()` scopes by `barber.id` | B4 |
| 17 | Chair link breaks the id identity | **Confirmed architectural problem** | `PATCH /api/admin/users` rewrites `barbers.user` without moving the document id; many routes look up `getBarber(actor.userId)` | A6 |
| 18 | Chair unlink is rejected | **Confirmed bug** | `UsersView.changeChair("none")` sends `{id, user: ""}` to `/api/admin/barbers`; the edit schema is strict and has no `user` field | A6 |
| 19 | Professional bookings show customer bookings | **Confirmed bug** | `ProfessionalBookings` calls `useBookings()` → `/api/bookings` defaults to `customer_id = actor.userId` | A9 |
| 20 | Dashboard day navigation uses customer bookings | **Confirmed bug** | `BarberDashboard` computes `bookedDays` from `useBookings()` | A9 |
| 21 | Share link uses a slug on an id-only route | **Confirmed bug** | `barbers/[id]/page.tsx` passes `/barbers/${bookingSlug}` to `ShareProfile`; the route resolves `getBarber(id)` only | A3 |
| 22 | Public API exposes hidden contact fields | **Confirmed architectural problem (privacy)** | `GET /api/barbers` and `/api/barbers/[id]` return the full `Barber` including `phone`, `telegram`, `social` regardless of `showPhone`/`showTelegram` | B2 |
| 23 | Booking API returns the private staff note | **Confirmed architectural problem (privacy)** | `Booking.private` is part of `toBooking()` and is returned by customer booking endpoints | B2 |
| 24 | Account view hides the phone | **Confirmed bug** | `account-view.tsx` renders `—` inside the `phone ?` branch instead of the number | A8 |
| 25 | `/book` service filter is empty | **Confirmed bug** | `book-experience.tsx` reads `places.data.categories` from `/api/places`, which returns `regions/cities/districts` | A8 |
| 26 | Reschedule leaves legacy `start` stale | **Confirmed bug** | `reschedule()` updates only `start_minute/end_minute`; `reminder-run.ts` reads `row.start` | A4 |
| 27 | Reminder uniqueness is assumed | **Potential issue requiring investigation** | `ensureReminder()` relies on a 409 from an index that is not documented in the repo | B7 |
| 28 | Admin applications page missing | **Confirmed gap** | API + domain + hook exist, no page/nav entry | C3 |
| 29 | Categories/places admin APIs are stubs | **Confirmed gap** | `app/api/admin/categories` and `app/api/admin/places` return `[]` and 410, while places are used by discovery | C3 |
| 30 | `/settings` is professional-only but help links everyone there | **Confirmed UX mismatch** | `app/(site)/settings/page.tsx` uses `BarberShell`; `help/page.tsx` links `/settings` for all users | C4 |
| 31 | Support reply bypasses the inbox | **Confirmed technical debt** | `app/api/admin/support/route.ts` calls Telegram directly instead of `notify()` | B10 |
| 32 | `message()` discards server errors | **Intentional design with UX cost** | `components/ui/app-state.tsx` always returns the fallback, so "3 tries left", "slot taken" etc. never reach the user | C1 |
| 33 | Two duration implementations | **Confirmed technical debt** | `booking.visitDuration()` vs `pricing.visitTime()` | B8 |
| 34 | Two Telegram senders and two copy sources | **Confirmed technical debt** | `lib/telegram/webhook.ts` vs `lib/telegram/notify.ts`; OTP copy in `auth/phone.ts`, bot copy in the webhook, notification copy in `domain/notify.ts` | B9 |
| 35 | Two breadcrumb builders, one unused | **Confirmed technical debt** | `lib/seo/breadcrumbs.ts` (unused) vs `components/layout/site-breadcrumbs.tsx` | B9 |
| 36 | `parsedSkills()` is dead and broken for plain strings | **Confirmed technical debt** | Unused; its fallback is always an array, so the comma split is unreachable | B9 |
| 37 | Rate limiter is not atomic | **Potential issue requiring investigation** | Read-modify-write with bounded retries by design (`lib/rate-limit.ts`) | §6 |
| 38 | One secret reused for OTP, ticket and cron fallback | **Potential issue requiring investigation** | `TELEGRAM_WEBHOOK_SECRET` signs OTP cookies and web tickets; cron falls back to it | E3 |
| 39 | Pending barbers can enter the workspace | **Potential issue requiring investigation** | `ActorSummary.professional = barber !== null`, regardless of `state`; `BarberGate` only checks that | §6 |

## 2. Roadmap overview

| Phase | Focus | Tasks |
| --- | --- | --- |
| A | Immediate correctness and reliability | A1–A9 |
| B | Backend and data consistency | B1–B10 |
| C | Frontend user experience | C1–C5 |
| D | Architecture and maintainability | D1–D5 |
| E | Future architecture flexibility | E1–E4 |

Priority labels: **P0** do first, **P1** next, **P2** planned, **P3** only when
the area is touched or the product asks for it.

## 3. Phase A — Immediate correctness and reliability

### A1 · Restore locale parity
- **Problem:** the only failing test file is the i18n parity check, which keeps CI red and hides new failures.
- **Evidence/files:** `tests/i18n.test.ts`, `lib/i18n/locales/ru.ts` (add `meta.brand.title`, `meta.brand.description`).
- **Benefit:** green baseline; translations cannot silently drift.
- **Severity:** Medium · **Effort:** S · **Regression risk:** Low · **Type:** Quick fix · **Priority:** P1
- **Dependencies:** none.
- **Tests:** `npm run test -- tests/i18n.test.ts`.

### A2 · Repair malformed regexes that disable actions
- **Problem:** two validated actions can never succeed: rescheduling from the dashboard sheet, and deleting a recurring break.
- **Evidence/files:** `components/barber/barber-dashboard.tsx` (`/^d{2}:d{2}$/`), `app/api/barber/schedule/breaks/route.ts` (`/^break:(d+):(d+):(d+)$/`).
- **Benefit:** restores two core professional actions with a two-line change.
- **Severity:** High · **Effort:** S · **Regression risk:** Low · **Type:** Quick fix · **Priority:** P0
- **Dependencies:** none.
- **Tests:** unit test the id parser if it is extracted; manual flow: move an appointment, add/remove a break.

### A3 · Canonical public profile URLs (done)
- **Problem:** every shared barber profile and its QR code could 404 when the barber had a slug, because `/barbers/<slug>` only resolved document ids; ids also leaked into profile URLs.
- **Evidence/files:** `app/(site)/b/[slug]/page.tsx` (canonical), `app/(site)/barbers/[id]/**` (redirect shims), `lib/domain/public-profile.ts`, `components/share/share-profile.tsx`, `app/sitemap.ts`.
- **Benefit:** one permanent, id-free public profile URL for sharing, SEO and the sitemap.
- **Severity:** High · **Effort:** M · **Regression risk:** Medium · **Type:** Refactor · **Priority:** P0
- **Dependencies:** none. `/b/<slug>` is now the canonical profile (ADR 0012); `/barbers/<id>` permanently redirects. Booking entry is `/book?barber=<slug-or-id>`.
- **Tests:** `tests/public-profile.test.ts`, `tests/sitemap.test.ts`, `tests/navigation.test.ts`; manual share/copy/QR.

### A4 · Booking integrity and lifecycle architecture (done)
- **Problem:** two time representations could disagree, reschedules could race, the customer snapshot was incomplete, and reminders could follow the old time or survive a cancellation.
- **Evidence/files:** `lib/domain/booking-record.ts`, `lib/domain/booking-lock.ts`, `lib/domain/booking.ts`, `lib/domain/reminders.ts`, `lib/domain/reminder-run.ts`, `lib/domain/appointment.ts`; ADR 0013–0015.
- **Benefit:** one authoritative booking record, serialized writes with post-write verification, historical item snapshots, and reminders that follow reschedules and cancellations.
- **Severity:** High · **Effort:** L · **Regression risk:** Medium · **Type:** Refactor · **Priority:** P1
- **Dependencies:** none; A9 and B7 still own the read-scope and delivery-policy follow-ups.
- **A4.1 hardening:** lease ownership/expiry fencing (`guard.assert()`), leased reconciliation with fresh re-evaluation, a 15-minute reminder cron with due-time delivery and per-reminder leases, and an opt-in Appwrite integration harness (skipped without a dedicated test project).
- **Tests:** `booking-record`, `booking-lock`, `booking-lifecycle`, `reminders`, `reminder-run`, `appointment`, `pricing`, `dto`, `time` (full suite 24 files, 130 passed, 2 skipped; the integration file is skipped).

### A5 · Admin working hours and days correctness (done)
- **Problem:** admin hours/days routes read and deleted legacy columns, availability ignored legacy schedule rows, breaks could be invalid, `setHours` deleted everything before recreating, and there was no admin UI for hours, breaks or date overrides.
- **Evidence/files:** `lib/domain/schedule.ts`, `app/api/admin/{hours,days,breaks}`, `app/(site)/admin/schedule/page.tsx`, `components/admin/schedule-view.tsx`, `lib/api/admin-queries.ts`, ADR 0017.
- **Benefit:** one schedule interpretation for admin, professional, availability and booking; safe diff writes; validated breaks; working admin management.
- **Severity:** Medium · **Effort:** L · **Regression risk:** Medium · **Type:** Refactor · **Priority:** P1
- **Dependencies:** none. Legacy `weekday` convention still needs production-data verification.
- **Tests:** `schedule`, `availability-schedule`, `admin-schedule-routes` (full suite 27 files / 154 passed / 2 skipped).

### A6 · Chair and barber relationship integrity (done)
- **Problem:** `barbers.user` was written but never read (`toBarber` returned `$id`), so a reassigned chair was invisible to its new owner and still resolved for its old id; unlinking was rejected by a strict schema; suspension only touched the primary document.
- **Evidence/files:** `lib/domain/professional.ts`, `lib/domain/access.ts`, `lib/domain/admin.ts`, `app/api/admin/users/route.ts`, `components/admin/users-view.tsx`, `lib/api/admin-queries.ts`; ADR 0018.
- **Benefit:** an explicit account↔workspace model with authorized, idempotent link/transfer/unlink that never moves booking history.
- **Severity:** High · **Effort:** L · **Regression risk:** Medium · **Type:** Refactor · **Priority:** P1
- **Dependencies:** none for the model; the workspace switcher belongs to the navigation IA project.
- **Tests:** `workspaces`, `admin-users-relationship`, `access` (full suite 29 files / 181 passed / 2 skipped).

### A7 · Fix slug generation
- **Problem:** new or renamed barbers get malformed slugs (leading hyphen, lost "s", dropped non-ASCII), which breaks share links and uniqueness expectations.
- **Evidence/files:** `lib/domain/professional.ts` `slugify()`/`uniqueSlug()`.
- **Benefit:** stable, readable public URLs.
- **Severity:** Medium · **Effort:** S · **Regression risk:** Medium (do not rewrite existing slugs) · **Type:** Quick fix · **Priority:** P2
- **Dependencies:** A3.
- **Tests:** unit tests for Uzbek/Latin/Cyrillic names; assert existing slugs are untouched.

### A8 · Fix small display defects
- **Problem:** the account screen shows "—" instead of the phone number, and the `/book` service filter has no options because it reads a field `/api/places` never returns.
- **Evidence/files:** `components/account/account-view.tsx`, `components/book/book-experience.tsx`, `app/api/places/route.ts`.
- **Benefit:** two visible defects removed with minimal risk.
- **Severity:** Medium · **Effort:** S · **Regression risk:** Low · **Type:** Quick fix · **Priority:** P1
- **Dependencies:** none.
- **Tests:** manual; a component test is optional.

### A9 · Separate booking read scopes
- **Problem:** three surfaces read the customer list where they need a workspace scope: the booking detail page, the professional bookings tab, and the dashboard day navigation. Deep links to old visits appear "not found"; barbers see their own customer bookings as their work list.
- **Evidence/files:** `components/bookings/booking-detail.tsx`, `components/barber/professional-bookings.tsx`, `components/barber/barber-dashboard.tsx`, `app/api/bookings/route.ts`, `lib/api/booking-queries.ts`.
- **Benefit:** correct data on the main professional screens and a working deep link for customers.
- **Severity:** High · **Effort:** M · **Regression risk:** Medium · **Type:** Refactor · **Priority:** P1
- **Dependencies:** needs a new `scope=workspace` (or a dedicated `/api/barber/bookings`) query; coordinate with A4.
- **Tests:** route tests for each scope; manual professional list and dashboard navigation.

## 4. Phase B — Backend and data consistency

### B1 · Make ratings and review counts real
- **Problem:** rating is always 0 on read, review counts use a state that never exists, and the refresh function does nothing. Discovery ranking and trust badges have no signal.
- **Evidence/files:** `lib/domain/professional.ts`, `lib/domain/review.ts`, `lib/domain/discovery.ts`, `components/admin/*` moderation.
- **Benefit:** honest profile ratings, working rating sort, correct JSON-LD aggregate.
- **Severity:** High · **Effort:** M · **Regression risk:** Medium · **Type:** Refactor · **Priority:** P1
- **Dependencies:** decide the canonical review states (`published`/`hidden`/`pending`) and whether rating is derived on read or stored. No schema change needed for a read-time derivation.
- **Tests:** unit tests for average/count with mixed states; search ranking test; profile snapshot.

### B2 · Enforce public data boundaries
- **Problem:** public barber APIs return hidden phone/Telegram/social fields, and customer booking responses include the staff-only private note.
- **Evidence/files:** `app/api/barbers/route.ts`, `app/api/barbers/[id]/route.ts`, `lib/domain/professional.ts`, `lib/domain/booking.ts` (`Booking.private`), `app/api/bookings/**`.
- **Benefit:** respects the profile visibility switches and keeps internal notes internal.
- **Severity:** High (privacy) · **Effort:** S/M · **Regression risk:** Medium (clients may read fields they should not have) · **Type:** Refactor · **Priority:** P1
- **Dependencies:** none.
- **Tests:** route tests asserting hidden fields are absent; a grep for consumers of the removed fields.

### B3 · Canonical field map and schema contract
- **Problem:** legacy and v2 names are handled ad hoc; raw queries mix them; the deployed schema is unknown.
- **Evidence/files:** `lib/domain/*` converters, `lib/domain/crud.ts`, `app/api/admin/*`, `lib/appwrite/db.ts`.
- **Benefit:** one place that knows each entity's fields; new code cannot accidentally query the wrong name.
- **Severity:** High · **Effort:** L · **Regression risk:** High · **Type:** Architectural migration · **Priority:** P2
- **Dependencies:** export or document the real Appwrite schema first (read-only verification). Do not drop legacy fields in this task.
- **Tests:** contract tests per converter; a lint/test that forbids raw `Query.equal("<legacy field>")` outside the mapping module.

### B4 · Consolidate customer identity
- **Problem:** `users`, `contacts` and two resolver functions disagree about who a customer is; walk-in and online paths create different contact rows.
- **Evidence/files:** `lib/domain/customers.ts`, `lib/domain/appointment.ts`, `app/api/walkins/route.ts`, `app/api/barber/customers/route.ts`, `lib/domain/booking.ts`.
- **Benefit:** one CRM record per person per barber; private notes and history stop splitting.
- **Severity:** Medium · **Effort:** L · **Regression risk:** High · **Type:** Architectural migration · **Priority:** P2
- **Dependencies:** B3, plus a one-off reconciliation report (read-only first).
- **Tests:** resolver tests; data reconciliation dry run; walk-in and online flows create one contact.

### B5 · Choose one onboarding path
- **Problem:** `barbers` creation and `applications` both onboard professionals, with different states and side effects.
- **Evidence/files:** `components/applications/become-barber-form.tsx`, `app/api/barbers/route.ts`, `lib/domain/application.ts`, `app/api/applications/route.ts`, `app/api/admin/applications/route.ts`, `app/api/hooks/applications/route.ts`.
- **Benefit:** one state machine, one admin queue, no orphaned rows.
- **Severity:** Medium · **Effort:** L · **Regression risk:** High · **Type:** Architectural migration · **Priority:** P2
- **Dependencies:** product decision: keep applications (richer review) or keep direct creation (simpler). Do not delete the unused path before the decision.
- **Tests:** end-to-end onboarding against a test Appwrite project; admin approve/reject.

### B6 · Decide the audit trail
- **Problem:** admin actions claim to be audited but nothing is stored; the dashboard shows an always-empty activity list.
- **Evidence/files:** `lib/domain/audit.ts`, `app/api/admin/dashboard/route.ts`, `components/admin/dashboard-view.tsx`, all `audit()` callers.
- **Benefit:** either real accountability or an honest UI.
- **Severity:** Medium · **Effort:** M · **Regression risk:** Low · **Type:** Refactor · **Priority:** P2
- **Dependencies:** product/security decision. Restoring the `audit` collection requires a schema and retention policy.
- **Tests:** if restored, an audit row per sensitive admin action.

### B7 · Reminder correctness
- **Problem:** reminders read the legacy start time, can duplicate without a unique index, and are delivered by a daily job rather than the 120-minute lead.
- **Evidence/files:** `lib/domain/reminder-run.ts`, `lib/domain/reminders.ts`, `app/api/cron/reminders/route.ts`, `.github/workflows/reminders.yml`.
- **Benefit:** reminders at the intended time, no duplicates, no stale time after reschedule.
- **Severity:** Medium · **Effort:** M · **Regression risk:** Medium · **Type:** Refactor · **Priority:** P2
- **Dependencies:** A4; verify the production index before relying on it.
- **Tests:** unit test planning with rescheduled bookings; a dry-run against a test DB.

### B8 · One duration source and an availability guard
- **Problem:** two duration formulas exist, and availability can perform many sequential Appwrite scans per page render.
- **Evidence/files:** `lib/domain/booking.ts` (`visitDuration`), `lib/domain/pricing.ts` (`visitTime`), `lib/domain/availability.ts`, `lib/domain/discovery.ts`.
- **Benefit:** consistent totals and a bounded, observable cost for search.
- **Severity:** Medium · **Effort:** L · **Regression risk:** Medium · **Type:** Refactor · **Priority:** P2
- **Dependencies:** A/B tasks touching booking.
- **Tests:** property-style tests for the two formulas; timing/log assertions for search.

### B9 · Inventory and remove dead or duplicated helpers
- **Problem:** stubs, unused exports and duplicated utilities mislead callers: `parsedSkills()`, `buildBreadcrumbs()`, two Telegram senders, two copy systems, unused catalog/admin helpers, `stats.byBranch`.
- **Evidence/files:** `lib/domain/catalog.ts`, `lib/domain/notify.ts`, `lib/domain/professional.ts`, `lib/domain/stats.ts`, `lib/telegram/*`, `lib/seo/breadcrumbs.ts`.
- **Benefit:** smaller surface, fewer false assumptions.
- **Severity:** Low · **Effort:** M · **Regression risk:** Low · **Type:** Refactor · **Priority:** P3
- **Dependencies:** B3/B5 because some stubs may be needed by the chosen migration path.
- **Tests:** typecheck is the main guard; verify no callers with grep.

### B10 · Send support replies through the notification pipeline
- **Problem:** admin replies go straight to Telegram and never reach the in-app inbox.
- **Evidence/files:** `app/api/admin/support/route.ts`, `lib/domain/notify.ts`.
- **Benefit:** one delivery path, an inbox record, preference handling.
- **Severity:** Low · **Effort:** S · **Regression risk:** Low · **Type:** Quick fix/refactor · **Priority:** P2
- **Dependencies:** none.
- **Tests:** mock Telegram; assert a notification row is created.

## 5. Phase C — Frontend user experience

### C1 · Booking flow states and error surfacing
- **Problem:** `message()` hides every server message, so users never see "3 tries left" or "slot taken"; several booking states are terse.
- **Evidence/files:** `components/ui/app-state.tsx`, `components/book/booking-form.tsx`, `components/auth/phone-sign-in-form.tsx`, `components/bookings/*`.
- **Benefit:** users understand what failed and what to do next.
- **Severity:** Medium · **Effort:** M · **Regression risk:** Low · **Type:** Refactor · **Priority:** P1
- **Dependencies:** decide which server messages are safe to show; keep the English validation copy out.
- **Tests:** component tests for the error surface; manual booking with a taken slot.

### C2 · Professional workspace UX
- **Problem:** the dashboard and tabs are functional but crowded; the reschedule sheet is broken (A2); pending/empty/error states are inconsistent; mobile layouts need review.
- **Evidence/files:** `components/barber/*`, `components/staff/staff-view.tsx`, `app/(site)/workspace/page.tsx`.
- **Benefit:** faster daily operation for the primary paying persona.
- **Severity:** Medium · **Effort:** M · **Regression risk:** Medium · **Type:** Refactor · **Priority:** P2
- **Dependencies:** A2, A9.
- **Tests:** Playwright flows with a seeded session (needs D5).

### C3 · Admin information architecture
- **Problem:** the applications queue has no page, moderation redirects to support, and categories/places admin endpoints are stubs while places are used by discovery.
- **Evidence/files:** `components/admin/*`, `app/(site)/admin/**`, `app/api/admin/categories|places`.
- **Benefit:** admins can see and manage what the platform actually uses.
- **Severity:** Medium · **Effort:** M · **Regression risk:** Low · **Type:** Refactor · **Priority:** P3
- **Dependencies:** B5 decides the application queue; directory ownership decides categories/places.
- **Tests:** admin page smoke; API tests for any new management route.

### C4 · Settings route clarity
- **Problem:** `/settings` is a professional screen but is linked from help for everyone; customers get bounced to `/account`.
- **Evidence/files:** `app/(site)/settings/page.tsx`, `app/(site)/help/page.tsx`, `lib/navigation.ts`.
- **Benefit:** no dead link in a support flow.
- **Severity:** Low · **Effort:** S · **Regression risk:** Low · **Type:** Quick fix · **Priority:** P2
- **Dependencies:** none.
- **Tests:** manual roles.

### C5 · Loading, empty, error and mobile consistency
- **Problem:** LoadingRows is one large block; many screens hand-roll skeletons; mobile nav tabs differ by role; breadcrumbs duplicate a server mapping.
- **Evidence/files:** `components/ui/app-state.tsx`, `components/layout/*`, `components/bookings/*`, `components/barber/*`.
- **Benefit:** a more polished, predictable product on phones.
- **Severity:** Low/Medium · **Effort:** M · **Regression risk:** Low · **Type:** Refactor · **Priority:** P3
- **Dependencies:** C1/C2.
- **Tests:** visual/manual; no snapshot infrastructure exists.

## 6. Phase D — Architecture and maintainability

### D1 · Keep raw Appwrite queries inside the domain
- **Problem:** route handlers (especially admin) mix SDK queries with domain calls, which is why legacy field names leak into screens.
- **Evidence/files:** `app/api/admin/**`, `lib/domain/crud.ts`, `lib/domain/access.ts` (redundant legacy admin repair).
- **Benefit:** one boundary to change when the schema changes; routes become testable orchestration.
- **Severity:** Medium · **Effort:** M · **Regression risk:** Medium · **Type:** Refactor · **Priority:** P3
- **Dependencies:** B3.
- **Tests:** route tests with a mocked domain.

### D2 · One booking-authorization helper
- **Problem:** owner/staff/chair checks are repeated in GET, POST and PATCH of `/api/bookings/[id]`.
- **Evidence/files:** `app/api/bookings/[id]/route.ts`, `lib/domain/access.ts`.
- **Benefit:** fewer chances to forget a check; easier to reason about.
- **Severity:** Medium · **Effort:** S · **Regression risk:** Low · **Type:** Refactor · **Priority:** P3
- **Dependencies:** A9.
- **Tests:** table-driven tests for each actor role and booking relation.

### D3 · Query key and invalidation consistency
- **Problem:** ad-hoc key arrays (`["admin","reports"]`, `["customers"]`, …) are invalidated without a matching query, while some real caches are missed.
- **Evidence/files:** `lib/api/*.ts`, `lib/api/query-keys.ts`.
- **Benefit:** predictable refreshes, fewer stale screens.
- **Severity:** Low · **Effort:** M · **Regression risk:** Low · **Type:** Refactor · **Priority:** P3
- **Dependencies:** none.
- **Tests:** unit test the key factory; manual mutation flows.

### D4 · Reconcile tooling references
- **Problem:** documented commands point at deleted scripts, and docs referenced by code were removed.
- **Evidence/files:** `package.json`, `.prettierignore`, `lib/domain/types.ts`, `README.md`, git history for `scripts/` and `docs/`.
- **Benefit:** every command in the repo either works or is clearly marked.
- **Severity:** Medium · **Effort:** M · **Regression risk:** Low · **Type:** Refactor · **Priority:** P2
- **Dependencies:** decide whether the scripts are restored from history or the references are removed.
- **Tests:** run each documented command or mark it unavailable.

### D5 · Integration test harness
- **Problem:** there is no automated test against a real Appwrite database; the schema duality is only checked by reading source text.
- **Evidence/files:** `tests/*`, `vitest.config.mts`, CI workflow.
- **Benefit:** migration and booking changes could be verified before deploy.
- **Severity:** High for future changes · **Effort:** L · **Regression risk:** Low · **Type:** Architectural · **Priority:** P3
- **Dependencies:** a disposable Appwrite project or a local mock; secrets in CI.
- **Tests:** a smoke test that creates a user, barber, service and booking, then cleans up.

## 7. Phase E — Future architecture flexibility

These tasks are not scheduled. They define boundaries to protect now and the
trigger that would justify the investment.

### E1 · Booking persistence boundary
- **Problem:** booking rules and Appwrite calls live in the same module (`book()` mixes validation, queries and race resolution).
- **Future change it enables:** a transactional database or an Appwrite Function without rewriting the booking rules.
- **Evidence/files:** `lib/domain/booking.ts`, `lib/domain/crud.ts`.
- **Severity:** Medium (future) · **Effort:** L · **Regression risk:** Medium · **Type:** Architectural · **Priority:** P3
- **Trigger:** a real double-booking incident or a move away from Appwrite.
- **Tests:** the same domain suite against an in-memory repository.

### E2 · Locale-aware routing boundary
- **Problem:** locale is client-only, so metadata and SSR are always Uzbek and there is no hreflang.
- **Future change it enables:** localized SEO, server-rendered language, per-locale sharing.
- **Evidence/files:** `lib/store/locale.ts`, `lib/i18n/*`, `lib/metadata.ts`.
- **Severity:** Low/Medium · **Effort:** L · **Regression risk:** Medium · **Type:** Architectural · **Priority:** P3
- **Trigger:** measurable SEO or product need for Russian/English pages.

### E3 · Identity and secret boundary
- **Problem:** Telegram-specific ids and one shared HMAC secret span auth, OTP, tickets and cron.
- **Future change it enables:** adding another identity provider or rotating secrets safely.
- **Evidence/files:** `lib/auth/*`, `lib/env.ts`, `app/api/cron/reminders/route.ts`.
- **Severity:** Medium (security) · **Effort:** L · **Regression risk:** High · **Type:** Architectural · **Priority:** P3
- **Trigger:** a second provider, a security review, or secret rotation requirements.

### E4 · Notification channel boundary
- **Problem:** Telegram sending is duplicated and `notify()` is the only channel.
- **Future change it enables:** email, SMS or web push without touching every caller.
- **Evidence/files:** `lib/domain/notify.ts`, `lib/telegram/*`.
- **Severity:** Low · **Effort:** S/M · **Regression risk:** Low · **Type:** Refactor · **Priority:** P3
- **Trigger:** the first non-Telegram channel.

## 8. Recommended first three tasks

### 1. A1 · Restore locale parity
- **Why now:** it is the only red test; a green baseline is required before any other change can be verified.
- **Files:** `lib/i18n/locales/ru.ts` (two keys).
- **How to do it safely:** copy the existing English/Uzbek copy into Russian, do not rename keys, do not touch the test.
- **Verify:** `npm run test -- tests/i18n.test.ts`.
- **Out of scope:** reviewing all translations, adding new keys.

### 2. A2 · Repair the malformed regexes
- **Why now:** two real professional actions are silently impossible; the fix is tiny and isolated.
- **Files:** `components/barber/barber-dashboard.tsx`, `app/api/barber/schedule/breaks/route.ts`.
- **How to do it safely:** write a correct anchored pattern, extract it to a named helper if it needs a test, keep the existing input formats.
- **Verify:** manual move of an appointment; add then delete a break; a unit test for the id parser.
- **Out of scope:** redesigning the reschedule sheet (C2) or the breaks UI.

### 3. A3 · Canonical profile URLs (done)
- **Why now:** sharing is the product's growth loop and it was broken whenever a slug existed; ids also leaked into public URLs.
- **Files:** `app/(site)/b/[slug]/page.tsx`, `lib/domain/public-profile.ts`, `components/share/share-profile.tsx`, `app/sitemap.ts`.
- **How to do it safely:** `/b/<slug>` is canonical; `/barbers/<id>` permanently redirects; share/QR/sitemap/metadata use the slug; the booking entry is `/book?barber=<slug-or-id>`.
- **Verify:** copy the link and QR from a profile whose slug differs from its id; both must open `/b/<slug>`, and an old `/barbers/<id>` URL must redirect once.
- **Out of scope:** service detail slugs (services have no public slug yet).

## 9. Architectural risks

### Tight coupling
- Route handlers talk directly to Appwrite in several admin areas while the domain owns the same collections. A schema change must be hunted across both.
- `barbers.$id == users.$id` is a cross-cutting identity assumption enforced only by comments; an admin action can already violate it.
- `lib/domain/booking.ts` is a god module: validation, availability, persistence, race resolution, CRM linking and notification in 677 lines.
- The client booking UI is one 889-line component coupled to the URL grammar, the draft store and the map.

### Duplicated business rules
- Duration: `booking.visitDuration()` vs `pricing.visitTime()`.
- Status transitions: `FROM` in `appointment.ts` vs `NEXT` maps in `barber-dashboard.tsx` and `professional-bookings.tsx`.
- Customer resolution: `customers.ts` vs `appointment.ts`.
- Telegram senders and localized copy: `telegram/webhook.ts`, `telegram/notify.ts`, `domain/notify.ts`, `auth/phone.ts`.
- Breadcrumbs: `lib/seo/breadcrumbs.ts` (unused) vs `components/layout/site-breadcrumbs.tsx`.
- Session user shape: `lib/auth/types.ts` vs `lib/domain/types.ts`.

### Conflicting data models
- `users` (account) vs `contacts` (CRM).
- `applications` vs `barbers` onboarding.
- Dual booking/service/barber fields.
- Review states (`open`, `published`, `hidden`, `pending` all appear).
- Barber coordinates in `location` array and `lat`/`lng`.

### APIs exposing implementation details
- Public barber endpoints return hidden contact fields and internal settings.
- Customer booking responses include the private staff note.
- Responses carry raw legacy/v2 field pairs instead of a stable DTO.

### Components that would be hard to replace
- The custom OSM `MapCanvas` (889 lines) is self-contained but large.
- The Telegram auth stack.
- The client i18n runtime.
- Appwrite SDK calls spread through domain and routes.

### Decisions that should stay stable
- Server-authoritative availability, duration and price.
- Shop time in Asia/Tashkent as date + minute.
- Insert-then-verify race handling until a transactional store is chosen.
- Telegram-first identity for the current market.
- Solo-barber scope until the product explicitly changes.
- Theme-aware token design system and shared UI primitives (ADR 0022).

### Decisions that may need reconsidering
- The dual-schema strategy needs an exit plan.
- Client-only i18n without locale routing.
- Removing the audit log.
- Two onboarding paths.
- No transactional boundary for bookings.
- Suppressing all server error messages in the UI.

## 10. Decisions that need explicit approval

Do not change these without the owner's sign-off:

- Dropping legacy columns or collections (B3).
- Consolidating or deleting the applications system (B5).
- Merging or reconciling `contacts`/`users` records (B4).
- Restoring or removing the audit log (B6).
- Changing the review-state vocabulary (B1).
- Changing the public profile URL grammar (A3 beyond the share fix).
- Replacing Appwrite or introducing a transactional backend (E1).
- Adding a locale prefix to routes (E2).
- Any change to the Telegram auth/secret model (E3).
- Reintroducing multi-tenant shop/branch scope (not scheduled).

## 11. What this roadmap deliberately does not do

- It does not rewrite the application or replace Appwrite.
- It does not delete the compatibility layer before the schema is understood.
- It does not add a service layer for its own sake: the only proposed boundaries
  are ones with a named future change (E1–E4).
- It does not combine the large identity, schema and onboarding migrations into
  one change.
- It does not treat every stub or messy implementation as a bug: some exist to
  keep the working app compiling and should be removed only after their callers
  are understood.
