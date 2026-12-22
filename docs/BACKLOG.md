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
| D15 | P1 | `lib/domain/portfolio.ts:13-18,79-80,99-102`, `lib/domain/catalog.ts:137-138` | A long URL is truncated into a 36-char id column and the converter prefers the truncated id, so a wrong file can be deleted. | Write the id column only for real ≤36-char ids and read the URL column for display. |
| D16 | P2 | `lib/domain/schedule.ts:324-346` | `setDay()` “open with no hours clears the override” is unreachable (the invalid-hours throw fires first). | Decide the behavior and order the checks accordingly. |
| D17 | P2 | `lib/domain/discovery.ts:685-688,752` | `openNow` is reported `true` for sorts that never checked it. | Return null/omit unless checked. |
| D18 | P2 | `lib/domain/notify.ts:199-205` | “Mark all read” handles only the first 100 unread rows; the badge stays non-zero. | Page until empty. |
| D19 | P2 | `lib/http.ts:26-38` | `isSameOrigin()` accepts an Origin request without Host and ignores the scheme. | Require Host and compare full origins. |
| D20 | P2 | `lib/signals.ts:23-25`, `lib/guest-booking.ts:13-15` | Secrets are read from `process.env` directly, bypassing the length checks in `lib/env.ts`. | Use `serverEnv()`. |
| D21 | P2 | `lib/domain/crud.ts:56-68` | Only 404 is mapped; Appwrite 400 (malformed id) becomes a 502 at the route. | Validate ids at the boundary or map invalid-id 400 to not found. |

## 2. Security and privacy

| # | Sev | Where | Problem | Fix |
| --- | --- | --- | --- | --- |
| S1 | P0 | `app/api/auth/telegram/phone/route.ts:15-18,57-62`, `lib/domain/account.ts:40` | The phone is client-supplied and then marked verified; `initData` proves the Telegram account, not the number. | Only accept a phone Telegram vouched for (bot contact share with matching `user_id`) or verify by OTP; derive `phoneVerified` from that. |
| S2 | P1 | `lib/rate-limit.ts:187-192` | `clientIp` trusts the first `X-Forwarded-For` value, so all anonymous limits are spoofable if the deployment does not overwrite it. | Use a platform-provided trusted header or strip at the edge. |
| S3 | P1 | `app/api/bookings/route.ts:214-244` | Guest bookings hold real slots with only a name/phone and an IP bucket; nothing verifies the contact. | OTP/CAPTCHA or a verified contact before a guest holds a slot. |
| S4 | P1 | `app/api/barbers/resolve/route.ts:20-28`, `lib/domain/public-profile.ts:79-88` | Pending/draft profiles resolve publicly (contact fields included when visibility defaults are on), unlike `/api/barbers/:id`, which requires bookable. | Apply the same bookable/approval rule (or gate contacts) everywhere. |
| S6 | P1 | `app/api/uploads/route.ts:34-44` | The whole multipart body is buffered before the real size check. | Enforce the limit while reading or at the edge. |
| S7 | P2 | `app/api/barber/_auth.ts:34-49`, `lib/domain/access.ts:97-103` | Pending/draft workspaces get full staff capabilities. | Confirm product intent; if setup-only, gate capabilities on `active`. |
| S8 | P2 | `lib/auth/telegram.ts:31-34` | `initData` canonicalization uses `localeCompare` (locale collation, not byte order). | Sort by code units. |
| S9 | P2 | `lib/auth/phone.ts:55-58` | `normalizePhone` accepts 7–15 digits from any country. | Enforce the Uzbek `+998` shape for customer numbers. |

## 3. API boundary hygiene

