"use client";

import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";

import { T } from "@/components/i18n/t";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api/client";
import { useShopDate } from "@/lib/client/date";
import {
  readLocationPreference,
  saveLocationPreference,
  subscribeLocationPreference,
} from "@/lib/client/location-preference";
import type { Place } from "@/lib/domain/types";

import { INITIAL_FILTERS, type DiscoveryFilters } from "./config";
import { LocationControl } from "./location-control";
import { bookPath } from "./query";
import { TimeControl } from "./time-control";

/**
 * One screen: a headline, then one compact search bar for service, location
 * and time that sends the visitor to `/book`.
 */
export function DiscoveryExperience() {
  const t = useT();
  const today = useShopDate();
  const [filters, setFilters] = useState<DiscoveryFilters>(INITIAL_FILTERS);
  const savedLocation = useSyncExternalStore(
    subscribeLocationPreference,
    readLocationPreference,
    () => null,
  );
  const activeFilters = useMemo(
    () => ({ ...filters, ...(savedLocation ?? {}) }),
    [filters, savedLocation],
  );

  const patch = (next: Partial<DiscoveryFilters>) => {
    if ("city" in next || "district" in next) {
      saveLocationPreference(
        "city" in next ? next.city ?? "" : activeFilters.city,
        "district" in next ? next.district ?? "" : activeFilters.district,
      );
    }
    setFilters((current) => ({ ...current, ...next }));
  };

  const places = useQuery({
    queryKey: ["discovery", "places"],
    queryFn: () =>
      api<{ regions: Place[]; cities: Place[]; districts: Place[] }>("/api/places").then((body) => [
        ...body.regions,
        ...body.cities,
        ...body.districts,
      ]),
    staleTime: 10 * 60_000,
  });

  const href = useMemo(() => bookPath(activeFilters, today), [activeFilters, today]);

  return (
    <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
      <div className="mx-auto w-full max-w-3xl">
        <p className="eyebrow">
          <T k="discovery.eyebrow" />
        </p>
        <h1 className="font-display mt-3 text-balance text-[2.25rem] leading-[1.1] font-normal tracking-[-0.03em] sm:text-5xl">
          <T k="discovery.heroTitle" />
        </h1>
        <p className="mt-4 max-w-xl text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">
          <T k="discovery.heroSubtitle" />
        </p>

        <div className="mt-8 rounded-3xl border border-border bg-card p-1.5 shadow-sm sm:mt-10">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <Label htmlFor="discovery-query" className="sr-only">
                <T k="discovery.searchLabel" />
              </Label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  id="discovery-query"
                  type="search"
                  value={filters.q}
                  onChange={(event) => patch({ q: event.target.value })}
                  placeholder={t("discovery.servicePlaceholder")}
                  className="h-12 rounded-2xl border-0 bg-transparent pr-4 pl-11 text-sm shadow-none focus-visible:ring-2 sm:text-base"
                />
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <LocationControl
                city={activeFilters.city}
                district={activeFilters.district}
                label={activeFilters.label}
                lat={activeFilters.lat}
                lng={activeFilters.lng}
                radius={activeFilters.radius}
                places={places.data ?? []}
                placesLoading={places.isPending}
                placesError={places.isError}
                onReloadPlaces={() => void places.refetch()}
                onChange={patch}
              />
            </div>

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
