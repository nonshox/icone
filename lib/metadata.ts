import type { Metadata } from "next";

import { dictionaries } from "@/lib/i18n/dictionaries";
import { absoluteUrl, DEFAULT_OG_IMAGE, SITE_NAME } from "@/lib/seo/site";

/**
 * Static metadata is resolved at build time and cannot read the visitor's
 * stored locale. Uzbek is the canonical default here; the page body switches
 * language at runtime through <T>/useT(). Do not add a client-only metadata
 * hack — crawlers and share previews only ever see this static output.
 *
 * There is deliberately no `alternates.languages` (hreflang): the product
 * serves uz/ru/en from the same URL through a client-side locale store
 * (ADR 0010). hreflang requires distinct URLs per language; emitting it for one
 * shared URL would be invalid. Localized SEO needs locale-prefixed routes
 * first. See docs/decisions/0024-seo-architecture.md.
 */
const DEFAULT_LOCALE = "uz" as const;

/** Keep snippet/image previews maximal on indexable pages (matches root). */
export const PUBLIC_ROBOTS = {
  index: true,
  follow: true,
  googleBot: {
    index: true,
    follow: true,
    "max-snippet": -1,
    "max-image-preview": "large" as const,
    "max-video-preview": -1,
  },
};

/** Session, workspace and admin surfaces stay out of every index. */
export const PRIVATE_ROBOTS = { index: false, follow: false } as const;

function text(key: string): string {
  return dictionaries[DEFAULT_LOCALE][key] ?? key;
}

/** Dictionary lookup for routes whose metadata depends on a record. */
export function metaText(key: string): string {
  return text(key);
}

export type PageMetadataInput = {
  /** Canonical route path, resolved against the site URL. */
  path: string;
  title: string;
  description: string;
  /** Private workspaces, auth and admin pages stay out of the index. */
  private?: boolean;
  /** Home and a few brand pages keep an absolute title without the template. */
  absolute?: boolean;
  /** Open Graph object type. */
  type?: "website" | "article" | "profile";
  /** Absolute or site-relative image; defaults to the generated OG image. */
  image?: { url: string; width?: number; height?: number; alt?: string };
  publishedTime?: string;
  modifiedTime?: string;
};

/**
 * Build metadata for one public page from literal strings (records, CMS
 * content, generated pages). Prefer this over hand-writing metadata objects so
 * canonical, robots and social tags stay consistent.
 */
export function pageMetadata({
  path,
  title,
  description,
  private: isPrivate = false,
  absolute = false,
  type = "website",
  image,
  publishedTime,
  modifiedTime,
}: PageMetadataInput): Metadata {
  const canonical = absoluteUrl(path);
  const ogImage = image
    ? {
        url: image.url.startsWith("/") ? absoluteUrl(image.url) : image.url,
        width: image.width ?? DEFAULT_OG_IMAGE.width,
        height: image.height ?? DEFAULT_OG_IMAGE.height,
        alt: image.alt ?? title,
      }
    : { ...DEFAULT_OG_IMAGE, url: absoluteUrl(DEFAULT_OG_IMAGE.url) };

  // Several registry titles already carry the brand ("… | icone"). Applying
  // the root "%s · icone" template to those would duplicate it, so a title that
  // mentions the brand anywhere is treated as complete.
  const titleIsBranded = /icone/i.test(title);
  return {
    title: absolute || titleIsBranded ? { absolute: title } : title,
    description,
    alternates: { canonical },
    robots: isPrivate
      ? PRIVATE_ROBOTS
      : { index: true, follow: true, googleBot: PUBLIC_ROBOTS.googleBot },
    ...(isPrivate
      ? {}
      : {
          openGraph: {
            type,
            locale: text("meta.site.ogLocale"),
            siteName: SITE_NAME,
            title,
            description,
            url: canonical,
            images: [ogImage],
            ...(publishedTime ? { publishedTime } : {}),
            ...(modifiedTime ? { modifiedTime } : {}),
          },
          twitter: {
            card: "summary_large_image" as const,
            title,
            description,
            images: [ogImage.url],
          },
        }),
  };
}

export type RouteMetadataInput = {
  /** Canonical route path, resolved against the root metadataBase. */
  path: string;
  titleKey: string;
  descriptionKey: string;
  /** Private workspaces stay out of the index. */
  private?: boolean;
  /** Home keeps its absolute brand title. */
  absolute?: boolean;
};

/** Build per-route metadata from dictionary keys (Uzbek static defaults). */
export function routeMetadata({
  path,
  titleKey,
  descriptionKey,
  private: isPrivate = false,
  absolute = false,
}: RouteMetadataInput): Metadata {
  return pageMetadata({
    path,
    title: text(titleKey),
    description: text(descriptionKey),
    private: isPrivate,
    absolute,
  });
}
