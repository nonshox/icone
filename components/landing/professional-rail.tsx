"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Star } from "lucide-react";
import Link from "next/link";

import { T } from "@/components/i18n/t";
import { profileHref } from "@/components/search/search-results";
import { EmptyState, ErrorState } from "@/components/ui/app-state";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api/client";
import { useShopDate } from "@/lib/client/date";
import { imageUrl } from "@/lib/client/files";
import type { SearchResult } from "@/lib/domain/discovery";
import { formatPrice, label } from "@/lib/domain/time";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

/** The live discovery feed; "today" is filtered against Tashkent's date. */
const ENDPOINT = "/api/search?sort=soonest&limit=12";
const GRID = "mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3";

function photoStyle(value: string) {
  const url = imageUrl(value);
  if (!/^https?:\/\//.test(url)) return undefined;
  return { backgroundImage: `url("${url.replace(/"/g, "%22")}")` };
}

function RailSkeleton() {
  return (
    <div className={GRID} aria-hidden>
      {Array.from({ length: 3 }, (_, index) => (
        <Card key={index} size="sm" className="gap-0">
          <CardContent className="flex items-center gap-3 p-4">
            <Skeleton className="size-11 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </CardContent>
          <CardContent className="flex gap-2 pb-4">
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-5 w-24 rounded-full" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/** One compact rail: professionals with a free slot in Tashkent today. */
export function ProfessionalRail() {
  const t = useT();
  const today = useShopDate();
  const query = useQuery({
    queryKey: ["landing-available-today", ENDPOINT],
    queryFn: () => api<{ results: SearchResult[] }>(ENDPOINT),
    staleTime: 60_000,
  });

  const rows = (query.data?.results ?? [])
    .filter((row) => row.next?.date === today)
    .slice(0, 3);

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-[0.16em] text-muted-foreground uppercase">
            <T k="landing.availableEyebrow" />
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-[-0.035em] sm:text-3xl">
            <T k="landing.availableTitle" />
          </h2>
        </div>
        <Link
          href="/map"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "h-9 gap-1.5 text-muted-foreground hover:text-foreground",
          )}
        >
          <T k="landing.explore" />
          <ArrowUpRight className="size-4" aria-hidden />
        </Link>
      </div>

      <div aria-live="polite">
        {query.isLoading ? (
          <RailSkeleton />
        ) : query.isError ? (
          <ErrorState
            error={query.error}
            fallback={t("landing.cardsError")}
            onRetry={() => void query.refetch()}
          />
        ) : rows.length === 0 ? (
          <EmptyState>
            <T k="landing.cardsEmpty" />
          </EmptyState>
        ) : (
          <div className={GRID}>
            {rows.map((row) => (
              <Link
                key={`${row.kind}-${row.id}`}
                href={profileHref(row.slug || row.id)}
                className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <Card
                  size="sm"
                  className="h-full gap-0 transition-colors group-hover:ring-brand-strong/40"
                >
                  <CardContent className="flex items-start gap-3 p-4">
                    <div
                      aria-hidden
                      style={photoStyle(row.photo)}
                      className="size-11 shrink-0 rounded-xl bg-muted bg-cover bg-center"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{row.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {row.subtitle}
                      </p>
                    </div>
                  </CardContent>
                  <CardContent className="flex flex-wrap items-center gap-2 px-4 pb-4">
                    {row.rating > 0 ? (
                      <Badge variant="outline" className="gap-1 tabular-nums">
                        <Star className="fill-brand text-brand-strong" aria-hidden />
                        {row.rating.toFixed(1)}
                      </Badge>
                    ) : null}
                    {row.next ? (
                      <Badge variant="secondary" className="font-medium text-brand-strong">
                        {t("landing.nextSlot").replace("{time}", label(row.next.start))}
                      </Badge>
                    ) : null}
                    {row.price > 0 ? (
                      <span className="ml-auto text-xs tabular-nums text-muted-foreground">
                        {t("landing.from")} {formatPrice(row.price)}
                      </span>
                    ) : null}
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
