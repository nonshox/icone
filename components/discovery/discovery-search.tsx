"use client";

import { useQuery } from "@tanstack/react-query";
import { LocateFixed, Search } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api/client";
import type { Place } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

/** URL-ready discovery choices, shared by the landing page and /book. */
export type DiscoveryValue = {
  q: string;
  regionId: string;
  cityId: string;
  districtId: string;
  /** Free-text place when no structured row was picked. */
  city: string;
  date: string;
  lat?: number;
  lng?: number;
};

export const EMPTY_DISCOVERY: DiscoveryValue = {
  q: "",
  regionId: "",
  cityId: "",
  districtId: "",
  city: "",
  date: "",
};

type PlacesResponse = { regions: Place[]; cities: Place[]; districts: Place[] };

/** A place's short label: official names keep the generic tail in the data. */
function shortName(place: Place): string {
  return (
    place.name
      .replace(/\s+(shahri|shahar|tumani|tuman|viloyati|viloyat|respublikasi)$/i, "")
      .trim() || place.name
  );
}

function kindLabelKey(place: Place): string {
  if (place.kind === "district") return "location.kindDistrict";
  if (place.kind === "city") return "location.kindCity";
  return "location.kindRegion";
}

/**
 * Fresha-style discovery bar: what, where and when in one row. The same
 * component powers the landing hero and the /book header; the host decides
 * whether a change navigates or patches the current URL.
 */
