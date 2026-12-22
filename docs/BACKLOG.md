# Engineering backlog

Everything the code does in a way that works today but is incomplete,
incorrect or not engineered properly. Kept from the full-project audit on
2026-12-22. Nothing is deleted: each item is a fix, not a rewrite.

Severity: **P0** = data loss, security or silent wrong behavior; **P1** = real
user impact; **P2** = hygiene, performance or maintainability.
Status: all open unless listed under “Already fixed”.

## 1. Data integrity and correctness

| # | Sev | Where | Problem | Fix |
| --- | --- | --- | --- | --- |

## 2. Security and privacy

| # | Sev | Where | Problem | Fix |
| --- | --- | --- | --- | --- |
| S3 | P1 | `app/api/bookings/route.ts:214-244` | Guest bookings hold real slots with only a name/phone and an IP bucket; nothing verifies the contact. | OTP/CAPTCHA or a verified contact before a guest holds a slot. |
| S7 | P2 | `app/api/barber/_auth.ts:34-49`, `lib/domain/access.ts:97-103` | Pending/draft workspaces get full staff capabilities. | Confirm product intent; if setup-only, gate capabilities on `active`. |

## 3. API boundary hygiene

| # | Sev | Where | Problem | Fix |
| --- | --- | --- | --- | --- |
| A9 | P2 | `app/api/walkins/route.ts:128`, `reviews/route.ts:83`, `barbers/me/route.ts:8`, `settings/route.ts:41-44` | Responses are raw domain rows while the client types claim DTO shapes. | Serialize through `lib/domain/dto.ts`. |
| A16 | P2 | `lib/auth/phone.ts:125-141,294`, `lib/auth/telegram.ts:113-125` | Each start creates an `otp_` user that is only deleted on success; each login creates a session without revoking previous ones. | Clean expired pending users/sessions. |

## 4. Frontend correctness and UX

| # | Sev | Where | Problem | Fix |
| --- | --- | --- | --- | --- |
| U19 | P2 | `components/admin/dashboard-view.tsx:67`, `components/admin/appointments-view.tsx:275-277` | Casts assert shapes the types do not guarantee. | Type the API responses. |

## 5. Architecture and maintainability

| # | Sev | Where | Problem | Fix |
| --- | --- | --- | --- | --- |
| M1 | P1 | `barbers`, `services`, `bookings`, `hours`, `reviews`, `notifications`, `reminders`, … | The v1→v2 migration is unfinished: duplicate attribute pairs, v2 authoritative with v1 mirrors, no schema contract test, deployed schema not in the repo. | Finish the migration on a staging copy (backup → backfill → verify → one release with dual reads → retire old columns), and add a schema contract test. |
| M2 | P1 | `lib/domain/booking.ts` (~680 lines), `components/book/book-experience.tsx` (~810), `booking-form.tsx`, `map-canvas.tsx` (~1k) | God modules and very large client components mix orchestration, rules and UI. | Extract booking-write, reconciliation and availability reads into focused modules; split the booking UI into step components. |
| M3 | P1 | availability, pricing, appointment, telegram senders, breadcrumbs, parsedSkills, customer resolution | Business rules are duplicated (two duration helpers, two Telegram senders, two customer resolvers). | Route every caller through the owning helper. |
| M4 | P1 | `lib/rate-limit.ts` | Fixed-window read-modify-write is not atomic and shares the collection with booking leases. | Accept as documented, or move coordination leases to their own collection and use a stronger limiter. |
| M6 | P1 | `scripts/db-verify.mjs`, Appwrite console | No schema contract in the repo; required indexes are assumed (reminders per booking, reviews per booking, bookings owner/date/status). | Export the live schema, add the missing indexes (after dedupe), commit the contract. |
| M7 | P2 | `app/api/**` | Two guard styles (`lib/api/guard` vs `barber/_auth`) and inconsistent error surfaces between similar routes. | One guard vocabulary. |
| M8 | P2 | `components/ui/*`, feature folders | Plain `<img>` for remote images (eslint warns). | Configure a Next image loader when hosting allows it. |
| M8b | P2 | `.prettierignore` + repo | Prettier is configured but many files fail `format:check`; formatting creates large noisy diffs. | One dedicated formatting commit. |
| M9 | P2 | tests | Integration coverage is opt-in and E2E is smoke-only; no test for leases against a real Appwrite. | Run the integration harness in a dedicated test project in CI. |
| M10 | P2 | `lib/domain/access.ts`, `lib/workspace.ts` | Admin is a role but navigation treats it as a context/capability; pending workspaces are treated as approved professionals. | Align the model and confirm the pending-workspace rule. |
| M11 | P2 | `next.config.ts`, `lib/metadata.ts` | No locale-prefixed routes, so no hreflang; SSR/metadata are always Uzbek while the UI can be Russian/English. | Add locale routing if SEO requires it. |
| M12 | P2 | `lib/seo/blog.ts` | Blog content lives in code; publishing requires a deploy. | CMS or file-based content pipeline if editors need it. |
| M13 | P2 | `lib/auth/*`, `lib/telegram/*` | One shared secret covers several trust boundaries (guest links fall back to the webhook secret). | Separate secrets per boundary. |
| M14 | P2 | `app/api/geocode`, map tiles | Availability depends on Nominatim/OSM policies. | Cache/fallback is already there; document the limits. |
| M15 | P2 | `.github/workflows/reminders.yml` | Reminders depend on GitHub Actions scheduling. | Keep the reconcile run; consider a platform cron. |

