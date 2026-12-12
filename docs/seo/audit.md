# SEO audit and architecture

Status: implemented baseline, audited from the source tree on 2026-12-12.
Related: [content plan](./content-plan.md), [measurement](./measurement.md),
[growth](./growth.md), [ADR 0024](../decisions/0024-seo-architecture.md).

## 1. What already existed

The repository already had a real SEO layer, not a blank slate:

- Root metadata (`app/layout.tsx`): `metadataBase`, title template, description,
  Open Graph, Twitter card, robots, icons.
- `lib/metadata.ts`: `routeMetadata()` built from dictionary keys.
- Canonical public profile URLs (ADR 0012): `/b/[slug]`,
  `/b/[slug]/portfolio`, `/b/[slug]/services/[serviceId]`, with permanent
  redirect shims for `/barbers/[id]` and `/b/[id]`.
- `app/sitemap.ts`, `app/robots.ts`, `app/llms.txt`, `app/manifest.ts`,
  `app/opengraph-image.tsx`, `app/twitter-image.tsx` and a per-barber
  `opengraph-image.tsx`.
- JSON-LD: Organization + WebSite in the root layout, BreadcrumbList and
  BarberShop on profiles, BreadcrumbList/Service on service pages,
  BreadcrumbList/BlogPosting on articles, FAQPage on `/cities`.
- Static content registries: `lib/seo/blog.ts` (4 articles in uz/ru/en),
  `lib/seo/cities.ts` (12 cities, Uzbek copy), `lib/seo/services.ts` (7 services).
- Legacy service-slug redirects and query-variant noindex on `/book`.

## 2. Route inventory

### Public, indexable

| Route | Source | Notes |
| --- | --- | --- |
| `/` | `app/(site)/page.tsx` | Discovery home, absolute brand title |
| `/book` | `book/page.tsx` | Clean URL only; query variants are `noindex,follow` and canonicalize to `/book` |
| `/barbers` | `barbers/page.tsx` | Directory of bookable professionals |
| `/b/[slug]` | `b/[slug]/page.tsx` | Canonical profile; legacy id keys 308 to the slug |
| `/b/[slug]/portfolio` | `.../portfolio/page.tsx` | Public gallery |
| `/b/[slug]/services/[serviceId]` | `.../services/[serviceId]/page.tsx` | Service detail |
| `/services`, `/services/[slug]` | `services/**` | 7 static service pages |
| `/cities` | `cities/page.tsx` | City directory |
| `/cities/[slug]` | `cities/[slug]/page.tsx` | Conditional: indexable only with real professional coverage |
| `/blogs`, `/blogs/[slug]` | `blogs/**` | Published articles only |
| `/blogs/category/[slug]` | `blogs/category/[slug]/page.tsx` | Conditional: indexable at 2+ published articles |
| `/features` + 3 feature pages | `features/**` | online-booking, for-barbers, multi-language |
| `/for-barbers`, `/for-barbers/increase-income` | `for-barbers/**` | Professional acquisition |
| `/become-barber` | `become-barber/page.tsx` | Onboarding |
| `/about`, `/brand`, `/help`, `/support`, `/sitemap` | `(site)/**` | Trust, company and navigation pages |
| `/legal`, `/legal/terms`, `/legal/privacy` | `legal/**` | Legal |

### Public, noindex or redirect-only

| Route | Treatment |
| --- | --- |
| `/sign-in`, `/start` | `noindex,nofollow` metadata |
| `/barbers/[id]` (+ portfolio/services) | Permanent redirect to `/b/[slug]` |
| `/b/[id]` | Permanent redirect to `/b/[slug]` |
| Old service slugs (`/services/haircut`, …) | Permanent redirect to the Uzbek slug |
| `/settings`, `/portfolio` | Role-based redirect to workspace/account |
| `/home`, `/index.html`, `/sign-up`, `/icon`, `/ikon`, `/icone-app` | `next.config.ts` permanent redirects |
| `/book?…` query variants | Canonical `/book`, `noindex,follow` |

### Private (never indexed)

`/account`, `/bookings`, `/bookings/[id]`, `/notifications`, `/workspace/**`,
`/admin/**` (workspace layout and admin metadata both set `noindex,nofollow`),
plus every `/api/**` response (`X-Robots-Tag: noindex, nofollow`).

### Machine-readable

