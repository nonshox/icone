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

/** Compact footer with one Telegram entry and one role-aware CTA. */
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
    <footer className="border-t border-border/80 bg-background">
      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.2fr_repeat(3,minmax(0,1fr))]">
          <div className="max-w-sm space-y-4">
            <Logo showName />
            <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
              <T k="footer.tag" />
            </p>
          </div>

          {footerSections.map((section) => {
            const headingId = `footer-${section.title.replace(/\./g, "-")}`;
            return (
              <section key={section.title} aria-labelledby={headingId}>
                <h2 id={headingId} className="mb-3 text-xs font-semibold tracking-[0.04em] text-foreground">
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

        <Separator className="my-8 sm:my-10" />

        <div className="flex flex-col gap-4 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {CURRENT_YEAR} icone</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {!me.isPending ? (
              <Button
                render={<Link href={ctaHref} />}
                size="sm"
                variant={professional || admin ? "outline" : "default"}
                className="h-9 rounded-full px-4"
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
