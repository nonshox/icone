"use client";

import { useQuery } from "@tanstack/react-query";
import { LocateFixed, MapPin, Scissors, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";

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
  const [locateError, setLocateError] = useState(false);
  const whereRef = useRef<HTMLDivElement | null>(null);

  // A tap anywhere outside closes the chooser. Blur alone is unreliable on
  // touch devices, especially when the tapped element is not focusable.
  useEffect(() => {
    if (!suggestionsOpen) return;
    function onPointerDown(event: PointerEvent) {
      if (whereRef.current?.contains(event.target as Node)) return;
      setSuggestionsOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [suggestionsOpen]);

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
    // Blur is also "touched outside": always close, even with nothing typed.
    setSuggestionsOpen(false);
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
    // The suggestion list is a transient chooser: once a choice is made it
    // must close, whether geolocation succeeds or not.
    setSuggestionsOpen(false);
    setLocateError(false);
    if (!navigator.geolocation) {
      setLocateError(true);
      return;
    }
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
      () => {
        setLocating(false);
        setLocateError(true);
      },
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
        "relative flex flex-col gap-1 divide-y divide-border/60 rounded-[1.4rem] border border-border/70 bg-card/75 p-1.5 backdrop-blur-xl soft-shadow transition-colors focus-within:border-border sm:flex-row sm:items-center sm:divide-y-0 sm:rounded-full sm:pl-2",
        className,
      )}
    >
      {/* What */}
      <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full px-3 transition-colors focus-within:bg-foreground/[0.04]">
        <Scissors className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQueryDraft(event.target.value)}
          placeholder={t("discovery.servicePlaceholder")}
          aria-label={t("discovery.searchLabel")}
          enterKeyHint="search"
          className="h-11 border-0 bg-transparent p-0 text-[15px] text-ellipsis shadow-none focus-visible:ring-0 sm:h-10 sm:text-sm"
        />
      </div>

      <span aria-hidden className="mx-1 hidden h-6 w-px bg-border/70 sm:block" />

      {/* Where */}
      <div
        ref={whereRef}
        className="relative flex min-w-0 flex-1 items-center gap-2 rounded-full px-3 transition-colors focus-within:bg-foreground/[0.04]"
      >
        <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <Input
          value={placeText}
          onChange={(event) => {
            setPlaceDraft(event.target.value);
            setLocateError(false);
            setSuggestionsOpen(true);
          }}
          onFocus={() => {
            setLocateError(false);
            setSuggestionsOpen(true);
          }}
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
          enterKeyHint="done"
          className="h-11 border-0 bg-transparent p-0 text-[15px] text-ellipsis shadow-none focus-visible:ring-0 sm:h-10 sm:text-sm"
        />

        {suggestionsOpen ? (
          <ul className="glass-panel absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-2xl p-1.5 text-popover-foreground soft-shadow">
            <li>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={locate}
                disabled={locating}
                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-sm hover:bg-muted/70"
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
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-sm hover:bg-muted/70"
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

        {locateError ? (
          <p
            role="status"
            className="absolute inset-x-0 top-full z-20 mt-1 px-1 text-[11px] leading-snug text-destructive"
          >
            {t("map.locationError")}
          </p>
        ) : null}
      </div>

      <span aria-hidden className="mx-1 hidden h-6 w-px bg-border sm:block" />

      {/* When */}
      <div className="flex min-w-0 flex-1 items-center rounded-full px-3 transition-colors focus-within:bg-foreground/[0.04]">
        <DatePicker
          value={value.date}
          onChange={(date) => onChange({ date })}
          placeholder={t("discovery.anyDate")}
          className="h-11 w-full justify-start border-0 bg-transparent px-0 text-[15px] shadow-none hover:bg-transparent sm:h-10 sm:text-sm"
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
        className="h-11 w-full shrink-0 gap-2 rounded-full bg-foreground px-0 text-background lip-shadow hover:bg-foreground/90 sm:h-10 sm:w-10 sm:gap-0"
      >
        <Search className="size-4" aria-hidden />
        <span className="text-sm font-medium sm:hidden">{t("common.search")}</span>
      </Button>
    </form>
  );
}
