# CI/CD

## Workflows

- `.github/workflows/ci.yml` ? runs on pushes/PRs to `main`.
  - Format check (`prettier --check`)
  - Lint (`eslint`)
  - Type check (`tsc --noEmit`)
  - Unit/integration tests (`vitest run`)
  - i18n dictionary parity
  - Production build (`next build`)
  - Playwright Chromium install + E2E smoke tests (`playwright test`)
  - Dependency security audit (`npm audit --omit=dev --audit-level=high`)
- `.github/workflows/deploy-verification.yml` ? smoke-verifies a deployed URL (manual, or after CI success on `main`).
  - Checks public pages, `/api/health`, and protected-route redirect behavior.
- `.github/workflows/deploy.yml` ? optional controlled Vercel CLI deploy path.
  - Primary production deploy path remains **Vercel Git integration**.
  - Runs only when Vercel secrets are configured.
- `.github/workflows/reminders.yml` ? scheduled reminder cron trigger.

## Required GitHub secrets / variables

### Existing
- `CRON_SECRET` (secret): same value as `TELEGRAM_WEBHOOK_SECRET`; used by reminders workflow.

### Optional Vercel Actions deploy
- `VERCEL_TOKEN` (secret)
- `VERCEL_ORG_ID` (secret)
- `VERCEL_PROJECT_ID` (secret)

### App/runtime secrets (configure in Vercel project, never in Git)
- `APPWRITE_ENDPOINT`
- `APPWRITE_PROJECT_ID`
- `APPWRITE_API_KEY`
- `APPWRITE_DATABASE_ID`
- `APPWRITE_BUCKET_ID`
- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_WEBHOOK_SECRET`
- `CRON_SECRET`
- `APPWRITE_APPLICATION_HOOK_SECRET` (optional)

Public vars (safe in Vercel/GitHub vars as needed): `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_APPWRITE_ENDPOINT`, `NEXT_PUBLIC_APPWRITE_PROJECT_ID`, `NEXT_PUBLIC_APPWRITE_BUCKET_ID`, `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME`, `NEXT_PUBLIC_APP_VERSION`.

## Staging / production

- **Production**: Vercel production deployment from `main` (Git integration). Verify with Deploy Verification workflow.
- **Staging/preview**: Vercel preview deployments for PRs/branches (Git integration). Optional Actions deploy supports manual `staging` target when Vercel secrets are configured.
- Protect `main` in GitHub branch settings: require CI checks before merge.

## Verification

After deploy (automatic smoke workflow or manual):
1. `/api/health` returns `{"ok":true,...}`
2. Public pages load: `/`, `/book`, `/sign-in`
3. Protected page redirects when unauthenticated (`/account`)
4. Run manual Telegram sign-in and booking smoke on staging before major releases.

## Rollback

Vercel (primary):
1. Open Vercel project deployments.
2. Select the last known-good production deployment.
3. Promote/redeploy it to production (instant rollback).
4. Re-run Deploy Verification workflow against production URL.

Git fallback:
1. `git revert <bad-commit>` on `main` (or revert the merge commit).
2. Push revert; CI runs; Vercel deploys the reverted state.
3. Verify with Deploy Verification workflow.

Never roll back by deleting production data. If a migration caused the issue, ship a forward-fix migration.

For database/config backup, restore, schema versioning, destructive-change safeguards, and staging recovery verification, see [`docs/DB-MIGRATIONS.md`](./DB-MIGRATIONS.md).
