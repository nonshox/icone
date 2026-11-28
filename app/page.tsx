import { MapPin, Scissors } from "lucide-react";
import Link from "next/link";

import { T } from "@/components/i18n/t";
import { LandingSearch } from "@/components/landing/landing-search";
import { ProfessionalRail } from "@/components/landing/professional-rail";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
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

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader />

      <main id="main" className="flex-1">
        {/* One headline, one subline, one query, one quiet map CTA. */}
        <section className="mx-auto w-full max-w-3xl px-4 pt-16 pb-14 text-center sm:px-6 sm:pt-24 sm:pb-16">
          <h1 className="text-balance text-[2.5rem] leading-[1.05] font-semibold tracking-[-0.05em] sm:text-6xl">
            <T k="landing.headline" />
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
            <T k="landing.heroBody" />
          </p>

          <div className="mt-9 text-left">
            <LandingSearch />
          </div>

          <div className="mt-5 flex flex-col items-center gap-2">
            <Link
              href="/map"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-11 gap-2 rounded-xl px-6 text-sm",
              )}
            >
              <MapPin className="size-4" aria-hidden />
              <T k="landing.openMap" />
            </Link>
            <p className="text-xs text-muted-foreground">
              <T k="landing.telegramOnly" />
            </p>
          </div>
        </section>

        {/* The one live rail: barbers with a free slot today. */}
        <section className="mx-auto w-full max-w-5xl px-4 pb-14 sm:px-6 sm:pb-16">
          <ProfessionalRail />
        </section>

        <section className="border-y border-border bg-card">
          <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 sm:py-14">
            <p className="text-xs font-medium tracking-[0.16em] text-muted-foreground uppercase">
              <T k="landing.how" />
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.035em] sm:text-3xl">
              <T k="landing.howTitle" />
            </h2>
            <Separator className="mt-6" />
            <ol className="mt-8 grid gap-8 sm:grid-cols-3">
              {steps.map((step) => (
                <li key={step.number} className="flex gap-4">
                  <span className="pt-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                    {step.number}
                  </span>
                  <div>
                    <h3 className="text-sm font-medium">
                      <T k={step.titleKey} />
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      <T k={step.bodyKey} />
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* One quiet, functional CTA for barbers. */}
        <section className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 sm:py-14">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-lg">
              <p className="text-xs font-medium tracking-[0.16em] text-muted-foreground uppercase">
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
      </main>

      <SiteFooter />
    </div>
  );
}
