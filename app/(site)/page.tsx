import Link from "next/link";

import { DiscoveryExperience } from "@/components/discovery/discovery-experience";
import { T } from "@/components/i18n/t";
import { SiteFooter } from "@/components/layout/site-footer";
import { routeMetadata } from "@/lib/metadata";
import { PUBLIC_SERVICES } from "@/lib/seo/services";

export const metadata = routeMetadata({
  path: "/",
  titleKey: "meta.home.title",
  descriptionKey: "meta.home.description",
  absolute: true,
});

/** Marketplace entry: search, service shortcuts and a small live profile sample. */
export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col bg-background">
      <main id="main" className="flex flex-1">
        <DiscoveryExperience />
      </main>

      {/* Server-rendered crawl paths: the live profile cards above are fetched
          on the client, so the home page also links the static service pages
          and the full directory for search and AI crawlers. */}
      <section
        aria-labelledby="home-services"
        className="mx-auto w-full max-w-7xl px-4 pb-10 sm:px-6 lg:px-8"
      >
        <div className="border-t border-border/80 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="home-services" className="text-sm font-semibold">
              <T k="nav.services" />
            </h2>
            <Link href="/barbers" className="text-sm font-medium text-brand-strong hover:underline">
              <T k="nav.barbers" />
            </Link>
          </div>
          <ul className="mt-3 flex flex-wrap gap-2">
            {PUBLIC_SERVICES.map((service) => (
              <li key={service.slug}>
                <Link
                  href={`/services/${service.slug}`}
                  className="inline-flex rounded-full border border-border px-3 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {service.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
