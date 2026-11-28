"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronDown, MapPin, Navigation, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";

import { T } from "@/components/i18n/t";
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

import { MapCanvas, type MapPoint } from "./map-canvas";

type Bounds = { north: number; south: number; east: number; west: number };
type Coords = { lat: number; lng: number };

const SORTS = ["recommended", "nearest", "rating", "price", "soonest", "reviews"] as const;

export function MapView({ initialQ = "" }: { initialQ?: string }) {
  const t = useT();
  const [filters, setFilters] = useState({
    q: initialQ,
    type: "all",
    city: "",
    service: "",
    maxPrice: "",
    minRating: "",
    sort: "recommended" as (typeof SORTS)[number],
    verified: false,
    openNow: false,
  });
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const [searchArea, setSearchArea] = useState(false);
  const [coords, setCoords] = useState<Coords | null>(null);
  const [viewMode, setViewMode] = useState<"map" | "list">("map");
  const [filtersOpen, setFiltersOpen] = useState(false);

  // A stable callback that ignores identical bounds prevents the map from
  // re-rendering in a loop when it publishes its viewport.
  const onMove = useCallback((next: Bounds) => {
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
    setSearchArea(false);
    setFilters((current) => ({ ...current, sort: "nearest" }));
  }, []);

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (filters.q) params.set("q", filters.q);
    if (filters.type !== "all") params.set("type", filters.type);
    if (filters.city) params.set("city", filters.city);
    if (filters.service) params.set("service", filters.service);
    if (filters.maxPrice) params.set("maxPrice", filters.maxPrice);
    if (filters.minRating) params.set("minRating", filters.minRating);
    if (filters.verified) params.set("verified", "1");
    if (filters.openNow) params.set("open", "1");
    if (coords) {
      params.set("lat", String(coords.lat));
      params.set("lng", String(coords.lng));
    }
    if (filters.sort !== "recommended" || coords) {
      params.set("sort", filters.sort);
    }
    const suffix = params.toString();
    return `/api/search${suffix ? `?${suffix}` : ""}`;
  }, [filters, coords]);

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

  // "Search this area" is a real bounding box, not just a re-sort.
  const results = useMemo(() => {
    const rows = data?.results ?? [];
    if (!searchArea || !bounds) return rows;
    return rows.filter(
      (row) =>
        row.lat >= bounds.south &&
        row.lat <= bounds.north &&
        row.lng >= bounds.west &&
        row.lng <= bounds.east,
    );
  }, [data, searchArea, bounds]);

  const points: MapPoint[] = results
    .filter((row) => row.lat && row.lng)
    .map((row) => ({
      id: row.id,
      lat: row.lat,
      lng: row.lng,
      label: row.name,
      kind: row.kind,
    }));

  const selectedRow = results.find((row) => row.id === selected) ?? null;
  const center = selectedRow
    ? { lat: selectedRow.lat, lng: selectedRow.lng }
    : coords ??
      (points[0] ? { lat: points[0].lat, lng: points[0].lng } : { lat: 41.311, lng: 69.24 });

  function patch<K extends keyof typeof filters>(key: K, value: (typeof filters)[K]) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  const collapsedCount =
    Number(filters.type !== "all") +
    Number(Boolean(filters.city)) +
    Number(Boolean(filters.service)) +
    Number(Boolean(filters.maxPrice)) +
    Number(Boolean(filters.minRating)) +
    Number(filters.verified) +
    Number(filters.openNow) +
    Number(searchArea);

  function resetFilters() {
    setFilters((current) => ({
      ...current,
      type: "all",
      city: "",
      service: "",
      maxPrice: "",
      minRating: "",
      verified: false,
      openNow: false,
    }));
    setSearchArea(false);
  }

  // A Select value of "" is the placeholder, so "all" filters use a sentinel.
  const ALL = "__all__";

  return (
    <div className="space-y-4">
      <div className="grid gap-2 rounded-xl border border-border bg-card p-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input
          value={filters.q}
          onChange={(event) => patch("q", event.target.value)}
          placeholder={t("search.placeholder")}
          aria-label={t("search.placeholder")}
          className="h-10 lg:col-span-2"
        />
        <Select
          value={filters.sort}
          onValueChange={(value) =>
            patch("sort", value as (typeof SORTS)[number])
          }
        >
          <SelectTrigger
            aria-label={t("map.sort")}
            className="h-10 w-full lg:col-span-2"
          >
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
          aria-expanded={filtersOpen}
          aria-controls="map-more-filters"
          onClick={() => setFiltersOpen((open) => !open)}
          className="col-span-full h-10 w-full justify-between gap-2 px-3 font-normal lg:hidden"
        >
          <span className="flex items-center gap-2">
            <SlidersHorizontal className="size-4 text-brand-strong" aria-hidden />
            {t("map.filters").replace("{n}", String(collapsedCount))}
          </span>
          <ChevronDown
            className={cn("size-4 transition-transform", filtersOpen && "rotate-180")}
            aria-hidden
          />
        </Button>
        <div
          id="map-more-filters"
          className={cn(
            "col-span-full grid gap-2 sm:grid-cols-2 lg:grid-cols-4",
            !filtersOpen && "hidden lg:grid",
          )}
        >
          <Select
            value={filters.type}
            onValueChange={(value) => patch("type", String(value ?? "all"))}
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
          <Select
            value={filters.city || ALL}
            onValueChange={(value) =>
              patch("city", value === ALL ? "" : String(value ?? ""))
            }
          >
            <SelectTrigger aria-label={t("map.allCities")} className="h-10 w-full">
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
          <Select
            value={filters.service || ALL}
            onValueChange={(value) =>
              patch("service", value === ALL ? "" : String(value ?? ""))
            }
          >
            <SelectTrigger aria-label={t("map.allServices")} className="h-10 w-full">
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
          <Select
            value={filters.minRating || ALL}
            onValueChange={(value) =>
              patch("minRating", value === ALL ? "" : String(value ?? ""))
            }
          >
            <SelectTrigger aria-label={t("map.rating")} className="h-10 w-full">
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
          <Input
            type="number"
            min={0}
            step={10000}
            value={filters.maxPrice}
            onChange={(event) => patch("maxPrice", event.target.value)}
            placeholder={t("map.maxPrice")}
            aria-label={t("map.maxPrice")}
            className="h-10"
          />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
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
            <div className="flex items-center gap-2">
              <Checkbox
                id="map-search-area"
                checked={searchArea}
                onCheckedChange={(value) => setSearchArea(value === true)}
              />
              <Label htmlFor="map-search-area" className="cursor-pointer font-normal">
                <T k="map.searchArea" />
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
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={resetFilters}
            >
              <T k="map.reset" />
            </Button>
          </div>
        </div>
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

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className={viewMode === "list" ? "hidden lg:block" : "block"}>
          <MapCanvas
            center={center}
            points={points}
            selected={hovered ?? selected}
            onSelect={setSelected}
            onMove={onMove}
            onLocate={onLocate}
          />
        </div>

        <div
          className={`space-y-3 lg:max-h-[600px] lg:overflow-y-auto ${
            viewMode === "map" ? "hidden lg:block" : "block"
          }`}
        >
          {error ? <ErrorState fallback={t("map.loadError")} /> : null}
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
              onMouseEnter={() => setHovered(row.id)}
              onMouseLeave={() => setHovered(null)}
              className={`rounded-xl border bg-card p-3 transition-colors ${
                hovered === row.id || selected === row.id
                  ? "border-brand/60"
                  : "border-border"
              }`}
            >
              <Link
                href={
                  row.kind === "shop"
                    ? `/shop/${row.slug || row.id}`
                    : `/barbers/${row.slug || row.id}`
                }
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
              {row.lat && row.lng ? (
                <a
                  href={`https://www.openstreetmap.org/?mlat=${row.lat}&mlon=${row.lng}#map=17/${row.lat}/${row.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1 border-t border-border pt-2 text-xs font-medium text-brand-strong hover:underline"
                >
                  <MapPin className="size-3" aria-hidden />
                  <T k="map.directions" />
                </a>
              ) : null}
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
