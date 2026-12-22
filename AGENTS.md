# AGENTS.md

Engineering contract for every change in this repository. Read it before
touching code, then the document that covers the area:
`docs/SYSTEM.md` (how it works), `docs/PRODUCT.md` (surfaces, flows, API),
`docs/OPERATIONS.md` (environment, tooling, known gaps),
`docs/DECISIONS.md` (decisions carried over from the original records).

## What this project is

icone is a barber-booking marketplace for Uzbekistan (Asia/Tashkent time) in
one Next.js app: public marketplace, customer booking/visits, professional
workspace, admin console, Telegram Mini App and bot webhook. Appwrite Cloud is
the backend; Telegram provides identity. No online payment, no platform fee.

## Stack

Next.js 16 App Router, React 19, TypeScript strict, Tailwind v4, Appwrite,
Telegram, TanStack Query, Zustand, Zod, Vitest, Playwright. Do not add a
library, state manager, UI kit or migration tool without an explicit decision
and a new record in `docs/DECISIONS.md`.

## Commands

`npm run dev`, `build`, `lint`, `typecheck`, `test`, `test:e2e`, `check`,
`format`. On Windows use `npm.cmd` if PowerShell blocks `npm.ps1`.

## Rules of thumb

- Route handlers orchestrate; business rules belong in `lib/domain`.
- Components never call Appwrite directly and never compute a price or
  duration used for a write.
- `lib/domain/*` and `lib/appwrite/*` are server-only.
- Use the `@/` alias, Prettier defaults (double quotes, semicolons, trailing
  commas, 100 columns), and the shared helpers (`lib/http.ts`,
  `lib/domain/crud.ts`, `components/ui/app-state.tsx`).
- Keep public SEO pages and private surfaces separate.

## Invariants that must not break

1. **The server owns availability, duration and price.** `book()` /
   `reschedule()` re-resolve services, hours, breaks, appointments and totals
   before writing. Never accept a price, duration or slot from the body.
2. **Time is shop time.** Dates are `YYYY-MM-DD`; times are integer minutes
   from midnight in Asia/Tashkent. Use `lib/domain/time.ts`; never use the
   server's local timezone or `Date` string parsing for business decisions.
3. **Statuses are canonical.** Legacy values are normalized on read
   (`normalizeStatus`); only `pending` and `confirmed` hold a slot. Terminal
   states never block the calendar.
4. **`users` is identity; `barbers` documents are workspaces.** `$id` is the
   workspace id, `user` is the ownership link (missing = legacy implicit
   `$id`, `""` = unlinked). Use `barbersForUser()`; never assume
   `$id == user`. Bookings, reviews and portfolio reference the workspace id
   and never move on relink. `icone_workspace`/`icone_context` are validated
   preferences, never authorization.
5. **Every mutating route validates inputs and origin.** `isSameOrigin()`, a
   guard (`requireUser`/`requireCap`/`requireWorkspace`/`requireAdmin`), Zod,
   the `apiOk`/`apiError` envelope, and the existing rate limit.
6. **Secrets stay server-side.** Only `NEXT_PUBLIC_*` reaches the browser.
   Never log tokens, cookies, OTPs, phone numbers or session secrets. `.env`
   is gitignored.
7. **The Appwrite admin client bypasses permissions.** Use it only in
   `lib/domain`, `lib/auth` and route handlers.
8. **Booking writes are leased and verified after the write.** Leases live in
   `ratelimit` (sorted keys, 30 s TTL); call `guard.assert()` right before the
   critical write; keep the insert-then-verify winner check. Reconciliation
   holds the same leases. Never bypass `book()`/`reschedule()` with raw writes.
9. **Legacy and v2 column names coexist, v2 authoritative.**
   `lib/domain/booking-record.ts` owns precedence and the only time-write
   helper (`bookingTimeData`). Update converters, write paths and both column
   names deliberately.
10. **User-visible copy is a dictionary key** in `uz`, `ru` and `en`;
    `tests/i18n.test.ts` must stay green.
11. **Use the shared design system** in `components/ui`. Neutral theme-aware
    surfaces; blue primary only for primary actions, selection and focus;
    hierarchy from borders, spacing and typography; glass/elevation only for
    floating chrome.
12. **Private routes are noindex** and disallowed in `robots.ts`.
13. **Reminders follow the booking.** `due_at` is derived from the current
    date/start; stale reminders are never sent; delivery is at-most-once with
    a per-reminder lease.
14. **Schedule days are `0 = Sunday … 6 = Saturday`**, shop-local minutes,
    read/written only through `lib/domain/schedule.ts`. Overnight windows are
    not representable.
15. **One navigation per context.** Never add a second tab/nav row inside a
    page; extend `lib/navigation-context.ts`. `/workspace/profile` is retired.

## Definition of done

- Works in the real flow, not only in isolation.
- `npm run typecheck && npm run lint && npm run test` pass.
- Both legacy and v2 shapes handled where they exist.
- No secret, personal data or internal place id leaks into UI, logs or docs.
- If architecture or a product flow changed, update `docs/` (and add a decision
  record when a structural choice is made).
