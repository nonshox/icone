"use client";

import { ArrowRight, Scissors } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { T } from "@/components/i18n/t";
import { ErrorState, LoadingRows } from "@/components/ui/app-state";
import { buttonVariants } from "@/components/ui/button";
import { useT } from "@/lib/i18n/use-t";
import { useBookingSearch } from "@/lib/api/queries";
import { cn } from "@/lib/utils";
import { ResultTile } from "@/components/book/result-card";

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
    <div className="mx-auto w-full max-w-7xl px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8">
      <section className="relative isolate py-10 sm:py-16 lg:py-24">
        <div className="mx-auto max-w-3xl text-center">
          <p className="inline-flex max-w-full items-center justify-center gap-2 rounded-full border border-border/70 bg-card px-3 py-1.5 text-[10px] font-semibold tracking-[0.08em] whitespace-nowrap text-muted-foreground uppercase sm:text-[11px]">
            <T k="discovery.eyebrow" />
          </p>
          <h1 className="editorial-title mt-4 sm:mt-6">
            <T k="discovery.heroTitle" />
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-pretty text-[15px] leading-relaxed text-muted-foreground sm:mt-6 sm:text-base">
            <T k="discovery.heroSubtitle" />
          </p>

          <DiscoverySearch
            value={value}
            onChange={(patch) => setValue((current) => ({ ...current, ...patch }))}
            onSubmit={(next) => router.push(bookPath(next))}
            className="mx-auto mt-6 max-w-3xl text-left sm:mt-8"
          />

          <nav
            aria-label={t("discovery.browseServices")}
            className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:mt-6 sm:flex-wrap sm:justify-center sm:px-0"
          >
            {SERVICES.map(({ value, key }) => (
              <Link
                key={value}
                href={`/book?service=${encodeURIComponent(value)}`}
                className="h-9 shrink-0 rounded-full border border-border px-3.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground sm:h-8 sm:px-3"
              >
                <T k={key} />
              </Link>
            ))}
          </nav>
        </div>
      </section>

      <section
        aria-labelledby="discovery-featured"
        className="border-t border-border/70 pt-10 sm:pt-14"
      >
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="discovery-featured"
              className="text-xl font-semibold tracking-[-0.03em] text-balance sm:text-2xl"
            >
              <T k="discovery.featuredTitle" />
            </h2>
          </div>
          <Link
            href="/book"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border px-3.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <T k="discovery.viewAll" />
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </div>

        <div className="mt-4 sm:mt-6">
          {featured.isPending ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <LoadingRows count={3} rowClassName="min-h-[280px] rounded-xl" />
            </div>
          ) : featured.isError ? (
            <ErrorState
              error={featured.error}
              fallback={t("map.loadError")}
              onRetry={() => void featured.refetch()}
            />
          ) : featured.data?.length ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {featured.data.slice(0, 3).map((result) => (
                <ResultTile key={result.id} result={result} />
              ))}
            </div>
          ) : (
            <p className="py-6 text-sm text-muted-foreground">
              <T k="search.empty" />
            </p>
          )}
        </div>
      </section>

      <section className="pt-10 sm:pt-14">
        <div className="relative isolate overflow-hidden rounded-2xl border border-border/70 bg-card p-6 sm:p-8 soft-shadow">
          <span className="inline-flex size-12 shrink-0 place-items-center rounded-xl border border-border/70 bg-secondary text-primary mb-4 sm:mb-6">
            <Scissors className="size-5" aria-hidden />
          </span>
          <div className="max-w-xl flex-1">
            <h2 className="section-title">
              <T k="discovery.forBarbersTitle" />
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              <T k="discovery.forBarbersBody" />
            </p>
          </div>
          <Link
            href="/become-barber"
            className={cn(
              buttonVariants({ size: "lg" }),
              "mt-6 h-10 w-full shrink-0 rounded-lg px-4 sm:mt-0 sm:h-9 sm:w-auto sm:px-4",
            )}
          >
            <T k="discovery.forBarbersCta" />
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </section>
    </div>
  );
}
