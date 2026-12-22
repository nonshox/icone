# Decisions

Consolidated record of the structural decisions carried over from the
original individual records (which were consolidated on 2026-12-22). Add a
short entry here when a change alters system structure, the data-model shape,
an integration, or a non-obvious invariant. Never rewrite an old decision:
add a new one that supersedes it.

## Platform and identity

- **Appwrite as the backend.** Appwrite Cloud (`fra`) provides database, auth
  users, sessions and storage; one Next.js deployment on Vercel is the only
  server. No separate backend, queue, cache or search index. The admin SDK key
  bypasses permissions and must never reach the browser. Appwrite has no
  transactions, so booking integrity is enforced in application code.
- **Telegram-first identity.** Every account is a Telegram-backed Appwrite
  user (`tg_<chat id>`); web sign-in is an OTP through the bot (transient
  `otp_<nonce>` user), the Mini App uses `initData`, and sessions are an
  HttpOnly `icone_session` cookie. No passwords or email. Losing Telegram means
  losing icone.
- **One identity, many workspaces.** `users` is the identity; a `barbers`
  document is a workspace. `barbers.user` is the ownership link (missing =
  legacy implicit `$id`, `""` = unlinked). A user may own several workspaces;
  bookings, reviews and portfolio reference the workspace id and never move on
  relink. Linking is admin-only; unlinking is refused with future bookings.
  The unique `user` index became the non-unique `user_key` on 2026-12-10.
- **Preferences are not authorization.** `icone_workspace` and `icone_context`
  are saved, server-validated preferences; `getActor()` re-validates ownership
  on every request and suspended workspaces are never selected for writes.

## Time and availability

- **Shop time as date + minute of day.** Business time is a `YYYY-MM-DD` date
  plus an integer minute of day in Asia/Tashkent (UTC+5, no DST), with
  half-open intervals. `lib/domain/time.ts` owns clock, arithmetic, weekday,
  labels and parsing. Never use the server's local timezone.
- **Server-authoritative booking.** The browser may display a quote, but every
  write re-resolves the barber, services, durations, buffers, hours, breaks,
  overrides and existing appointments from the database. Price is the sum of
  resolved service prices; duration is the sum of service time plus the larger
  of barber/service buffers. The request carries only ids, date and start.
- **One schedule interpretation.** Weekdays are `0 = Sunday … 6 = Saturday`;
  windows are shop-local minutes, half-open, with overnight rejected.
  `lib/domain/schedule.ts` is the only reader/writer; writes are diff-based;
  breaks must fit inside one window; date overrides stop new availability but
  never touch existing bookings. Default week is Mon–Sat 10:00–20:00.

## Booking integrity

- **Insert-then-verify races.** Insert, re-read the day, and let the earliest
  `$createdAt`/`$id` win; the loser deletes itself and logs an event.
  `reconcileBookings()` sweeps interrupted cases. Status changes claim through
  an append-only events log length and return 409 on a lost claim. The
  guarantee is eventual single-winner, not serializable.
- **Booking write leases.** Short advisory leases in the `ratelimit`
  collection (sorted keys, 30 s TTL) serialize writers. Deterministic ids make
  `createDocument` the atomic winner. `guard.assert()` re-reads leases right
  before the critical write (a fence, not a compare-and-swap); release is
  read-check-delete. Post-write verification remains the final guard.
- **Booking item snapshots.** `bookings.items` stores the reserved service
  name, price and time. History reads the snapshot; the catalogue never
  re-prices an old visit.
- **Booking field authority.** `booking-record.ts` owns v1/v2 precedence and
  `bookingTimeData()` is the only time writer (all four columns). Owner and
  customer queries span both generations with `Query.or`.

## Schema

- **Dual-schema compatibility.** Legacy and v2 attributes coexist during the
  migration: reads prefer v2 with v1 fallback, writes mirror both. The
  migration is incomplete and the deployed production schema is not in the
  repository. Never finalize a removal without a migration plan and backup.

## Booking status

- **Requests are confirmed by the barber unless auto-confirm is explicit.**
  `barbers.confirm` means “confirm each booking”. A missing attribute now reads
  as `true` (and new workspaces default to it), so online bookings start as
  `pending`; only `confirm === false` auto-confirms. Walk-ins are still forced
  to `confirmed`.

## Reminders and notifications

- **Due-time reminder delivery.** Every 15 minutes (plus a daily reconcile),
  deliver only when `due_at` (start − 120 min) still matches the booking and
  it has not started; re-queue moved bookings; cancel terminal ones. Delivery
  is at-most-once with a per-reminder lease. Telegram accounts only for
  Telegram delivery.

## URLs and SEO

- **URL as source of truth.** `/book` encodes discovery filters and the booking
  draft; `DraftSync` replays only draft fields; the URL is untrusted and fully
  validated; `?next=` is sanitized.
- **Canonical public profile URLs `/b/<slug>`.** Slugs are permanent; legacy
  `/barbers/<id>` and `/b/<id>` are permanent redirects; share, QR, metadata,
  JSON-LD and sitemap use the slug only.
- **SEO architecture.** One canonical URL per public record; private surfaces
  noindex and robots-disallowed; no hreflang (one URL, three languages);
  metadata is Uzbek at build time; `/book` is indexable only clean; sitemap
  lists only canonical indexable URLs; structured data only when true.

## Frontend and design

- **Client i18n with lazy locales.** Flat dictionaries; Uzbek bundled, ru/en
  dynamically imported; locale in Zustand + localStorage + cookie, applied
  after hydration. No locale URL segment. Parity is enforced by tests.
- **Theme-aware blue accent and neutral palette.** Neutral theme-aware
  surfaces and text; a single blue primary for primary actions, selection and
  focus; semantic state colors used only for state; hierarchy from borders,
  spacing and typography. (The monochrome experiment was superseded.)
- **Glass chrome and floating dock.** Glass surfaces and soft elevation are
  reserved for chrome floating over content: header, breadcrumbs, discovery
  search bar, mobile dock, sticky booking bar, sheets, dialogs, menus, photo
  overlays. Content cards stay border-led.
- **One global navigation per context.** Exactly one navigation UI per context
  (desktop navbar or mobile bar + More sheet); workspace destinations are
  independent pages; the profile switcher changes context in place; one logout;
  `/workspace/profile` retired.

## Product scope

- **Solo-barber workspace.** A professional account owns its workspace
  directly. Team/branch/membership models were removed.
- **One identity, one onboarding path, no audit mirror.** `/become-barber`
  creates a pending workspace directly (admin verifies). `users` is the only
  customer record (booking keeps a name/phone snapshot; walk-ins group by
  phone). No business/branch/team model. No audit mirror collection; real
  history lives in `events`. Reviews use one vocabulary
  (`pending|published|hidden`) and ratings aggregate every published review.
