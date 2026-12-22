"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";

import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api/client";
import type { Place } from "@/lib/domain/types";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const MapCanvas = dynamic(() => import("@/components/map/map-canvas").then((m) => m.MapCanvas), {
  ssr: false,
});

export type LocationValue = {
  /** The one stored address key: the most specific place id. */
  placeId: string;
  lat: number;
  lng: number;
};

type PlacesResponse = {
  regions: Place[];
  cities: Place[];
  districts: Place[];
};

type GeocodeResponse = {
  region?: string;
  regionId?: string;
  city?: string;
  cityId?: string;
  district?: string;
  districtId?: string;
  label?: string;
};

const DEFAULT_CENTER = { lat: 41.311, lng: 69.24 };

/** Official place names end in a generic tail; the kind chip gives it back. */
const GENERIC_NAME = /\s+(shahri|shahar|tumani|tuman|viloyati|viloyat|respublikasi)$/i;

function shortName(place: Place): string {
  return place.name.replace(GENERIC_NAME, "").trim() || place.name;
}

function kindLabelKey(place: Place): string {
  if (/tuman|rayon/i.test(place.name)) return "location.kindDistrict";
  if (/shahar|city/i.test(place.name)) return "location.kindCity";
  if (/viloyat|region|respublika/i.test(place.name)) return "location.kindRegion";
  if (place.kind === "district") return "location.kindDistrict";
  if (place.kind === "city") return "location.kindCity";
  return "location.kindRegion";
}

function validPoint(point: { lat: number; lng: number }): boolean {
  return (
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lng) &&
    point.lat !== 0 &&
    point.lng !== 0 &&
    Math.abs(point.lat) <= 90 &&
    Math.abs(point.lng) <= 180
  );
}