export function DiscoverySearch({
  value,
  onChange,
  onSubmit,
  live = false,
  className,
}: {
  value: DiscoveryValue;
  onChange: (patch: Partial<DiscoveryValue>) => void;
  /** Form submit. Receives the value including the not-yet-debounced query. */
  onSubmit?: (value: DiscoveryValue) => void;
  /** /book mode: debounce the text query into the URL while typing. */
  live?: boolean;
  className?: string;
}) {
  const t = useT();
  const [queryDraft, setQueryDraft] = useState<string | null>(null);
  const [placeDraft, setPlaceDraft] = useState<string | null>(null);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [locating, setLocating] = useState(false);

  const query = queryDraft ?? value.q;

  // Live mode writes the text query after a pause; the landing page only
  // needs it on submit.
  useEffect(() => {
    if (!live || queryDraft === null) return;
    const timer = setTimeout(() => {
      onChange({ q: queryDraft.trim() });
      setQueryDraft(null);
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, queryDraft]);

  const placesQuery = useQuery({
    queryKey: ["location-picker", "places"],
    queryFn: () => api<PlacesResponse>("/api/places"),
    staleTime: 10 * 60_000,
  });
  const allPlaces = [
    ...(placesQuery.data?.regions ?? []),
    ...(placesQuery.data?.cities ?? []),
    ...(placesQuery.data?.districts ?? []),
  ];
  const selectedPlace = allPlaces.find(
    (place) => place.id === (value.regionId || value.cityId || value.districtId),
  );

  const suggestionText = (placeDraft ?? "").trim().toLowerCase();
  const suggestions = suggestionText
    ? allPlaces
        .filter((place) =>
          [place.name, place.ru, place.en].some((name) =>
            name.toLowerCase().includes(suggestionText),
          ),
        )
        .slice(0, 6)
    : [];

  const nearMe = value.lat !== undefined && value.lng !== undefined;
  const placeText =
    placeDraft ?? (nearMe ? t("discovery.nearMe") : (selectedPlace?.name ?? value.city));

  function pickPlace(place: Place) {
    setPlaceDraft(null);
    setSuggestionsOpen(false);
    onChange({
      regionId: place.kind === "region" ? place.id : "",
      cityId: place.kind === "city" ? place.id : "",
      districtId: place.kind === "district" ? place.id : "",
      city: "",
      lat: undefined,
      lng: undefined,
    });
  }

  function commitPlace() {
    if (placeDraft === null) return;
    const text = placeDraft.trim();
    onChange({
      regionId: "",
      cityId: "",
      districtId: "",
      city: text,
      lat: undefined,
      lng: undefined,
    });
    setPlaceDraft(null);
    setSuggestionsOpen(false);
  }

  function locate() {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        onChange({
          lat: coords.latitude,
          lng: coords.longitude,
          regionId: "",
          cityId: "",
          districtId: "",
          city: "",
        });
        setPlaceDraft(null);
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 },
    );
  }

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit?.({ ...value, q: query });
      }}
      className={cn(
        "flex flex-col gap-1 rounded-2xl border border-input bg-background p-1.5 sm:flex-row sm:items-center sm:rounded-full sm:pl-2",
        className,
      )}
    >
      {/* What */}
      <div className="flex min-w-0 flex-1 items-center rounded-full px-3 transition-colors focus-within:bg-muted/40">
        <Input
          type="search"
          value={query}
          onChange={(event) => setQueryDraft(event.target.value)}
          placeholder={t("discovery.servicePlaceholder")}
          aria-label={t("discovery.searchLabel")}
          className="h-10 border-0 bg-transparent p-0 text-sm shadow-none focus-visible:ring-0"
        />
      </div>

      <span aria-hidden className="mx-1 hidden h-6 w-px bg-border sm:block" />

      {/* Where */}
      <div className="relative flex min-w-0 flex-1 items-center rounded-full px-3 transition-colors focus-within:bg-muted/40">
        <Input
          value={placeText}
          onChange={(event) => {
            setPlaceDraft(event.target.value);
            setSuggestionsOpen(true);
          }}
          onFocus={() => setSuggestionsOpen(true)}
          onBlur={commitPlace}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            if (suggestions[0]) pickPlace(suggestions[0]);
            else commitPlace();
          }}
          placeholder={t("discovery.locationPlaceholder")}
          aria-label={t("location.regionLabel")}
          autoComplete="off"
          className="h-10 border-0 bg-transparent p-0 text-sm shadow-none focus-visible:ring-0"
        />

        {suggestionsOpen ? (
          <ul className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-border bg-popover p-1 text-popover-foreground">
            <li>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={locate}
                disabled={locating}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-muted"
              >
                <LocateFixed
                  className={cn("size-3.5 shrink-0", locating && "animate-pulse")}
                  aria-hidden
                />
                <span className="min-w-0 flex-1 truncate">{t("discovery.useMyLocation")}</span>
              </button>
            </li>
            {suggestions.map((place) => (
              <li key={place.id}>
                <button
                  type="button"
                  // Keep the input focused so the pick, not blur, wins.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => pickPlace(place)}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-muted"
                >
                  <span className="min-w-0 flex-1 truncate">{shortName(place)}</span>
                  <span className="shrink-0 text-[10px] text-muted-foreground">
                    {t(kindLabelKey(place))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <span aria-hidden className="mx-1 hidden h-6 w-px bg-border sm:block" />

      {/* When */}
      <div className="flex min-w-0 flex-1 items-center rounded-full px-3 transition-colors focus-within:bg-muted/40">
        <DatePicker
          value={value.date}
          onChange={(date) => onChange({ date })}
          placeholder={t("discovery.anyDate")}
          className="h-10 w-full justify-start border-0 bg-transparent px-0 text-sm shadow-none hover:bg-transparent [&_svg]:hidden"
        />
        {value.date ? (
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            aria-label={t("common.clear")}
            onClick={() => onChange({ date: "" })}
            className="shrink-0 rounded-full text-muted-foreground"
          >
            <span aria-hidden>×</span>
          </Button>
        ) : null}
      </div>

      <Button
        type="submit"
        aria-label={t("common.search")}
        className="h-10 w-full shrink-0 rounded-full bg-foreground px-0 text-background hover:bg-foreground/90 sm:w-10"
      >
        <Search className="size-4" aria-hidden />
      </Button>
    </form>
  );
}
