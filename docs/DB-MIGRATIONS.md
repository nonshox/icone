# Appwrite database migrations & configuration

This project uses Appwrite as the system of record. Schema changes must be **additive, versioned, reviewable, and recoverable**.

## Source of truth

- **Schema definition (fresh installs):** `scripts/setup-appwrite.mjs` (idempotent; creates missing collections/attributes/indexes; seeds reference data only; records schema version).
- **Schema migrations (existing DBs):** `scripts/migrate.mjs` (forward-only; applies only versions newer than `migrations/schema`).
- **Version marker:** collection `migrations`, document `schema` (`version`, `at`, `note`).
- **Code constants:** `SCHEMA_VERSION` must match in both `scripts/setup-appwrite.mjs` and `scripts/migrate.mjs`.
- **Runtime config:** `.env.example` lists required env vars. Real values live in `.env` locally (gitignored) and Vercel/GitHub secrets in deployed environments. Never commit secrets.

## Environments

| Environment | App URL | Appwrite project/db | Notes |
|---|---|---|---|
| Local dev | http://localhost:3000 | developer/staging Appwrite project | Use disposable/test data. |
| Staging/preview | Vercel preview URL | staging Appwrite project (separate from prod) | Verify migrations/recovery here before prod. |
| Production | https://icone.uz (Vercel: icone-uz.vercel.app) | production Appwrite project | No manual destructive changes without backup + approval. |

**Rule:** staging must use a separate Appwrite project/database from production. Never point local/staging scripts at production by accident.

## Safe change policy

### Allowed without a migration (runtime/config)
- Feature flags / platform settings stored in `settings` row (normal app flow).
- Vercel env var changes (document in `.env.example` / docs when adding/removing).
- CI/CD workflow changes.

### Allowed as forward migration (default)
- Create collection.
- Add attribute (nullable/defaulted; do not require existing rows to have values that cannot be backfilled safely).
- Add index.
- Backfill data in small batches (idempotent).
- Additive reference-data sync (upsert canonical rows; hide obsolete seeded rows without deleting historical data).

### Destructive / risky (requires explicit plan)
- Drop/rename collection, attribute, or index.
- Change attribute type/size/required/default in incompatible ways.
- Delete rows/documents.
- Widen permissions or make private data public.
- Bucket permission/file-security changes.

**Destructive safeguards:**
1. No destructive step runs automatically in `db:migrate`.
2. Destructive changes require a written plan in PR description + this doc/runbook update.
3. Take a backup/export before applying.
4. Run on staging first; verify app + data + rollback.
5. Production requires explicit human confirmation and a rollback point.
6. Prefer forward-fix migrations over destructive rollback.
7. Never delete production data to "fix" a migration.

## Schema versioning workflow

1. Design additive change (collection/attribute/index/backfill).
2. Update `scripts/setup-appwrite.mjs` schema so fresh DBs get the final shape.
3. Append a new step in `scripts/migrate.mjs` and bump `SCHEMA_VERSION` in **both** files.
4. Make step idempotent (safe to re-run): check existence before create; batch writes; no deletes.
5. Add/adjust domain types and API validation.
6. Run `npm run db:verify` (read-only) locally/staging.
7. Run `npm run db:migrate -- --dry-run` then `npm run db:migrate` on staging.
8. Run app gates and smoke tests.
9. Deploy app code compatible with both pre/post migration states when possible.
10. Run migration on production during low-risk window; verify.

## Commands

Run with npm through `cmd /c` on this Windows machine.

```powershell
cmd /c "npm run db:verify"          # read-only: env/config/schema/collection checks
cmd /c "npm run db:migrate -- --dry-run"  # shows pending steps, no writes
cmd /c "npm run db:migrate"          # applies pending forward steps
cmd /c "npm run db:setup"            # fresh install / idempotent ensure
cmd /c "npm run db:backup -- --out backups/<env>-YYYYMMDD-HHmmss.json"  # JSON export
cmd /c "npm run db:cleanup-uploads" # dry-run orphaned storage upload reconciliation
cmd /c "npm run db:cleanup-uploads -- --apply --min-age-hours 24"  # delete unreferenced old uploads
```

