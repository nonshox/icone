"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronDown, MapPin, Navigation, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { T } from "@/components/i18n/t";
import { profileHref } from "@/components/search/search-results";
import {
  EmptyState,
  ErrorState,
  LoadingRows,
} from "@/components/ui/app-state";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api } from "@/lib/api/client";
import { imageUrl } from "@/lib/client/files";
import type { SearchResult } from "@/lib/domain/discovery";
import { formatPrice, label as timeLabel } from "@/lib/domain/time";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

import { MapCanvas, type MapBounds, type MapPoint } from "./map-canvas";

type Coords = { lat: number; lng: number };

const SORTS = ["recommended", "nearest", "rating", "price", "soonest", "reviews"] as const;
type SortKey = (typeof SORTS)[number];
const RADII = [1, 2, 3, 5, 10, 20] as const;
/** Minute-of-day windows accepted by /api/search as `from` and `to`. */
const TIME_WINDOWS = [
  { value: "540-720", label: "09:00–12:00" },
  { value: "720-1020", label: "12:00–17:00" },
  { value: "1020-1260", label: "17:00–21:00" },
] as const;
const DEFAULT_CENTER: Coords = { lat: 41.311, lng: 69.24 };
/** Select uses a non-empty value for its placeholder, so "any" needs a sentinel. */
const ALL = "__all__";

type Filters = {
  q: string;
  type: "all" | "barber" | "shop";
  city: string;
  service: string;
  minRating: string;
  maxPrice: string;
  radius: string;
  time: string;
  sort: SortKey;
  verified: boolean;
  openNow: boolean;
};

function haversineKm(a: Coords, b: Coords): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function inBounds(point: Coords, bounds: MapBounds): boolean {
  return (
    point.lat >= bounds.south &&
    point.lat <= bounds.north &&
    point.lng >= bounds.west &&
    point.lng <= bounds.east
  );
}

type Chip = { id: string; label: string; clear: () => void };

