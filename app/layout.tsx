import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import { JsonLd } from "@/components/seo/json-ld";
import { SiteBreadcrumbs } from "@/components/layout/site-breadcrumbs";

import { T } from "@/components/i18n/t";
import { Providers } from "@/components/providers";
import { metaText } from "@/lib/metadata";
import { brandSchema, organizationSchema, websiteSchema } from "@/lib/seo/schema";
import { SITE_URL } from "@/lib/seo/site";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "cyrillic"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "cyrillic"],
  display: "swap",
});

const appUrl = SITE_URL;

// Static metadata cannot read the browser's locale: Uzbek is the default.
const siteTitle = metaText("meta.site.title");
const description = metaText("meta.site.description");

// Search-engine ownership proofs. Values are public identifiers, not secrets;
// they are omitted entirely when unset. Yandex matters for Uzbekistan.
const verifications = {
  google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
  bing: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION,
  yandex: process.env.NEXT_PUBLIC_YANDEX_SITE_VERIFICATION,
};
const otherVerification = {
  ...(verifications.bing ? { "msvalidate.01": verifications.bing } : {}),
  ...(verifications.yandex ? { "yandex-verification": verifications.yandex } : {}),
};

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: siteTitle,
    template: "%s · icone",
  },
  description,
  applicationName: "icone",
  creator: "icone",
  publisher: "icone",
  category: "Booking",
  verification: {
    ...(verifications.google ? { google: verifications.google } : {}),
    ...(Object.keys(otherVerification).length > 0 ? { other: otherVerification } : {}),
  },
  keywords: [
    "icone",
    "barber",
    "barbershop",
    "Tashkent",
    "Toshkent",
    "booking",
    "haircut",
    "beard trim",
    "sartarosh",
  ],
  openGraph: {
    type: "website",
    siteName: "icone",
    locale: metaText("meta.site.ogLocale"),
    title: siteTitle,
    description,
    url: appUrl,
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
    },
  },
  icons: {
    icon: [
      {
        url: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
      // Google only considers square favicons whose size is a multiple of
      // 48px. Keep these PNGs at stable URLs.
      {
        url: "/logotype/favicon-48x48.png",
        sizes: "48x48",
        type: "image/png",
      },
      {
        url: "/logotype/favicon-96x96.png",
        sizes: "96x96",
        type: "image/png",
      },
      {
        url: "/logotype/favicon-144x144.png",
        sizes: "144x144",
        type: "image/png",
      },
      {
        url: "/logotype/favicon-32x32.png",
        sizes: "32x32",
        type: "image/png",
      },
      {
        url: "/logotype/favicon-16x16.png",
        sizes: "16x16",
        type: "image/png",
      },
      {
        url: "/logotype/android-chrome-192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        url: "/logotype/android-chrome-512x512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
    shortcut: "/favicon.ico",
    apple: {
      url: "/logotype/apple-touch-icon.png",
      sizes: "180x180",
      type: "image/png",
    },
  },
  appleWebApp: {
    capable: true,
    title: "icone",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfbfa" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="uz"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full`}
    >
      <head>
        <link rel="preconnect" href="https://tile.openstreetmap.org" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://tile.openstreetmap.org" />
      </head>
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
        >
          <T k="nav.skip" />
        </a>
        <JsonLd data={[organizationSchema(appUrl), websiteSchema(appUrl), brandSchema(appUrl)]} />
        <Providers>
          {/* Shared chrome is mounted once by app/(site)/layout.tsx. Bare auth
              and redirect routes stay free of the bottom bar and its spacing. */}
          <Suspense fallback={<div className="h-9 border-b border-border/60" aria-hidden />}>
            <SiteBreadcrumbs bareOnly />
          </Suspense>
          {children}
        </Providers>
        <Analytics />
      </body>
    </html>
  );
}
