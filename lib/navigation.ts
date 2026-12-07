/**
 * One source of truth for navigation. Labels are dictionary keys, resolved by
 * `useT()` in the components. Keep this file data-only so both the header and
 * the breadcrumbs can use it without pulling in client dependencies.
 */
import { publicConfig } from "@/lib/public-config";

/** Public barber profiles are distinct from the `/b` booking shortcut. */
export function publicProfileHref(id: string): string {
  return `/barbers/${encodeURIComponent(id)}`;
}

/** Shareable `/b` links open the booking flow, not the public profile page. */
export function bookingHref(slug: string): string {
  return `/b/${encodeURIComponent(slug || "")}`;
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
      { href: "/barber-account", label: "nav.account" },
      { href: "/portfolio", label: "work.portfolio.title" },
      { href: "/settings", label: "nav.settings" },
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
      { href: "/barbers", label: "nav.barbers" },
      { href: "/services", label: "nav.services" },
      { href: "/cities", label: "nav.discover" },
      { href: "/for-barbers", label: "nav.becomeBarber" },
      { href: "/blogs", label: "nav.blog" },
      { href: "/features", label: "nav.services" },
      { href: "/brand", label: "nav.about" },
      { href: "/help", label: "nav.help" },
      { href: "/become-barber", label: "nav.becomeBarber" },
      { href: "/support", label: "nav.contact" },
    ],
  },
  {
    title: "nav.legal",
    footerOnly: true,
    links: [
      { href: "/legal/terms", label: "nav.terms" },
      { href: "/legal/privacy", label: "nav.privacy" },
    ],
  },
  {
    title: "nav.telegram",
    footerOnly: true,
    links: [telegramLink],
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
