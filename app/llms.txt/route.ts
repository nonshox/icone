import { publicServicesLine } from "./llms-shared";

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

/**
 * /llms.txt — AI-SEO (GEO/LLMO) index for LLMs and AI search engines.
 * Markdown list of canonical public pages. See https://llmstxt.org
 */
export async function GET() {
  const services = await publicServicesLine(site);

  const body = `# icone

> Barber-booking marketplace in Tashkent (Toshkent), Uzbekistan. Discover independent barbers, compare services and prices, check real availability and book online. No hidden fees; barber's price is what you pay. Customer phone is never shared with barbers. Uzbek (default), Russian and English. Website: ${site}. Telegram-only sign-in.

## Core pages
- [Home](${site}/): Discover barbers, services and live profiles; search + service shortcuts.
- [Find & book](${site}/book): Full directory with filters, map, real-time availability and booking. Result cards: one Book action + separate public profile.
- [Services](${site}/services): Public service pages.
- [Cities](${site}/cities): Location landing pages; a city is indexable only when real professionals are listed there.
- [About icone](${site}/about): What icone is, how booking works, help, support, contact.
- [Blog](${site}/blogs): Practical local guides to barber booking in Tashkent.
- [Become a barber](${site}/become-barber): Signed-in customer creates a pending barber profile for admin approval.
- [Help](${site}/help): How booking works.
- [Support](${site}/support): Contact support.
- [Terms](${site}/legal/terms) and [Privacy](${site}/legal/privacy).

## Services
${services}

## Barbers
Individual barber pages live at ${site}/b/{slug} and include BarberShop schema (name, geo when known, price range, opening hours, rating when reviews exist). See ${site}/sitemap.xml for the full indexed list.

## Structured data & machine-readable
- Sitemap: ${site}/sitemap.xml
- Robots: ${site}/robots.txt
- JSON-LD: Organization, WebSite + SearchAction, BarberShop/ProfilePage, BreadcrumbList, BlogPosting, Service.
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