export function MapView({
  initialQ = "",
  focusId,
}: {
  initialQ?: string;
  /** A result handed off from discovery; centres and selects it on arrival. */
  focusId?: string;
}) {
  const t = useT();
  const [filters, setFilters] = useState<Filters>({
    q: initialQ,
    type: "all",
    city: "",
    service: "",
    minRating: "",
    maxPrice: "",
    radius: "",
    time: "",
    sort: "recommended",
    verified: false,
    openNow: false,
  });
  const [selected, setSelected] = useState<string | null>(focusId ?? null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [bounds, setBounds] = useState<MapBounds | null>(null);
  const [appliedBounds, setAppliedBounds] = useState<MapBounds | null>(null);
  const [coords, setCoords] = useState<Coords | null>(null);
  const [viewMode, setViewMode] = useState<"map" | "list">("map");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const cardRefs = useRef(new Map<string, HTMLElement>());

  const radiusKm = Number(filters.radius);
  const radius = Number.isFinite(radiusKm) && radiusKm > 0 ? radiusKm : 0;
  /** The origin sent as lat/lng and used for the radius circle. */
  const searchOrigin = coords ?? DEFAULT_CENTER;

  // A stable callback that ignores identical bounds prevents the map from
  // re-rendering in a loop when it publishes its viewport.
  const onMove = useCallback((next: MapBounds) => {
    setBounds((current) => {
      const safe = {
        north: Math.min(90, next.north),
        south: Math.max(-90, next.south),
        east: Math.min(180, next.east),
        west: Math.max(-180, next.west),
      };
      if (
        current &&
        Math.abs(current.north - safe.north) < 1e-6 &&
        Math.abs(current.south - safe.south) < 1e-6 &&
        Math.abs(current.east - safe.east) < 1e-6 &&
        Math.abs(current.west - safe.west) < 1e-6
      ) {
        return current;
      }
      return safe;
    });
  }, []);

  const onLocate = useCallback((point: Coords) => {
    setCoords(point);
    // The new view supersedes any area selected before locating.
    setAppliedBounds(null);
    setFilters((current) => ({ ...current, sort: "nearest" }));
  }, []);

  /**
   * `/api/search` contract: radius, lat, lng, from, to, sort. `from`/`to` are
   * minute-of-day integers (a time-of-day window), not map bounds — "Search
   * this area" filters the real lat/lng bounds on the client instead. The
   * radius is repeated here so the circle and the list always agree.
   */
  const query = useMemo(() => {
    const params = new URLSearchParams();
    const text = filters.q.trim();
    if (text) params.set("q", text);
    if (filters.type !== "all") params.set("type", filters.type);
    if (filters.city) params.set("city", filters.city);
    if (filters.service) params.set("service", filters.service);
    if (filters.maxPrice) params.set("maxPrice", filters.maxPrice);
    if (filters.minRating) params.set("minRating", filters.minRating);
    if (filters.verified) params.set("verified", "1");
    if (filters.openNow) params.set("open", "1");
    if (radius > 0 || coords) {
      params.set("lat", String(searchOrigin.lat));
      params.set("lng", String(searchOrigin.lng));
    }
    if (radius > 0) params.set("radius", String(radius));
    if (filters.time) {
      const [from, to] = filters.time.split("-");
      params.set("from", from);
      params.set("to", to);
    }
    if (filters.sort !== "recommended" || coords) {
      params.set("sort", filters.sort);
    }
    const suffix = params.toString();
    return `/api/search${suffix ? `?${suffix}` : ""}`;
  }, [filters, radius, coords, searchOrigin]);

  const { data, error, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["map", query],
    queryFn: () => api<{ results: SearchResult[] }>(query),
  });
  const places = useQuery({
    queryKey: ["places"],
    queryFn: () =>
      api<{
        cities: Array<{ id: string; name: string }>;
        categories: Array<{ id: string; name: string }>;
      }>("/api/places"),
    staleTime: 10 * 60_000,
  });

  const raw = useMemo(() => data?.results ?? [], [data]);

  // "Search this area" is a real bounding box over the results' coordinates;
  // the radius is repeated here so the circle and the list always agree.
  const results = useMemo(() => {
    let rows = raw;
    if (appliedBounds) rows = rows.filter((row) => inBounds(row, appliedBounds));
    if (radius > 0) {
      rows = rows.filter(
        (row) =>
          Number.isFinite(row.lat) &&
          Number.isFinite(row.lng) &&
          haversineKm(searchOrigin, row) <= radius,
      );
    }
    return rows;
  }, [raw, appliedBounds, radius, searchOrigin]);

  const points: MapPoint[] = results
    .filter((row) => Number.isFinite(row.lat) && Number.isFinite(row.lng))
    .map((row) => ({
      id: row.id,
      lat: row.lat,
      lng: row.lng,
      label: row.name,
      kind: row.kind,
    }));

  // Deriving the centre from the unfiltered results keeps panning, radius and
  // area filters from moving the map under the user's cursor.
  const focused = focusId ? raw.find((row) => row.id === focusId) : undefined;
  const firstPlace = raw.find(
    (row) => Number.isFinite(row.lat) && Number.isFinite(row.lng),
  );
  const landing =
    focused && Number.isFinite(focused.lat) && Number.isFinite(focused.lng)
      ? focused
      : firstPlace;
  const mapCenter =
    coords ??
    (radius > 0 && !focused
      ? DEFAULT_CENTER
      : landing
        ? { lat: landing.lat, lng: landing.lng }
        : DEFAULT_CENTER);

  function patch<K extends keyof Filters>(key: K, value: Filters[K]) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  const chips: Chip[] = [];
  if (filters.q.trim()) {
    const value = filters.q.trim();
    chips.push({ id: "q", label: `“${value}”`, clear: () => patch("q", "") });
  }
  if (filters.type !== "all") {
    chips.push({
      id: "type",
      label: t(filters.type === "shop" ? "map.shops" : "map.barbers"),
      clear: () => patch("type", "all"),
    });
  }
  if (filters.city) {
    chips.push({
      id: "city",
      label: filters.city,
      clear: () => patch("city", ""),
    });
  }
  if (filters.service) {
    chips.push({
      id: "service",
      label: filters.service,
      clear: () => patch("service", ""),
    });
  }
  if (filters.minRating) {
    chips.push({
      id: "rating",
      label: `${t("map.rating")} ★ ${filters.minRating}+`,
      clear: () => patch("minRating", ""),
    });
  }
  if (filters.maxPrice) {
    chips.push({
      id: "price",
      label: `${t("common.price")} ≤ ${formatPrice(Number(filters.maxPrice))}`,
      clear: () => patch("maxPrice", ""),
    });
  }
  if (radius > 0) {
    chips.push({
      id: "radius",
      label: `${radius} km`,
      clear: () => patch("radius", ""),
    });
  }
  if (filters.time) {
    const value = TIME_WINDOWS.find((window) => window.value === filters.time)?.label ?? filters.time;
    chips.push({
      id: "time",
      label: `${t("map.timeWindow")} ${value}`,
      clear: () => patch("time", ""),
    });
  }
  if (filters.verified) {
    chips.push({
      id: "verified",
      label: t("map.verified"),
      clear: () => patch("verified", false),
    });
  }
  if (filters.openNow) {
    chips.push({
      id: "open",
      label: t("map.availableNow"),
      clear: () => patch("openNow", false),
    });
  }
  if (appliedBounds) {
    chips.push({
      id: "area",
      label: t("map.searchArea"),
      clear: () => setAppliedBounds(null),
    });
  }
  if (filters.sort !== "recommended") {
    chips.push({
      id: "sort",
      label: t(`map.sort.${filters.sort}`),
      clear: () => patch("sort", "recommended"),
    });
  }
  if (coords) {
    chips.push({
      id: "location",
      label: t("map.myLocation"),
      clear: () => setCoords(null),
    });
  }

  function resetFilters() {
    setFilters({
      q: "",
      type: "all",
      city: "",
      service: "",
      minRating: "",
      maxPrice: "",
      radius: "",
      time: "",
      sort: "recommended",
      verified: false,
      openNow: false,
    });
    setAppliedBounds(null);
    setCoords(null);
  }

  const searchThisArea = useCallback(() => {
    if (bounds) setAppliedBounds(bounds);
  }, [bounds]);

  const handleMarkerSelect = useCallback((id: string) => {
    setSelected(id);
    // On a phone the list is hidden in map mode — reveal it so the selected
    // card can actually be scrolled into view.
    setViewMode((mode) => (mode === "map" ? "list" : mode));
  }, []);

  useEffect(() => {
    if (!selected) return;
    cardRefs.current.get(selected)?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "nearest",
    });
  }, [selected, viewMode, results.length]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-card">
        {/* Mobile: one horizontally scrollable filter row. */}
        <div className="flex items-center gap-2 overflow-x-auto p-3 lg:hidden">
          <Input
            value={filters.q}
            onChange={(event) => patch("q", event.target.value)}
            placeholder={t("search.placeholder")}
            aria-label={t("search.placeholder")}
            className="h-9 min-w-[160px] flex-1"
          />
          <Select
            value={filters.type}
            onValueChange={(value) => patch("type", value as Filters["type"])}
          >
            <SelectTrigger aria-label={t("map.everyone")} className="h-9 w-[120px] shrink-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("map.everyone")}</SelectItem>
              <SelectItem value="barber">{t("map.barbers")}</SelectItem>
              <SelectItem value="shop">{t("map.shops")}</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={filters.sort}
            onValueChange={(value) => patch("sort", value as SortKey)}
          >
            <SelectTrigger aria-label={t("map.sort")} className="h-9 w-[140px] shrink-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORTS.map((sort) => (
                <SelectItem key={sort} value={sort}>
                  {t(`map.sort.${sort}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={filtersOpen}
            aria-controls="map-more-filters"
            onClick={() => setFiltersOpen((open) => !open)}
            className="h-9 shrink-0 gap-1.5 px-2.5 text-xs font-normal"
          >
            <SlidersHorizontal className="size-4 text-brand-strong" aria-hidden />
            {t("map.filters").replace("{n}", String(chips.length))}
            <ChevronDown
              className={cn("size-4 transition-transform", filtersOpen && "rotate-180")}
              aria-hidden
            />
          </Button>
        </div>

        {/* Desktop always shows the full panel; on mobile it is collapsible. */}
        <div
          id="map-more-filters"
          className={cn(
            "grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-4",
            !filtersOpen && "hidden lg:grid",
          )}
        >
          <Input
            value={filters.q}
            onChange={(event) => patch("q", event.target.value)}
            placeholder={t("search.placeholder")}
            aria-label={t("search.placeholder")}
            className="hidden h-10 lg:col-span-2 lg:block"
          />
          <div className="hidden lg:col-span-2 lg:block">
            <Select
              value={filters.sort}
              onValueChange={(value) => patch("sort", value as SortKey)}
            >
              <SelectTrigger aria-label={t("map.sort")} className="h-10 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SORTS.map((sort) => (
                  <SelectItem key={sort} value={sort}>
                    {t(`map.sort.${sort}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="hidden lg:block">
            <Select
              value={filters.type}
              onValueChange={(value) => patch("type", value as Filters["type"])}
            >
              <SelectTrigger aria-label={t("map.everyone")} className="h-10 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("map.everyone")}</SelectItem>
                <SelectItem value="barber">{t("map.barbers")}</SelectItem>
                <SelectItem value="shop">{t("map.shops")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="map-city">{t("map.allCities")}</Label>
            <Select
              value={filters.city || ALL}
              onValueChange={(value) => patch("city", value === ALL ? "" : String(value ?? ""))}
            >
              <SelectTrigger id="map-city" className="h-10 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t("map.allCities")}</SelectItem>
                {(places.data?.cities ?? []).map((city) => (
                  <SelectItem key={city.id} value={city.name}>
                    {city.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="map-service">{t("map.allServices")}</Label>
            <Select
              value={filters.service || ALL}
              onValueChange={(value) =>
                patch("service", value === ALL ? "" : String(value ?? ""))
              }
            >
              <SelectTrigger id="map-service" className="h-10 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t("map.allServices")}</SelectItem>
                {(places.data?.categories ?? []).map((category) => (
                  <SelectItem key={category.id} value={category.name}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="map-rating">{t("map.rating")}</Label>
            <Select
              value={filters.minRating || ALL}
              onValueChange={(value) =>
                patch("minRating", value === ALL ? "" : String(value ?? ""))
              }
            >
              <SelectTrigger id="map-rating" className="h-10 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t("map.anyRating")}</SelectItem>
                {[4, 4.5, 4.8].map((rating) => (
                  <SelectItem key={rating} value={String(rating)}>
                    ★ {rating}+
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="map-radius">{t("map.radius")}</Label>
            <Select
              value={filters.radius || ALL}
              onValueChange={(value) => patch("radius", value === ALL ? "" : String(value ?? ""))}
            >
              <SelectTrigger id="map-radius" className="h-10 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t("map.radius.any")}</SelectItem>
                {RADII.map((km) => (
                  <SelectItem key={km} value={String(km)}>
                    {km} km
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="map-time">{t("map.timeWindow")}</Label>
            <Select
              value={filters.time || ALL}
              onValueChange={(value) => patch("time", value === ALL ? "" : String(value ?? ""))}
            >
              <SelectTrigger id="map-time" className="h-10 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t("map.timeWindow.any")}</SelectItem>
                {TIME_WINDOWS.map((window) => (
                  <SelectItem key={window.value} value={window.value}>
                    {window.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="map-max-price">{t("map.maxPrice")}</Label>
            <Input
              id="map-max-price"
              type="number"
              min={0}
              step={10000}
              value={filters.maxPrice}
              onChange={(event) => patch("maxPrice", event.target.value)}
              placeholder={t("map.maxPrice")}
              className="h-10"
            />
          </div>
          <div className="col-span-full flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <div className="flex items-center gap-2">
              <Checkbox
                id="map-verified"
                checked={filters.verified}
                onCheckedChange={(value) => patch("verified", value === true)}
              />
              <Label htmlFor="map-verified" className="cursor-pointer font-normal">
                <T k="map.verified" />
              </Label>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="map-open-now"
                checked={filters.openNow}
                onCheckedChange={(value) => patch("openNow", value === true)}
              />
              <Label htmlFor="map-open-now" className="cursor-pointer font-normal">
                <T k="map.availableNow" />
              </Label>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void refetch()}
              className="border-brand hover:bg-brand/10"
            >
              <T k="map.refresh" />
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={resetFilters}>
              <T k="map.reset" />
            </Button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2" aria-live="polite">
        <p className="text-sm text-muted-foreground">
          {t("map.results").replace("{n}", String(results.length))}
          <span className="font-medium tabular-nums text-foreground">{results.length}</span>
        </p>
        {chips.map((chip) => (
          <Button
            key={chip.id}
            type="button"
            size="xs"
            variant="outline"
            onClick={chip.clear}
            aria-label={`${t("common.remove")} ${chip.label}`}
            className="h-6 gap-1 rounded-full px-2 font-normal"
          >
            {chip.label}
            <X className="size-3" aria-hidden />
          </Button>
        ))}
        {chips.length > 0 ? (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={resetFilters}
            className="h-6 px-2 font-normal text-brand-strong"
          >
            <T k="map.reset" />
          </Button>
        ) : null}
      </div>

      <div className="flex gap-1 rounded-lg border border-border bg-card p-1 lg:hidden">
        {(["map", "list"] as const).map((mode) => (
          <Button
            key={mode}
            type="button"
            size="sm"
            variant={viewMode === mode ? "secondary" : "ghost"}
            aria-pressed={viewMode === mode}
            className="flex-1 font-normal"
            onClick={() => setViewMode(mode)}
          >
            <T k={mode === "map" ? "map.showMap" : "map.list"} />
          </Button>
        ))}
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className={viewMode === "list" ? "hidden lg:block" : "block"}>
          <MapCanvas
            center={mapCenter}
            points={points}
            selected={hovered ?? selected}
            onSelect={handleMarkerSelect}
            onMove={onMove}
            onLocate={onLocate}
            radiusKm={radius || undefined}
            radiusCenter={searchOrigin}
            onSearchArea={searchThisArea}
            searchAreaActive={Boolean(appliedBounds)}
            canSearchArea={Boolean(bounds)}
          />
        </div>

        <div
          className={cn(
            "space-y-3 pb-20 lg:max-h-[600px] lg:overflow-y-auto lg:pb-0",
            viewMode === "map" && "hidden lg:block",
          )}
        >
          {error ? <ErrorState fallback={t("map.loadError")} onRetry={() => void refetch()} /> : null}
          {isLoading ? <LoadingRows count={4} rowClassName="h-24 w-full" /> : null}
          {!isLoading && !error && results.length === 0 ? (
            <EmptyState description={<T k="search.empty" />} />
          ) : null}
          {isFetching && !isLoading ? (
            <p className="text-xs text-muted-foreground">{t("common.loading")}</p>
          ) : null}
          {results.map((row) => (
            <article
              key={`${row.kind}-${row.id}`}
              ref={(node) => {
                if (node) cardRefs.current.set(row.id, node);
                else cardRefs.current.delete(row.id);
              }}
              onMouseEnter={() => setHovered(row.id)}
              onMouseLeave={() => setHovered(null)}
              className={cn(
                "rounded-xl border bg-card p-3 transition-colors",
                hovered === row.id || selected === row.id ? "border-brand/60" : "border-border",
              )}
            >
              <Link
                href={profileHref(row.slug || row.id)}
                onClick={() => setSelected(row.id)}
                className="block space-y-3"
              >
                <div className="flex items-center gap-3">
                  {row.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imageUrl(row.photo)}
                      alt=""
                      className="size-11 rounded-lg border border-border object-cover"
                    />
                  ) : null}
                  <div className="min-w-0">
                    <p className="truncate font-medium">{row.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {row.subtitle} · {row.city}
                      {row.district ? `, ${row.district}` : ""}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span className="tabular-nums">★ {row.rating || "—"}</span>
                  <span className="tabular-nums">
                    {row.reviews} <T k="map.reviews" />
                  </span>
                  <span className="font-medium text-foreground tabular-nums">
                    {formatPrice(row.price)}
                  </span>
                  {row.distance > 0 ? (
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Navigation className="size-3" aria-hidden />
                      {row.distance} km
                    </span>
                  ) : null}
                  {row.next ? (
                    <span className="col-span-2 tabular-nums">
                      <T k="map.next" />: {timeLabel(row.next.start)}
                    </span>
                  ) : null}
                </div>
              </Link>
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-2">
                {row.lat && row.lng ? (
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${row.lat}&mlon=${row.lng}#map=17/${row.lat}/${row.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-brand-strong hover:underline"
                  >
                    <MapPin className="size-3" aria-hidden />
                    <T k="map.directions" />
                  </a>
                ) : (
                  <span />
                )}
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  render={<Link href={profileHref(row.slug || row.id)} />}
                  className="border-brand text-brand-strong hover:bg-brand/10"
                >
                  <T k="common.book" />
                </Button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
