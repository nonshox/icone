# 0011 — Reminders run as a daily GitHub Actions cron

Status: superseded by [0016](./0016-reminder-delivery-due-time.md)

## Context

The app is on Vercel. Vercel Cron was previously used but was replaced to keep
the schedule free.

## Decision

A GitHub Actions workflow (`.github/workflows/reminders.yml`) runs daily at
06:00 UTC and calls `POST /api/cron/reminders` with `x-cron-secret` (the route
also accepts a Bearer header and falls back to the Telegram webhook secret when
`CRON_SECRET` is unset). The route is rate-limited by a one-minute in-process
cooldown and runs `runReminders()`: queue tomorrow's reminders for Telegram
accounts, deliver everything pending due on/before tomorrow, mark sent, and
reconcile booking races.

## Consequences

- No hosting cost for the scheduler; the secret lives in GitHub and Vercel.
- Delivery granularity is one day, not exactly two hours before the visit: the
  `LEAD_MINUTES = 120` constant only shapes `due_at`, while a daily run drains
  the queue. The code documents this trade-off.
- A missed workflow run delays reminders until the next run.
- Only `tg_` accounts can receive reminders.
- The one-minute cooldown is per instance, not global.
