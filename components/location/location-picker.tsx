"use client";

import { useCallback, useMemo, useState } from "react";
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
  city: string;
  district: string;
  lat: number;
  lng: number;
  cityId?: string;
  districtId?: string;
  regionId?: string;
};

type PlacesResponse = {
  regions: Place[];
  cities: Place[];
  districts: Place[];
};

type GeocodeResponse = {
  city?: string;
  district?: string;
};

const DEFAULT_CENTER = { lat: 41.311, lng: 69.24 };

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

function matchPlace(places: Place[], value: string | undefined): Place | undefined {
  const needle = norm(value);
  if (!needle) return undefined;
  return (
    places.find((p) => norm(p.name) === needle) ??
    places.find((p) => norm(p.ru) === needle) ??
    places.find((p) => norm(p.en) === needle) ??
    places.find((p) => norm(p.id) === needle)
  );
}

function matchDistrict(
  districts: Place[],
  value: string | undefined,
  parentId: string | undefined,
): Place | undefined {
  const needle = norm(value);
  if (!needle) return undefined;
  const byName = (p: Place) =>
    norm(p.name) === needle ||
    norm(p.ru) === needle ||
    norm(p.en) === needle ||
    norm(p.id) === needle;
  if (parentId) {
    const scoped = districts.find((p) => p.parent === parentId && byName(p));
    if (scoped) return scoped;
  }
  return districts.find(byName);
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
  onPick?: (point: { lat: number; lng: number }) => void;
}) {
  const t = useT();
  const [geocodeState, setGeocodeState] = useState<"idle" | "loading" | "saved" | "error">("idle");

  const placesQuery = useQuery({
    queryKey: ["location-picker", "places"],
    queryFn: () => api<PlacesResponse>("/api/places"),
    staleTime: 10 * 60_000,
  });

  const places = placesQuery.data;
  const regions = useMemo(() => places?.regions ?? [], [places]);
  const cities = useMemo(() => places?.cities ?? [], [places]);
  const districts = useMemo(() => places?.districts ?? [], [places]);

  const selectedRegionId = value.regionId ?? "";
  const selectedCityId = value.cityId ?? "";
  const citiesFiltered = useMemo(
    () => (selectedRegionId ? cities.filter((c) => c.parent === selectedRegionId) : cities),
    [cities, selectedRegionId],
  );
  const districtsFiltered = useMemo(() => {
    if (selectedCityId) return districts.filter((d) => d.parent === selectedCityId);
    if (selectedRegionId) return districts.filter((d) => d.parent === selectedRegionId);
    return districts;
  }, [districts, selectedCityId, selectedRegionId]);

  const center = validPoint(value) ? { lat: value.lat, lng: value.lng } : DEFAULT_CENTER;
  const hasPin = validPoint(value);

  const savePoint = useCallback(
    async (point: { lat: number; lng: number }) => {
      onChange({ lat: point.lat, lng: point.lng });
      setGeocodeState("loading");
      try {
        const query = new URLSearchParams({ lat: String(point.lat), lng: String(point.lng) });
        const result = await api<GeocodeResponse>(`/api/geocode?${query.toString()}`);
        const city =
          matchPlace(cities, result.city) ??
          matchPlace(regions, result.city) ??
          matchPlace([...regions, ...cities], result.city);
        const parentId = city?.id;
        const district =
          matchDistrict(districts, result.district, parentId) ??
          matchDistrict(districts, result.city, parentId);
        onChange({
          city: city?.name ?? result.city?.trim() ?? value.city,
          district: district?.name ?? result.district?.trim() ?? "",
          cityId: city?.id,
          districtId: district?.id,
          regionId:
            city?.parent && regions.some((r) => r.id === city.parent)
              ? city.parent
              : city?.kind === "region"
                ? city.id
                : value.regionId,
          lat: point.lat,
          lng: point.lng,
        });
        setGeocodeState("saved");
      } catch (error) {
        console.error("[location-picker] reverse geocoding failed", error);
        onChange({ lat: point.lat, lng: point.lng });
        setGeocodeState("error");
      }
      onPick?.(point);
    },
    [cities, districts, onChange, onPick, regions, value.city, value.regionId],
  );

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-4">
        <label className="space-y-1 text-xs sm:col-span-1">
          <span className="text-muted-foreground">{t("location.regionLabel")}</span>
          <Select
            value={selectedRegionId || null}
            onValueChange={(v) => {
              const rid = !v || v === "__none__" ? "" : v;
              setGeocodeState("idle");
              onChange({
                regionId: rid || undefined,
                cityId: undefined,
                city: "",
                districtId: undefined,
                district: "",
                lat: 0,
                lng: 0,
              });
            }}
          >
            <SelectTrigger className="h-9 w-full">
              <SelectValue placeholder={t("location.selectRegion")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">{t("location.selectRegion")}</SelectItem>
              {regions.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <label className="space-y-1 text-xs sm:col-span-1">
          <span className="text-muted-foreground">{t("discovery.city")}</span>
          <Select
            value={selectedCityId || null}
            disabled={!selectedRegionId && cities.length > 50}
            onValueChange={(v) => {
              const cid = !v || v === "__none__" ? "" : v;
              const c = cities.find((x) => x.id === cid);
              setGeocodeState("idle");
              onChange({
                cityId: cid || undefined,
                city: c?.name ?? "",
                districtId: undefined,
                district: "",
                lat: 0,
                lng: 0,
              });
            }}
          >
            <SelectTrigger className="h-9 w-full">
              <SelectValue placeholder={t("location.selectCity")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">{t("location.selectCity")}</SelectItem>
              {citiesFiltered.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <label className="space-y-1 text-xs sm:col-span-1">
          <span className="text-muted-foreground">{t("location.districtLabel")}</span>
          <Select
            value={value.districtId || null}
            disabled={false}
            onValueChange={(v) => {
              const did = !v || v === "__none__" ? "" : v;
              const d = districts.find((x) => x.id === did);
              setGeocodeState("idle");
              onChange({ districtId: did || undefined, district: d?.name ?? "", lat: 0, lng: 0 });
            }}
          >
            <SelectTrigger className="h-9 w-full">
              <SelectValue placeholder={t("location.selectDistrict")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">{t("location.selectDistrict")}</SelectItem>
              {districtsFiltered.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <div className="flex items-end sm:col-span-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 w-full text-xs"
            onClick={() => {
              setGeocodeState("idle");
              onChange({
                regionId: undefined,
                cityId: undefined,
                city: "",
                districtId: undefined,
                district: "",
                lat: 0,
                lng: 0,
              });
            }}
          >
            {t("common.clear")}
          </Button>
        </div>
      </div>
      <div className={compact ? "h-[220px] sm:h-[250px]" : "h-[280px] sm:h-[340px]"}>
        <MapCanvas
          center={center}
          points={[]}
          onLocate={(point) => void savePoint(point)}
          onCenterSelect={(point) => void savePoint(point)}
          centerSelectLabel={t("location.useMapCenter")}
        />
      </div>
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
