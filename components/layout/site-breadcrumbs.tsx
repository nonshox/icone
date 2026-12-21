"use client";

import { ChevronLeft, House } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type MouseEvent } from "react";

import { buttonVariants } from "@/components/ui/button";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

type Crumb = { label: string; href?: string };

function buildCrumbs(pathname: string, t: (k: string) => string): Crumb[] {
  const home = { label: t("nav.home"), href: "/" };
  if (pathname === "/") return [home];

  const clean = pathname.split("?")[0].replace(/\/+$/, "") || "/";
  const segments = clean.split("/").filter(Boolean);

  const map: Record<string, string> = {
    account: "account.title",
    about: "about.eyebrow",
    blogs: "nav.blog",
    brand: "nav.company",
    cities: "nav.cities",
    workspace: "nav.workspace",
    bookings: "visits.title",
    clients: "work.customers.title",
    favorites: "favorites.title",
    features: "nav.features",
    "for-barbers": "nav.openShop",
    help: "help.title",
    legal: "legal.eyebrow",
    manage: "nav.manage",
    notifications: "nav.inbox",
    portfolio: "work.portfolio.work",
    privacy: "legal.privacy.title",
    services: "nav.services",
    settings: "nav.settings",
    support: "support.title",
    terms: "legal.terms.title",
    book: "booking.title",
    "become-barber": "apply.title",
    "sign-in": "auth.welcome",
    start: "app.loading",
    admin: "nav.admin",
    appointments: "admin.appointments.title",
    barbers: "admin.barbers.title",
    schedule: "admin.nav.schedule",
    moderation: "admin.moderation.title",
    users: "admin.users.title",
    b: "nav.profile",
  };

  const crumbs: Crumb[] = [home];
  let acc = "";
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    acc += `/${seg}`;
    const isLast = i === segments.length - 1;

    // Dynamic segments
    if (segments[0] === "barbers" && i === 1) {
      crumbs.push({ label: t("booking.title"), href: "/book" });
      crumbs.push({ label: t("booking.barber") });
      break;
    }
    if (segments[0] === "bookings" && i === 1) {
      crumbs.push({ label: t("visits.details") });
      break;
    }
    if (segments[0] === "b" && i === 1) {
      // /b/<slug> is the public profile; the slug is an identifier, not a name.
      // The directory is the real parent, matching the profile's JSON-LD trail.
      crumbs.push({ label: t("nav.barbers"), href: "/barbers" });
      crumbs.push({ label: t("nav.profile"), href: isLast ? undefined : `/b/${seg}` });
      if (!isLast) {
        if (segments[2] === "portfolio") crumbs.push({ label: t("work.portfolio.title") });
        else if (segments[2] === "services") crumbs.push({ label: t("nav.services") });
      }
      break;
    }
    // Workspace/account structure
    if (segments[0] === "workspace") {
      crumbs.push({ label: t("nav.workspace"), href: isLast ? undefined : "/workspace" });
      continue;
    }
    if (segments[0] === "portfolio" && i === 0) {
      crumbs.push({ label: t("nav.workspace"), href: "/workspace" });
      crumbs.push({ label: t("work.portfolio.work"), href: isLast ? undefined : "/portfolio" });
      break;
    }
    if (segments[0] === "settings" && i === 0) {
      crumbs.push({ label: t("nav.workspace"), href: "/workspace" });
      crumbs.push({ label: t("nav.settings"), href: isLast ? undefined : "/settings" });
      break;
    }
    const key = map[seg];
    const label = key ? t(key) : seg.replace(/[-_]+/g, " ");
    crumbs.push({ label, href: isLast ? undefined : acc });
  }

  // Deduplicate adjacent same labels
  return crumbs.filter((c, i) => i === 0 || c.label !== crumbs[i - 1].label);
}

export function SiteBreadcrumbs({ bareOnly = false }: { bareOnly?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const t = useT();

  if (!pathname) return null;

  const crumbs = buildCrumbs(pathname, t);
  const clean = pathname.split("?")[0].replace(/\/+$/, "") || "/";
  // The home page is the root: no breadcrumb bar there.
  if (clean === "/" || clean === "/book") return null;
  const isBareRoute = clean === "/sign-in" || clean === "/start";
  if (bareOnly !== isBareRoute) return null;
  const backHref = [...crumbs.slice(0, -1)].reverse().find((crumb) => crumb.href)?.href ?? "/";
  const iconLinkClass = buttonVariants({
    variant: "outline",
    size: "icon-sm",
    className: "shrink-0 rounded-full border-border/70 bg-card/50 backdrop-blur-md",
  });
  const handleBack = (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    event.preventDefault();
    router.back();
  };

  const current = crumbs[crumbs.length - 1]?.label ?? "";
  // Top-level destinations already have their own h1 and a bottom tab; a second
  // title bar there only repeats the page and eats phone space.
  const topLevel = crumbs.length <= 2;

  return (
    <div
      className={cn(
        "border-b border-border/60 bg-background/90 backdrop-blur-md",
        topLevel && "hidden sm:block",
      )}
    >
      <div className="mx-auto flex min-h-10 w-full max-w-7xl items-center gap-2 px-4 py-1 sm:px-6 lg:px-8">
        {clean !== "/" ? (
          <Link
            href={backHref}
            aria-label={t("nav.back")}
            title={t("nav.back")}
            className={iconLinkClass}
            onClick={handleBack}
          >
            <ChevronLeft className="size-4" aria-hidden />
          </Link>
        ) : null}
        <Link
          href="/"
          aria-label={t("nav.home")}
          title={t("nav.home")}
          className={cn(iconLinkClass, "hidden sm:inline-flex")}
        >
          <House aria-hidden />
        </Link>

        <span className="min-w-0 flex-1 truncate text-sm font-medium sm:hidden">{current}</span>

        <nav aria-label={t("nav.breadcrumb")} className="hidden min-w-0 flex-1 sm:block">
          <ol className="flex items-center gap-1.5 overflow-hidden text-xs text-muted-foreground">
            {crumbs.map((crumb, i) => {
              if (i === 0) return null;
              const last = i === crumbs.length - 1;
              return (
                <li key={`${crumb.label}-${i}`} className="flex min-w-0 items-center gap-1.5">
                  {i > 0 ? (
                    <span aria-hidden className="text-muted-foreground/40">
                      /
                    </span>
                  ) : null}
                  {crumb.href && !last ? (
                    <Link href={crumb.href} className="truncate hover:text-foreground">
                      {crumb.label}
                    </Link>
                  ) : (
                    <span
                      className={cn("truncate", last && "text-foreground font-medium")}
                      aria-current={last ? "page" : undefined}
                    >
                      {crumb.label}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      </div>
    </div>
  );
}
