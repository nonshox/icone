# Architecture decision records

Short records of the important structural decisions behind icone. Each file
states the context, the decision, and the consequences we live with.

Format: `NNNN-short-title.md`. Add a record when a change alters the system
structure, the data model's shape, an integration, or a non-obvious invariant
that future work must respect. Do not rewrite history in an old record; add a
new one that supersedes it.

| # | Decision | Status |
| --- | --- | --- |
| 0001 | Appwrite Cloud is the whole backend | accepted |
| 0002 | Telegram is the only identity provider | accepted |
| 0003 | Solo-barber workspace, not a multi-tenant shop | accepted |
| 0004 | The server owns availability, duration and price | accepted |
| 0005 | Booking races are resolved by insert-then-verify | accepted |
| 0006 | Keep reading/writing both legacy and v2 fields during migration | accepted, migration incomplete |
| 0007 | Shop time is Asia/Tashkent, stored as date + minute-of-day | accepted |
| 0008 | The URL is the source of truth for the booking draft and discovery | accepted |
| 0009 | Monochrome token design system on Base UI primitives | superseded by 0022 |
| 0010 | Client-side i18n with uz bundled and ru/en lazy-loaded | accepted |
| 0011 | Reminders run as a daily GitHub Actions cron | superseded by 0016 |
| 0012 | Canonical public profile URLs are `/b/<slug>` | accepted |
| 0013 | v2 booking columns are authoritative, v1 columns are mirrors | accepted |
| 0014 | Booking writes are serialized with short coordination leases | accepted |
| 0015 | Booking item snapshots are the historical truth | accepted |
| 0016 | Reminder delivery is due-time based on a frequent cron | accepted (supersedes 0011) |
| 0017 | One schedule interpretation: 0–6 weekdays, shop minutes, dual-schema reads | accepted |
| 0018 | One identity, many workspaces: `users` is the account, `barbers` is the workspace | accepted |
| 0019 | Route-selected workspace context and one profile menu | accepted |
| 0020 | Stable private workspace URLs and persistent context | accepted |
| 0021 | One global navigation per context, independent workspace pages | accepted |
| 0022 | Theme-aware blue accent with neutral surfaces | accepted; supersedes 0009 |
| 0023 | One identity, one onboarding path, no audit mirror | accepted |
| 0024 | SEO architecture: one canonical URL per record | accepted |
| 0025 | Refined neutral palette and typographic scale | accepted; supersedes 0022's values |
| 0026 | Glass chrome and the floating mobile dock | accepted; refines 0025 |

Current audit findings (including known gaps in these decisions) live in
[`../architecture.md`](../architecture.md#21-architecture-audit).