## Already fixed (2026-12-22)

- JSON-LD XSS, telemetry query-string leak.
- Cross-tenant image deletion (owner permission check).
- Reminder resurrection/re-send loop (+ test).
- Reconciliation winner selection.
- Reminder planning page cap.
- Review optimistic update crash.
- Submit guard stuck after auth-unavailable.
- Date picker timezone shift.
- `sort=nearest` mismatch.
- Barber `featured` self-promotion.
- Last-admin check.
- Empty `CRON_SECRET`, health 500.
- Webhook contact-card trust.
- Rate-limit key collisions.
- Agenda legacy owner columns.
- Workspace redirect path check.
- Setup checklist hours.
- Booking detail invalidation, mojibake, guest checkout dead end.
- Status transitions now hold the `booking:<id>` lease (D1).
- Reminders claim a `sending` state before Telegram (D2).
- Unknown booking status holds the slot instead of cancelling it (D3).
- Slug allocation verifies ownership after the write and retries (D4).
- Portfolio/review/service queries read both owner generations (D6).
- Stats name resolution chunked at 100 ids (D10).
- Restoring a user no longer activates pending workspaces (D11).
- Agenda windows are no longer clipped to now (D12).
- Mobile nav gates on hydration (U1).
- Sign-in invalidates the cached `me` (U2).
- Search draft no longer flickers while the URL updates (U5).
- Search results and the professional menu are invalidated after mutations (U9).
- Professional `step` clamped on read (D5).
- Region search matches child city/district names (D8).
- `day: null` falls back to the legacy weekday and is clamped (D14).
- `?service=` no longer means two things: categories use `category`, the draft keeps `service` (U4).
- Search and profile share one review vocabulary and rating rule (D7).
- Service filter matches service ids too (D9).
- Break overlap/removal go through the converter (D13).
- Auth cleanup is a side-effect-free GET (S5).
- Malformed ids are rejected at the route boundary instead of becoming 502s (A2).

Second pass (same day):
- D15–D21: id/url columns, unreachable setDay branch, honest openNow, mark-all paging, origin check, secret minimums, malformed-id 400→404.
- S1: Mini App phone is stored but marked unverified; only the bot contact share verifies.
- S2: clientIp prefers platform-set headers.
- S4: pending/draft profiles no longer expose phone/Telegram.
- S6: uploads are read with a byte cap.
- S8/S9: code-point initData sort; Uzbek-only phone shape.
- A1: rate limits added to the remaining routes.
- A3–A8, A12–A15, A17–A19: admin/professional API cleanups.
- U3/U6/U7: latest-params callbacks, proven-only realtime, resolved place on pick.
- U8/U10/U11/U12/U13/U15/U16/U17/U18/U20/U21: localized errors, confirms, labels, visit count, lightbox focus, lazy QR, aria labels, map scroll, support view, service fallback, dead code.
- M5: dead package scripts removed.
- A10/A11: agenda rejects a bad date; days are truncated.
- U14: page titles stay sr-only by explicit product request (not a defect).
