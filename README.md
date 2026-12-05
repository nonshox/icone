# icone

Solo-barber booking for Tashkent. Telegram sign-in, live availability and a
simple barber workspace on Appwrite. Production: <https://icone.uz>.

Auth, booking and daily Telegram reminders are live. See
[`docs/PROJECT.md`](./docs/PROJECT.md) for the project map and what ships next.

## Stack

Next.js 16 (App Router, Cache Components) · React 19 · Tailwind v4 · shadcn
(`base-nova`) · TanStack Query · Zustand · Appwrite Cloud · Telegram bot ·
Vercel Analytics.

## Getting started

```powershell
copy .env.example .env   # then fill in the real values
cmd /c "npm install"
cmd /c "npm run db:setup"      # create tables + seed catalogue
cmd /c "npm run dev"
```

Open <http://localhost:3000>.

> On this machine `npm` must run through `cmd`, because the PowerShell wrapper
> (`npm.ps1`) is blocked by execution policy.

### Environment

Only two env files exist: `.env.example` (committed template, every key listed)
and `.env` (gitignored, same keys with real values). Vercel overrides the public
values in production: `NEXT_PUBLIC_APP_URL=https://icone.uz`.
Server secrets are set in the Vercel dashboard.

Server-only secrets (`APPWRITE_API_KEY`, `TELEGRAM_BOT_TOKEN`,
`TELEGRAM_WEBHOOK_SECRET`) must never carry a `NEXT_PUBLIC_` prefix. Set Vercel's
GitHub's `CRON_SECRET` repository secret to the same value as
`TELEGRAM_WEBHOOK_SECRET` so the daily reminder job can authenticate. The
Appwrite API key also needs database scopes — see
[`docs/DATA.md`](./docs/DATA.md#setup).

For schema migrations, backups/restores, and rollback safeguards see
[`docs/DB-MIGRATIONS.md`](./docs/DB-MIGRATIONS.md).

### Telegram

The whole site is the Telegram Mini App — there is no `/mini` page. The bot menu
button opens the app root:
`cmd /c "npm run tg:miniapp"`, then `cmd /c "npm run tg:miniapp -- set"`.

## Sign-in

Telegram only. On `/sign-in`, tap **Share phone** — the bot asks for your
number with one tap, no typing. Inside the app the same one-tap contact button
appears after sign-in. The bot sends a 4-digit code; type it back where you
started. The request id is in an HttpOnly cookie, the code in a temporary
`otp_<nonce>` user's prefs, deleted on success (5 minutes, five tries). The bot
knows the Telegram chat, so web and app use the **same** `tg_<id>` account.
Manual phone entry remains as a fallback.

When any page is opened from Telegram, the app signs in automatically from
Telegram's signed `initData` and stays on the same page. No email, no SMS, no
Login Widget, and no separate sign-in screen inside the app. A protected deep
link keeps its `?next=` through sign-in and returns to the exact booking link.

## Routes

| Path | Purpose |
| --- | --- |
| `/` | landing page |
| `/book` | discovery and booking for independent barbers |
| `/barbers/:id` · `/b/:slug` | public barber profile and booking link |
| `/sign-in` | Telegram only |
| `/start` | role-based entry after sign-in |
| `/account` | customer account |
| `/become-barber` | apply to run a chair |
| `/bookings` · `/bookings/:id` | visits and detail |
| `/favorites` · `/notifications` · `/settings` | customer extras |
| `/messages` | private booking conversations |
| `/barber` · `/barber/bookings` · `/barber/manage` · `/barber/settings` | barber workspace |
| `/admin/**` | platform management |
| `/help` · `/support` · `/legal/*` | help and policies |
| `/api/barbers` · `/api/services` · `/api/availability` | catalogue + times |
| `/api/bookings` · `/api/reviews` · `/api/me` | member operations |
| `/api/auth/*` | sign-in and sign-out |
| `/api/admin/*` | catalogue management |
| `/api/cron/reminders` | protected reminder runner |
| `/api/health` | readiness probe |
| `/robots.txt` · `/sitemap.xml` · `/manifest.webmanifest` | crawler + PWA files |

Retired route aliases such as `/customer`, `/agenda/*` and the old single-tool
barber URLs are no longer served. Use the canonical routes above.

## Languages

Uzbek is the default; switch to Russian or English from the header menu. The
choice persists in `localStorage` and a cookie. Core navigation, landing, auth,
booking, statuses and account copy are translated; database content (barber
names, service notes, reviews) stays as entered.
