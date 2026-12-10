# AGENTS.md

Instructions every coding task in this repository must follow. Read this file
first, then the document that covers the area you are changing:

- `docs/architecture.md` — how the app, APIs, domain and data fit together.
- `docs/product-flows.md` — how a user completes each important task.
- `docs/decisions/` — why the important structural choices were made.

## What this project is

icone is a barber-booking marketplace for Uzbekistan (Tashkent time,
Asia/Tashkent). One Next.js application serves:

- the public marketplace (discovery, barber profiles, SEO pages),
- the customer booking and visit-management surfaces,
- the professional workspace (agenda, services, schedule, portfolio, CRM),
- the admin console,
- the Telegram Mini App (the same web app opened inside Telegram), and
- the Telegram bot webhook used for passwordless sign-in.

There is no online payment and no platform fee: the price shown is what the
customer pays the barber directly.

## Stack

- Next.js 16 App Router, React 19, TypeScript (strict), Tailwind CSS v4.
- Appwrite Cloud for database, auth users, sessions and storage.
- Telegram for identity (OTP through the bot, Mini App `initData`, web login
  tickets).
- TanStack Query for server state in the browser, Zustand for small client
  stores (booking draft, locale).
- Zod for every request-body/query validation.
- Vitest for unit tests, Playwright for a small smoke suite.

Do not add a library, a state manager, a UI kit or a database migration tool
without an explicit decision and a new record in `docs/decisions/`.

## Commands

| Task | Command |
| --- | --- |
| Dev server | `npm run dev` |
| Production build | `npm run build` |
| Lint | `npm run lint` |
| Type check | `npm run typecheck` |
| Unit tests | `npm run test` |
| Watch tests | `npm run test:watch` |
| E2E smoke | `npm run test:e2e` |
| Format | `npm run format` / `npm run format:check` |
| Everything | `npm run check` |

On Windows, if PowerShell blocks `npm.ps1` ("running scripts is disabled"),
use `npm.cmd run <script>` or `cmd /c "npm run <script>"`.

Note: several `package.json` scripts (`db:setup`, `db:migrate`, `db:backfill`,
`db:staff`, `tg:webhook`, `tg:miniapp`, `check:i18n`, …) point at a `scripts/`
directory that is **not present in this checkout**. Do not assume they work and
do not silently invent replacements; ask before recreating them.

## Repository map

```
app/                 routes: pages, layouts, route handlers (/api)
  (site)/            the shared public/product shell with header + nav
  api/               backend endpoints grouped by audience
  b/[slug]/          canonical public profile (+ portfolio, services)
  sign-in/, start/   auth surfaces without the product shell
components/          React UI, grouped by product area
  ui/                the shared design-system primitives
lib/
  api/               browser query/mutation hooks (TanStack Query)
  appwrite/          Appwrite SDK clients and table ids
  auth/              session, OTP, Telegram, web ticket
  client/            browser-only helpers (dates, images, files, location)
  domain/            business logic and data access (server-only)
  i18n/              dictionaries and translation runtime
  observability/     structured logs and client event reporting
  seo/               static SEO content
  store/             Zustand stores
tests/               Vitest unit tests
e2e/                 Playwright smoke tests
types/               ambient TypeScript declarations
```

Rules of thumb:

- Route handlers orchestrate; **business rules belong in `lib/domain`**.
- Components never call Appwrite directly and never compute a price or a
  duration that is used for a write.
- `lib/domain/*` and `lib/appwrite/*` are server-only.

## Invariants that must not break

1. **The server owns availability, duration and price.** A client may display a
   quote, but `book()` / `reschedule()` re-resolve services, working hours,
   breaks, existing appointments and totals before writing. Never accept a
   price, duration or slot from the request body.
2. **Time is shop time.** Dates are `YYYY-MM-DD`; times are integer minutes
   from midnight in Asia/Tashkent. Use `lib/domain/time.ts` helpers
   (`shopClock`, `today`, `addDays`, `label`, `parseTime`, `weekday`,
   `isDate`). Never use the server's local timezone or `Date` string parsing
   directly for business decisions.
3. **Booking statuses are canonical.** Legacy values are normalized on read
   (`normalizeStatus`). Only `pending` and `confirmed` hold a slot
   (`HOLDING_STATUSES`). Terminal states never block the calendar.
