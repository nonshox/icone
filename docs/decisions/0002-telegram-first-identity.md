# 0002 — Telegram is the only identity provider

Status: accepted

## Context

The target audience is in Uzbekistan, where Telegram is ubiquitous, and the
product is distributed both as a website and as a Telegram Mini App. Passwords
and SMS costs are friction.

## Decision

Every account is a Telegram-backed Appwrite user:

- canonical id `tg_<telegram chat id>`,
- web sign-in via a 4-digit OTP sent by our bot (`otp_<nonce>` is a transient
  user),
- Mini App sign-in by verifying `WebApp.initData`,
- a signed, single-use web login ticket for bot-to-browser handoff.

The session secret lives in an HttpOnly `icone_session` cookie. There are no
passwords and no email login.

## Consequences

- No password reset or credential leak surface; Telegram is the trust anchor.
- Losing access to the Telegram account means losing access to icone.
- The bot token and webhook secret are critical production secrets.
- Sign-in depends on Telegram availability and on the bot's webhook being
  configured.
- Supporting another identity provider later would touch `lib/auth`, API
  guards and the `tg_` id assumptions everywhere.
