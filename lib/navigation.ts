/**
 * One source of truth for navigation. Labels are dictionary keys, resolved by
 * `useT()` in the components. Keep this file data-only so both the header and
 * the breadcrumbs can use it without pulling in client dependencies.
 */
import { publicConfig } from "@/lib/public-config";

export type BarberRef = { id: string; slug?: string };

/** The key a public URL uses: the slug, or the legacy id until a slug exists. */
function publicKey(barber: BarberRef): string {
  return (barber.slug ?? "").trim() || barber.id;
}

/** Canonical public profile. Id fallbacks are redirected to the slug server-side. */
export function publicProfileHref(barber: BarberRef): string {
  return `/b/${encodeURIComponent(publicKey(barber))}`;
}

export function publicPortfolioHref(barber: BarberRef): string {
  return `${publicProfileHref(barber)}/portfolio`;
}

export function publicServiceHref(barber: BarberRef, serviceId: string): string {
  return `${publicProfileHref(barber)}/services/${encodeURIComponent(serviceId)}`;
}

/**
 * Booking entry. The booking form resolves either form of the key, so links
 * can carry the public slug instead of the Appwrite document id.
 */
export function bookingHref(barber: BarberRef): string {
  return `/book?barber=${encodeURIComponent(publicKey(barber))}`;
}

export type NavLink = {
  href: string;
  label: string;
  /** External destinations get target/rel and are never marked as current. */
  external?: boolean;
};

/** Whether a section is for customer-facing or professional work surfaces. */
export type NavAudience = "all" | "customer" | "professional";

export type NavSection = {
  title: string;
  links: readonly NavLink[];
  /** Omitted means "all". */
  audience?: NavAudience;
  /** Platform management stays separate from the role audiences. */
  adminOnly?: boolean;
  /** Footer-only groups are defined here but never rendered in the menu sheet. */
  footerOnly?: boolean;
};

/**
 * Discovery has one full directory at `/book`; the home page links into it
 * through search, service shortcuts and direct booking/profile actions.
 */

/** The Telegram bot is the one external destination in the shared menu. */
const telegramLink: NavLink = {
  href: `https://t.me/${publicConfig.telegramBotUsername}`,
  label: "nav.telegram",
  external: true,
};

/**
 * The single link that invites a customer to the professional side. Shown once,
 * quietly — never as a whole "for barbers" section to customers.
 */
export const becomeBarberCta: NavLink = {
  href: "/become-barber",
  label: "nav.becomeBarber",
};

/**
 * The single menu panel, shared by the desktop dropdown, the mobile sheet and
 * the footer. Every link points at a real route (or the real Telegram bot).
 */
export const navSections: readonly NavSection[] = [
  {
    title: "customer.eyebrow",
    audience: "customer",
    links: [
      { href: "/book", label: "nav.book" },
      { href: "/bookings", label: "nav.myVisits" },
      { href: "/account", label: "nav.account" },
    ],
  },
  {
    title: "nav.forBarbers",
    audience: "professional",
    links: [
      { href: "/workspace", label: "nav.workspace" },
      { href: "/workspace/portfolio", label: "work.portfolio.title" },
      { href: "/workspace/settings", label: "nav.settings" },
    ],
  },
  {
    title: "nav.admin",
    adminOnly: true,
    links: [{ href: "/admin", label: "nav.admin" }],
  },
  {
    title: "nav.company",
    footerOnly: true,
    links: [
      { href: "/about", label: "nav.about" },
      { href: "/brand", label: "nav.brand" },
      { href: "/barbers", label: "nav.barbers" },
      { href: "/services", label: "nav.services" },
      { href: "/cities", label: "nav.cities" },
      { href: "/sitemap", label: "nav.sitemap" },
    ],
  },
  {
    title: "nav.blog",
    footerOnly: true,
    links: [
      { href: "/for-barbers", label: "nav.becomeBarber" },
      { href: "/features", label: "nav.features" },
      { href: "/blogs", label: "nav.blog" },
      { href: "/help", label: "nav.help" },
      { href: "/support", label: "nav.contact" },
    ],
  },
  {
    title: "nav.legal",
    footerOnly: true,
    links: [
      { href: "/legal/terms", label: "nav.terms" },
      { href: "/legal/privacy", label: "nav.privacy" },
      telegramLink,
    ],
  },
];

/**
 * The footer stays deliberately short: Help, legal and Telegram only. These
 * groups live in `navSections` but are never repeated in the menu sheet.
 */
export const footerSections: readonly NavSection[] = navSections.filter(
  (section) => section.footerOnly,
);

/**
 * Pure filter for the menu sheet: footer-only groups (help, legal, Telegram)
 * are excluded. Customer surfaces remain available to every signed-in role;
 * approved professionals additionally get their workspace and admins retain
 * platform management.
 */
export function visibleNavSections(input: {
  professional?: boolean;
  admin?: boolean;
}): readonly NavSection[] {
  const professional = input.professional === true;

  return navSections.filter((section) => {
    if (section.footerOnly) return false;
    if (section.adminOnly) return input.admin === true;
    if (!section.audience || section.audience === "all") return true;
    return section.audience === "professional" ? professional : true;
  });
}
