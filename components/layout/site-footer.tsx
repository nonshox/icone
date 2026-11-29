"use client";

import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { T } from "@/components/i18n/t";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useMe } from "@/lib/api/queries";
import { useT } from "@/lib/i18n/use-t";
import {
  becomeBarberCta,
  footerSections,
  type NavLink,
} from "@/lib/navigation";
import { cn } from "@/lib/utils";

// Kept as a constant so prerendered pages never read the clock. Bump yearly.
const CURRENT_YEAR = 2026;

function FooterLink({ link }: { link: NavLink }) {
  const className =
    "rounded-sm text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

  if (link.external) {
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer" className={className}>
        <T k={link.label} />
      </a>
    );
  }

  return (
    <Link href={link.href} className={className}>
      <T k={link.label} />
    </Link>
  );
}

/** Solid, quiet footer: Help, legal and Telegram plus exactly one role-aware
 *  CTA. Customers get blue "become a barber"; the workspace side gets a
 *  charcoal button so the primary blue keeps its meaning. */
export function SiteFooter() {
  const t = useT();
  const me = useMe();
  const professional = Boolean(me.data?.professional);
  const admin = me.data?.profile?.role === "admin";
  const ctaHref = admin ? "/admin" : professional ? "/barber" : becomeBarberCta.href;
  const ctaLabel = admin
    ? "nav.admin"
    : professional
      ? "nav.workspace"
      : becomeBarberCta.label;

  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="max-w-xs space-y-3">
            <Logo showName />
            <p className="text-sm leading-relaxed text-muted-foreground">
              <T k="footer.tag" />
            </p>
          </div>

          {footerSections.map((section) => {
            const headingId = `footer-${section.title.replace(/\./g, "-")}`;
            return (
              <section key={section.title} aria-labelledby={headingId}>
                <h2
                  id={headingId}
                  className="mb-3 text-[0.65rem] font-medium tracking-[0.14em] text-muted-foreground uppercase"
                >
                  <T k={section.title} />
                </h2>
                <ul className="space-y-2.5">
                  {section.links.map((link) => (
                    <li key={link.href}>
                      <FooterLink link={link} />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>

        <Separator className="my-8" />

        <div className="flex flex-col gap-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {CURRENT_YEAR} icone</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <p>
              <T k="landing.telegramOnly" />
            </p>
            {!me.isPending ? (
              <Button
                render={<Link href={ctaHref} />}
                size="sm"
                className={cn(
                  "h-8",
                  professional || admin
                    ? "bg-foreground text-background hover:bg-foreground/90"
                    : "bg-primary text-primary-foreground hover:bg-primary/90",
                )}
              >
                {t(ctaLabel)}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </footer>
  );
}
