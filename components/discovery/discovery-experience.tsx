"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState } from "react";

import { T } from "@/components/i18n/t";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api/client";
import { useShopDate } from "@/lib/client/date";
import type { Place } from "@/lib/domain/types";

import { INITIAL_FILTERS, type DiscoveryFilters } from "./config";
import { LocationControl } from "./location-control";
import { bookPath } from "./query";
import { ServiceControl } from "./service-control";
import { TimeControl } from "./time-control";

/**
 * One screen: a headline, a subtitle and one rounded bar with service,
 * location and time. Every choice is encoded in the single link to `/book`.
 */
export function DiscoveryExperience() {
  const today = useShopDate();
  const [filters, setFilters] = useState<DiscoveryFilters>(INITIAL_FILTERS);

  const patch = (next: Partial<DiscoveryFilters>) => {
    setFilters((current) => ({ ...current, ...next }));
  };

  const places = useQuery({
    queryKey: ["discovery", "places"],
    queryFn: () =>
      api<{ cities: Place[]; districts: Place[] }>("/api/places").then((body) => [
        ...body.cities,
        ...body.districts,
      ]),
    staleTime: 10 * 60_000,
  });

  const href = useMemo(() => bookPath(filters, today), [filters, today]);

  return (
    <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
      <div className="mx-auto w-full max-w-3xl">
        <p className="text-xs font-medium tracking-[0.16em] text-muted-foreground uppercase">
          <T k="discovery.eyebrow" />
        </p>
        <h1 className="mt-3 text-balance text-[2.25rem] leading-[1.1] font-semibold tracking-[-0.05em] sm:text-5xl">
          <T k="discovery.heroTitle" />
        </h1>
        <p className="mt-4 max-w-xl text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">
          <T k="discovery.heroSubtitle" />
        </p>

        <div className="mt-8 rounded-3xl border border-border bg-card p-1.5 shadow-sm sm:mt-10">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center">
            <ServiceControl value={filters.q} onChange={(q) => patch({ q })} />

            <span className="mx-1 hidden h-7 w-px shrink-0 bg-border sm:block" aria-hidden />

            <div className="min-w-0 flex-1">
              <LocationControl
                city={filters.city}
                district={filters.district}
                label={filters.label}
                radius={filters.radius}
                places={places.data ?? []}
                placesLoading={places.isPending}
                placesError={places.isError}
                onReloadPlaces={() => void places.refetch()}
                onChange={patch}
              />
            </div>

            <span className="mx-1 hidden h-7 w-px shrink-0 bg-border sm:block" aria-hidden />

            <div className="min-w-0 flex-1">
              <TimeControl day={filters.day} windowId={filters.windowId} onChange={patch} />
            </div>

            <Button
              render={<Link href={href} />}
              className="h-12 w-full shrink-0 rounded-2xl bg-foreground px-6 text-sm font-medium text-background hover:bg-foreground/90 sm:w-auto sm:text-base"
            >
              <T k="common.search" />
            </Button>
          </div>
        </div>

        <p className="mt-4 text-center text-xs leading-relaxed text-muted-foreground sm:text-left">
          <T k="discovery.trustLine" />
        </p>
      </div>
    </section>
  );
}
