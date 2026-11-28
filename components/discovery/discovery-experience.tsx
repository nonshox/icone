"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { T } from "@/components/i18n/t";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { api } from "@/lib/api/client";
import { useShopDate } from "@/lib/client/date";
import type { Place } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/use-t";

import { INITIAL_FILTERS, type DiscoveryFilters } from "./config";
import { LocationControl } from "./location-control";
import { bookPath } from "./query";
import { TimeControl } from "./time-control";

/**
 * The whole home screen: one headline, one subtitle and one compact card with
 * location, time and a single CTA. Results and booking live only on `/book`.
 */
export function DiscoveryExperience() {
  const t = useT();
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
    <section className="mx-auto flex w-full max-w-5xl flex-col justify-center px-4 py-12 sm:px-6 sm:py-20 lg:py-24">
      <div className="mx-auto w-full max-w-3xl">
        <p className="text-xs font-medium tracking-[0.16em] text-muted-foreground uppercase">
          <T k="discovery.eyebrow" />
        </p>
        <h1 className="mt-3 text-balance text-[2.25rem] leading-[1.1] font-semibold tracking-[-0.05em] sm:text-5xl">
          <T k="discovery.heroTitle" />
        </h1>
        <p className="mt-4 max-w-xl text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">
          <T k="discovery.heroBody" />
        </p>

        <Card className="mt-8 rounded-2xl shadow-none sm:mt-10">
          <CardContent className="p-5 sm:p-7">
            <label htmlFor="discovery-search" className="sr-only">
              <T k="discovery.searchLabel" />
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                id="discovery-search"
                type="search"
                value={filters.q}
                onChange={(event) => patch({ q: event.target.value })}
                placeholder={t("discovery.searchPlaceholder")}
                autoComplete="off"
                className="h-12 rounded-xl bg-background pr-4 pl-11 text-base shadow-none"
              />
            </div>

            <Separator className="my-6" />

            <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
              <LocationControl
                city={filters.city}
                district={filters.district}
                lat={filters.lat}
                lng={filters.lng}
                radius={filters.radius}
                places={places.data ?? []}
                placesLoading={places.isPending}
                placesError={places.isError}
                onReloadPlaces={() => void places.refetch()}
                onChange={patch}
              />
              <div className="border-t border-border pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
                <TimeControl
                  day={filters.day}
                  windowId={filters.windowId}
                  onChange={patch}
                />
              </div>
            </div>

            <Button
              render={<Link href={href} />}
              size="lg"
              className="mt-7 h-12 w-full gap-2 rounded-xl text-sm sm:h-13"
            >
              <T k="discovery.findBarbers" />
              <ArrowRight className="size-4" aria-hidden />
            </Button>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