| # | Sev | Where | Problem | Fix |
| --- | --- | --- | --- | --- |
| A1 | P1 | `app/api/bookings/[id]/route.ts:208-211`, `admin/hours`, `admin/days`, `admin/breaks`, `reviews`, `services/[id]`, `realtime/token` | Mutating or expensive routes without a rate limit while siblings have one. | Reuse `rateLimit` with per-route keys. |
| A3 | P2 | `app/api/admin/services/route.ts:44-58,163-171` | A PATCH with only `{id}` performs an empty update. | Reject like the barber route. |
| A4 | P2 | `lib/domain/admin.ts:225-231` | `professionals` GET ignores `q` whenever `verified` is set. | Apply both filters. |
| A5 | P2 | `app/api/admin/portfolio/route.ts:56-58` | DELETE leaves the storage file orphaned and returns 502 for a missing id. | Delete the file and return 404 when absent. |
| A6 | P2 | `app/api/workspace/select/route.ts:16-19` | POST validates `next` but never uses it. | Remove the field or redirect. |
| A7 | P2 | `app/api/context/select/route.ts:73-81` | Switching to customer leaves the old workspace cookie active. | Clear it for non-barber contexts (or document why it stays). |
| A8 | P2 | `proxy.ts:10` | The session cookie name is duplicated instead of shared from `lib/auth/cookies.ts`. | Import the constant (keep the proxy runtime-safe). |
| A9 | P2 | `app/api/walkins/route.ts:128`, `reviews/route.ts:83`, `barbers/me/route.ts:8`, `settings/route.ts:41-44` | Responses are raw domain rows while the client types claim DTO shapes. | Serialize through `lib/domain/dto.ts`. |
| A10 | P2 | `app/api/barber/agenda/route.ts:32-34` | An invalid date silently becomes today. | Return 400 like the other routes. |
| A11 | P2 | `app/api/availability/next/route.ts:30` | Fractional `days` passes the clamp and runs for the rounded-up days. | `Math.trunc`. |
| A12 | P2 | `app/api/bookings/route.ts:280-296` | An idempotent booking replay sends notifications again. | Notify only on a real create. |
| A13 | P2 | `app/api/admin/barbers/route.ts:24-37,58-61` | The edit union has fields that the discriminator makes unreachable. | Split the schemas or drop the dead fields. |
| A14 | P2 | `app/api/settings/route.ts:17-22,76-78`, `app/api/me/route.ts:91-94` | `phone` is validated then ignored; the error mentions phone but the schema has only `name`. | Remove it from the schema and the message. |
| A15 | P2 | `app/api/barber/settings/route.ts:28-48,131-152` | Accepts `skills` up to 512 (attribute is 48 → 502), `social` 512 (silently truncated to 256), and no longer accepts admin-only flags (fixed). | Match the real attribute limits. |
| A16 | P2 | `lib/auth/phone.ts:125-141,294`, `lib/auth/telegram.ts:113-125` | Each start creates an `otp_` user that is only deleted on success; each login creates a session without revoking previous ones. | Clean expired pending users/sessions. |
| A17 | P2 | `lib/domain/account.ts:108`, `lib/domain/notify.ts:258` | `setLocale()` is never called, so Telegram notifications always use Uzbek. | Persist the chosen locale on the profile. |
| A18 | P2 | `lib/auth/user.ts:17-24` | `telegramId` is usually null (only the phone flow writes it). | Store it on every Telegram sign-in. |
| A19 | P2 | `lib/api/guard.ts:48` | `failure()` is unused. | Remove or use. |

## 4. Frontend correctness and UX

