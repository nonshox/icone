"use client";

import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { MapCanvas } from "@/components/map/map-canvas";
import { ErrorState } from "@/components/ui/app-state";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api } from "@/lib/api/client";
import type { Place } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/use-t";
import { useLocaleStore } from "@/lib/store/locale";

export type LocationValue = {
  city: string;
  district: string;
  lat: number;
  lng: number;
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

export function LocationPicker({
  value,
  onChange,
}: {
  value: LocationValue;
  onChange: (patch: Partial<LocationValue>) => void;
}) {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const [geocodeState, setGeocodeState] = useState<"idle" | "loading" | "saved" | "error">(
    "idle",
  );
  const placesQuery = useQuery({
    queryKey: ["location-picker", "places"],
    queryFn: () => api<PlacesResponse>("/api/places"),
    staleTime: 10 * 60_000,
  });

  const places = placesQuery.data;
  const locationOptions = useMemo(
    () =>
      [...(places?.regions ?? []), ...(places?.cities ?? [])].sort(
        (a, b) => a.sort - b.sort || a.name.localeCompare(b.name),
      ),
    [places],
  );
  const cityPlace = locationOptions.find((place) => place.name === value.city);
  const selectedRegion =
    cityPlace?.kind === "region"
      ? cityPlace
      : cityPlace?.parent
        ? places?.regions.find((place) => place.id === cityPlace.parent)
        : undefined;
  const districtParent = selectedRegion ?? cityPlace;
  const districtOptions = (places?.districts ?? []).filter(
    (place) => place.parent === districtParent?.id,
  );
  const selectedDistrict = districtOptions.find(
    (place) => place.name === value.district,
  );
  const selectedCenter =
    selectedDistrict && validPoint(selectedDistrict)
      ? selectedDistrict
      : cityPlace && validPoint(cityPlace)
        ? cityPlace
        : selectedRegion && validPoint(selectedRegion)
          ? selectedRegion
          : DEFAULT_CENTER;
  const center = validPoint(value) ? { lat: value.lat, lng: value.lng } : selectedCenter;
  const hasPin = validPoint(value);

  const savePoint = useCallback(
    async (point: { lat: number; lng: number }) => {
      onChange(point);
      setGeocodeState("loading");

      try {
        const query = new URLSearchParams({
          lat: String(point.lat),
          lng: String(point.lng),
        });
        const result = await api<GeocodeResponse>(`/api/geocode?${query.toString()}`);
        const city = locationOptions.find((place) => place.name === result.city);
        const region =
          city?.kind === "region"
            ? city
            : city?.parent
              ? places?.regions.find((place) => place.id === city.parent)
              : undefined;
        const district = (places?.districts ?? []).find(
          (place) =>
            place.name === result.district &&
            place.parent === (region ?? city)?.id,
        );

        if (city) {
          onChange({
            city: city.name,
            district: district?.name ?? "",
            lat: point.lat,
            lng: point.lng,
          });
        }
        setGeocodeState("saved");
      } catch (error) {
        console.error("[location-picker] reverse geocoding failed", error);
        setGeocodeState("error");
      }
    },
    [locationOptions, onChange, places],
  );

  if (placesQuery.isError) {
    return (
      <ErrorState
        fallback={t("location.placesError")}
        onRetry={() => void placesQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">{t("location.pinHint")}</p>

      {placesQuery.isPending ? (
        <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>{t("location.regionLabel")}</Label>
            <Select
              value={cityPlace?.id ?? null}
              onValueChange={(id) => {
                const next = locationOptions.find((place) => place.id === id);
                if (!next) return;
                onChange({
                  city: next.name,
                  district: "",
                  lat: 0,
                  lng: 0,
                });
                setGeocodeState("idle");
              }}
            >
              <SelectTrigger aria-label={t("location.regionLabel")}>
                <SelectValue placeholder={t("location.selectRegion")} />
              </SelectTrigger>
              <SelectContent>
                {locationOptions.map((place) => (
                  <SelectItem key={place.id} value={place.id}>
                    {locale === "uz" ? place.name : place[locale] || place.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>{t("location.districtLabel")}</Label>
            <Select
              value={selectedDistrict?.id ?? null}
              disabled={!districtOptions.length}
              onValueChange={(id) => {
                const next = districtOptions.find((place) => place.id === id);
                if (!next) return;
                onChange({ district: next.name, lat: 0, lng: 0 });
                setGeocodeState("idle");
              }}
            >
              <SelectTrigger aria-label={t("location.districtLabel")}>
                <SelectValue placeholder={t("location.selectDistrict")} />
              </SelectTrigger>
              <SelectContent>
                {districtOptions.map((place) => (
                  <SelectItem key={place.id} value={place.id}>
                    {locale === "uz" ? place.name : place[locale] || place.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      <MapCanvas
        center={center}
        points={[]}
        onLocate={(point) => void savePoint(point)}
        onCenterSelect={(point) => void savePoint(point)}
        centerSelectLabel={t("location.useMapCenter")}
      />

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