`/sitemap.xml`, `/robots.txt`, `/llms.txt`, `/manifest.webmanifest`,
`/opengraph-image`, `/twitter-image`, `/b/[slug]/opengraph-image` (no RSS feed
yet).

## 3. Findings fixed in this pass

1. **Organization JSON-LD published a fabricated address.** It claimed a
   Tashkent `PostalAddress` with postal code 100000 although icone is an online
   platform with no public office. Removed; `areaServed` and a support
   `contactPoint` remain. The profile page also defaulted a missing city to
   "Tashkent"; it now emits an address only when a real place is known.
2. **Profile `priceRange` was malformed** (`UZS 50000`). It is now a min–max
   range derived from the visible menu, plus a `hasOfferCatalog` of real
   services with their public URLs.
3. **Every city page was indexable regardless of coverage.** City pages are now
   data-driven: they list real professionals and are `noindex,follow` when none
   match. The sitemap applies the same rule.
4. **Sitemap `lastModified` was `new Date()` on every request** for static
   routes, which teaches crawlers to ignore lastmod. Static routes now omit it;
   articles carry their publication/update date.
5. **Sitemap listed pages without checking indexability** (all cities, all
   articles, hard-coded service URLs). It now derives blog, category, city and
   service entries from the registries and coverage; service entries include
   their image.
6. **The blog had no editorial model**: no category, author, reading time,
   table of contents, updated date, related posts or `dateModified`.
   Added, with a publication gate and category routes.
7. **Legacy service redirects were temporary (307).** They are now permanent.
8. **No search-engine verification hooks.** Google, Bing and Yandex
   verification values are read from public env vars when present.
9. **No conversion events.** Booking start/completion and share channels now
   emit coarse, non-identifying Vercel Analytics events.
10. **Metadata construction was duplicated** across hand-written objects and
    `routeMetadata()`. One `pageMetadata()` builder now owns canonical, robots,
    Open Graph, Twitter and image defaults.
11. **The favicon set had no 48px-multiple icons**, which is what Google
    documents for search-result favicons. Generated 48, 96 and 144 px PNGs from
    the existing 512 px logo, declared them in metadata and the manifest, and
    kept `/favicon.ico` as the stable root icon.
12. **Brand identity was under-signalled.** Organization/WebSite now carry the
    common typed spellings as `alternateName` (`icon`, `ikon`, `icône`,
    `иконе`, `icone.uz`), `/brand` explains the name and spelling with a
    `Brand` + `FAQPage` schema, and a human-readable `/sitemap` page plus footer
    links make every public section reachable in two clicks.

## 4. Still open (verified constraints)

- **No locale URLs, therefore no hreflang.** The app serves uz/ru/en from one
  URL with a client-side locale store (ADR 0010). Metadata and server HTML are
  always Uzbek. hreflang for a single shared URL would be invalid, so it is
  deliberately not emitted. Proper multilingual SEO needs locale-prefixed
  routes plus redirects and a canonical strategy; that is a separate
  architecture decision, not a metadata tweak.
- **Blog publishing is file-based, not an Appwrite CMS.** Draft/review/publish
  status is modelled and enforced in code, but an admin UI would need a
  `posts` collection and a migration plan. No production schema was changed.
- **Keyword volumes and difficulty are unverified.** No SEO tool or Search
  Console export exists in this repository. The content plan labels every
  keyword as a hypothesis until Search Console data confirms it.
- **No performance measurements were taken here.** The pages are server
  rendered; images are plain `<img>` (Appwrite storage and static assets) rather
  than `next/image`, which is the main LCP/CLS opportunity.
- **Sitemap barber expansion is N+1** (one services + portfolio read per
  barber). Fine at the current scale; batch it if the directory grows.
- **No author entities or original research yet**, so blog E-E-A-T is
  Organization-level only.
- **District-level pages do not exist.** City matching is name-based because
  deployed barber rows have no place-id columns.

## 5. Priority list

Ranked by business relevance × existing capability:

1. Keep profile/booking SEO healthy (canonical, availability, real data).
2. Grow service pages with related articles and real barber links.
3. Enable city pages one by one only as professional coverage appears.
4. Publish the first grooming/editorial cluster after real content review.
5. Add locale-prefixed routes when multilingual search becomes a priority.
6. Add an Appwrite-backed blog CMS only when non-developers must publish.
7. Add author pages, original photography and portfolio image sitemaps.
8. Establish Google Business Profile only for real barber businesses (never
   for the icone platform itself).
