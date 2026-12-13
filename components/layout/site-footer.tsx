"use client";

import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { T } from "@/components/i18n/t";
import { footerSections, type NavLink } from "@/lib/navigation";

function FooterLink({ link }: { link: NavLink }) {
  const className =
    "inline-flex min-h-6 items-center rounded-sm text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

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

export function SiteFooter() {
  return (
    <footer className="border-t border-border/70 bg-background">
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_2fr] lg:gap-10">
          <div className="max-w-sm space-y-2.5">
            <Logo showName />
            <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
              <T k="footer.tag" />
            </p>
          </div>

          <div className="grid grid-cols-3 gap-x-4 gap-y-6 sm:gap-x-8">
            {footerSections.map((section) => {
              const headingId = `footer-${section.title.replace(/\./g, "-")}`;
              return (
                <section key={section.title} aria-labelledby={headingId}>
                  <h2
                    id={headingId}
                    className="mb-2.5 text-xs font-semibold tracking-[0.02em] text-foreground"
                  >
                    <T k={section.title} />
                  </h2>
                  <ul className="space-y-2">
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
        </div>
      </div>
    </footer>
  );
}
