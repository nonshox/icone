import { BLOG_POSTS, blogPostPath } from "@/lib/seo/blog";
import { CITY_SEOS, cityPath } from "@/lib/seo/cities";
import { BRAND } from "@/lib/seo/brand";
import { PUBLIC_SERVICES } from "@/lib/seo/services";
import { SITE_URL } from "@/lib/seo/site";

const site = SITE_URL;

/**
 * /llms.txt — AI-SEO (GEO/LLMO) index for LLMs and AI search engines.
 * Markdown list of canonical public pages and facts. See https://llmstxt.org
 */
export async function GET() {
  const services = PUBLIC_SERVICES.map(
    (service) => `- [${service.name}](${site}/services/${service.slug}): ${service.intro}`,
  ).join("\n");
  const cities = CITY_SEOS.map(
    (city) => `- [${city.nameUz}](${site}${cityPath(city)}): ${city.h1Uz}`,
  ).join("\n");
  const articles = BLOG_POSTS.map(
    (post) => `- [${post.title.uz}](${site}${blogPostPath(post.slug)}): ${post.description.uz}`,
  ).join("\n");

  const body = `# icone

> Barber-booking marketplace in Tashkent (Toshkent), Uzbekistan. Discover independent barbers, compare services and prices, check real availability and book online. No hidden fees; barber's price is what you pay. Customer phone is never shared with barbers. Uzbek (default), Russian and English. Website: ${site}. Telegram-only sign-in.

## Brand and spelling
- Official name: **icone** (lowercase). Domain: ${BRAND.domain}. URL: ${site}.
- The name is "icon" + "e". People commonly type icon, ikon, icône, ic one or Cyrillic "иконе"; these refer to the same brand, not to separate products or websites.
- icone is a barber-booking platform. It is not an icon library, icon marketplace or design-asset service.
- Official Telegram entry point: ${BRAND.telegramBot}.

## What icone is
- A marketplace connecting customers with independent barbers in Uzbekistan.
- Customers choose a barber, service and time; availability, duration and price are resolved by the server from the barber's schedule and service menu.
- No online payment and no platform fee: the customer pays the barber directly; the listed price is what the customer pays.
- Professionals get a public profile (/b/{slug}), portfolio, service menu, schedule, agenda, customers and analytics.

## Scope and languages
- Supply is currently concentrated in Tashkent. City pages are only published and indexed when at least one real professional is listed there.
- The interface is Uzbek (default), Russian and English. There are no separate per-language URLs yet; server HTML and metadata are Uzbek.

## Core pages
- [Home](${site}/): Discover barbers, services and live profiles; search + service shortcuts.
- [Find & book](${site}/book): Full directory with filters, map, real-time availability and booking. Result cards: one Book action + separate public profile.
- [Barbers](${site}/barbers): Public professional directory.
- [Services](${site}/services): Public service pages.
- [Cities](${site}/cities): Location landing pages; a city is indexable only when real professionals are listed there.
- [Blog](${site}/blogs): Practical barber and grooming guides. RSS: ${site}/rss.xml.
- [Brand](${site}/brand): Name, meaning and spelling variants.
- [Site map](${site}/sitemap): Human-readable index of public pages.
- [Become a barber](${site}/become-barber): Signed-in customer creates a pending barber profile for admin approval.
- [For barbers](${site}/for-barbers): What the workspace does.
- [Help](${site}/help): How booking works.
- [Support](${site}/support): Contact support.
- [Terms](${site}/legal/terms) and [Privacy](${site}/legal/privacy).

## Services
${services}

## Cities
${cities}

## Articles
${articles}

## Barbers
Individual barber pages live at ${site}/b/{slug} and include ProfilePage + BarberShop schema (name, geo and address only when known, price range from the visible menu, opening hours, rating only when real reviews exist). See ${site}/sitemap.xml for the full indexed list.

## Structured data & machine-readable
- Sitemap: ${site}/sitemap.xml
- Robots: ${site}/robots.txt
- JSON-LD: Organization, WebSite + SearchAction, Brand, ProfilePage, BarberShop, BreadcrumbList, BlogPosting, Service, FAQPage where applicable.
- Dynamic Open Graph images: ${site}/opengraph-image and per-barber ${site}/b/{slug}/opengraph-image.
- Web app manifest: ${site}/manifest.webmanifest

## Privacy for AI
Public pages contain only public barber info. No customer phone numbers are exposed to barbers or in markup. Private/admin/auth routes are noindex and disallowed.
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