4. **`users` is the identity; `barbers` documents are workspaces.** `$id` is
   the workspace id (legacy rows often use the owner's user id), `user` is the
   ownership link (missing = legacy implicit owner `$id`, explicit `""` =
   unlinked). A user may own several workspaces: use `barbersForUser()` and
   never assume `$id == user`. Bookings, reviews and portfolio reference the
   workspace id and must never move on relink (ADR 0018). The active workspace
   is a saved preference (`icone_workspace`) validated by `getActor()` against
   `actor.workspaces`; it is never authorization and suspended workspaces are
   never selected for writes. Private URLs are stable (`/workspace/...`), not
   slug-addressed (ADR 0020).
5. **Every mutating route validates its inputs and its origin.** Use
   `isSameOrigin()`, a guard (`requireUser` / `requireCap` /
   `requireWorkspace` / `requireAdmin`), Zod, and the shared
   `apiOk` / `apiError` envelope. Apply the existing rate limit where the route
   has one.
6. **Secrets stay server-side.** Only `NEXT_PUBLIC_*` values may reach the
   browser. Never log tokens, cookies, OTPs, phone numbers or session secrets;
   use the redaction helpers. `.env` is real and gitignored — never commit it or
   copy its values into docs, tests or messages.
7. **The Appwrite admin client bypasses permissions.** Use it only in
   `lib/domain`, `lib/auth` and route handlers, never in a client component.
8. **Booking writes are serialized by a short lease and verified after the
   write.** `book()` and `reschedule()` acquire coordination leases in the
   existing `ratelimit` collection (sorted keys, 30 s TTL), call
   `guard.assert()` immediately before the critical write, and then keep the
   insert-then-verify winner check. Reconciliation must hold the same leases
   before discarding a row. Do not bypass `book()`/`reschedule()` with raw
   writes, and do not replace the verification with a naive "check then insert"
   or a unique index without a migration decision (ADR 0014).
9. **Legacy and v2 column names coexist, with v2 authoritative.**
   `lib/domain/booking-record.ts` owns the precedence and the only time-write
   helper (`bookingTimeData`). When you touch a model, update its `to*`
   converter, its write path and both column names deliberately. Never assume
   only one naming scheme exists.
10. **User-visible copy is a dictionary key.** Add the key to `uz`, `ru` and
    `en` (`lib/i18n/locales`). The parity test (`tests/i18n.test.ts`) must pass
    for the locales you touch.
11. **Use the shared design system.** Keep surfaces and general foreground
    colors neutral and theme-aware; use the blue primary tokens for primary
    actions, selected states and focus. Use subtle borders and spacing instead
    of shadows, rounded surfaces and Base UI/shadcn primitives from
    `components/ui`. Do not fork a second button/card/empty state inside a
    feature folder.
12. **Keep public SEO pages and private surfaces separate.** Private routes are
    noindex and disallowed in `robots.ts`; do not add auth-only content to a
    public page.
13. **Reminders follow the booking.** `due_at` is derived from the booking's
    current date and start; never send a reminder whose due time no longer
    matches. Delivery is at-most-once and guarded by a per-reminder lease
    (ADR 0016).
14. **Schedule days are `0 = Sunday … 6 = Saturday` and times are shop-local
    minutes.** Read and write `hours`, `breaks` and `days` only through
    `lib/domain/schedule.ts` (both schema generations); never query them raw
    from a route. Overnight windows are not representable (ADR 0017).
15. **One navigation per context.** Never add a second tab/nav row inside a
    workspace, admin or customer page; extend `lib/navigation-context.ts`
    instead. Workspace destinations are independent routes, and `/workspace/profile`
    is retired (profile editing lives in `/workspace/settings`). Context
    buttons change the interface in place; they are not page links (ADR 0021).

## Conventions

- TypeScript strict; no `any` unless unavoidable and commented. Prefer the
  domain types in `lib/domain/types.ts`.
- Import via the `@/` alias.
- Prettier: double quotes, semicolons, trailing commas, 100 columns.
- Keep route handlers thin and error-handled. The standard failure shape is
  `{ ok: false, error: { message, code } }`.
- Prefer existing helpers over new abstractions: `lib/http.ts`,
  `lib/domain/crud.ts`, `components/ui/app-state.tsx`.
- When a compatibility shim exists (`void _args; return []`), do not delete it
  blindly: check callers and the data it stands in for.
- Comments explain *why*, not *what*. Match the surrounding file.

## Testing

- Add or update a Vitest test for pure business logic you change
  (`tests/*.test.ts`). Availability math, pricing, time, status helpers, URL
  grammars, booking records, write leases and reminder synchronization are
  covered.
- Run `npm run typecheck`, `npm run lint`, `npm run test` before finishing.
- E2E is a smoke suite only (home, book, sign-in). Real Appwrite integration is
  not covered by automated tests.

## Known traps (read before changing these areas)

- **Field duality:** `bookings`, `services`, `barbers`, `users`, `contacts`,
  `reviews`, `notifications`, `hours`, `breaks`, `days` all mix legacy and v2
  field names. Raw queries in some admin routes still use the legacy name;
  verify against the write path (the admin hours/days screens were fixed in A5).
- **Identity duality:** `contacts` is the CRM customer table, while `users` is
  the account table. Two different "find customer" helpers exist
  (`lib/domain/customers.ts`, `lib/domain/appointment.ts`).
- **Two onboarding paths:** `/become-barber` creates a `barbers` row directly,
  while the `applications` domain/API/hook still exists.
- **Stubs:** several exported domain functions are deliberate no-ops kept for
  compile compatibility (`catalog` assign/list business services, `audit`,
  `professional.countView`, `review.refreshBarberRating`, …). Check before
  relying on them.
- **Ratings:** `barber.rating` is hardcoded to 0 on read; search review counts
  query a state (`open`) that reviews never get (`published`). Do not treat
  rating as live data.
- **Deleted tooling:** `scripts/`, `functions/` and `docs/` content referenced
  in `package.json` and code comments were removed from the repo history.
- **Client booking detail** reads the bookings list, not the detail endpoint;
  a deep link outside the first page looks "not found". The professional
  bookings tab and dashboard day navigation read the same customer-scoped list.
- **Response boundaries:** public and customer routes must serialize through
  `lib/domain/dto.ts`, never a raw `Barber` or `BookingRow`. Contact fields
  follow the barber's visibility switches; staff-only fields stay in
  `StaffBooking`.
- **Workspace preference is not authorization:** never read
  `icone_workspace`/`icone_context` directly in a route or component to decide
  access. Resolve through `getActor()`/`onBarber()` or `getWorkspaceShell()`; a
  foreign or suspended key must fall back or 404.

## Definition of done

- The change works in the real flow (not only in isolation).
- Types, lint and tests pass (`npm run typecheck && npm run lint && npm run test`).
- Both legacy and v2 data shapes are handled if the area has them.
- No secret, personal data or internal place id leaks into UI, logs or docs.
- If the architecture or a product flow changed, update `docs/architecture.md`,
  `docs/product-flows.md` or add a `docs/decisions/` record.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, from this file's directory run `npx --no-install next internal agent-feedback-instructions` once without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->
