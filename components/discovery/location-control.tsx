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
import { useT } from "@/lib/i18n/use-t";
import type { Place } from "@/lib/domain/types";
import { useLocaleStore } from "@/lib/store/locale";

import { ALL, RADII, type DiscoveryFilters } from "./config";
import { nearestPlace, placeLabel } from "./geo";

type Props = Pick<DiscoveryFilters, "city" | "district" | "lat" | "lng" | "radius"> & {
  places: Place[];
  placesLoading: boolean;
  placesError: boolean;
  onReloadPlaces: () => void;
  onChange: (patch: Partial<DiscoveryFilters>) => void;
};

/** Location is a first-class control: device position first, manual pick always.
 *  It renders as a section inside the one home card, not as its own card. */
export function LocationControl({
  city,
  district,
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
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState(false);
  const located = lat !== null && lng !== null;

  const cityPlace = places.find((place) => place.name === city);
  const districtPlace = places.find((place) => place.name === district);
  const districts = cityPlace
    ? places.filter((place) => place.kind === "district" && place.parent === cityPlace.id)
    : places.filter((place) => place.kind === "district");
  const placeText = [
    cityPlace ? placeLabel(cityPlace, locale) : city,
    districtPlace ? placeLabel(districtPlace, locale) : district,
  ]
    .filter(Boolean)
    .join(" · ");

  function locate() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoError(true);
      return;
    }
    setGeoError(false);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const point = { lat: coords.latitude, lng: coords.longitude };
        const found = nearestPlace(point, places);
        onChange({ lat: point.lat, lng: point.lng, city: found.city, district: found.district });
        setLocating(false);
      },
      () => {
        setLocating(false);
        setGeoError(true);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 },
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <MapPin className="size-4 shrink-0 text-brand-strong" aria-hidden />
        <h2 className="text-sm font-medium">
          <T k="discovery.locationLabel" />
        </h2>
      </div>

      <Button
        type="button"
        variant="outline"
        onClick={locate}
        disabled={placesLoading || locating}
        className="h-10 w-full gap-2 rounded-xl"
        aria-label={t("discovery.locate")}
      >
        {locating ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : (
          <Crosshair className="size-4" aria-hidden />
        )}
        {locating ? <T k="discovery.locating" /> : <T k="discovery.locate" />}
      </Button>

      <p className="text-xs leading-relaxed text-muted-foreground" aria-live="polite">
        {placeText || t("discovery.anywhere")} · {radius} {t("discovery.km")}
      </p>
      {located ? (
        <p className="text-xs text-brand-strong">
          <T k="discovery.locationFound" />
        </p>
      ) : null}

      {geoError ? (
        <p role="alert" className="text-xs text-destructive">
          <T k="discovery.locationError" />
        </p>
      ) : null}

      {placesError ? (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-destructive/5 px-3 py-2 text-xs text-destructive">
          <span>
            <T k="discovery.placesError" />
          </span>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={onReloadPlaces}
            className="shrink-0"
          >
            <T k="common.tryAgain" />
          </Button>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="discovery-city">
            <T k="discovery.city" />
          </Label>
          {placesLoading ? (
            <Skeleton className="h-9 w-full rounded-lg" aria-hidden />
          ) : (
            <Select
              value={city || ALL}
              onValueChange={(value) =>
                onChange({ city: value === ALL ? "" : String(value), district: "" })
              }
            >
              <SelectTrigger id="discovery-city" className="h-9 w-full">
                <SelectValue placeholder={t("discovery.anyCity")}>
                  {cityPlace
                    ? placeLabel(cityPlace, locale)
                    : city || t("discovery.anyCity")}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t("discovery.anyCity")}</SelectItem>
                {places
                  .filter((place) => place.kind === "city")
                  .map((place) => (
                    <SelectItem key={place.id} value={place.name}>
                      {placeLabel(place, locale)}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="discovery-district">
            <T k="discovery.district" />
          </Label>
          {placesLoading ? (
            <Skeleton className="h-9 w-full rounded-lg" aria-hidden />
          ) : (
            <Select
              value={district || ALL}
              onValueChange={(value) =>
                onChange({ district: value === ALL ? "" : String(value) })
              }
            >
              <SelectTrigger id="discovery-district" className="h-9 w-full">
                <SelectValue placeholder={t("discovery.anyDistrict")}>
                  {districtPlace
                    ? placeLabel(districtPlace, locale)
                    : district || t("discovery.anyDistrict")}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t("discovery.anyDistrict")}</SelectItem>
                {districts.map((place) => (
                  <SelectItem key={place.id} value={place.name}>
                    {placeLabel(place, locale)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="discovery-radius">
            <T k="discovery.radius" />
          </Label>
          <Select
            value={String(radius)}
            onValueChange={(value) => onChange({ radius: Number(value) })}
          >
            <SelectTrigger id="discovery-radius" className="h-9 w-full">
              <SelectValue>
                {radius} {t("discovery.km")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {RADII.map((km) => (
                <SelectItem key={km} value={String(km)}>
                  {km} {t("discovery.km")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}
