import type { Metadata } from "next";

import { dictionaries } from "@/lib/i18n/dictionaries";

/**
 * Static metadata is resolved at build time and cannot read the visitor's
 * stored locale. Uzbek is the canonical default here; the page body switches
 * language at runtime through <T>/useT(). Do not add a client-only metadata
 * hack — crawlers and share previews only ever see this static output.
 */
const DEFAULT_LOCALE = "uz" as const;

/** Brand OG image used when a route has no specific share image. */
const DEFAULT_OG_IMAGE = "/logotype/android-chrome-512x512.png";

/** Keep snippet/image previews maximal on indexable pages (matches root). */
const PUBLIC_GOOGLE_BOT = {
  index: true,
  follow: true,
  "max-snippet": -1,
  "max-image-preview": "large" as const,
  "max-video-preview": -1,
};

function text(key: string): string {
  return dictionaries[DEFAULT_LOCALE][key] ?? key;
}

/** Dictionary lookup for the two routes whose metadata depends on a record. */
export function metaText(key: string): string {
  return text(key);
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
  const title = text(titleKey);
  const description = text(descriptionKey);

  return {
    title: absolute ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    robots: isPrivate
      ? { index: false, follow: false }
      : { index: true, follow: true, googleBot: PUBLIC_GOOGLE_BOT },
    ...(isPrivate
      ? {}
      : {
          openGraph: {
            type: "website" as const,
            locale: text("meta.site.ogLocale"),
            siteName: "icone",
            title,
            description,
            url: path,
            images: [{ url: DEFAULT_OG_IMAGE, width: 512, height: 512, alt: "icone" }],
          },
          twitter: {
            card: "summary_large_image" as const,
            title,
            description,
            images: [DEFAULT_OG_IMAGE],
          },
        }),
  };
}
