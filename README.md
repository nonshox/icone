# icone

Barber-booking marketplace for Uzbekistan (Tashkent time). One Next.js app serves
the public marketplace, customer booking, the professional workspace, the admin
console and the Telegram Mini App / bot.

## Stack

- Next.js 16 (App Router, Cache Components) · React 19 · TypeScript (strict)
- Tailwind CSS v4 · Base UI primitives
- Appwrite Cloud (database, auth users/sessions, storage)
- Telegram for identity and notifications
- TanStack Query · Zustand · Zod
- Vitest · Playwright

## Quick start

```bash
npm install
cp .env.example .env      # fill in the values
npm run dev
```

The app runs at http://localhost:3000.

### Environment

`.env` is gitignored. Required values are listed in `.env.example`:

- Appwrite endpoint, project, API key, database and bucket ids.
- Telegram bot token and webhook secret.
- Optional: `CRON_SECRET`, `SIGNAL_SECRET` (Appwrite Realtime), public app URL,
  bot username.

Only `NEXT_PUBLIC_*` values reach the browser.

## Commands

| Task | Command |
| --- | --- |
| Dev server | `npm run dev` |
| Production build | `npm run build` |
| Lint / typecheck | `npm run lint` / `npm run typecheck` |
| Unit tests | `npm run test` |
| E2E smoke | `npm run test:e2e` |
| Everything | `npm run check` |
| Format | `npm run format` / `npm run format:check` |
| Realtime signals collection | `npm run realtime:setup` |

Some `db:*` and `tg:*` scripts referenced in `package.json` have no file in this
checkout; their historical versions live in git history. See `AGENTS.md`.

## Structure

```
app/          routes: pages, layouts, API route handlers
components/   UI grouped by product area; ui/ is the shared design system
lib/
  api/        browser query/mutation hooks
  appwrite/   Appwrite clients and table ids
  auth/       session, OTP, Telegram
  domain/     business rules and data access (server-only)
  i18n/       dictionaries (uz/ru/en) and translation runtime
  seo/        static SEO content
```

## Documentation

- `AGENTS.md` — the engineering rules every change must follow.
- `docs/architecture.md` — how the app, APIs, domain and data fit together.
- `docs/product-flows.md` — how each user task is completed.
- `docs/decisions/` — architecture decision records.
- `docs/audits/` and `docs/architecture/database-*.md` — schema and migration
  material.

## Testing

Unit tests cover availability, pricing, time, booking records/leases,
reminders, DTO boundaries, workspace ownership, i18n, schedules, reviews,
notifications and the design-system-adjacent helpers. Playwright covers the
public smoke paths and the profile/navigation menus. The Appwrite integration
harness is skipped unless a dedicated test project is configured.