| # | Sev | Where | Problem | Fix |
| --- | --- | --- | --- | --- |
| U3 | P1 | `components/book/book-experience.tsx:163-191,221-237` | Debounced price and geolocation callbacks use a stale `params` snapshot and can drop a filter changed meanwhile. | Read the latest params from a ref/window at fire time. |
| U6 | P1 | `components/realtime/realtime-sync.tsx:66-81` | Realtime marks itself connected right after subscribe, even when nothing will arrive; polling is then disabled with no error handling. | Mark connected on the first event, add a heartbeat/timeout fallback. |
| U7 | P1 | `components/barber/barber-settings.tsx:85-100,146`, `components/location/location-picker.tsx:167-187` | Saving a picked point reads the old `placeId` from the render closure and persists mismatched coordinates/place. | Pass the full resolved value through `onPick`. |
| U8 | P2 | `components/barber/barber-dashboard.tsx:226`, `components/barber/booking-detail-sheet.tsx:44`, `components/admin/schedule-view.tsx:99,121,156`, `components/auth/phone-sign-in-form.tsx:43,69`, `components/support/support-form.tsx:29,33`, `components/admin/users-view.tsx:106`, `components/admin/support-view.tsx:65` | English server messages are shown in localized UI. | Use `message(error, fallback)` everywhere. |
| U10 | P2 | `components/barber/barber-services.tsx:253-269`, `components/barber/barber-portfolio.tsx:374-379` | Destructive delete on a single tap while admin views confirm. | Add the same confirmation. |
| U11 | P2 | `components/barber/move-sheet.tsx:78-81`, `bookings/reschedule-control.tsx:91-104`, `staff/staff-view.tsx:552-560`, `barber/appointment-editor.tsx:316-327`, `admin/appointments-view.tsx:112-123`, `admin/schedule-view.tsx:449-458` | `<Label htmlFor>` points at date pickers that never receive an `id`. | Pass ids through. |
| U12 | P2 | `components/barber/barber-customers.tsx:35-40` vs `app/api/barber/customers/route.ts:92` | “Visits” counts all bookings in one place and real visits in the other. | Use the API’s visit count. |
| U13 | P2 | `components/barber-profile/portfolio-gallery.tsx:72-146` | The lightbox sets `aria-modal` and locks scroll but never moves/traps/restores focus. | Standard focus management. |
| U14 | P2 | `components/layout/page-header.tsx:27-32` | Title/eyebrow/description are `sr-only` on every page; only actions are visible. | Confirm the intent; otherwise render the title. |
| U15 | P2 | `components/share/share-profile.tsx:5` | `qrcode` is statically bundled on every profile page though only the dialog needs it. | Dynamic import inside the handler. |
| U16 | P2 | `components/blog/blog-post-view.tsx:62`, `components/brand/logo.tsx:22` | Hardcoded Uzbek/English accessibility strings. | Dictionary keys. |
| U17 | P2 | `components/map/map-canvas.tsx:569-578,739` | A non-passive wheel handler + `touch-none` swallow page scroll even for the small embedded map. | Capture scroll only when full-screen/after click. |
| U18 | P2 | `components/admin/support-view.tsx:34-66,119` | Raw `fetch` bypasses the shared `api()` helper; timestamps render in the browser timezone instead of Asia/Tashkent. | Use `api()` and shop-time formatting. |
| U19 | P2 | `components/admin/dashboard-view.tsx:67`, `components/admin/appointments-view.tsx:275-277` | Casts assert shapes the types do not guarantee. | Type the API responses. |
| U20 | P2 | `components/book/booking-form.tsx:167-172,795` | Unknown selected services display their raw document id. | Use a neutral placeholder like the barber label. |
| U21 | P2 | `components/discovery/popover.tsx`, `components/book/result-card.tsx:156-255` (`ResultTile`), `components/discovery/geo.ts`, `lib/client/location-preference.ts:3` | Dead or duplicated code (a second popover imports `cn` from `"cn"`). | Remove or consolidate. |

## 5. Architecture and maintainability

| # | Sev | Where | Problem | Fix |
| --- | --- | --- | --- | --- |
| M1 | P1 | `barbers`, `services`, `bookings`, `hours`, `reviews`, `notifications`, `reminders`, … | The v1→v2 migration is unfinished: duplicate attribute pairs, v2 authoritative with v1 mirrors, no schema contract test, deployed schema not in the repo. | Finish the migration on a staging copy (backup → backfill → verify → one release with dual reads → retire old columns), and add a schema contract test. |
| M2 | P1 | `lib/domain/booking.ts` (~680 lines), `components/book/book-experience.tsx` (~810), `booking-form.tsx`, `map-canvas.tsx` (~1k) | God modules and very large client components mix orchestration, rules and UI. | Extract booking-write, reconciliation and availability reads into focused modules; split the booking UI into step components. |
| M3 | P1 | availability, pricing, appointment, telegram senders, breadcrumbs, parsedSkills, customer resolution | Business rules are duplicated (two duration helpers, two Telegram senders, two customer resolvers). | Route every caller through the owning helper. |
| M4 | P1 | `lib/rate-limit.ts` | Fixed-window read-modify-write is not atomic and shares the collection with booking leases. | Accept as documented, or move coordination leases to their own collection and use a stronger limiter. |
| M5 | P1 | `package.json` (`db:*`, `tg:*`) | Several scripts point at files that do not exist. | Restore from history or remove the scripts. |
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
