import { ArrowRight, BadgeCheck, Clock3, MapPin, Scissors, ShieldCheck } from "lucide-react";
import Link from "next/link";

import { T } from "@/components/i18n/t";
import { LandingSearch } from "@/components/landing/landing-search";
import { ProfessionalRail } from "@/components/landing/professional-rail";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { buttonVariants } from "@/components/ui/button";
import { routeMetadata } from "@/lib/metadata";
import { cn } from "@/lib/utils";

export const metadata = routeMetadata({
  path: "/",
  titleKey: "meta.home.title",
  descriptionKey: "meta.home.description",
  absolute: true,
});

const steps = [
  { number: "01", titleKey: "landing.step1", bodyKey: "landing.step1Body" },
  { number: "02", titleKey: "landing.step2", bodyKey: "landing.step2Body" },
  { number: "03", titleKey: "landing.step3", bodyKey: "landing.step3Body" },
] as const;

const trust = [
  { key: "landing.trust1", Icon: BadgeCheck },
  { key: "landing.trust2", Icon: Clock3 },
  { key: "landing.trust3", Icon: ShieldCheck },
] as const;

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader />

      <main id="main" className="flex-1">
        {/* One clear headline, one primary action, one map CTA. */}
        <section className="mx-auto w-full max-w-5xl px-4 pt-14 pb-10 sm:px-6 sm:pt-20 sm:pb-12">
          <p className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground">
            <span aria-hidden className="size-1.5 rounded-full bg-brand" />
            <T k="landing.badge" />
          </p>

          <h1 className="mt-6 max-w-3xl text-[2.5rem] leading-[1.04] font-semibold tracking-[-0.045em] text-balance sm:text-6xl">
            <T k="landing.headline" />
          </h1>

          <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
            <T k="landing.heroBody" />
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/map"
              className={cn(
                buttonVariants({ size: "lg" }),
                "h-12 gap-2 rounded-xl px-6 text-sm",
              )}
            >
              <MapPin className="size-4" aria-hidden />
              <T k="landing.openMap" />
            </Link>
            <Link
              href="/barbers"
              className="inline-flex h-12 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <T k="landing.explore" />
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>

          <p className="mt-5 text-xs text-muted-foreground">
            <T k="landing.telegramOnly" />
          </p>
        </section>

        {/* The single discovery query, backed by the shared SearchResults. */}
        <section className="mx-auto w-full max-w-5xl px-4 pb-12 sm:px-6 sm:pb-14">
          <LandingSearch />
        </section>

        {/* One compact rail: who is available now, nothing else. */}
        <section className="mx-auto w-full max-w-5xl px-4 pb-14 sm:px-6 sm:pb-16">
          <ProfessionalRail
            eyebrowKey="landing.availableEyebrow"
            titleKey="landing.availableTitle"
            bodyKey="landing.availableBody"
            endpoint="/api/search?sort=soonest&limit=12"
            moreHref="/map"
            todayOnly
          />
        </section>

        <section className="border-y border-border bg-card">
          <div className="mx-auto w-full max-w-5xl px-4 py-14 sm:px-6">
            <p className="text-xs font-medium tracking-[0.16em] text-brand-strong uppercase">
              <T k="landing.how" />
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.035em] sm:text-3xl">
              <T k="landing.howTitle" />
            </h2>
            <ol className="mt-8 grid gap-8 sm:grid-cols-3">
              {steps.map((step) => (
                <li key={step.number} className="flex items-start gap-4">
                  <span className="font-display text-3xl leading-none text-brand-strong/80 italic">
                    {step.number}
                  </span>
                  <div>
                    <h3 className="font-medium">
                      <T k={step.titleKey} />
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      <T k={step.bodyKey} />
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* One barber CTA, quiet and functional. */}
        <section className="mx-auto w-full max-w-5xl px-4 py-14 sm:px-6">
          <div className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div className="max-w-lg">
              <p className="text-xs font-medium tracking-[0.16em] text-brand-strong uppercase">
                <T k="nav.forBarbers" />
              </p>
              <h2 className="mt-2 text-xl font-semibold tracking-[-0.035em] sm:text-2xl">
                <T k="landing.barberCtaTitle" />
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                <T k="landing.barberCtaBody" />
              </p>
            </div>
            <Link
              href="/become-barber"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-11 shrink-0 gap-2 rounded-xl px-6 text-sm",
              )}
            >
              <Scissors className="size-4" aria-hidden />
              <T k="nav.becomeBarber" />
            </Link>
          </div>
        </section>

        <section className="mx-auto w-full max-w-5xl px-4 pb-14 sm:px-6">
          <h2 className="text-sm font-medium">
            <T k="landing.trustTitle" />
          </h2>
          <ul className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
            {trust.map(({ key, Icon }) => (
              <li key={key} className="flex items-center gap-2 text-sm text-muted-foreground">
                <Icon className="size-4 shrink-0 text-brand-strong" aria-hidden />
                <T k={key} />
              </li>
            ))}
          </ul>
          <Link
            href="/help"
            className="mt-5 inline-flex items-center gap-1 text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
          >
            <T k="landing.faqMore" />
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
