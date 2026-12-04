"use client";

import { ArrowRight, Bell, CalendarCheck, Clock3, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { T } from "@/components/i18n/t";
import { ErrorState, LoadingRows } from "@/components/ui/app-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { useT } from "@/lib/i18n/use-t";
import { useBookingSearch } from "@/lib/api/queries";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { ResultCard } from "@/components/booking/result-card";

import { bookPath } from "./query";

const SERVICES = [
  { value: "Hair", key: "category.Hair" },
  { value: "Beard", key: "category.Beard" },
  { value: "Combo", key: "category.Combo" },
  { value: "Kids", key: "category.Kids" },
  { value: "Styling", key: "category.Styling" },
] as const;

const VALUES = [
  { icon: CalendarCheck, title: "discovery.value1Title", body: "discovery.value1Body" },
  { icon: Clock3, title: "discovery.value2Title", body: "discovery.value2Body" },
  { icon: Bell, title: "discovery.value3Title", body: "discovery.value3Body" },
] as const;

const STEPS = [
  { n: "1", title: "discovery.how1Title", body: "discovery.how1Body" },
  { n: "2", title: "discovery.how2Title", body: "discovery.how2Body" },
  { n: "3", title: "discovery.how3Title", body: "discovery.how3Body" },
] as const;

export function DiscoveryExperience() {
  const router = useRouter();
  const t = useT();
  const [query, setQuery] = useState("");
  const featured = useBookingSearch("/api/search?limit=4");

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(bookPath(query));
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-12 sm:px-6 sm:pb-16 lg:px-8">
      <section className="py-12 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-3xl text-center">
          <p className="eyebrow">
            <T k="discovery.eyebrow" />
          </p>
          <h1 className="editorial-title mt-5 text-balance">
            <T k="discovery.heroTitle" />
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-pretty text-[15px] leading-relaxed text-muted-foreground sm:text-lg">
            <T k="discovery.heroSubtitle" />
          </p>

          <form
            onSubmit={search}
            className="mx-auto mt-9 flex max-w-2xl flex-col gap-2 rounded-2xl border border-border bg-card p-2 shadow-[var(--glass-shadow)] sm:flex-row sm:items-center"
          >
            <div className="relative min-w-0 flex-1">
              <Label htmlFor="discovery-query" className="sr-only">
                <T k="discovery.searchLabel" />
              </Label>
              <Search
                className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                id="discovery-query"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("discovery.servicePlaceholder")}
                className="h-12 rounded-xl border-0 bg-transparent pr-4 pl-11 text-[15px] shadow-none focus-visible:ring-2 sm:h-13"
              />
            </div>
            <Button
              type="submit"
              className="h-12 w-full shrink-0 rounded-xl px-7 text-[15px] font-medium sm:h-13 sm:w-auto"
            >
              <T k="common.search" />
            </Button>
          </form>

          <nav
            aria-label={t("discovery.browseServices")}
            className="mt-5 flex flex-wrap justify-center gap-2"
          >
            {SERVICES.map(({ value, key }) => (
              <Link
                key={value}
                href={`/book?service=${encodeURIComponent(value)}`}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "h-9 rounded-full px-4 font-normal text-muted-foreground hover:text-foreground",
                )}
              >
                <T k={key} />
              </Link>
            ))}
          </nav>
        </div>

        <div className="mx-auto mt-12 grid max-w-4xl gap-6 sm:mt-16 sm:grid-cols-3 sm:gap-8">
          {VALUES.map(({ icon: Icon, title, body }) => (
            <div key={title} className="text-center">
              <div className="mx-auto mb-3 grid size-10 place-items-center rounded-full bg-muted text-foreground">
                <Icon className="size-4" aria-hidden />
              </div>
              <p className="text-sm font-medium"><T k={title} /></p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground"><T k={body} /></p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="discovery-featured" className="border-t border-border/80 pt-10 sm:pt-14">
        <div className="mb-6 flex items-end justify-between gap-4 sm:mb-8">
          <div>
            <p className="eyebrow"><T k="discovery.localDirectory" /></p>
            <h2 id="discovery-featured" className="mt-2 text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
              <T k="discovery.featuredTitle" />
            </h2>
          </div>
          <Link
            href="/book"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-foreground transition-colors hover:text-muted-foreground"
          >
            <T k="discovery.viewAll" />
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>

        {featured.isPending ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <LoadingRows count={4} rowClassName="h-64 rounded-xl" />
          </div>
        ) : featured.isError ? (
          <ErrorState error={featured.error} fallback={t("map.loadError")} onRetry={() => void featured.refetch()} />
        ) : featured.data?.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {featured.data.map((result) => (
              <ResultCard key={result.id} result={result} />
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
            <T k="search.empty" />
          </p>
        )}
      </section>

      <section className="border-t border-border/80 py-10 sm:py-14">
        <div className="mx-auto max-w-4xl">
          <p className="eyebrow text-center"><T k="discovery.howTitle" /></p>
          <div className="mt-8 grid gap-8 sm:grid-cols-3">
            {STEPS.map((step) => (
              <div key={step.n} className="text-center sm:text-left">
                <span className="inline-grid size-8 place-items-center rounded-full border border-border text-sm font-medium text-muted-foreground">
                  {step.n}
                </span>
                <h3 className="mt-3 text-sm font-medium"><T k={step.title} /></h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground"><T k={step.body} /></p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-border/80 pt-10 sm:pt-14">
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-border bg-card p-6 sm:flex-row sm:items-center sm:p-8">
          <div className="max-w-xl">
            <h2 className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl">
              <T k="discovery.forBarbersTitle" />
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              <T k="discovery.forBarbersBody" />
            </p>
          </div>
          <Link href="/become-barber" className={cn(buttonVariants({ size: "lg" }), "shrink-0 rounded-xl px-6")}>
            <T k="discovery.forBarbersCta" />
          </Link>
        </div>
      </section>
    </div>
  );
}