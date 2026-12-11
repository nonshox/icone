"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { T } from "@/components/i18n/t";
import { ErrorState, LoadingRows } from "@/components/ui/app-state";
import { buttonVariants } from "@/components/ui/button";
import { useT } from "@/lib/i18n/use-t";
import { useBookingSearch } from "@/lib/api/queries";
import { cn } from "@/lib/utils";
import { ResultCard } from "@/components/book/result-card";

import { DiscoverySearch, EMPTY_DISCOVERY } from "./discovery-search";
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
  const [value, setValue] = useState(EMPTY_DISCOVERY);
  const featured = useBookingSearch("/api/search?limit=3");

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-10 sm:px-6 sm:pb-12 lg:px-8">
      <section className="py-7 sm:py-10 lg:py-12">
        <div className="mx-auto max-w-3xl text-center">
          <p className="eyebrow">
            <T k="discovery.eyebrow" />
          </p>
          <h1 className="editorial-title mt-3 text-balance">
            <T k="discovery.heroTitle" />
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-pretty text-[15px] leading-relaxed text-muted-foreground sm:text-base">
            <T k="discovery.heroSubtitle" />
          </p>

          <DiscoverySearch
            value={value}
            onChange={(patch) => setValue((current) => ({ ...current, ...patch }))}
            onSubmit={(next) => router.push(bookPath(next))}
            className="mx-auto mt-6 max-w-3xl text-left"
          />

          <nav
            aria-label={t("discovery.browseServices")}
            className="mt-4 flex flex-wrap justify-center gap-1.5"
          >
            {SERVICES.map(({ value, key }) => (
              <Link
                key={value}
                href={`/book?service=${encodeURIComponent(value)}`}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "h-8 rounded-full px-3 text-xs font-normal text-muted-foreground hover:text-foreground",
                )}
              >
                <T k={key} />
              </Link>
            ))}
          </nav>
        </div>
      </section>

      <section
        aria-labelledby="discovery-featured"
        className="border-t border-border/80 pt-6 pb-8 sm:pt-8 sm:pb-10"
      >
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="eyebrow">
              <T k="discovery.localDirectory" />
            </p>
            <h2
              id="discovery-featured"
              className="mt-1 text-xl font-semibold tracking-[-0.03em] text-balance sm:text-2xl"
            >
              <T k="discovery.featuredTitle" />
            </h2>
          </div>
          <Link
            href="/book"
            className="group inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <T k="discovery.viewAll" />
            <ArrowRight
              className="size-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden
            />
          </Link>
        </div>

        <div className="mt-4">
          {featured.isPending ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <LoadingRows count={3} rowClassName="min-h-[220px] rounded-2xl" />
            </div>
          ) : featured.isError ? (
            <ErrorState
              error={featured.error}
              fallback={t("map.loadError")}
              onRetry={() => void featured.refetch()}
            />
          ) : featured.data?.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {featured.data.slice(0, 3).map((result, index) => (
                <div key={result.id} className={cn(index === 0 && "sm:col-span-2 lg:col-span-1")}>
                  <ResultCard result={result} />
                </div>
              ))}
            </div>
          ) : (
            <p className="py-5 text-sm text-muted-foreground">
              <T k="search.empty" />
            </p>
          )}
        </div>
      </section>

      <section className="border-t border-border pt-6 sm:pt-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="max-w-xl">
            <h2 className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl">
              <T k="discovery.forBarbersTitle" />
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              <T k="discovery.forBarbersBody" />
            </p>
          </div>
          <Link
            href="/become-barber"
            className={cn(buttonVariants({ size: "lg" }), "shrink-0 rounded-xl px-6")}
          >
            <T k="discovery.forBarbersCta" />
          </Link>
        </div>
      </section>
    </div>
  );
}
