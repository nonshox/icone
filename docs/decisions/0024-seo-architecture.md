# 0024 · SEO architecture: one canonical URL per record

Status: accepted (documented 2026-12-12; describes behaviour that predates it)

## Context

icone is a marketplace whose public pages must be indexable, while the same
application also serves private customer, workspace and admin screens. The UI
language is a client-side preference (ADR 0010), so one URL serves uz/ru/en and
there is no per-language URL to point hreflang at.

## Decision

- One canonical URL per public record. `/b/<slug>` is the professional profile;
  `/barbers/<id>` and `/b/<id>` permanently redirect to it. Share links, QR
  codes, metadata, JSON-LD and the sitemap use the slug form only.
- Private surfaces (`/account`, `/bookings`, `/notifications`, `/settings`,
  `/workspace`, `/admin`, `/sign-in`, `/start`, `/api/*`) are `noindex` and are
  disallowed in `robots.ts`. Detail pages such as `/bookings/[id]` are private
  too and should not emit a canonical pointing at their parent list.
- No `hreflang`: the product serves three languages from one URL. Localized SEO
  requires locale-prefixed routes first.
- Metadata is resolved statically (Uzbek default) at build time; the body
  translates at runtime. Cookie-dependent metadata would make every public page
  dynamic.
- `/book` is indexable only in its clean form; query variants
  (service/barber/filters/draft) are `noindex,follow` and canonicalize to
  `/book`.
- The sitemap lists only canonical, indexable URLs, and `lastModified` only
  where a real content date exists.
- Structured data is emitted only where it is true: Organization, WebSite +
  SearchAction, BarberShop with aggregate rating from published reviews,
  BreadcrumbList, Article and FAQ.

## Consequences

- Search and sharing always land on one stable, id-free URL.
- Russian and English content is not separately indexable until the locale
  routing decision (ADR 0010) is revisited.
- Metadata helpers must not advertise a canonical for noindex detail pages;
  keep the `path` accurate when calling `routeMetadata`.
