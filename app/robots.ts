import type { MetadataRoute } from "next";

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

/** Public AI/LLM crawlers may read indexable pages (GEO/LLMO). */
const AI_BOTS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "ClaudeBot",
  "Claude-Web",
  "anthropic-ai",
  "Google-Extended",
  "PerplexityBot",
  "Applebot-Extended",
  "CCBot",
  "Bytespider",
  "Amazonbot",
  "Meta-ExternalAgent",
  "FacebookBot",
  "DuckAssistBot",
  "YouBot",
];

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
      // AI search/generative engines may read indexable public content.
      ...AI_BOTS.map((userAgent) => ({
        userAgent,
        allow: "/",
        disallow,
      })),
    ],
    sitemap: `${site}/sitemap.xml`,
    host: site,
  };
}
