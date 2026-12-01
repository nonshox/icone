"use client";

import { Crosshair, Loader2, MapPin } from "lucide-react";
import { useState } from "react";

import { T } from "@/components/i18n/t";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api/client";
import type { Place } from "@/lib/domain/types";
import { useLocaleStore } from "@/lib/store/locale";
import { useT } from "@/lib/i18n/use-t";

import type { DiscoveryFilters } from "./config";
import { ALL, RADII } from "./config";
import { nearestPlace, placeName } from "./geo";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

type Props = Pick<
  DiscoveryFilters,
  "city" | "district" | "label" | "lat" | "lng" | "radius"
> & {
  places: Place[];
  placesLoading: boolean;
  placesError: boolean;
  onReloadPlaces: () => void;
  onChange: (patch: Partial<DiscoveryFilters>) => void;
};

type GeocodeBody = {
  ok?: boolean;
  city?: string;
  district?: string;
  label?: string;
};

type LocateStatus = "idle" | "loading" | "found" | "fallback" | "error";

/** The location segment: device position first, manual pick always available. */
export function LocationControl({
  city,
  district,
  label,
  lat,
  lng,
  radius,
  places,
  placesLoading,
  placesError,
  onReloadPlaces,
  onChange,
}: Props) {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const [status, setStatus] = useState<LocateStatus>("idle");

  const display =
    label || placeName(city, district, places, locale) || t("discovery.anywhere");

  const cityPlace = places.find((place) => place.name === city);
  const selectedRegion =
    cityPlace?.kind === "region"
      ? cityPlace
      : cityPlace?.parent
        ? places.find((place) => place.id === cityPlace.parent && place.kind === "region")
        : undefined;
  const districtParent = selectedRegion ?? cityPlace;
  const districts = districtParent
    ? places.filter((place) => place.kind === "district" && place.parent === districtParent.id)
    : [];
  const regionOptions = places.filter((place) => place.kind === "region");
  const cityOptions = regionOptions.length
    ? [
        ...regionOptions,
        ...(cityPlace?.kind === "city" &&
        !regionOptions.some((place) => place.name === cityPlace.name)
          ? [cityPlace]
          : []),
      ]
    : places.filter((place) => place.kind === "city");
  const districtPlace = places.find(
    (place) => place.kind === "district" && place.name === district,
  );
  const fallbackCenter = districtPlace?.lat && districtPlace.lng
    ? districtPlace
    : selectedRegion ?? cityPlace;
  const radiusCenter =
    lat !== null &&
    lng !== null &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
    ? { lat, lng }
    : fallbackCenter && fallbackCenter.lat !== 0 && fallbackCenter.lng !== 0
      ? fallbackCenter
      : null;

  function locate() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatus("error");
      return;
    }
    setStatus("loading");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const point = { lat: coords.latitude, lng: coords.longitude };
        const params = new URLSearchParams({
          lat: String(point.lat),
          lng: String(point.lng),
        });
        try {
          const result = await api<GeocodeBody>(`/api/geocode?${params.toString()}`);
          const nextCity = result.city ?? "";
          const nextDistrict = result.district ?? "";
          const nextLabel =
            result.label?.trim() ||
            placeName(nextCity, nextDistrict, places, locale) ||
            t("discovery.anywhere");
          onChange({
            city: nextCity,
            district: nextDistrict,
            label: nextLabel,
            lat: point.lat,
            lng: point.lng,
          });
          setStatus("found");
        } catch {
          const nearest = nearestPlace(point, places);
          onChange({
            city: nearest.city,
            district: nearest.district,
            label:
              placeName(nearest.city, nearest.district, places, locale) ||
              t("discovery.anywhere"),
            lat: point.lat,
            lng: point.lng,
          });
          setStatus("fallback");
        }
      },
      () => setStatus("error"),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 },
    );
  }

  function pickCity(value: string | null) {
    const next = value ?? "";
    const selected = cityOptions.find((place) => place.name === next);
    const selectedRegion =
      selected?.kind === "region"
        ? selected
        : selected?.parent
          ? places.find((place) => place.id === selected.parent && place.kind === "region")
          : undefined;
    const center =
      next === ALL
        ? lat !== null && lng !== null
          ? { lat, lng }
          : null
        : selectedRegion ?? selected;
    onChange({
      city: next === ALL ? "" : next,
      district: "",
      label: "",
      lat: center?.lat || null,
      lng: center?.lng || null,
    });
    setStatus("idle");
  }

  function pickDistrict(value: string | null) {
    const next = value ?? "";
    const selected = districts.find((place) => place.name === next);
    const center = selected?.lat && selected.lng ? selected : selectedRegion ?? cityPlace;
    onChange({
      district: next === ALL ? "" : next,
      label: "",
      lat: next === ALL ? lat : center?.lat || lat,
      lng: next === ALL ? lng : center?.lng || lng,
    });
    setStatus("idle");
  }

  function chooseRadius(value: number | null) {
    if (value === null || !radiusCenter) {
      onChange({ radius: null });
      return;
    }
    onChange({
      radius: value,
      lat: radiusCenter.lat,
      lng: radiusCenter.lng,
    });
  }

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            aria-label={`${t("discovery.locationLabel")}: ${display}`}
            className="h-12 w-full justify-start gap-2 rounded-2xl px-4 text-sm font-normal sm:text-base"
          >
            <MapPin className="size-4 shrink-0 text-brand-strong" aria-hidden />
            <span className="min-w-0 flex-1 truncate text-left">{display}</span>
          </Button>
        }
      />

      <PopoverContent className="w-[min(21rem,90vw)]">
        <h2 className="flex items-center gap-2 text-sm font-medium">
          <MapPin className="size-4 shrink-0 text-brand-strong" aria-hidden />
          <T k="discovery.locationLabel" />
        </h2>

        <Button
          type="button"
          variant="outline"
          onClick={locate}
          disabled={placesLoading || status === "loading"}
          className="mt-3 h-9 w-full gap-2 rounded-xl"
        >
          {status === "loading" ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <Crosshair className="size-4" aria-hidden />
          )}
          {status === "loading" ? (
            <T k="discovery.locating" />
          ) : (
            <T k="discovery.locate" />
          )}
        </Button>

        <p className="mt-2 min-h-4 text-xs leading-relaxed" aria-live="polite">
          {status === "loading" ? (
            <span className="text-muted-foreground"><T k="discovery.locating" /></span>
          ) : status === "error" ? (
            <span className="text-destructive" role="alert"><T k="discovery.locationError" /></span>
          ) : status === "found" ? (
            <span className="text-brand-strong"><T k="discovery.locationFound" /></span>
          ) : status === "fallback" ? (
            <span className="text-brand-strong"><T k="discovery.nearestFallback" /></span>
          ) : null}
        </p>

        {placesError ? (
          <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-destructive/5 px-3 py-2 text-xs text-destructive">
            <span><T k="discovery.placesError" /></span>
            <Button type="button" variant="ghost" size="xs" onClick={onReloadPlaces}>
              <T k="common.tryAgain" />
            </Button>
          </div>
        ) : null}

        <div className="mt-4">
          <Label className="text-xs text-muted-foreground"><T k="discovery.radius" /></Label>
          <div role="group" aria-label={t("discovery.radius")} className="mt-1.5 grid grid-cols-5 gap-1">
            <Button
              type="button"
              size="xs"
              variant={radius === null ? "secondary" : "outline"}
              aria-pressed={radius === null}
              onClick={() => chooseRadius(null)}
              className="w-full justify-center px-0 font-normal"
            >
              <T k="map.radius.anyShort" />
            </Button>
            {RADII.map((km) => (
              <Button
                key={km}
                type="button"
                size="xs"
                variant={radius === km ? "secondary" : "outline"}
                aria-pressed={radius === km}
                disabled={!radiusCenter}
                onClick={() => chooseRadius(km)}
                className="w-full justify-center px-0 font-normal"
              >
                {km} {t("discovery.km")}
              </Button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="discovery-city" className="text-xs text-muted-foreground">
              <T k="map.region" />
            </Label>
            {placesLoading ? (
              <Skeleton className="h-9 w-full rounded-lg" aria-hidden />
            ) : (
              <Select value={city || ALL} onValueChange={pickCity}>
                <SelectTrigger id="discovery-city" className="h-9 w-full">
                  <SelectValue placeholder={t("map.allRegions")}>
                    {city ? placeName(city, "", places, locale) : t("map.allRegions")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>{t("map.allRegions")}</SelectItem>
                  {cityOptions.map((place) => (
                      <SelectItem key={place.id} value={place.name}>
                        {placeName(place.name, "", places, locale)}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="discovery-district" className="text-xs text-muted-foreground">
              <T k="discovery.district" />
            </Label>
            {placesLoading ? (
              <Skeleton className="h-9 w-full rounded-lg" aria-hidden />
            ) : (
              <Select
                value={district || ALL}
                onValueChange={pickDistrict}
                disabled={!districtParent}
              >
                <SelectTrigger id="discovery-district" className="h-9 w-full">
                  <SelectValue placeholder={t("discovery.anyDistrict")}>
                    {district || t("discovery.anyDistrict")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>{t("discovery.anyDistrict")}</SelectItem>
                  {districts.map((place) => (
                    <SelectItem key={place.id} value={place.name}>
                      {placeName("", place.name, places, locale)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
