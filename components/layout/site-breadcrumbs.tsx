"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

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
    workspace: "nav.workspace",
    barber: "nav.workspace",
    "barber-account": "nav.account",
    bookings: "visits.title",
    clients: "work.customers.title",
    favorites: "favorites.title",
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
    applications: "admin.applications.title",
    appointments: "admin.appointments.title",
    barbers: "admin.barbers.title",
    moderation: "admin.moderation.title",
    reports: "admin.reports.title",
    users: "admin.users.title",
    b: "nav.book",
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
      crumbs.push({ label: t("nav.book") });
      break;
    }
    // Workspace/account structure
    if (segments[0] === "workspace") {
      crumbs.push({ label: t("nav.workspace"), href: isLast ? undefined : "/workspace" });
      continue;
    }
    if (segments[0] === "barber-account" && i === 0) {
      crumbs.push({ label: t("nav.workspace"), href: "/workspace" });
      crumbs.push({ label: t("nav.account"), href: isLast ? undefined : "/barber-account" });
      if (segments.length > 1 && !isLast) continue;
      break;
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
    if (
      segments[0] === "barber" &&
      i === 1 &&
      ["services", "portfolio", "clients", "bookings", "account"].includes(seg)
    ) {
      crumbs.push({ label: t("nav.account"), href: isLast ? undefined : "/barber-account" });
      break;
    }

    const key = map[seg];
    const label = key ? t(key) : seg;
    crumbs.push({ label, href: isLast ? undefined : acc });
  }

  // Deduplicate adjacent same labels
  return crumbs.filter((c, i) => i === 0 || c.label !== crumbs[i - 1].label);
}

export function SiteBreadcrumbs() {
  const pathname = usePathname();
  const t = useT();
  if (!pathname) return null;

  const crumbs = buildCrumbs(pathname, t);
  const clean = pathname.split("?")[0].replace(/\/+$/, "") || "/";
  const segments = clean.split("/").filter(Boolean);
  // Hide on home and top-level pages to reduce chrome; keep on detail/nested pages.
  if (segments.length <= 1) return null;
  const backHref = crumbs.length > 1 ? (crumbs[crumbs.length - 2].href ?? "/") : "/";

  return (
    <div className="border-b border-border/60 bg-background/95">
      <div className="mx-auto flex h-9 w-full max-w-7xl items-center gap-1.5 px-4 sm:px-6 lg:px-8">
        <Link
          href={backHref}
          aria-label={t("nav.back")}
          className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ChevronLeft className="size-4" aria-hidden />
        </Link>

        <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
          <ol className="flex items-center gap-1.5 overflow-hidden text-xs text-muted-foreground">
            {crumbs.map((crumb, i) => {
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