## Backup procedure

### What to back up
- Appwrite **database documents** (all collections, including `migrations`).
- Appwrite **storage bucket metadata + files** (profile/portfolio images).
- **Configuration**: `.env.example` (git), Vercel env vars, GitHub secrets names, Telegram webhook/bot settings, Appwrite project settings (auth/providers/functions/events).
- **Code/schema version**: git commit SHA and `migrations/schema.version`.

### Before risky change (required)
1. Confirm target environment (project id, database id, endpoint) via `npm run db:verify`.
2. Export DB JSON:
   ```powershell
   cmd /c "npm run db:backup -- --out backups/staging-YYYYMMDD-HHmmss.json"
   ```
3. Record git SHA:
   ```powershell
   git rev-parse HEAD
   ```
4. For storage: export bucket files using Appwrite console/CLI or project backup tooling; keep object ids stable.
5. Store backup in secure access-controlled storage (not git). Backups may contain personal data.

### Appwrite platform backups
Also use Appwrite Console/project backup features when available for the plan/region. Script export is a logical backup; platform backup/snapshot is preferred for full recovery.

## Restore procedure (staging first)

### Logical restore (exported JSON)
Use only into an empty or intentionally targeted staging database.

1. **Do not restore into production blindly.** Create/choose a staging project/database.
2. Ensure schema exists:
   ```powershell
   cmd /c "npm run db:setup"
   ```
3. Restore documents:
   ```powershell
   cmd /c "npm run db:restore -- --in backups/<file>.json --confirm RESTORE:<APPWRITE_DATABASE_ID>"
   ```
4. Restore storage files (same file IDs) via Appwrite console/CLI.
5. Run verification:
   ```powershell
   cmd /c "npm run db:verify"
   ```
6. Run app smoke tests against staging.

The restore script is intentionally guarded: it requires explicit `--confirm RESTORE:<databaseId>`, refuses unknown args, and reports counts; it does not delete existing rows unless a future explicit mode is added.

### Full platform restore
If using Appwrite platform backup/snapshot, restore into a staging project first, update staging env vars to that project, then verify.

## Rollback procedure

### App/code rollback (preferred)
1. Roll back deployment to last known-good Vercel deployment (see `docs/CI-CD.md`).
2. Keep DB schema forward-compatible; do not remove columns/tables needed by old code.
3. Re-run deploy verification and manual smoke.

### Migration rollback
- **Do not run down-migrations.** This codebase uses forward-only migrations.
- If a migration caused a bug: ship a **forward fix** migration or code fix.
- If data was corrupted: restore from backup into staging, validate, then perform a controlled data repair/import plan. Production data restore requires incident approval.

### Configuration rollback
- Revert env var/config change in Vercel/Appwrite/GitHub.
- Redeploy/restart affected service.
- Verify with `/api/health`, auth, booking, and admin smoke.

## Recovery verification (staging)

Run this before production migrations and after backup/restore changes.

### Verification checklist
- [ ] `npm run db:verify` passes (schema version matches code; required collections exist).
- [ ] `npm run db:migrate -- --dry-run` shows no unexpected pending steps after migration.
- [ ] `/api/health` returns `{"ok":true}`.
- [ ] Sign-in works (Telegram flow in staging environment).
- [ ] Booking creation/list/detail works for a test account.
- [ ] Barber workspace loads; availability/hours save works.
- [ ] Admin pages load for admin account.
- [ ] Uploaded images resolve.
- [ ] No secrets appear in logs.

### Record evidence
For each staging recovery drill record:
- date/time (UTC)
- operator
- git SHA
- target Appwrite project/database IDs (not secrets)
- backup file name/location
- commands run
- result (pass/fail)
- issues and follow-up

## Verification record

- 2026-05-13 (local, read-only): added `db:verify`/guarded migration dry-run tooling and validated script interfaces locally. No destructive DB actions executed. Full staging restore drill must be run against a dedicated staging Appwrite project before production schema/data changes.
