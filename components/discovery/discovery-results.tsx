"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowUpRight, MapPin } from "lucide-react";
import Link from "next/link";

import { T } from "@/components/i18n/t";
import { EmptyState, ErrorState } from "@/components/ui/app-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api/client";
import type { SearchResult } from "@/lib/domain/discovery";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

import type { DiscoveryFilters } from "./config";
import { ResultCard } from "./result-card";
import { matchesDay } from "./query";

function ResultsSkeleton() {
  return (
    <div className="grid gap-3" aria-hidden>
      {Array.from({ length: 3 }, (_, index) => (
        <Card key={index} size="sm" className="gap-0">
          <CardContent className="flex gap-3 p-3 sm:gap-4 sm:p-4">
            <Skeleton className="size-16 shrink-0 rounded-xl sm:size-20" />
            <div className="min-w-0 flex-1 space-y-2 py-1">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-2/3" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </CardContent>
          <CardContent className="flex gap-2 p-3 sm:p-4">
            <Skeleton className="h-8 w-20 rounded-lg" />
            <Skeleton className="h-8 w-28 rounded-lg" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

type Props = {
  path: string;
  filters: DiscoveryFilters;
  today: string;
  onReset: () => void;
};

/** One explicit loading / error / empty / success view for the home feed. */
export function DiscoveryResults({ path, filters, today, onReset }: Props) {
  const t = useT();
  const query = useQuery({
    queryKey: ["discovery", path],
    queryFn: () => api<{ results: SearchResult[] }>(path).then((body) => body.results),
    enabled: Boolean(today),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });

  const rows = query.data ?? [];
  const visible = rows.filter((row) => matchesDay(row, filters, today));
  const mapHref = filters.q.trim()
    ? `/map?q=${encodeURIComponent(filters.q.trim())}`
    : "/map";

  return (
    <section aria-labelledby="discovery-results-title">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="discovery-results-title" className="text-lg font-semibold tracking-[-0.03em]">
            <T k="discovery.resultsTitle" />
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground" aria-live="polite">
            {t("discovery.results").replace("{n}", String(visible.length))}
          </p>
        </div>
        <Link
          href={mapHref}
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "h-8 gap-1.5 text-muted-foreground hover:text-foreground",
          )}
        >
          <MapPin className="size-3.5" aria-hidden />
          <T k="search.map" />
          <ArrowUpRight className="size-3.5" aria-hidden />
        </Link>
      </div>

      <div aria-live="polite">
        {!today || query.isPending ? (
          <ResultsSkeleton />
        ) : query.isError ? (
          <ErrorState
            fallback={t("discovery.error")}
            onRetry={() => void query.refetch()}
          />
        ) : visible.length === 0 ? (
          <EmptyState
            title={t("discovery.emptyTitle")}
            description={t("discovery.emptyBody")}
            action={
              <Button type="button" variant="outline" size="sm" onClick={onReset}>
                <T k="discovery.reset" />
              </Button>
            }
          />
        ) : (
          <div className="grid gap-3">
            {visible.map((row) => (
              <ResultCard key={`${row.kind}-${row.id}`} row={row} today={today} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