function norm(value: string | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

/** Exact names only: ids from the server are authoritative, names are legacy. */
function matchPlace(
  places: Place[],
  value: string | undefined,
  parentId?: string,
): Place | undefined {
  const needle = norm(value);
  if (!needle) return undefined;
  const pool = parentId ? places.filter((place) => place.parent === parentId) : places;
  const named = (place: Place) =>
    norm(place.name) === needle || norm(place.ru) === needle || norm(place.en) === needle;
  return pool.find(named) ?? pool.find((place) => norm(place.id) === needle);
}

/** Region / city / district of one place, walking up the hierarchy. */
function chainFor(place: Place | undefined, byId: Map<string, Place>) {
  if (!place) return { region: undefined, city: undefined, district: undefined };
  const parent = place.parent ? byId.get(place.parent) : undefined;
  if (place.kind === "region") {
    return { region: place, city: undefined, district: undefined };
  }
  if (place.kind === "city") {
    return { region: parent, city: place, district: undefined };
  }
  if (parent?.kind === "city") {
    return {
      region: parent.parent ? byId.get(parent.parent) : undefined,
      city: parent,
      district: place,
    };
  }
  return { region: parent, city: undefined, district: place };
}

/** First place that has real coordinates. */
function centerOf(places: Array<Place | null | undefined>): { lat: number; lng: number } | null {
  for (const place of places) {
    if (place && validPoint(place)) return { lat: place.lat, lng: place.lng };
  }
  return null;
}

export function LocationPicker({
  value,
  onChange,
  onPick,
  compact = false,
}: {
  value: LocationValue;
  onChange: (patch: Partial<LocationValue>) => void;
  compact?: boolean;
  /** Fired when a placement is picked so callers can persist it immediately. */
  /** Fires after reverse geocoding, with the resolved place so callers never
   *  persist coordinates against a stale place id. */
  onPick?: (point: { lat: number; lng: number; placeId: string }) => void;
}) {
  const t = useT();
  const [geocodeState, setGeocodeState] = useState<"idle" | "loading" | "saved" | "error">("idle");

  const placesQuery = useQuery({
    queryKey: ["places"],
    queryFn: () => api<PlacesResponse>("/api/places"),
    staleTime: 10 * 60_000,
  });

  const places = placesQuery.data;
  const regions = places?.regions ?? [];
  const cities = places?.cities ?? [];
  const districts = places?.districts ?? [];

  const byId = new Map<string, Place>();
  for (const place of [...regions, ...cities, ...districts]) byId.set(place.id, place);

  const chain = chainFor(value.placeId ? byId.get(value.placeId) : undefined, byId);
  const secondLevel = chain.region
    ? [
        ...cities.filter((city) => city.parent === chain.region!.id),
        ...districts.filter((district) => district.parent === chain.region!.id),
      ].sort((a, b) => shortName(a).localeCompare(shortName(b)))
    : [];
  const cityDistricts = chain.city
    ? districts.filter((district) => district.parent === chain.city!.id)
    : [];
  const secondValue = chain.city?.id ?? chain.district?.id ?? null;

  // A saved place without a pin should still be visible on the map.
  const center = validPoint(value)
    ? { lat: value.lat, lng: value.lng }
    : (centerOf([chain.district, chain.city, chain.region]) ?? DEFAULT_CENTER);

  async function savePoint(point: { lat: number; lng: number }) {
    onChange({ lat: point.lat, lng: point.lng });
    setGeocodeState("loading");
    let placeId = "";
    try {
      const query = new URLSearchParams({ lat: String(point.lat), lng: String(point.lng) });
      const result = await api<GeocodeResponse>(`/api/geocode?${query.toString()}`);
      const fallback =
        matchPlace(districts, result.district, result.cityId || result.regionId) ??
        matchPlace(districts, result.district) ??
        matchPlace(cities, result.city) ??
        matchPlace(regions, result.region);
      placeId = result.districtId || result.cityId || result.regionId || fallback?.id || "";
      onChange({ placeId, lat: point.lat, lng: point.lng });
      setGeocodeState("saved");
    } catch (error) {
      console.error("[location-picker] reverse geocoding failed", error);
      onChange({ lat: point.lat, lng: point.lng });
      setGeocodeState("error");
    }
    // Pass the resolved id explicitly: the parent's state update above is not
    // visible in its current render closure yet.
    onPick?.({ ...point, placeId });
  }

  function chooseRegion(id: string) {
    setGeocodeState("idle");
    onChange({ placeId: id, lat: 0, lng: 0 });
  }

  function chooseSecond(id: string) {
    const picked = byId.get(id);
    if (!picked) return;
    setGeocodeState("idle");
    onChange({ placeId: picked.id, lat: 0, lng: 0 });
  }

  function chooseDistrict(id: string) {
    setGeocodeState("idle");
    onChange({ placeId: id, lat: 0, lng: 0 });
  }

  function clear() {
    setGeocodeState("idle");
    onChange({ placeId: "", lat: 0, lng: 0 });
  }

  const hasPin = validPoint(value);
  const summary = [chain.region, chain.city, chain.district]
    .filter((place): place is Place => Boolean(place))
    .map(shortName)
    .join(" → ");

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="space-y-1 text-xs">
          <span className="text-muted-foreground">{t("location.regionLabel")}</span>
          <Select
            value={chain.region?.id ?? null}
            onValueChange={(next) => chooseRegion(next ?? "")}
          >
            <SelectTrigger className="h-9 w-full">
              <SelectValue placeholder={t("location.selectRegion")} />
            </SelectTrigger>
            <SelectContent>
              {regions.map((region) => (
                <SelectItem key={region.id} value={region.id}>
                  <span className="min-w-0 flex-1 truncate">{shortName(region)}</span>
                  <span className="shrink-0 text-[10px] text-muted-foreground">
                    {t(kindLabelKey(region))}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>

        {chain.region ? (
          <label className="space-y-1 text-xs">
            <span className="text-muted-foreground">{t("location.cityOrDistrict")}</span>
            <Select value={secondValue} onValueChange={(next) => chooseSecond(next ?? "")}>
              <SelectTrigger className="h-9 w-full">
                <SelectValue placeholder={t("location.selectCity")} />
              </SelectTrigger>
              <SelectContent>
                {secondLevel.map((place) => (
                  <SelectItem key={place.id} value={place.id}>
                    <span className="min-w-0 flex-1 truncate">{shortName(place)}</span>
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      {t(kindLabelKey(place))}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        ) : null}

        {cityDistricts.length > 0 ? (
          <label className="space-y-1 text-xs">
            <span className="text-muted-foreground">{t("location.districtLabel")}</span>
            <Select
              value={chain.district?.id ?? null}
              onValueChange={(next) => chooseDistrict(next ?? "")}
            >
              <SelectTrigger className="h-9 w-full">
                <SelectValue placeholder={t("location.selectDistrict")} />
              </SelectTrigger>
              <SelectContent>
                {cityDistricts.map((district) => (
                  <SelectItem key={district.id} value={district.id}>
                    <span className="min-w-0 flex-1 truncate">{shortName(district)}</span>
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      {t(kindLabelKey(district))}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 truncate text-xs text-muted-foreground">
          {summary || t("location.selectRegion")}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          className="h-6 px-1.5 font-normal"
          onClick={clear}
        >
          {t("common.clear")}
        </Button>
      </div>

      <div className={compact ? "h-[220px] sm:h-[250px]" : "h-[280px] sm:h-[340px]"}>
        <MapCanvas
          center={center}
          followCenter={!hasPin}
          points={[]}
          pin={hasPin ? { lat: value.lat, lng: value.lng } : null}
          onLocate={(point) => void savePoint(point)}
          onPickPoint={(point) => void savePoint(point)}
        />
      </div>

      {placesQuery.isError ? (
        <p role="alert" className="text-xs text-destructive">
          {t("location.placesError")}
        </p>
      ) : null}
      {geocodeState === "loading" ? (
        <p role="status" className="text-xs text-muted-foreground">
          {t("location.locating")}
        </p>
      ) : null}
      {hasPin && geocodeState === "saved" ? (
        <p role="status" className="text-xs text-brand-strong">
          {t("location.pinSaved")}
        </p>
      ) : null}
      {geocodeState === "error" ? (
        <p role="alert" className="text-xs text-destructive">
          {t("location.geocodeError")}
        </p>
      ) : null}
    </div>
  );
}
