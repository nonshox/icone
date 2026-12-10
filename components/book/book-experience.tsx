"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Search, SlidersHorizontal, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { T } from "@/components/i18n/t";
import { EmptyState, ErrorState, LoadingRows } from "@/components/ui/app-state";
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
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/lib/api/client";
import { saveLocationPreference } from "@/lib/client/location-preference";
import { useBookingSearch } from "@/lib/api/queries";
import { useShopDate } from "@/lib/client/date";
import type { SearchResult } from "@/lib/domain/discovery";
import { addDays, formatPrice, weekday } from "@/lib/domain/time";
import { useT } from "@/lib/i18n/use-t";
import { useBookingDraft } from "@/lib/store/booking-draft";

import { BookingForm } from "./booking-form";
import { DraftSync } from "./draft-sync";
import { ResultCard } from "./result-card";
import type { MapPoint } from "@/components/map/map-canvas";
import dynamic from "next/dynamic";
import { imageUrl } from "@/lib/client/files";

const MapCanvas = dynamic(
  () => import("@/components/map/map-canvas").then((m) => m.MapCanvas),
  { ssr: false },
);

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
  const [queryDraft, setQueryDraft] = useState<string | null>(null);
  const [maxPriceDraft, setMaxPriceDraft] = useState<string | null>(null);
  const regionIdParam = params.get("regionId") ?? "";
  const cityIdParam = params.get("cityId") ?? "";
  const regionsQ = useQuery({ queryKey: ["places","regions"], queryFn: () => api<{places:Array<{id:string;name:string;ru?:string;en?:string}>}>("/api/places?kind=region").then(r=>r.places) });
  const citiesQ = useQuery({ queryKey: ["places","children",regionIdParam], queryFn: () => api<{places:Array<{id:string;name:string}>}>(`/api/places?parent=${encodeURIComponent(regionIdParam)}`).then(r=>r.places), enabled: !!regionIdParam });
  const cityIdParam2 = cityIdParam;
  const districtsQ = useQuery({ queryKey: ["places","children",cityIdParam2], queryFn: () => api<{places:Array<{id:string;name:string}>}>(`/api/places?parent=${encodeURIComponent(cityIdParam2)}`).then(r=>r.places), enabled: !!cityIdParam2 });
  const opened = useRef(false);

  const qParam = params.get("q") ?? "";
  const sort = SORTS.includes(params.get("sort") as (typeof SORTS)[number])
    ? (params.get("sort") as (typeof SORTS)[number])
    : "recommended";
  const dateParam = params.get("date") ?? "";
  const fromParam = params.get("from") ?? "";
  const toParam = params.get("to") ?? "";
  const timeWindow = fromParam && toParam ? `${fromParam}-${toParam}` : "";

  const shopDate = useShopDate();
  const days = useMemo(
    () => (shopDate ? Array.from({ length: 14 }, (_, index) => addDays(shopDate, index)) : []),
    [shopDate],
  );
  const daysRef = useRef<HTMLDivElement | null>(null);
  function scrollDays() {
    daysRef.current?.scrollBy({ left: 220, behavior: "smooth" });
  }

  const queryValue = queryDraft ?? qParam;
  const serviceParam = params.get("service");
  const serviceLabel = serviceParam
    ? CATEGORY_KEYS[serviceParam]
      ? t(CATEGORY_KEYS[serviceParam])
      : serviceParam
    : t("map.allServices");
  const selectedTimeWindow = TIME_WINDOWS.find((window) => window.value === timeWindow);
  const timeWindowLabel = selectedTimeWindow ? t(selectedTimeWindow.key) : t("map.timeWindow.any");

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
  const results = useMemo(() => resultsQuery.data ?? [], [resultsQuery.data]);
  const [selectedPoint, setSelectedPoint] = useState<string | null>(null);
  const [showMap, setShowMap] = useState(false);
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
      }));
  }, [results]);

  const mapCenter = useMemo(() => {
    if (mapCenterOverride) return mapCenterOverride;
    const latParam = Number(params.get("lat"));
    const lngParam = Number(params.get("lng"));
    if (
      Number.isFinite(latParam) &&
      Number.isFinite(lngParam) &&
      latParam !== 0 &&
      lngParam !== 0
    ) {
      return { lat: latParam, lng: lngParam };
    }
    if (mapPoints.length > 0) {
      const lat = mapPoints.reduce((s, p) => s + p.lat, 0) / mapPoints.length;
      const lng = mapPoints.reduce((s, p) => s + p.lng, 0) / mapPoints.length;
      return { lat, lng };
    }
    return { lat: 41.311, lng: 69.279 };
  }, [mapCenterOverride, params, mapPoints]);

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
    const next = new URLSearchParams(params.toString());
    const target = result.slug || result.id;
    const sameTarget = next.get("barber") === target;
    next.delete("business");
    next.delete("branch");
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
    router.replace(next.toString() ? `/book?${next.toString()}` : "/book", { scroll: false });
  }

  const chips: Array<{ id: string; label: string; clear: () => void }> = [];
  const chip = (id: string, label: string, clear: () => void) => chips.push({ id, label, clear });
  if (params.get("city")) {
  }
  if (params.get("district")) {
  }
  if (params.get("locality")) {
  }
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
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                id="book-q"
                type="text"
                inputMode="search"
                autoComplete="off"
                value={queryValue}
                onChange={(event) => setQueryDraft(event.target.value)}
                placeholder={t("discovery.searchPlaceholder")}
                aria-label={t("discovery.searchLabel")}
                className="h-10 rounded-xl border-border/80 bg-card pr-9 pl-9 text-sm "
              />
              {queryValue ? (
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label={t("common.remove")}
                  onClick={() => setQueryDraft("")}
                  className="absolute top-1/2 right-1.5 size-7 -translate-y-1/2 rounded-full"
                >
                  <X aria-hidden />
                </Button>
              ) : null}
            </div>
            <Button
              type="button"
              size="sm"
              variant={chips.length > 0 ? "secondary" : "outline"}
              aria-label={t("map.filters").replace("{n}", String(chips.length))}
              onClick={() => setFiltersOpen(true)}
              className="h-10 shrink-0 gap-1.5 rounded-xl px-3"
            >
              <SlidersHorizontal className="size-4" aria-hidden />
              <span className="hidden sm:inline">
                {t("map.filters").replace("{n}", String(chips.length))}
              </span>
              {chips.length > 0 ? (
                <span className="tabular-nums text-xs">{chips.length}</span>
              ) : null}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={showMap ? "secondary" : "outline"}
              onClick={() => setShowMap((v) => !v)}
              className="h-10 shrink-0 rounded-xl px-3 lg:hidden"
            >
              <T k={showMap ? "map.hideMap" : "map.showMap"} />
            </Button>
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
                <div className="space-y-1.5">
                  <Label htmlFor="book-region">{t("location.regionLabel")}</Label>
                  <Select
                    value={regionIdParam || ALL}
                    onValueChange={(value) => {
                      if (value === ALL) patchParams({ regionId: null, cityId: null, districtId: null, city: null, district: null });
                      else patchParams({ regionId: value, cityId: null, districtId: null, city: null, district: null });
                    }}
                  >
                    <SelectTrigger id="book-region" className="h-9 w-full">
                      <SelectValue>{regionIdParam ? (regionsQ.data?.find((r) => r.id === regionIdParam)?.name ?? t("discovery.anyCity")) : t("discovery.anyCity")}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL}>{t("discovery.anyCity")}</SelectItem>
                      {(regionsQ.data ?? []).map((r) => (
                        <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="book-city">{t("discovery.city")}</Label>
                  <Select
                    value={cityIdParam || ALL}
                    onValueChange={(value) => {
                      if (value === ALL) patchParams({ cityId: null, districtId: null, city: null, district: null });
                      else patchParams({ cityId: value, districtId: null, city: null, district: null });
                    }}
                    disabled={!regionIdParam}
                  >
                    <SelectTrigger id="book-city" className="h-9 w-full">
                      <SelectValue>{cityIdParam ? (citiesQ.data?.find((c) => c.id === cityIdParam)?.name ?? t("discovery.anyCity")) : t("discovery.anyCity")}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL}>{t("discovery.anyCity")}</SelectItem>
                      {(citiesQ.data ?? []).map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="book-district">{t("location.districtLabel")}</Label>
                  <Select
                    value={params.get("districtId") || ALL}
                    onValueChange={(value) => {
                      if (value === ALL) patchParams({ districtId: null, district: null });
                      else patchParams({ districtId: value, district: null });
                    }}
                    disabled={!cityIdParam}
                  >
                    <SelectTrigger id="book-district" className="h-9 w-full">
                      <SelectValue>{params.get("districtId") ? (districtsQ.data?.find((d) => d.id === params.get("districtId"))?.name ?? t("discovery.anyDistrict")) : t("discovery.anyDistrict")}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL}>{t("discovery.anyDistrict")}</SelectItem>
                      {(districtsQ.data ?? []).map((d) => (
                        <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="book-service">
                    <T k="map.allServices" />
                  </Label>
                  <Select
                    value={params.get("service") || ALL}
                    onValueChange={(value) =>
                      patchParams({ service: value === ALL ? null : value })
                    }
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
                  <Label htmlFor="book-time">
                    <T k="map.timeWindow" />
                  </Label>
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
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="book-sort">
                    <T k="map.sort" />
                  </Label>
                  <Select
                    value={sort}
                    onValueChange={(value) =>
                      patchParams({ sort: value === "recommended" ? null : value })
                    }
                  >
                    <SelectTrigger id="book-sort" className="h-9 w-full">
                      <SelectValue>{t(`map.sort.${sort}`)}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {SORTS.map((key) => (
                        <SelectItem key={key} value={key}>
                          {t(`map.sort.${key}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {chips.length > 0 ? (
                <div className="border-t border-border px-5 py-3">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-full rounded-xl"
                    onClick={() => {
                      resetFilters();
                      setFiltersOpen(false);
                    }}
                  >
                    <T k="map.reset" />
                  </Button>
                </div>
              ) : null}
            </DialogContent>
          </Dialog>

          <div className="flex items-center gap-2">
            <div
              ref={daysRef}
              className="flex min-w-0 flex-1 flex-nowrap items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              aria-live="polite"
            >
              <Button
                type="button"
                size="sm"
                variant={dateParam ? "outline" : "secondary"}
                aria-pressed={!dateParam}
                onClick={() => chooseDate("")}
                className="h-8 shrink-0 rounded-lg px-2.5"
              >
                <T k="common.all" />
              </Button>
              {days.map((day, index) => {
                const visible =
                  index === 0
                    ? t("common.today")
                    : index === 1
                      ? t("common.tomorrow")
                      : `${t(`day.${weekday(day)}`).slice(0, 3)} ${Number(day.slice(8))}`;
                const full = `${t(`day.${weekday(day)}`)} ${day}`;
                return (
                  <div key={day} className="contents">
                    {index === 7 ? (
                      <span className="shrink-0 px-1 text-[11px] font-medium text-muted-foreground">
                        {t("common.nextWeek")}
                      </span>
                    ) : null}
                    <Button
                      type="button"
                      size="sm"
                      variant={dateParam === day ? "secondary" : "ghost"}
                      aria-pressed={dateParam === day}
                      aria-label={`${visible} · ${full}`}
                      onClick={() => chooseDate(day)}
                      className="h-8 shrink-0 rounded-lg px-2.5 text-xs tabular-nums"
                    >
                      {visible}
                    </Button>
                  </div>
                );
              })}
            </div>
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label={t("common.nextWeek")}
              onClick={scrollDays}
              className="h-8 w-8 shrink-0 rounded-lg"
            >
              <ChevronRight className="size-4" aria-hidden />
            </Button>
            <Button
              type="button"
              size="sm"
              variant={params.get("open") === "1" ? "secondary" : "ghost"}
              aria-pressed={params.get("open") === "1"}
              onClick={() => patchParams({ open: params.get("open") === "1" ? null : "1" })}
              className="h-8 shrink-0 rounded-lg px-2.5 text-xs"
            >
              <T k="map.openNow" />
            </Button>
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

          <div className="space-y-3">
            {!showMap ? (
              <p className="text-xs text-muted-foreground tabular-nums">
                {resultsQuery.isLoading ? "" : `${results.length}`}
              </p>
            ) : null}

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
                  className="h-[calc(100dvh-13.5rem)] min-h-[360px] border-0 "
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
                <div className="grid gap-2.5">
                  {results.map((row) => (
                    <ResultCard key={row.id} result={row} onBook={() => openBooking(row)} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="hidden lg:block">
          <div className="sticky top-20">
            {mapPoints.length === 0 ? (
              <div className="grid aspect-square max-h-[calc(100dvh-8rem)] min-h-[420px] w-full place-items-center rounded-2xl border border-border bg-muted/20 px-6 text-center">
                <div>
                  <p className="text-sm font-medium"><T k="search.noMapTitle" /></p>
                  <p className="mt-1 text-sm text-muted-foreground"><T k="search.noMapBody" /></p>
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
                className="aspect-square h-auto max-h-[calc(100dvh-8rem)] min-h-[420px] w-full"
              />
            )}
          </div>
        </div>
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="flex w-full max-w-[560px] flex-col gap-0 p-0">
          <SheetHeader>
            <div className="min-w-0">
              <SheetTitle className="truncate">
                {activeResult?.name ?? <T k="booking.title" />}
              </SheetTitle>
              <SheetDescription>
                <T k="booking.subtitle" />
              </SheetDescription>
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
