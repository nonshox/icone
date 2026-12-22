# icone operations

Environment, tooling, quality gates, deployment and known gaps.

## 1. Environment variables

`.env` is real and gitignored; `.env.example` lists the names. Never commit
values or copy them into docs, tests or messages.

**Public (browser-safe, `NEXT_PUBLIC_*`):**

- `NEXT_PUBLIC_APP_URL` — canonical site URL (defaults to `https://icone.uz`)
- `NEXT_PUBLIC_APPWRITE_ENDPOINT`, `NEXT_PUBLIC_APPWRITE_PROJECT_ID`,
  `NEXT_PUBLIC_APPWRITE_BUCKET_ID`
- `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME`
- `NEXT_PUBLIC_APP_VERSION`
- `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`,
  `NEXT_PUBLIC_BING_SITE_VERIFICATION`,
  `NEXT_PUBLIC_YANDEX_SITE_VERIFICATION`

**Server-only:**

- Appwrite: `APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID`, `APPWRITE_DATABASE_ID`,
  `APPWRITE_BUCKET_ID`, `APPWRITE_API_KEY`
- Telegram/auth: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`,
  `GUEST_SECRET` (optional), `SIGNAL_SECRET` (optional, ≥32 for realtime)
- Cron: `CRON_SECRET` (optional; falls back to the webhook secret)

**Integration test only** (not in `.env.example`; see
`tests/integration/appwrite.integration.test.ts`): `ICONE_INTEGRATION=1`,
`APPWRITE_TEST_ENDPOINT`, `APPWRITE_TEST_PROJECT_ID`, `APPWRITE_TEST_API_KEY`,
`APPWRITE_TEST_DATABASE_ID`, `ICONE_TEST_BARBER_ID`, `ICONE_TEST_SERVICE_ID`,
`ICONE_TEST_CUSTOMER_ID`. The harness is skipped by default and refuses to run
against the production project/database.

`lib/env.ts` validates the server environment lazily with Zod and fails loudly
when something required is missing.

## 2. Commands

| Task | Command |
| --- | --- |
| Dev server | `npm run dev` |
| Production build | `npm run build` |
| Start production | `npm start` |
| Bundle analysis | `npm run analyze` |
| Lint | `npm run lint` |
| Type check | `npm run typecheck` |
| Unit tests | `npm run test` / `npm run test:watch` / `npm run test:coverage` |
| E2E | `npm run test:e2e` / `npm run test:e2e:ui` |
| Format | `npm run format` / `npm run format:check` |
| Full gate | `npm run check` |
| i18n parity | `npm run check:i18n` |
| Realtime collection | `npm run realtime:setup` |
| DB verify / backup / restore / cleanup | `npm run db:verify`, `db:backup`, `db:restore`, `db:cleanup` |

Windows note: if PowerShell blocks `npm.ps1`, use `npm.cmd run <script>` or
`cmd /c "npm run <script>"`.

## 3. Scripts

Files that exist in `scripts/`:

| Script | What it does |
| --- | --- |
| `check-i18n.mjs` | Parses the three locale dictionaries, reports missing/extra keys vs `uz`, exits 1 on mismatch. |
| `setup-signals.mjs` | Creates the public-read `signals` collection for Appwrite Realtime (needs Appwrite env). |
| `db-verify.mjs` | Read-only check of required collections/attributes; non-zero on missing. |
| `db-backup.mjs` | Read-only JSON export of product and legacy collections (`--out`). |
| `db-restore.mjs` | Restores a backup (`--from=... --yes`); updates by id, creates missing. |
| `db-cleanup.mjs` | Bounded cleanup (dry-run by default): expired rate-limit/lease rows, old signals, read notifications; `--yes` deletes; `--auth`, `--events` options. |
| `barbers-location-schema.mjs` | One-off location migration (dry-run default; `--apply`, irreversible `--drop`). |

`package.json` also lists `db:setup`, `db:migrate`, `db:backfill`, `db:staff`,
`tg:webhook`, `tg:miniapp`, `db:cleanup-uploads`, `db:migrate:v2` and
`db:migrate:v2:dry`, whose target files are not in this checkout. Historical
versions exist in git history; do not silently invent replacements.

## 4. Quality gates

- **Unit tests:** 58 files under `tests/` (57 run + 1 opt-in Appwrite
  integration). Areas: time, availability, schedule, pricing, booking record/
  lifecycle/leases, reminders and the reminder run, DTO boundaries, access,
  workspaces, reviews/ratings, discovery and pagination, notifications, HTTP
  envelope, i18n parity/usage, SEO/sitemap, navigation/context, admin route
  authorization, API booking/public boundaries, workspace isolation, signals,
  redaction, stats.
- **E2E:** `e2e/smoke.spec.ts` (home, `/book`, `/sign-in`) and
  `e2e/profile-menu.spec.ts` (navigation/context/language/theme/notifications/
  logout, with mocked APIs).
- **Commands:** `npm run check` runs typecheck, lint and unit tests.

## 5. CI/CD

GitHub Actions in `.github/workflows/`:

- `ci.yml` (push/PR to `main`): format check, lint, typecheck, unit tests,
  i18n parity, production build, Playwright install and e2e; a separate
  `security` job runs `npm audit --omit=dev --audit-level=high`.
- `deploy.yml`: optional Vercel CLI deploy gated on Vercel secrets (Vercel Git
  integration is the primary path); verifies `/`, `/book`, `/api/health`.
- `deploy-verification.yml`: curls public pages and `/api/health`, checks
  `/account` redirect.
- `healthcheck.yml`: every 30 minutes against `/api/health`.
- `reminders.yml`: every 15 minutes POSTs `/api/cron/reminders` with
  `x-cron-secret`; a daily 06:00 UTC run adds `?reconcile=1`.
- `backup.yml`: daily `db-backup.mjs`, artifact retained 30 days.
- `cleanup.yml`: weekly `db-cleanup.mjs --yes`.

## 6. Deployment notes

- Vercel hosts the Next.js app; Appwrite Cloud handles data/auth/storage.
- `proxy.ts` (Next 16 middleware) performs only context recording and legacy
  URL rewrites plus a cookie-presence redirect guard.
- `next.config.ts` sets CSP and security headers, permanent redirects and the
  Turbopack Tailwind rule (there is no PostCSS or Tailwind config file).
- `cacheComponents: true` and `partialPrefetching: true`; two pages opt out of
  instant navigation (`/book`, `/services/[slug]`).

## 7. Known gaps and risks

### Data

- The deployed production schema is not in the repository. Code and deployed
  schema are known to disagree in places; the schema wins.
- The v1→v2 migration is incomplete: many collections still have duplicate
  attribute pairs, and some raw admin queries used legacy names in the past.
- Legacy collections (`contacts`, `working_hours`, `day_overrides`,
  `booking_items`, `migrations`) remain in Appwrite and are ignored by code.
- `places` and `categories` were absent on production at audit time; the app
  falls back to the bundled place dataset and service-derived categories.
- No foreign keys, transactions or repository-defined indexes; uniqueness that
  the code assumes (e.g. reminder per booking, review per booking) must exist
  in Appwrite.
- Indexes are recommended for `bookings(customer_id, date, status)` and
  `bookings(contact_id, date, status)`; `Query.or` can only use one branch.

### Correctness

- Booking integrity is eventual, not serializable: leases can expire and
  `guard.assert()` is a re-read, not a compare-and-swap. The post-write
  verification and reconciliation are the final guard.
- Reminder delivery is at-most-once; a crashed run can lose or (after the lease
  TTL) duplicate one reminder. Telegram accounts only for Telegram delivery.
- The rate limiter is a read-modify-write window, not atomic; it fails open on
  infrastructure errors.
- Realtime depends on an Appwrite collection (`signals`) and guest access;
  without it the app falls back to polling.

### Tooling

- Several `db:*`/`tg:*` scripts referenced by `package.json` are missing from
  this checkout.
- Prettier is configured but not every existing file is formatted; format
  changes can create large diffs.
- Plain `<img>` is used for remote Appwrite images (eslint warns); Next Image
  would need a configured loader.

### Product/architecture

- No locale-prefixed routes or hreflang: SSR and metadata are always Uzbek.
- Blog content is file-based (`lib/seo/blog.ts`), not a CMS.
- The booking detail and agenda views are large client components; the domain
  modules (`booking.ts`) carry a lot of responsibility.
- Admin is a role, while navigation treats it as a context/capability.
- City pages are gated by real barber coverage; keyword volumes and SEO
  performance are unmeasured hypotheses.
