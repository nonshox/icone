# Authentication

Telegram only. One account per person, identified by `tg_<telegram_id>`. No
email, SMS, Login Widget, `/mini` page or second account. A customer can become
a solo barber using the same account.

## Sign-in

On the web, the member shares their phone through Telegram's contact button,
receives a four-digit code from the bot and enters it where requested.
`/api/auth/phone/start` and `/api/auth/phone/verify` manage the flow. The
request id is in an HttpOnly cookie; the short-lived code is stored temporarily
in an `otp_<nonce>` user's preferences, expires after five minutes, permits
five attempts and is deleted on success.

Inside Telegram, signed Mini App `initData` authenticates any page. The in-app
contact button saves the phone to the same account. Manual phone entry is a
fallback, not a separate sign-in method.

`?next=` preserves local protected paths through sign-in. `lib/next-path.ts`
rejects external, protocol-relative and sign-in-loop destinations.

## Sessions and access

- The session secret is held in the HttpOnly `icone_session` cookie. No
  client-side Appwrite sessions or tokens in `localStorage`.
- `proxy.ts` provides a cookie-presence redirect; protected handlers and pages
  validate the session server-side.
- `lib/domain/access.ts` and `lib/api/guard.ts` centralize identity and
  capability checks. A barber workspace is scoped to the actor's own
  independent barber profile.
- Writes check same-origin and rate limits. Bot tokens and webhook secrets are
  server-only; Telegram webhook signatures are verified before processing.
- Account suspension does not delete historical bookings. A suspended or
  business-linked legacy profile cannot receive new solo bookings.

## Public booking

`/book` is public for discovery, service selection and live availability.
Authentication is required only to submit the booking. The current draft is
preserved through sign-in using URL parameters; session data is never placed in
the URL. `/api/bookings` requires a valid user session and independently
revalidates barber, service, price and time slot.

## Professional onboarding

Applications create solo-barber profiles only. Admin approval controls
publication and workspace access. No team-member, shop-owner or branch
onboarding flow is offered.
