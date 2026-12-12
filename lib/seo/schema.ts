import { BRAND } from "@/lib/seo/brand";
import { absoluteUrl, SITE_NAME, SITE_URL } from "@/lib/seo/site";

/** A JSON-LD node. Values stay explicit so each page can extend a base node. */
export type JsonLdNode = Record<string, unknown>;

/**
 * Organization: the icone platform, not a barbershop.
 *
 * icone is an online marketplace with no customer-facing physical location.
 * Do not add a PostalAddress here unless a real, verified office exists: a
 * fabricated address is a structured-data violation, not an SEO win.
 */
export function organizationSchema(site = SITE_URL): JsonLdNode {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${site}/#organization`,
    name: SITE_NAME,
    alternateName: [...BRAND.aliases],
    url: site,
    sameAs: [BRAND.telegramBot],
    brand: { "@id": `${site}/#brand` },
    logo: {
      "@type": "ImageObject",
      url: `${site}/logotype/android-chrome-512x512.png`,
      width: 512,
      height: 512,
    },
    description:
      "O'zbekistonda sartarosh topish va onlayn bron qilish platformasi. Barber discovery and online booking in Uzbekistan, starting in Tashkent.",
    areaServed: [
      { "@type": "Country", name: "Uzbekistan" },
      { "@type": "City", name: "Tashkent" },
    ],
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      url: `${site}/support`,
      availableLanguage: ["uz", "ru", "en"],
    },
  };
}

/** WebSite node with the real /book?q= search action. */
export function websiteSchema(site = SITE_URL): JsonLdNode {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${site}/#website`,
    name: SITE_NAME,
    alternateName: [...BRAND.aliases],
    url: site,
    inLanguage: ["uz", "ru", "en"],
    publisher: { "@id": `${site}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: `${site}/book?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

/** Brand node: the name and its typed variants, shared across the site. */
export function brandSchema(site = SITE_URL): JsonLdNode {
  return {
    "@context": "https://schema.org",
    "@type": "Brand",
    "@id": `${site}/#brand`,
    name: SITE_NAME,
    alternateName: [...BRAND.aliases],
    url: site,
    logo: `${site}/logotype/android-chrome-512x512.png`,
  };
}

export type Crumb = { name: string; path?: string };

/** BreadcrumbList for a visible breadcrumb trail. The home crumb is implicit. */
export function breadcrumbSchema(crumbs: Crumb[]): JsonLdNode {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: SITE_NAME, path: "/" }, ...crumbs].map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      ...(crumb.path ? { item: absoluteUrl(crumb.path) } : {}),
    })),
  };
}
