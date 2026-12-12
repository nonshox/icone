"use client";

import { useQuery } from "@tanstack/react-query";
import { MapPin, Scissors, SlidersHorizontal, Star, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { T } from "@/components/i18n/t";
import { EmptyState, ErrorState, LoadingRows } from "@/components/ui/app-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/lib/api/client";
import { haptic } from "@/lib/client/haptic";
import { saveLocationPreference } from "@/lib/client/location-preference";
import { useInfiniteBookingSearch } from "@/lib/api/queries";
import type { SearchResult } from "@/lib/domain/discovery";
import { formatPrice } from "@/lib/domain/time";
import { useT } from "@/lib/i18n/use-t";
import { useBookingDraft } from "@/lib/store/booking-draft";
import { cn } from "@/lib/utils";

import { BookingForm } from "./booking-form";
import { DraftSync } from "./draft-sync";
import { DiscoverySearch, type DiscoveryValue } from "@/components/discovery/discovery-search";
import { ResultCard } from "./result-card";
import type { MapPoint } from "@/components/map/map-canvas";
import dynamic from "next/dynamic";
import { imageUrl } from "@/lib/client/files";

const MapCanvas = dynamic(() => import("@/components/map/map-canvas").then((m) => m.MapCanvas), {
  ssr: false,
});

/** Keep the public search URL focused on the choices exposed by /book. */
const SEARCH_PARAMS = [
  "q",
  "city",
  "district",
  "locality",
  "cityId",
  "districtId",
  "regionId",
  "date",
  "from",
  "to",
  "service",
  "maxPrice",
  "minPrice",
  "minRating",
  "sort",
  "lat",
  "lng",
  "radius",
  "north",
  "south",
  "east",
  "west",
  "open",
  "verified",
] as const;

const FILTER_PARAMS = [
  "city",
  "district",
  "locality",
  "cityId",
  "districtId",
  "regionId",
  "from",
  "to",
  "service",
  "maxPrice",
  "lat",
  "lng",
  "radius",
  "north",
  "south",
  "east",
  "west",
  "verified",
  "open",
  "minPrice",
  "minRating",
  "limit",
] as const;

const SORTS = ["recommended", "soonest", "rating", "price"] as const;
/** Seed category names are English; show them in the visitor's language. */
const CATEGORY_KEYS: Record<string, string> = {
  Hair: "category.Hair",
  Beard: "category.Beard",
  Combo: "category.Combo",
  Kids: "category.Kids",
  Styling: "category.Styling",
};

/**
 * /book is the one place to search, compare and book. It owns the URL as the
 * source of truth for discovery filters and the draft target: the home screen,
 * `/book?…` deep links and the sign-in round trip all arrive here with the
 * same grammar, documented in docs/API.md.
 */
export function BookExperience() {
  const router = useRouter();
  const params = useSearchParams();
  const t = useT();

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [activeResult, setActiveResult] = useState<SearchResult | null>(null);
  const [maxPriceDraft, setMaxPriceDraft] = useState<string | null>(null);
  const opened = useRef(false);
  const askedLocation = useRef(false);

  const qParam = params.get("q") ?? "";
  const sort = SORTS.includes(params.get("sort") as (typeof SORTS)[number])
    ? (params.get("sort") as (typeof SORTS)[number])
    : "recommended";
  const dateParam = params.get("date") ?? "";
  const latParam = Number(params.get("lat")) || 0;
  const lngParam = Number(params.get("lng")) || 0;

  const smartValue: DiscoveryValue = {
    q: qParam,
    regionId: params.get("regionId") ?? "",
    cityId: params.get("cityId") ?? "",
    districtId: params.get("districtId") ?? "",
    city: params.get("city") ?? "",
    date: dateParam,
    lat: latParam || undefined,
    lng: lngParam || undefined,
  };

  // Results first on phones: the list is the fast path, the map is one tap away.
  // Desktop keeps both side by side (CSS, not a JS breakpoint, so SSR matches).
  const [mapChoice, setMapChoice] = useState<boolean | null>(null);
  const showMap = mapChoice ?? false;

  // Debounce the price input; selection filters write immediately.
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
        "city" in patch ? (patch.city ?? "") : (params.get("city") ?? ""),
        "district" in patch ? (patch.district ?? "") : (params.get("district") ?? ""),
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

  /** One patch from the smart search mapped onto the URL grammar. */
  function applyDiscovery(patch: Partial<DiscoveryValue>) {
    const next: Record<string, string | null> = {};
    if (patch.q !== undefined) next.q = patch.q.trim() || null;
    if (patch.date !== undefined) {
      next.date = patch.date || null;
      useBookingDraft.getState().setDate(patch.date);
    }
    if (
      patch.regionId !== undefined ||
      patch.cityId !== undefined ||
      patch.districtId !== undefined ||
      patch.city !== undefined
    ) {
      next.regionId = patch.regionId || null;
      next.cityId = patch.cityId || null;
      next.districtId = patch.districtId || null;
      next.city = patch.city || null;
      next.district = null;
      next.locality = null;
    }
    if (patch.lat !== undefined || patch.lng !== undefined) {
      next.lat = patch.lat ? String(patch.lat) : null;
      next.lng = patch.lng ? String(patch.lng) : null;
    }
    patchParams(next);
  }

  // Ask for the visitor's position once so the map opens where they are.
  useEffect(() => {
    if (askedLocation.current) return;
    askedLocation.current = true;
    if (latParam || lngParam || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        patchParams({
          lat: coords.latitude.toFixed(5),
          lng: coords.longitude.toFixed(5),
        });
      },
      () => {},
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300_000 },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  const resultsQuery = useInfiniteBookingSearch(searchQuery);
  const results = useMemo(() => resultsQuery.data?.pages.flat() ?? [], [resultsQuery.data]);
  const [selectedPoint, setSelectedPoint] = useState<string | null>(null);
  const [pendingBounds, setPendingBounds] = useState<{
    north: number;
    south: number;
    east: number;
    west: number;
  } | null>(null);
  const [mapCenterOverride, setMapCenterOverride] = useState<{ lat: number; lng: number } | null>(
    null,
  );

  const appliedBounds = useMemo(() => {
    const north = Number(params.get("north"));
    const south = Number(params.get("south"));
    const east = Number(params.get("east"));
    const west = Number(params.get("west"));
    if (
      [north, south, east, west].every(Number.isFinite) &&
      north > south &&
      (north !== 0 || south !== 0)
    ) {
      return { north, south, east, west };
    }
    return null;
  }, [params]);

  const canSearchArea = Boolean(
    pendingBounds &&
    (!appliedBounds ||
      Math.abs(pendingBounds.north - appliedBounds.north) > 0.0005 ||
      Math.abs(pendingBounds.south - appliedBounds.south) > 0.0005 ||
      Math.abs(pendingBounds.east - appliedBounds.east) > 0.0005 ||
      Math.abs(pendingBounds.west - appliedBounds.west) > 0.0005),
  );

  function applySearchArea() {
    if (!pendingBounds) return;
    patchParams({
      north: pendingBounds.north.toFixed(5),
      south: pendingBounds.south.toFixed(5),
      east: pendingBounds.east.toFixed(5),
      west: pendingBounds.west.toFixed(5),
    });
  }

  function clearArea() {
    patchParams({ north: null, south: null, east: null, west: null });
  }

  function locateMe(coords: { lat: number; lng: number }) {
    setMapCenterOverride(coords);
    patchParams({
      lat: coords.lat.toFixed(5),
      lng: coords.lng.toFixed(5),
      sort: "nearest",
      north: null,
      south: null,
      east: null,
      west: null,
    });
  }

  const mapPoints: MapPoint[] = useMemo(() => {
    return results
      .filter((r) => r.lat && r.lng)
      .map((r) => ({
        id: r.id,
        lat: r.lat,
        lng: r.lng,
        label: r.name,
        kind: "barber",
        subtitle: r.subtitle || [r.district, r.city].filter(Boolean).join(", "),
        rating: r.rating,
        reviews: r.reviews,
        price: r.price,
        photos: [r.photo, r.cover]
          .filter((v): v is string => Boolean(v))
          .map((id) => imageUrl(id))
          .filter((v): v is string => Boolean(v)),
        slug: r.slug,
        entrance: r.entrance || undefined,
        services: r.services,
        openNow: r.openNow,
        next: r.next,
        distance: r.distance,
      }));
  }, [results]);

  const mapCenter = useMemo(() => {
    if (mapCenterOverride) return mapCenterOverride;
    if (latParam && lngParam) return { lat: latParam, lng: lngParam };
    if (mapPoints.length > 0) {
      const lat = mapPoints.reduce((s, p) => s + p.lat, 0) / mapPoints.length;
      const lng = mapPoints.reduce((s, p) => s + p.lng, 0) / mapPoints.length;
      return { lat, lng };
    }
    return { lat: 41.311, lng: 69.279 };
  }, [mapCenterOverride, latParam, lngParam, mapPoints]);

  const places = useQuery({
    queryKey: ["booking-places"],
    queryFn: () => api<{ categories: Array<{ id: string; name: string }> }>("/api/places"),
    staleTime: 30 * 60_000,
  });
  // A booking deep link, a legacy chair link or a rebook all arrive with a
  // draft target. Open the sheet once, without fighting the visitor's close.
  const draftTarget = useBookingDraft((state) => state.barber);
  const urlTarget = params.get("barber") || "";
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
    haptic("light");
    const next = new URLSearchParams(params.toString());
    const target = result.slug || result.id;
    const sameTarget = next.get("barber") === target;
    next.delete("any");
    next.set("barber", target);
    if (!sameTarget) {
      next.delete("services");
      next.delete("service");
      next.delete("start");
      next.delete("note");
      // Seed synchronously so the sheet never flashes the previous venue
      // before DraftSync replays the canonical URL on the next render.
      useBookingDraft.getState().hydrate({ barber: target, services: [] });
    }
    router.replace(`/book?${next.toString()}`, { scroll: false });
    setActiveResult(result);
    opened.current = true;
    setSheetOpen(true);
  }

  function resetFilters() {
    const next = new URLSearchParams(params.toString());
    for (const key of FILTER_PARAMS) next.delete(key);
    next.delete("sort");
    setMaxPriceDraft(null);
    router.replace(next.toString() ? `/book?${next.toString()}` : "/book", { scroll: false });
  }

  const chips: Array<{ id: string; label: string; clear: () => void }> = [];
  const chip = (id: string, label: string, clear: () => void) => chips.push({ id, label, clear });
  if (params.get("maxPrice")) {
    chip("price", `${t("common.price")} ≤ ${formatPrice(Number(params.get("maxPrice")))}`, () => {
      setMaxPriceDraft(null);
      patchParams({ maxPrice: null });
    });
  }
  if (params.get("open") === "1") {
    chip("open", t("map.openNow"), () => patchParams({ open: null }));
  }
  if (appliedBounds) {
    chip("area", t("map.searchThisArea"), () => clearArea());
  }
  if (sort !== "recommended") {
    chip("sort", t(`map.sort.${sort}`), () => patchParams({ sort: null }));
  }

  return (
    <>
      <DraftSync />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
        <div className="min-w-0 space-y-3">
          <DiscoverySearch
            value={smartValue}
            onChange={applyDiscovery}
            live
            onSubmit={() =>
              document.getElementById("book-results")?.scrollIntoView({ behavior: "smooth" })
            }
          />

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={chips.length > 0 ? "secondary" : "outline"}
              aria-label={t("map.filters").replace("{n}", String(chips.length))}
              onClick={() => {
                haptic("light");
                setFiltersOpen(true);
              }}
              className="h-9 gap-1.5 rounded-full border-border/70 bg-card/60 px-3 text-xs backdrop-blur-md sm:h-8 sm:px-2.5"
            >
              <SlidersHorizontal className="size-3.5" aria-hidden />
              {t("map.filters").replace("{n}", String(chips.length))}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={params.get("open") === "1" ? "secondary" : "outline"}
              aria-pressed={params.get("open") === "1"}
              onClick={() => {
                haptic("light");
                patchParams({ open: params.get("open") === "1" ? null : "1" });
              }}
              className="h-9 rounded-full border-border/70 bg-card/60 px-3 text-xs backdrop-blur-md sm:h-8 sm:px-2.5"
            >
              <T k="map.openNow" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant={showMap ? "secondary" : "outline"}
              onClick={() => {
                haptic("light");
                setMapChoice(!showMap);
              }}
              className="h-9 rounded-full border-border/70 bg-card/60 px-3 text-xs backdrop-blur-md sm:h-8 sm:px-2.5 lg:hidden"
            >
              <T k={showMap ? "map.hideMap" : "map.showMap"} />
            </Button>
          </div>

          {/* Quick sort stays one tap away on phones instead of hiding in Filters. */}
          <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:flex-wrap sm:px-0">
            {SORTS.map((key) => {
              const active = sort === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    haptic("light");
                    patchParams({ sort: key === "recommended" ? null : key });
                  }}
                  className={cn(
                    "h-9 shrink-0 rounded-full border px-3 text-xs backdrop-blur-md transition-colors sm:h-8",
                    active
                      ? "border-primary/30 bg-primary/[0.08] font-medium text-primary"
                      : "border-border/70 bg-card/60 text-muted-foreground hover:bg-card hover:text-foreground",
                  )}
                >
                  {t(`map.sort.${key}`)}
                </button>
              );
            })}
          </div>

          <Dialog open={filtersOpen} onOpenChange={setFiltersOpen}>
            <DialogContent className="max-w-[480px]">
              <DialogHeader>
                <div className="min-w-0">
                  <DialogTitle>
                    <T k="map.filtersTitle" />
                  </DialogTitle>
                  <DialogDescription>
                    {t("map.filters").replace("{n}", String(chips.length))}
                  </DialogDescription>
                </div>
                <DialogClose
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("common.close")}
                      className="shrink-0"
                    />
                  }
                >
                  <X className="size-4" aria-hidden />
                </DialogClose>
              </DialogHeader>
              <div className="max-h-[60vh] space-y-4 overflow-y-auto px-5 py-4">
                {(places.data?.categories ?? []).length > 0 ? (
                  <div className="space-y-2">
                    <Label>
                      <T k="map.allServices" />
                    </Label>
                    <div className="flex flex-wrap gap-1.5">
                      {(places.data?.categories ?? []).map((category) => {
                        const selected = params.get("service") === category.name;
                        return (
                          <button
                            key={category.id}
                            type="button"
                            aria-pressed={selected}
                            onClick={() =>
                              patchParams({ service: selected ? null : category.name })
                            }
                            className={cn(
                              "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                              selected
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
                            )}
                          >
                            {CATEGORY_KEYS[category.name]
                              ? t(CATEGORY_KEYS[category.name])
                              : category.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
                <div className="space-y-1.5">
                  <Label htmlFor="book-price">
                    <T k="map.maxPrice" />
                  </Label>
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
                  <div className="flex flex-wrap gap-1">
                    {[50000, 100000, 150000, 200000].map((amount) => (
                      <button
                        key={amount}
                        type="button"
                        aria-pressed={params.get("maxPrice") === String(amount)}
                        onClick={() => {
                          setMaxPriceDraft(null);
                          patchParams({
                            maxPrice:
                              params.get("maxPrice") === String(amount) ? null : String(amount),
                          });
                        }}
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-[11px] tabular-nums transition-colors",
                          params.get("maxPrice") === String(amount)
                            ? "border-primary bg-primary/5 text-primary"
                            : "border-border text-muted-foreground hover:bg-muted",
                        )}
                      >
                        {formatPrice(amount)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>
                    <T k="map.sort" />
                  </Label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SORTS.map((key) => (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={sort === key}
                        onClick={() => patchParams({ sort: key === "recommended" ? null : key })}
                        className={cn(
                          "rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                          sort === key
                            ? "border-primary bg-primary/5 font-medium text-primary"
                            : "border-border hover:bg-muted",
                        )}
                      >
                        {t(`map.sort.${key}`)}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5 text-sm">
                  <span>
                    <T k="map.openNow" />
                  </span>
                  <input
                    type="checkbox"
                    checked={params.get("open") === "1"}
                    onChange={(event) => patchParams({ open: event.target.checked ? "1" : null })}
                    className="size-4 accent-primary"
                  />
                </label>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-border px-5 py-3">
                <Button type="button" variant="ghost" size="sm" onClick={resetFilters}>
                  <T k="map.reset" />
                </Button>
                <Button type="button" size="sm" onClick={() => setFiltersOpen(false)}>
                  <T k="map.showResults" />
                </Button>
              </div>
            </DialogContent>
          </Dialog>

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

          <div id="book-results" className="scroll-mt-20 space-y-3">
            {resultsQuery.isLoading ? (
              <span aria-hidden className="block h-6 w-28 animate-pulse rounded-full bg-muted" />
            ) : (
              <p
                aria-live="polite"
                className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card/60 px-2.5 py-1 text-[11px] font-medium text-muted-foreground backdrop-blur-md tabular-nums"
              >
                <span className="size-1.5 rounded-full bg-primary/70" aria-hidden />
                {t("map.resultsFound").replace("{n}", String(results.length))}
              </p>
            )}

            {showMap ? (
              <div className="lg:hidden">
                <MapCanvas
                  center={mapCenter}
                  points={mapPoints}
                  selected={selectedPoint}
                  onSelect={(id) => setSelectedPoint(id)}
                  onDeselect={() => setSelectedPoint(null)}
                  onMove={setPendingBounds}
                  onSearchArea={applySearchArea}
                  canSearchArea={canSearchArea}
                  searchAreaActive={Boolean(appliedBounds)}
                  onLocate={locateMe}
                  onBook={(point) => {
                    const row = results.find((r) => r.id === point.id);
                    if (row) openBooking(row);
                  }}
                  className="h-[calc(100dvh-15rem)] min-h-[340px] rounded-2xl border-0 soft-shadow"
                />
              </div>
            ) : null}

            <div className={showMap ? "hidden lg:block" : ""}>
              {resultsQuery.isLoading ? (
                <LoadingRows className="min-h-[180px]" />
              ) : resultsQuery.isError ? (
                <ErrorState
                  fallback={t("map.loadError")}
                  onRetry={() => void resultsQuery.refetch()}
                />
              ) : results.length === 0 ? (
                <EmptyState description={<T k="search.empty" />} className="gap-2 px-4 py-8" />
              ) : (
                <div className="space-y-2.5">
                  <div className="grid gap-2.5">
                    {results.map((row) => (
                      <ResultCard key={row.id} result={row} onBook={() => openBooking(row)} />
                    ))}
                  </div>
                  {resultsQuery.hasNextPage ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={() => void resultsQuery.fetchNextPage()}
                      disabled={resultsQuery.isFetchingNextPage}
                    >
                      {resultsQuery.isFetchingNextPage ? (
                        <T k="common.loading" />
                      ) : (
                        <T k="common.loadMore" />
                      )}
                    </Button>
                  ) : null}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="hidden lg:block">
          <div className="sticky top-20">
            {mapPoints.length === 0 ? (
              <div className="grid aspect-square max-h-[calc(100dvh-8rem)] min-h-[420px] w-full place-items-center rounded-2xl border border-border/70 bg-card/50 px-6 text-center backdrop-blur-md">
                <div>
                  <p className="text-sm font-medium">
                    <T k="search.noMapTitle" />
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    <T k="search.noMapBody" />
                  </p>
                </div>
              </div>
            ) : (
              <MapCanvas
                center={mapCenter}
                points={mapPoints}
                selected={selectedPoint}
                onSelect={(id) => setSelectedPoint(id)}
                onDeselect={() => setSelectedPoint(null)}
                onMove={setPendingBounds}
                onSearchArea={applySearchArea}
                canSearchArea={canSearchArea}
                searchAreaActive={Boolean(appliedBounds)}
                onLocate={locateMe}
                onBook={(point) => {
                  const row = results.find((r) => r.id === point.id);
                  if (row) openBooking(row);
                }}
                className="aspect-square h-auto max-h-[calc(100dvh-8rem)] min-h-[420px] w-full rounded-2xl soft-shadow"
              />
            )}
          </div>
        </div>
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="flex w-full max-w-[560px] flex-col gap-0 p-0">
          <SheetHeader>
            <div className="flex min-w-0 items-center gap-2.5">
              {activeResult ? (
                imageUrl(activeResult.photo || activeResult.cover) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={imageUrl(activeResult.photo || activeResult.cover)}
                    alt=""
                    className="size-10 shrink-0 rounded-full bg-muted object-cover"
                  />
                ) : (
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
                    <Scissors className="size-4" aria-hidden />
                  </span>
                )
              ) : null}
              <div className="min-w-0">
                <SheetTitle className="truncate">
                  {activeResult?.name ?? <T k="booking.title" />}
                </SheetTitle>
                <SheetDescription className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  {activeResult ? (
                    <>
                      {activeResult.rating > 0 ? (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Star className="size-3 fill-brand text-brand" aria-hidden />
                          {activeResult.rating.toFixed(1)}
                        </span>
                      ) : null}
                      {[activeResult.district, activeResult.city].filter(Boolean).length > 0 ? (
                        <span className="inline-flex min-w-0 items-center gap-1">
                          <MapPin className="size-3 shrink-0" aria-hidden />
                          <span className="truncate">
                            {[activeResult.district, activeResult.city].filter(Boolean).join(", ")}
                          </span>
                        </span>
                      ) : null}
                    </>
                  ) : (
                    <T k="booking.subtitle" />
                  )}
                </SheetDescription>
              </div>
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
            <BookingForm />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
