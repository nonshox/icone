"use client";

import { ArrowRight, Star } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { T } from "@/components/i18n/t";
import { buttonVariants } from "@/components/ui/button";
import { api } from "@/lib/api/client";
import { useBookingSearch } from "@/lib/api/queries";
import { imageUrl } from "@/lib/client/files";
import { formatPrice } from "@/lib/domain/time";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";
import { bookingHref, publicProfileHref } from "@/lib/navigation";

import { DiscoverySearch, EMPTY_DISCOVERY } from "./discovery-search";
import { bookPath } from "./query";

const CATEGORY_KEY: Record<string, string> = {
  Hair: "category.Hair",
  Beard: "category.Beard",
  Combo: "category.Combo",
  Kids: "category.Kids",
  Styling: "category.Styling",
};

export function DiscoveryExperience() {
  const router = useRouter();
  const t = useT();
  const [value, setValue] = useState(EMPTY_DISCOVERY);
  const featured = useBookingSearch("/api/search?limit=4&sort=recommended");
  const places = useQuery({
    queryKey: ["places"],
    queryFn: () => api<{ categories: Array<{ id: string; name: string }> }>("/api/places"),
    staleTime: 30 * 60_000,
  });

  const categories = (places.data?.categories ?? []).map((c) => c.name).filter(Boolean);

  return (
    <div className="bg-background">
      {/* First screen on phones: the whole viewport between the header and the
          dock, with the type scaled to fill it instead of a 75% slab. */}
      <section className="mx-auto flex min-h-[calc(100svh-3.5rem-4.25rem-env(safe-area-inset-bottom))] w-full max-w-7xl flex-col justify-center px-4 py-6 sm:min-h-[75svh] sm:px-6 sm:py-10 lg:px-8">
        <div className="mx-auto w-full max-w-3xl">
          <p className="eyebrow-brand mb-2 text-center text-xs sm:mb-3">
            <T k="nav.barbers" />
          </p>
          <h1 className="editorial-title text-center">
            <T k="discovery.heroTitle" />
          </h1>
          <p className="mx-auto mt-3 max-w-md text-center text-[15px] leading-relaxed text-muted-foreground sm:mt-4 sm:max-w-2xl sm:text-lg">
            <T k="discovery.heroSubtitle" />
          </p>

          <DiscoverySearch
            value={value}
            onChange={(patch) => setValue((current) => ({ ...current, ...patch }))}
            onSubmit={(next) => router.push(bookPath(next))}
            className="mx-auto mt-5 max-w-3xl sm:mt-6"
          />

          {categories.length > 0 ? (
            <nav
              aria-label={t("discovery.browseServices")}
              className="no-scrollbar -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0"
            >
              {categories.map((name) => {
                const key = CATEGORY_KEY[name];
                return (
                  <Link
                    key={name}
                    href={`/book?category=${encodeURIComponent(name)}`}
                    className="inline-flex h-8 shrink-0 items-center rounded-full border border-border bg-background px-3 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/20 hover:bg-secondary hover:text-foreground"
                  >
                    {key ? t(key) : name}
                  </Link>
                );
              })}
            </nav>
          ) : null}
        </div>
      </section>

      <section aria-labelledby="home-recommended" className="mx-auto w-full max-w-7xl px-4 pb-8 sm:px-6 sm:pb-10 lg:px-8">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="eyebrow mb-1.5"><T k="landing.barbersTitle" /></p>
            <h2 id="home-recommended" className="text-lg font-semibold tracking-[-0.02em] text-foreground sm:text-xl">
              <T k="landing.barbersTitle" />
            </h2>
          </div>
          <Link
            href="/book?sort=recommended"
            className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <T k="discovery.viewAll" />
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>

        {featured.data?.length ? (
          <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
            {featured.data.slice(0, 4).map((result) => {
              const photo = imageUrl(result.photo || result.cover);
              return (
                <article
                  key={result.id}
                  className="min-w-[260px] flex-1 overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-primary/20 sm:min-w-0"
                >
                  <Link href={publicProfileHref(result)} className="block">
                    <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                      {photo ? (
                        <img src={photo} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
                      ) : (
                        <div className="grid size-full place-items-center text-sm font-medium text-muted-foreground">
                          {result.name.slice(0, 1)}
                        </div>
                      )}
                      {result.rating > 0 ? (
                        <span className="glass-chip absolute right-2 top-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-foreground tabular-nums">
                          <Star className="size-3 text-muted-foreground/70" aria-hidden />
                          {result.rating.toFixed(1)}
                        </span>
                      ) : null}
                    </div>
                  </Link>
                  <div className="p-3">
                    <Link href={publicProfileHref(result)} className="block truncate text-sm font-semibold text-foreground hover:underline">
                      {result.name}
                    </Link>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {[result.subtitle, result.city].filter(Boolean).join(" · ") || t("search.empty")}
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-sm font-medium tabular-nums text-foreground">
                        {result.price > 0 ? formatPrice(result.price) : <span className="text-xs font-normal text-muted-foreground">{t("common.book")}</span>}
                      </span>
                      <Link
                        href={bookingHref(result)}
                        className={cn(buttonVariants({ size: "sm" }), "h-8 px-3 text-xs")}
                      >
                        {t("common.book")}
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : featured.isPending ? (
          <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="min-w-[260px] flex-1 overflow-hidden rounded-2xl border border-border bg-card sm:min-w-0">
                <div className="aspect-[4/3] animate-pulse bg-muted/50" />
                <div className="space-y-2 p-3">
                  <div className="h-4 w-2/3 animate-pulse rounded bg-muted/50" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-muted/40" />
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}



