# icone

Barber-booking marketplace for Uzbekistan, served by one Next.js application:
the public marketplace, customer booking and visits, the professional
workspace, the admin console, and the Telegram Mini App / bot webhook.

There is no online payment and no platform fee: the price shown is what the
customer pays the barber directly.

## Stack

- Next.js 16 (App Router, Cache Components, Turbopack), React 19, TypeScript strict
- Tailwind CSS v4, Base UI primitives (shadcn-style wrappers in `components/ui`)
- Appwrite Cloud for database, auth users, sessions and storage
- Telegram for identity (OTP through the bot, Mini App `initData`) and notifications
- TanStack Query for server state, Zustand for small client stores
- Zod for request validation, Vitest for unit tests, Playwright for smoke tests

## Quick start

```bash
npm install
cp .env.example .env   # fill in real values (never commit .env)
npm run dev            # http://localhost:3000
```

On Windows, if PowerShell blocks `npm.ps1`:
`npm.cmd run dev` or `cmd /c "npm run dev"`.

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
| i18n key parity | `npm run check:i18n` |
| Realtime collection setup | `npm run realtime:setup` |

Some `db:*` and `tg:*` scripts in `package.json` point at files that are not in
this checkout; see `docs/OPERATIONS.md`.

## Structure

```
app/                 routes: pages, layouts, route handlers (/api)
  (site)/            the shared product shell (header, breadcrumbs, mobile nav)
  api/               backend endpoints grouped by audience
  sign-in/, start/   auth surfaces without the product shell
components/          React UI, grouped by product area
  ui/                the shared design system primitives
lib/
  api/               browser query/mutation hooks (TanStack Query)
  appwrite/          Appwrite clients and table ids
  auth/              session, OTP, Telegram
  client/            browser-only helpers (dates, images, files, haptics)
  domain/            business rules and data access (server-only)
  i18n/              dictionaries and translation runtime
  observability/     logs and client event reporting
  seo/               static SEO content and structured data
  store/             Zustand stores
tests/, e2e/         Vitest unit tests and Playwright smoke tests
types/               ambient TypeScript declarations
```

## Documentation

- `docs/SYSTEM.md` — how the system works end to end (architecture, data,
  booking engine, auth, notifications, discovery, SEO, security).
- `docs/PRODUCT.md` — surfaces, user flows and the API reference.
- `docs/OPERATIONS.md` — environment, scripts, CI/CD, testing and known gaps.
- `AGENTS.md` — engineering rules and invariants for any change.
