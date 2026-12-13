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
    <div className="mx-auto w-full max-w-7xl px-4 pb-8 sm:px-6 sm:pb-14 lg:px-8">
      <section className="py-5 sm:py-10 lg:py-14">
        <div className="mx-auto max-w-3xl">
          <p className="eyebrow-brand mb-2 text-center sm:mb-3">
            <T k="nav.barbers" />
          </p>
          <h1 className="editorial-title text-center">
            <T k="discovery.heroTitle" />
          </h1>
          <p className="mx-auto mt-2.5 max-w-xl text-center text-sm leading-relaxed text-muted-foreground sm:mt-4 sm:text-[15px]">
            <T k="discovery.heroSubtitle" />
          </p>

          <DiscoverySearch
            value={value}
            onChange={(patch) => setValue((current) => ({ ...current, ...patch }))}
            onSubmit={(next) => router.push(bookPath(next))}
            className="mx-auto mt-4 max-w-3xl sm:mt-6"
          />

          <nav
            aria-label={t("discovery.browseServices")}
            className="no-scrollbar -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:mt-4 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0"
          >
            {SERVICES.map(({ value, key }) => (
              <Link
                key={value}
                href={`/book?service=${encodeURIComponent(value)}`}
                className="inline-flex h-8 shrink-0 items-center rounded-full border border-border bg-background px-3 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/15 hover:bg-secondary hover:text-foreground"
              >
                <T k={key} />
              </Link>
            ))}
          </nav>
        </div>
      </section>

      <section aria-labelledby="discovery-featured" className="border-t border-border/70 pt-5 sm:pt-8">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="eyebrow mb-1.5">
              <T k="discovery.viewAll" />
            </p>
            <h2
              id="discovery-featured"
              className="text-lg font-semibold tracking-[-0.025em] text-balance sm:text-2xl"
            >
              <T k="discovery.featuredTitle" />
            </h2>
          </div>
          <Link
            href="/book"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <T k="discovery.viewAll" />
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>

        <div className="mt-4">
          {featured.isPending ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <LoadingRows count={3} rowClassName="min-h-[220px] rounded-xl" />
            </div>
          ) : featured.isError ? (
            <ErrorState
              error={featured.error}
              fallback={t("map.loadError")}
              onRetry={() => void featured.refetch()}
            />
          ) : featured.data?.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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

      <section className="pt-6 sm:pt-10">
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <div className="flex min-w-0 items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <Scissors className="size-[18px]" aria-hidden />
              </span>
              <div className="min-w-0">
                <h2 className="section-title">
                  <T k="discovery.forBarbersTitle" />
                </h2>
                <p className="mt-1 max-w-lg text-sm leading-relaxed text-muted-foreground">
                  <T k="discovery.forBarbersBody" />
                </p>
              </div>
            </div>
            <Link
              href="/become-barber"
              className={cn(buttonVariants({ size: "default" }), "w-full shrink-0 sm:w-auto")}
            >
              <T k="discovery.forBarbersCta" />
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
