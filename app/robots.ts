import type { MetadataRoute } from "next";

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

/** Session-bound screens and endpoints must never be indexed; /book is public. */
const privatePaths = [
  "/account",
  "/admin",
  "/workspace",
  "/barber",
  "/bookings",
  "/notifications",
  "/settings",
  "/sign-in",
  "/start",
  "/api/",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: privatePaths,
    },
    sitemap: `${site}/sitemap.xml`,
    host: site,
  };
}
