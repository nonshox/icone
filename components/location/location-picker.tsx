"use client";

import { useCallback, useState } from "react";

import { MapCanvas } from "@/components/map/map-canvas";
import { useT } from "@/lib/i18n/use-t";

export type LocationValue = {
  city: string;
  district: string;
  lat: number;
  lng: number;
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

async function api<T>(path: string): Promise<T> {
  const response = await fetch(path, { credentials: "same-origin" });
  if (!response.ok) throw new Error("request_failed");
  return (await response.json()) as T;
}

export function LocationPicker({
  value,
  onChange,
}: {
  value: LocationValue;
  onChange: (patch: Partial<LocationValue>) => void;
}) {
  const t = useT();
  const [geocodeState, setGeocodeState] = useState<"idle" | "loading" | "saved" | "error">("idle");

  const center = validPoint(value) ? { lat: value.lat, lng: value.lng } : DEFAULT_CENTER;
  const hasPin = validPoint(value);

  const savePoint = useCallback(
    async (point: { lat: number; lng: number }) => {
      onChange({ ...point });
      setGeocodeState("loading");
      try {
        const query = new URLSearchParams({
          lat: String(point.lat),
          lng: String(point.lng),
        });
        const result = await api<GeocodeResponse>(`/api/geocode?${query.toString()}`);
        onChange({
          city: result.city?.trim() || value.city,
          district: result.district?.trim() || "",
          lat: point.lat,
          lng: point.lng,
        });
        setGeocodeState("saved");
      } catch (error) {
        console.error("[location-picker] reverse geocoding failed", error);
        setGeocodeState("error");
      }
    },
    [onChange, value.city],
  );

  return (
    <div className="space-y-2">
      <div className="h-[280px] sm:h-[340px]">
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
