"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { T } from "@/components/i18n/t";
import {
  EmptyState,
  ErrorState,
  LoadingRows,
} from "@/components/ui/app-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { api } from "@/lib/api/client";
import { saveLocationPreference } from "@/lib/client/location-preference";
import { useBookingSearch } from "@/lib/api/queries";
import { useShopDate } from "@/lib/client/date";
import type { SearchResult } from "@/lib/domain/discovery";
import type { Place } from "@/lib/domain/types";
import { addDays, formatPrice, weekday } from "@/lib/domain/time";
import { useT } from "@/lib/i18n/use-t";
import { useBookingDraft } from "@/lib/store/booking-draft";
import { cn } from "@/lib/utils";

import { BookingForm } from "./booking-form";
import { DraftSync } from "./draft-sync";
import { ResultCard } from "./result-card";

/** Keep the public search URL focused on the choices exposed by /book. */
const SEARCH_PARAMS = [
  "q",
  "city",
  "district",
  "from",
  "to",
  "date",
  "type",
  "service",
  "maxPrice",
  "sort",
] as const;

const FILTER_PARAMS = [
  "city",
  "district",
  "from",
  "to",
  "service",
  "maxPrice",
  "lat",
  "lng",
  "radius",
  "verified",
  "open",
  "minPrice",
  "minRating",
  "limit",
] as const;

const SORTS = ["recommended", "soonest", "rating", "price"] as const;
/** Minute-of-day windows sent as /api/search `from` and `to`. */
const TIME_WINDOWS = [
  { value: "480-720", key: "discovery.morning" },
  { value: "720-1020", key: "discovery.dayWindow" },
  { value: "1020-1320", key: "discovery.evening" },
] as const;
const ALL = "__all__";
/** Seed category names are English; show them in the visitor's language. */
const CATEGORY_KEYS: Record<string, string> = {
  Hair: "category.Hair",
  Beard: "category.Beard",
  Combo: "category.Combo",
  Kids: "category.Kids",
  Styling: "category.Styling",
};

type ResultType = "all" | "barber" | "shop";

/**
 * /book is the one place to search, compare and book. It owns the URL as the
 * source of truth for discovery filters and the draft target: the home screen,
 * `/b/<slug>` deep links and the sign-in round trip all arrive here with the
 * same grammar, documented in docs/API.md.
 */
