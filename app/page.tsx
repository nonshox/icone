import { Scissors } from "lucide-react";
import Link from "next/link";

import { DiscoveryExperience } from "@/components/discovery/discovery-experience";
import { T } from "@/components/i18n/t";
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
        <DiscoveryExperience />

        <section className="border-y border-border bg-card">
          <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-14">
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

        <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-14">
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
