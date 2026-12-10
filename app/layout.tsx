import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import { JsonLd } from "@/components/seo/json-ld";
import { SiteBreadcrumbs } from "@/components/layout/site-breadcrumbs";

import { T } from "@/components/i18n/t";
import { Providers } from "@/components/providers";
import { metaText } from "@/lib/metadata";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

// Static metadata cannot read the browser's locale: Uzbek is the default.
const siteTitle = metaText("meta.site.title");
const description = metaText("meta.site.description");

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
    apple: {
      url: "/logotype/apple-touch-icon.png",
      sizes: "180x180",
      type: "image/png",
    },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#141414" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="uz"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable} h-full`}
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
        <JsonLd
          data={[
            {
              "@context": "https://schema.org",
              "@type": "Organization",
              "@id": `${appUrl}/#organization`,
              name: "icone",
              alternateName: ["icone.uz", "icone bron", "I'cone", "Icone", "icone.uz booking"],
              url: appUrl,
              logo: {
                "@type": "ImageObject",
                url: `${appUrl}/logotype/android-chrome-512x512.png`,
                width: 512,
                height: 512,
              },
              description:
                "Toshkentda sartarosh toping, xizmatlarni solishtiring va onlayn bron qiling. Barber booking marketplace in Tashkent.",
              slogan: "Toshkentda sartarosh bron qilish",
              keywords:
                "icone, icone bron, sartarosh bron qilish, Toshkent sartarosh, barber booking Tashkent",
              address: {
                "@type": "PostalAddress",
                addressLocality: "Tashkent",
                addressRegion: "Tashkent",
                postalCode: "100000",
                addressCountry: "UZ",
              },
              areaServed: [
                { "@type": "City", name: "Tashkent" },
                { "@type": "AdministrativeArea", name: "Tashkent viloyati" },
              ],
            },
            {
              "@context": "https://schema.org",
              "@type": "WebSite",
              "@id": `${appUrl}/#website`,
              name: "icone",
              url: appUrl,
              inLanguage: ["uz", "ru", "en"],
              publisher: { "@id": `${appUrl}/#organization` },
              potentialAction: {
                "@type": "SearchAction",
                target: `${appUrl}/book?q={search_term_string}`,
                "query-input": "required name=search_term_string",
              },
            },
          ]}
        />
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