export function BookExperience() {
  const router = useRouter();
  const params = useSearchParams();
  const t = useT();

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [activeResult, setActiveResult] = useState<SearchResult | null>(null);
  // null means "follow the URL"; a string is the in-flight edit before the
  // debounce writes it back. No effect synchronises state during render.
  const [queryDraft, setQueryDraft] = useState<string | null>(null);
  const [maxPriceDraft, setMaxPriceDraft] = useState<string | null>(null);
  const opened = useRef(false);

  const qParam = params.get("q") ?? "";
  const typeParam = params.get("type") ?? "";
  const type: ResultType = (["all", "barber", "shop"].includes(typeParam)
    ? typeParam
    : "all") as ResultType;
  const sort = SORTS.includes(params.get("sort") as (typeof SORTS)[number])
    ? (params.get("sort") as (typeof SORTS)[number])
    : "recommended";
  const dateParam = params.get("date") ?? "";
  const fromParam = params.get("from") ?? "";
  const toParam = params.get("to") ?? "";
  const timeWindow = fromParam && toParam ? `${fromParam}-${toParam}` : "";

  const shopDate = useShopDate();
  const days = useMemo(
    () => (shopDate ? Array.from({ length: 7 }, (_, index) => addDays(shopDate, index)) : []),
    [shopDate],
  );

  const queryValue = queryDraft ?? qParam;
  const serviceParam = params.get("service");
  const serviceLabel = serviceParam
    ? CATEGORY_KEYS[serviceParam]
      ? t(CATEGORY_KEYS[serviceParam])
      : serviceParam
    : t("map.allServices");
  const selectedTimeWindow = TIME_WINDOWS.find(
    (window) => window.value === timeWindow,
  );
  const timeWindowLabel = selectedTimeWindow
    ? t(selectedTimeWindow.key)
    : t("map.timeWindow.any");

  // Debounce text and price input; selection filters write immediately.
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = queryValue.trim();
      if (next !== qParam) patchParams({ q: next || null });
      setQueryDraft(null);
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryValue, qParam]);

  useEffect(() => {
    if (maxPriceDraft === null) return;
    const timer = setTimeout(() => {
      patchParams({ maxPrice: maxPriceDraft.trim() || null });
      setMaxPriceDraft(null);
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxPriceDraft]);

  /** Merge a patch into the current URL, dropping keys set to null. */
  function patchParams(patch: Record<string, string | null>) {
    if ("city" in patch || "district" in patch) {
      saveLocationPreference(
        "city" in patch ? patch.city ?? "" : params.get("city") ?? "",
        "district" in patch ? patch.district ?? "" : params.get("district") ?? "",
      );
    }
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === "") next.delete(key);
      else next.set(key, value);
    }
    const query = next.toString();
    const href = query ? `/book?${query}` : "/book";
    if (href !== `${"/book"}${params.toString() ? `?${params.toString()}` : ""}`) {
      router.replace(href, { scroll: false });
    }
  }

  /** One fully whitelisted /api/search URL; draft params never leak into it. */
  const searchQuery = useMemo(() => {
    const next = new URLSearchParams();
    for (const key of SEARCH_PARAMS) {
      if (key === "sort") continue;
      for (const value of params.getAll(key)) next.append(key, value);
    }
    if (sort !== "recommended") next.set("sort", sort);
    const query = next.toString();
    return query ? `/api/search?${query}` : "/api/search";
  }, [params, sort]);

  const resultsQuery = useBookingSearch(searchQuery);
  const results = resultsQuery.data ?? [];

  const places = useQuery({
    queryKey: ["booking-places"],
    queryFn: () =>
      api<{
        regions: Place[];
        cities: Place[];
        districts: Place[];
        categories: Array<{ id: string; name: string }>;
      }>("/api/places"),
    staleTime: 10 * 60_000,
  });
  const placeRows = places.data;
  const selectedCityPlace = placeRows
    ? [...placeRows.regions, ...placeRows.cities].find(
        (place) => place.name === params.get("city"),
      )
    : undefined;
  const selectedRegion =
    selectedCityPlace?.kind === "region"
      ? selectedCityPlace
      : selectedCityPlace?.parent
        ? placeRows?.regions.find((place) => place.id === selectedCityPlace.parent)
        : undefined;
  const regionOptions = placeRows?.regions ?? [];
  const legacyCityOption =
    selectedCityPlace?.kind === "city" &&
    !regionOptions.some((place) => place.name === selectedCityPlace.name)
      ? selectedCityPlace
      : null;
  const cityOptions = regionOptions.length
    ? [...regionOptions, ...(legacyCityOption ? [legacyCityOption] : [])]
    : placeRows?.cities ?? [];
  const districtOptions = selectedRegion
    ? (placeRows?.districts ?? []).filter((place) => place.parent === selectedRegion.id)
    : [];

  function chooseCity(value: string | null) {
    if (!value) return;
    if (value === ALL) {
      patchParams({ city: null, district: null });
      return;
    }

    patchParams({ city: value, district: null });
  }

  // A `/b/<slug>` redirect, a legacy chair link or a rebook all arrive with a
  // draft target. Open the sheet once, without fighting the visitor's close.
  const draftTarget = useBookingDraft((state) => state.barber || state.business);
  const urlTarget = params.get("barber") || params.get("business") || "";
  const hasTarget = Boolean(draftTarget || urlTarget);
  useEffect(() => {
    if (hasTarget && !opened.current) {
      opened.current = true;
      setSheetOpen(true);
    } else if (!hasTarget && opened.current) {
      opened.current = false;
    }
  }, [hasTarget]);

  /** Opening a card writes the canonical draft params into the same URL. */
  function openBooking(result: SearchResult) {
    const next = new URLSearchParams(params.toString());
    const sameTarget =
      result.kind === "shop"
        ? next.get("business") === result.id && next.get("any") === "1"
        : next.get("barber") === result.id;

    if (result.kind === "shop") {
      next.delete("barber");
      next.delete("branch");
      next.set("business", result.id);
      next.set("any", "1");
    } else {
      next.delete("business");
      next.delete("branch");
      next.delete("any");
      next.set("barber", result.id);
    }
    if (!sameTarget) {
      next.delete("services");
      next.delete("service");
      next.delete("start");
      next.delete("note");
      // Seed synchronously so the sheet never flashes the previous venue
      // before DraftSync replays the canonical URL on the next render.
      useBookingDraft.getState().hydrate(
        result.kind === "shop"
          ? { business: result.id, branch: "", barber: "any", services: [] }
          : { business: "", branch: "", barber: result.id, services: [] },
      );
    }
    router.replace(`/book?${next.toString()}`, { scroll: false });
    setActiveResult(result);
    opened.current = true;
    setSheetOpen(true);
  }

  function chooseDate(value: string) {
    patchParams({ date: value || null });
    useBookingDraft.getState().setDate(value);
  }

  function resetFilters() {
    const next = new URLSearchParams(params.toString());
    for (const key of FILTER_PARAMS) next.delete(key);
    next.delete("sort");
    setQueryDraft("");
    setMaxPriceDraft(null);
    router.replace(
      next.toString() ? `/book?${next.toString()}` : "/book",
      { scroll: false },
    );
  }

  const chips: Array<{ id: string; label: string; clear: () => void }> = [];
  const chip = (id: string, label: string, clear: () => void) =>
    chips.push({ id, label, clear });
  if (params.get("city")) {
    chip("city", params.get("city") ?? "", () => patchParams({ city: null }));
  }
  if (params.get("district")) {
    chip("district", params.get("district") ?? "", () => patchParams({ district: null }));
  }
  if (params.get("service")) {
    chip("service", params.get("service") ?? "", () => patchParams({ service: null }));
  }
  if (timeWindow) {
    const label =
      TIME_WINDOWS.find((window) => window.value === timeWindow)?.key ?? "map.timeWindow";
    chip("time", `${t("map.timeWindow")} · ${t(label)}`, () =>
      patchParams({ from: null, to: null }),
    );
  }
  if (params.get("maxPrice")) {
    chip(
      "price",
      `${t("common.price")} ≤ ${formatPrice(Number(params.get("maxPrice")))}`,
      () => {
        setMaxPriceDraft(null);
        patchParams({ maxPrice: null });
      },
    );
  }
  if (sort !== "recommended") {
    chip("sort", t(`map.sort.${sort}`), () => patchParams({ sort: null }));
  }

  return (
    <>
      <DraftSync />

      <div className="min-w-0">

      {/* The first thing a visitor can do: type what they need. No hidden panel. */}
      <div className="relative mb-2">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          id="book-q"
          type="search"
          value={queryValue}
          onChange={(event) => setQueryDraft(event.target.value)}
          placeholder={t("discovery.searchPlaceholder")}
          aria-label={t("discovery.searchLabel")}
          autoComplete="off"
          className="h-11 rounded-xl pr-10 pl-9 text-sm shadow-none"
        />
        {queryValue ? (
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            aria-label={t("common.remove")}
            onClick={() => setQueryDraft("")}
            className="absolute top-1/2 right-2 size-7 -translate-y-1/2"
          >
            <X aria-hidden />
          </Button>
        ) : null}
      </div>

      {/* Keep the primary choices visible; secondary filters stay collapsed. */}
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-1.5">
        <div
          role="group"
          aria-label={t("booking.title")}
          className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto rounded-lg bg-muted/60 p-0.5 sm:flex-none"
        >
          {(["all", "shop", "barber"] as const).map((value) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={type === value ? "secondary" : "ghost"}
              aria-pressed={type === value}
              onClick={() => patchParams({ type: value === "all" ? null : value })}
              className="h-7 shrink-0 rounded-md px-1.5 text-xs font-normal sm:px-2.5 sm:text-sm"
            >
              <T
                k={
                  value === "all"
                    ? "common.all"
                    : value === "shop"
                      ? "map.shops"
                      : "map.barbers"
                }
              />
            </Button>
          ))}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-label={t("map.filters").replace("{n}", String(chips.length))}
            aria-expanded={filtersOpen}
            aria-controls="book-filters"
            onClick={() => setFiltersOpen((open) => !open)}
            className="h-8 gap-1 px-1.5 font-normal sm:px-2.5"
          >
            <SlidersHorizontal className="size-4 text-brand-strong" aria-hidden />
            {chips.length > 0 ? (
              <span className="text-[11px] tabular-nums sm:hidden">{chips.length}</span>
            ) : null}
            <span className="hidden sm:inline">{t("map.filters").replace("{n}", String(chips.length))}</span>
            <ChevronDown
              className={cn("hidden size-4 transition-transform sm:block", filtersOpen && "rotate-180")}
              aria-hidden
            />
          </Button>
        </div>
      </div>
      {results.length > 0 ? (
        <p
          aria-live="polite"
          className="mt-1 px-1 text-xs text-muted-foreground"
        >
          {t("map.results").replace("{n}", String(results.length))}
        </p>
      ) : null}

      {/* Collapsible filters — all values are URL params, never local truth. */}
      {filtersOpen ? (
        <div
          id="book-filters"
          className="mt-1.5 grid gap-2.5 rounded-xl border border-border bg-card p-2.5 sm:grid-cols-2 sm:p-3 lg:grid-cols-3"
        >
          <div className="space-y-1.5">
            <Label htmlFor="book-city"><T k="map.region" /></Label>
            <Select
              value={params.get("city") || ALL}
              onValueChange={chooseCity}
            >
              <SelectTrigger id="book-city" className="h-9 w-full">
                <SelectValue>
                  {params.get("city") || t("map.allRegions")}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t("map.allRegions")}</SelectItem>
                {cityOptions.map((city) => (
                  <SelectItem key={city.id} value={city.name}>{city.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="book-district"><T k="discovery.district" /></Label>
            <Select
              value={params.get("district") || ALL}
              disabled={!selectedRegion}
              onValueChange={(value) =>
                patchParams({ district: value === ALL ? null : value })
              }
            >
              <SelectTrigger id="book-district" className="h-9 w-full">
                <SelectValue>
                  {params.get("district") || t("discovery.anyDistrict")}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t("discovery.anyDistrict")}</SelectItem>
                {districtOptions.map((place) => (
                  <SelectItem key={place.id} value={place.name}>{place.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="book-service"><T k="map.allServices" /></Label>
            <Select
              value={params.get("service") || ALL}
              onValueChange={(value) => patchParams({ service: value === ALL ? null : value })}
            >
              <SelectTrigger id="book-service" className="h-9 w-full">
              <SelectValue>{serviceLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t("map.allServices")}</SelectItem>
                {(places.data?.categories ?? []).map((category) => (
                  <SelectItem key={category.id} value={category.name}>
                    {CATEGORY_KEYS[category.name]
                      ? t(CATEGORY_KEYS[category.name])
                      : category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="book-time"><T k="map.timeWindow" /></Label>
            <Select
              value={timeWindow || ALL}
              onValueChange={(value) => {
                if (value === ALL) patchParams({ from: null, to: null });
                else {
                  const [from, to] = String(value).split("-");
                  patchParams({ from, to });
                }
              }}
            >
              <SelectTrigger id="book-time" className="h-9 w-full">
                <SelectValue>{timeWindowLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t("map.timeWindow.any")}</SelectItem>
                {TIME_WINDOWS.map((window) => (
                  <SelectItem key={window.value} value={window.value}>
                    {t(window.key)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="book-price"><T k="map.maxPrice" /></Label>
            <Input
              id="book-price"
              type="number"
              min={0}
              step={10000}
              value={maxPriceDraft ?? params.get("maxPrice") ?? ""}
              onChange={(event) => setMaxPriceDraft(event.target.value)}
              placeholder={t("map.maxPricePlaceholder")}
              className="h-9"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="book-sort"><T k="map.sort" /></Label>
            <Select
              value={sort}
              onValueChange={(value) => patchParams({ sort: value === "recommended" ? null : value })}
            >
              <SelectTrigger id="book-sort" className="h-9 w-full">
                <SelectValue>{t(`map.sort.${sort}`)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {SORTS.map((key) => (
                  <SelectItem key={key} value={key}>{t(`map.sort.${key}`)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      ) : null}

      {/* Day tabs — Any day and seven real dates. */}
      <div className="mt-2 flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-live="polite">
        <Button
          type="button"
          size="sm"
          variant={dateParam ? "outline" : "default"}
          aria-pressed={!dateParam}
          onClick={() => chooseDate("")}
          className="h-8 shrink-0 rounded-lg px-2.5 font-normal"
        >
          <T k="common.all" />
        </Button>
        {days.map((day) => (
          <Button
            key={day}
            type="button"
            size="sm"
            variant={dateParam === day ? "default" : "outline"}
            aria-pressed={dateParam === day}
            aria-label={`${t(`day.${weekday(day)}`)} · ${day}`}
            onClick={() => chooseDate(day)}
            className="h-9 shrink-0 flex-col gap-0 rounded-lg px-2 py-0.5"
          >
            <span className="text-[10px] opacity-80">{t(`day.${weekday(day)}`).slice(0, 3)}</span>
            <span className="text-xs font-medium tabular-nums">{Number(day.slice(8))}</span>
          </Button>
        ))}
      </div>

      {chips.length > 0 ? (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5" aria-live="polite">
          {chips.map((item) => (
            <Button
              key={item.id}
              type="button"
              size="xs"
              variant="ghost"
              onClick={item.clear}
              aria-label={`${t("common.remove")} ${item.label}`}
              className="h-6 gap-1 rounded-full bg-muted px-2 font-normal text-muted-foreground hover:bg-muted/80 hover:text-foreground"
            >
              {item.label}
              <X className="size-3" aria-hidden />
            </Button>
          ))}
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={resetFilters}
            className="h-6 px-2 font-normal text-brand-strong"
          >
            <T k="map.reset" />
          </Button>
        </div>
      ) : null}

      <div className="mt-2.5">
          {resultsQuery.isLoading ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <LoadingRows count={4} rowClassName="h-48 w-full rounded-xl" />
            </div>
          ) : resultsQuery.isError ? (
            <ErrorState
              fallback={t("map.loadError")}
              onRetry={() => void resultsQuery.refetch()}
            />
          ) : results.length === 0 ? (
            <EmptyState
              description={<T k="search.empty" />}
              className="gap-2 px-3 py-4"
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {results.map((row) => (
                <ResultCard
                  key={`${row.kind}-${row.id}`}
                  result={row}
                  onBook={() => openBooking(row)}
                />
              ))}
            </div>
          )}
      </div>
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="flex w-full max-w-[560px] flex-col gap-0 p-0">
          <SheetHeader>
            <div className="min-w-0">
              <SheetTitle className="truncate">
                {activeResult?.name ?? <T k="booking.title" />}
              </SheetTitle>
              <SheetDescription><T k="booking.subtitle" /></SheetDescription>
            </div>
            <SheetClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("common.close")}
                />
              }
            >
              <X aria-hidden />
            </SheetClose>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <BookingForm venueName={activeResult?.name} />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
