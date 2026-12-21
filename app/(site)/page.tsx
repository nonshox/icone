import Link from "next/link";
import { ArrowRight, CalendarCheck, Clock3, Search } from "lucide-react";

import { DiscoveryExperience } from "@/components/discovery/discovery-experience";
import { T } from "@/components/i18n/t";
import { SiteFooter } from "@/components/layout/site-footer";
import { buttonVariants } from "@/components/ui/button";
import { routeMetadata } from "@/lib/metadata";
import { PUBLIC_SERVICES } from "@/lib/seo/services";
import { cn } from "@/lib/utils";

export const metadata = routeMetadata({
  path: "/",
  titleKey: "meta.home.title",
  descriptionKey: "meta.home.description",
  absolute: true,
});

const STEPS = [
  { icon: Search, title: "landing.how1Title", body: "landing.how1Body" },
  { icon: CalendarCheck, title: "landing.how2Title", body: "landing.how2Body" },
  { icon: Clock3, title: "landing.how3Title", body: "landing.how3Body" },
] as const;

/** Marketplace entry: search, service shortcuts and a small live profile sample. */
export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col bg-background">
      <main id="main" className="flex flex-1 flex-col">
        <DiscoveryExperience />
      </main>

      <section aria-labelledby="home-services" className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="eyebrow mb-1.5"><T k="nav.services" /></p>
            <h2 id="home-services" className="text-lg font-semibold tracking-[-0.02em] text-foreground sm:text-xl">
              <T k="landing.servicesTitle" />
            </h2>
          </div>
          <Link href="/services" className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
            <T k="discovery.viewAll" />
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PUBLIC_SERVICES.slice(0, 6).map((service) => (
            <Link
              key={service.slug}
              href={`/services/${service.slug}`}
              className="group rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/20 hover:bg-secondary/30"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-foreground">{service.name}</h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{service.description}</p>
                </div>
                <ArrowRight className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="how-it-works" className="border-y border-border/70 bg-secondary/20">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          <p className="eyebrow mb-1.5"><T k="landing.howTitle" /></p>
          <h2 id="how-it-works" className="text-lg font-semibold tracking-[-0.02em] text-foreground sm:text-xl">
            <T k="landing.howTitle" />
          </h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              return (
                <div key={step.title} className="rounded-2xl border border-border bg-card p-4">
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="text-xs font-medium tabular-nums text-muted-foreground">0{index + 1}</span>
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-foreground"><T k={step.title} /></h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground"><T k={step.body} /></p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="max-w-xl">
            <p className="eyebrow-brand mb-1.5"><T k="nav.forBarbers" /></p>
            <h2 className="text-lg font-semibold tracking-[-0.02em] text-foreground sm:text-xl">
              <T k="discovery.forBarbersTitle" />
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              <T k="discovery.forBarbersBody" />
            </p>
          </div>
          <Link href="/become-barber" className={cn(buttonVariants({ size: "default" }), "w-full shrink-0 sm:w-auto")}>
            <T k="discovery.forBarbersCta" />
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}

