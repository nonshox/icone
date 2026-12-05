# Engineering conventions

Next.js 16.4.6, Cache Components and Partial Prefetching are enabled in
`next.config.ts`. Read `node_modules/next/dist/docs/` before changing rendering
or data-loading patterns in this version; it is not the Next.js from older
training data.

## Rendering rules

- `cookies()` / `headers()` reads and any session lookup sit inside `<Suspense>`.
- Never call `new Date()` or `Date.now()` during a prerendered render. Use
  `lib/client/date.ts` (`useShopDate`) in the browser and `lib/domain/time.ts`
  (`shopClock`) server-side at request time.
- Slot previews are client queries so build-day dates never enter the HTML.
- Route handlers never export `runtime`.
- Static help/legal pages stay static; booking and account routes stream their
  session-bound parts.

## Data rules

- All document access goes through `lib/domain/*`. Route handlers call domain
  functions, never the Appwrite SDK directly.
- Table ids and field keys are one lowercase word each. See `docs/DATA.md`.
- TanStack Query owns server data (`lib/api/queries.ts`). Zustand holds only
  ephemeral UI state (`lib/store/`). Never seed client state from the clock
  during render.
- Booking prices are resolved from the solo barber's offered services once, in
  `lib/domain/pricing.ts`, and stored on the booking at creation. There are no
  platform promotions or discounts.
- Availability is server-owned (`lib/domain/availability.ts`). Walk-ins write
  real booking rows and therefore block the same slots as online bookings.
  Concurrent requests are resolved after insert with a deterministic winner.

## Schema changes

- `npm run db:setup` is for **fresh installs**. It creates the whole schema
  idempotently, synchronizes reference places and records the current schema
  version in the `migrations` collection (document `schema`). Re-running it is
  safe; it updates canonical place rows and hides only obsolete seeded
  Tashkent districts.
- `npm run db:migrate` is for **deploys**. `scripts/migrate.mjs` reads the stored
  version and applies only newer steps, forward-only. Schema steps add missing
  collections, attributes or indexes. Migration 7 synchronizes canonical
  location reference rows and hides obsolete seeded Tashkent districts without
  deleting them. Migration 8 adds the idempotency marker for direct Appwrite
  application decisions and marks existing approved/rejected rows processed.
  The preceding report step counts duplicate `clients` by `(business, phone)`
  and mismatched `barbers.user` / `memberships.barber` links, printing counts
  without changing data.
- `npm run db:verify` is a **read-only** preflight (env presence, schema version, required collections, bucket metadata). `npm run db:migrate -- --dry-run` shows pending steps without writes.
- When adding a step, append it to `steps` in `scripts/migrate.mjs`, bump
  `SCHEMA_VERSION` there **and** in `scripts/setup-appwrite.mjs`, and add the
  same collection/attribute definitions to the setup schema so fresh installs
  and deploys converge.
- Destructive schema/data changes are not allowed in automatic migrations. Follow [`docs/DB-MIGRATIONS.md`](./DB-MIGRATIONS.md) for backup/restore, safeguards, and rollback.
- Direct Appwrite application approvals use the Git-backed function at
  `functions/application-review` and the authenticated
  `/api/hooks/applications` route. Configure the application update event and
  set `APP_URL` plus the same 32-character `APPWRITE_APPLICATION_HOOK_SECRET`
  used by the app; never put the secret in a public variable or log it.
- `ratelimit` holds shared fixed-window counters. Its document id is a hash of
  the caller's key, so no raw key (or personal data) is stored. `offers`,
  `customers` and `conversations` are foundations for the next product model and
  are currently schema-only; `bookings.customer` and `apptlog.at` are additive
  fields that older rows leave at their defaults.

## Auth rules

- Session secret: `icone_session` HttpOnly cookie. No Appwrite SDK sessions in
  the browser; no tokens in `localStorage`.
- The bot knows the Telegram chat, so web and in-app sign-in resolve to the same
  `tg_<id>` account. Phone is shared with one tap; typing is a fallback only.
- Images go to Appwrite Storage through `/api/uploads` as multipart form data.
  Rows store only the generated file id; `NEXT_PUBLIC_APPWRITE_BUCKET_ID`
  resolves it in the browser. The API key never reaches the client.
- `APPWRITE_API_KEY`, `APPWRITE_APPLICATION_HOOK_SECRET`,
  `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET` are server-only. Never
  prefix them with `NEXT_PUBLIC_`, log them, or send them to the client.
- `lib/rate-limit.ts` is `server-only` and async. Counters live in the shared
  `ratelimit` collection, not in a per-instance `Map`. Callers pass the key;
  `rateLimit(key, limit, windowMs)` resolves to `{ ok, remaining, retryAfter }`.
  Infrastructure failures fail open and are logged; application/configuration
  failures fail closed. Keys keep their existing meaning — the pre-auth
  endpoints use the opaque request bucket only as a limiter key, never as an
  identity decision.

## Gates

Run these before calling a task done:

```powershell
cmd /c "npm run lint"
cmd /c "npm run typecheck"
cmd /c "npm run check:i18n"
cmd /c "npm run build"
```

`.github/workflows/ci.yml` runs the same four gates on every push and pull
request with placeholder environment values. `check:i18n` compares the key sets
of the `uz`, `ru` and `en` dictionaries; every new copy key must exist in all
three. On this machine npm runs through `cmd /c`; the PowerShell wrapper is
blocked.
