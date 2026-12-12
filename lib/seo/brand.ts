import { publicConfig } from "@/lib/public-config";
import { SITE_URL } from "@/lib/seo/site";

/**
 * Brand identity used by structured data, the brand page and llms.txt.
 *
 * `aliases` are spellings people actually type when they look for us: the
 * correct name in different cases, the shortened "icon", the Russian Cyrillic
 * form and the domain. They are aliases for entity resolution, not separate
 * products or pages: never create one thin landing page per misspelling.
 */
export const BRAND = {
  name: "icone",
  legalName: "icone",
  domain: "icone.uz",
  url: SITE_URL,
  aliases: ["icone.uz", "icone bron", "I'cone", "Icone", "icon", "ikon", "icône", "иконе"],
  /** The official Telegram entry point (identity + support). */
  telegramBot: `https://t.me/${publicConfig.telegramBotUsername}`,
} as const;

export type BrandAlias = (typeof BRAND.aliases)[number];
