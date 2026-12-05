import type { MetadataRoute } from "next";

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

/** Private/session/auth surfaces must never be indexed. */
const disallow = [
  "/account",
  "/admin",
  "/api/",
  "/barber-account",
  "/bookings",
  "/notifications",
  "/portfolio",
  "/settings",
  "/sign-in",
  "/start",
  "/workspace",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow,
      },
    ],
    sitemap: `${site}/sitemap.xml`,
    host: site,
  };
}
