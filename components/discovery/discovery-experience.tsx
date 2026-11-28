"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Search } from "lucide-react";
import { useCallback, useMemo, useState, type FormEvent } from "react";

import { T } from "@/components/i18n/t";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api/client";
import { useShopDate } from "@/lib/client/date";
import type { Place } from "@/lib/domain/types";
import { label as timeLabel } from "@/lib/domain/time";
import { useT } from "@/lib/i18n/use-t";
import { useLocaleStore } from "@/lib/store/locale";

import { currentWindow, INITIAL_FILTERS, type DiscoveryFilters } from "./config";
import { DiscoveryResults } from "./discovery-results";
import { LocationControl } from "./location-control";
import { placeLabel } from "./geo";
import { searchPath } from "./query";
import { TimeControl } from "./time-control";

/** The whole home discovery story: one query, one set of controls, one feed. */
export function DiscoveryExperience() {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const today = useShopDate();
  const [filters, setFilters] = useState<DiscoveryFilters>(INITIAL_FILTERS);
  const [draft, setDraft] = useState("");

  const patch = useCallback((next: Partial<DiscoveryFilters>) => {
    setFilters((current) => ({ ...current, ...next }));
  }, []);

  const reset = useCallback(() => {
    setFilters(INITIAL_FILTERS);
    setDraft("");
  }, []);

  const places = useQuery({
    queryKey: ["discovery", "places"],
    queryFn: () =>
      api<{ cities: Place[]; districts: Place[] }>("/api/places").then((body) => [
        ...body.cities,
        ...body.districts,
      ]),
    staleTime: 10 * 60_000,
  });

  const path = useMemo(() => searchPath(filters), [filters]);

  const cityPlace = places.data?.find((place) => place.name === filters.city);
  const placeText = cityPlace ? placeLabel(cityPlace, locale) : filters.city;
  const radiusText = `${t("discovery.within")} ${filters.radius} ${t("discovery.km")}`;
  const window = currentWindow(filters);
  const summary = t("discovery.summary")
    .replace("{day}", t(filters.day === "today" ? "common.today" : "discovery.tomorrow"))
    .replace("{window}", `${timeLabel(window.from)}–${timeLabel(window.to)}`)
    .replace("{place}", filters.lat !== null ? radiusText : placeText || t("discovery.anywhere"));

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    patch({ q: draft.trim() });
  }

  return (
    <>
      <section className="mx-auto w-full max-w-6xl px-4 pt-14 pb-9 sm:px-6 sm:pt-20 sm:pb-11">
        <p className="text-xs font-medium tracking-[0.16em] text-muted-foreground uppercase">
          <T k="discovery.eyebrow" />
        </p>
        <h1 className="mt-3 max-w-2xl text-balance text-[2.25rem] leading-[1.08] font-semibold tracking-[-0.05em] sm:text-5xl">
          <T k="discovery.heroTitle" />
        </h1>
        <p className="mt-4 max-w-xl text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">
          <T k="discovery.heroBody" />
        </p>

        <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-2 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <label htmlFor="discovery-search" className="sr-only">
              <T k="discovery.searchLabel" />
            </label>
            <Input
              id="discovery-search"
              type="search"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={t("discovery.searchPlaceholder")}
              autoComplete="off"
              className="h-14 rounded-xl bg-card pr-4 pl-12 text-base shadow-none"
            />
          </div>
          <Button type="submit" size="lg" className="h-14 gap-2 rounded-xl px-7 text-sm">
            <T k="discovery.find" />
            <ArrowRight className="size-4" aria-hidden />
          </Button>
        </form>
        <p className="mt-2 text-xs text-muted-foreground">
          <T k="landing.searchHint" />
        </p>
      </section>

      <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 pb-14 sm:px-6 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
        <aside className="space-y-4">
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
          <TimeControl
            day={filters.day}
            windowId={filters.windowId}
            verified={filters.verified}
            openNow={filters.openNow}
            summary={summary}
            onChange={patch}
          />
        </aside>

        <DiscoveryResults
          path={path}
          filters={filters}
          today={today}
          onReset={reset}
        />
      </div>
    </>
  );
}
