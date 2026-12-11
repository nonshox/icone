# SEO measurement plan

Status: implementation notes. Nothing here reports real numbers; metrics
appear only after deployment and Search Console access.

## 1. Tooling

| Tool | Purpose | Setup |
| --- | --- | --- |
| Google Search Console | impressions, clicks, CTR, queries, pages, Core Web Vitals | Verify with `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`; submit `/sitemap.xml` |
| Bing Webmaster Tools | Bing/Copilot index | `NEXT_PUBLIC_BING_SITE_VERIFICATION` |
| Yandex Webmaster | Yandex index (important in Uzbekistan) | `NEXT_PUBLIC_YANDEX_SITE_VERIFICATION` |
| Vercel Analytics | page views + custom events | Already mounted in the root layout |
| Google Analytics (optional) | acquisition reports, language, landing page | Only if the privacy policy covers it |

All verification values are public identifiers, never secrets, and are omitted
from the markup when unset.

## 2. Custom events (implemented)

`lib/analytics.ts` defines the allowed event names. Properties are coarse and
non-identifying:

| Event | Properties | Where |
| --- | --- | --- |
| `booking_started` | `services` (count) | Booking form submit, before the API call |
| `booking_completed` | `status` (`pending`/`confirmed`/…) | After the booking API succeeds |
| `barber_registered` | `created` (boolean) | After a workspace is created |
| `share_opened` | `surface` | Profile share dialog |
| `share_channel` | `channel` (`copy`, `telegram`, `whatsapp`, `native`) | Share actions |

Never add names, phone numbers, Telegram ids, notes, prices or free text. The
event list is closed so a typo cannot create a new dimension.

## 3. Funnel

```
Search impression
  → landing page (home / service / city / article / profile)
  → barber discovery (/book, /barbers)
  → profile view (/b/[slug])
  → service view
  → booking_started
  → booking_completed
  → completed appointment (server-side, later)
```

The first five steps are partly measurable with Vercel Analytics page views;
the last two need the custom events above. Completed appointments can only be
measured server-side from booking status (a future privacy-safe aggregate).

## 4. Brand vs non-brand

- Brand queries: `icone`, `icone bron`, `icone.uz`, `icone sartarosh`.
- Everything else is non-brand, including `Toshkentda sartarosh`,
  `fade Tashkent`, `barber Tashkent`.
- Segment in Search Console by query regex `icone|иконе|икон` (brand) and the
  inverse (non-brand). The growth metric is non-brand clicks and bookings, not
  brand impressions.
- The empty-query/aggregate row is not a keyword; exclude it.

## 5. Landing-page report

Group by URL pattern so one page type can be judged:

- `/` and `/book` (discovery)
- `/services/*` (service intent)
- `/cities/*` (local intent)
- `/blogs/*` (informational)
- `/b/*` (profile/branded long tail)
- `/features/*`, `/for-barbers/*` (professional acquisition)

Per group: impressions, clicks, CTR, average position, `booking_started`,
`booking_completed`, and language (from the locale cookie/event when GA is
available).

## 6. Language

The site has one URL per page for uz/ru/en (ADR 0010), so Search Console cannot
separate languages by URL. Until locale routes exist:

- Use query language as a proxy (Uzbek Latin, Uzbek Cyrillic, Russian,
  English).
- Use the browser `Accept-Language` dimension in GA if enabled.
- Treat Russian-language queries as an opportunity signal for a future
  locale-routing decision, not as pages that exist today.

## 7. KPIs and review cadence

- Weekly: indexing status, 404s, sitemap errors, `booking_completed` count.
- Monthly: non-brand clicks, CTR by page group, top landing pages,
  impressions for the planned keyword clusters.
- Quarterly: prune underperforming articles, update seasonal content, re-score
  the content plan with real data, review Core Web Vitals.

Baselines are set after 4 weeks of data; no target numbers are invented here.
