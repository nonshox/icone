"use client";

import { ArrowRight, Search } from "lucide-react";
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

export function DiscoveryExperience() {
  const router = useRouter();
  const t = useT();
  const [query, setQuery] = useState("");
  const featured = useBookingSearch("/api/search?limit=3");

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

      </section>

      <section aria-labelledby="discovery-featured" className="border-t border-border/80 pt-10 sm:pt-14">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-end">
          <div>
            <p className="eyebrow"><T k="discovery.localDirectory" /></p>
            <h2
              id="discovery-featured"
              className="mt-3 max-w-md text-3xl font-semibold tracking-[-0.04em] text-balance sm:text-4xl"
            >
              <T k="discovery.featuredTitle" />
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
              <T k="discovery.featuredSubtitle" />
            </p>
          </div>
          <div className="flex lg:justify-end">
            <Link
              href="/book"
              className="group inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              <T k="discovery.viewAll" />
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </div>
        </div>

        <div className="mt-8 sm:mt-10">
          {featured.isPending ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <LoadingRows count={3} rowClassName="h-72 rounded-2xl" />
            </div>
          ) : featured.isError ? (
            <ErrorState error={featured.error} fallback={t("map.loadError")} onRetry={() => void featured.refetch()} />
          ) : featured.data?.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {featured.data.slice(0, 3).map((result, index) => (
                <div key={result.id} className={cn(index === 0 && "sm:col-span-2 lg:col-span-1")}>
                  <ResultCard result={result} />
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
              <T k="search.empty" />
            </p>
          )}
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