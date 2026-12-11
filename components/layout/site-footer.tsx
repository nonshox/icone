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
    <footer className="border-t border-border/80 bg-background">
      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[1.1fr_2fr] lg:gap-8">
          <div className="max-w-sm space-y-2">
            <Logo showName />
            <p className="text-sm text-muted-foreground">
              <T k="footer.tag" />
            </p>
          </div>

          <div className="grid grid-cols-3 items-stretch gap-x-2 gap-y-4 sm:gap-x-4 sm:gap-y-5">
            {footerSections.map((section) => {
              const headingId = `footer-${section.title.replace(/\./g, "-")}`;
              return (
                <section
                  key={section.title}
                  aria-labelledby={headingId}
                  className="flex h-full flex-col"
                >
                  <h2
                    id={headingId}
                    className="mb-2 text-xs font-semibold tracking-[0.04em] text-foreground"
                  >
                    <T k={section.title} />
                  </h2>
                  <ul className="flex-1 space-y-1.5">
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
