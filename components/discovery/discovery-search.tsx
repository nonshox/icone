"use client";

import { useQuery } from "@tanstack/react-query";
import { LocateFixed, MapPin, Scissors, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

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
  // needs it on submit. The draft is dropped only once the committed value
  // catches up, otherwise the input snaps back to the old text for a frame.
  useEffect(() => {
    if (queryDraft === null) return;
    const target = queryDraft.trim();
    if (target === value.q) {
      // Deferred so the effect does not set state synchronously; the input
      // already shows the committed text, so there is no visible change.
      const id = setTimeout(() => setQueryDraft(null), 0);
      return () => clearTimeout(id);
    }
    if (!live) return;
    const timer = setTimeout(() => onChange({ q: target }), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, queryDraft, value.q]);

  // Only load the directory when the chooser is actually open: a closed
  // picker must not cost a request on every page that renders the search bar.
  const placesQuery = useQuery({
    // One cache entry for the whole directory: the home category chips, the
    // booking filters and this chooser all read the same /api/places payload.
    queryKey: ["places"],
    queryFn: () => api<PlacesResponse>("/api/places"),
    staleTime: 10 * 60_000,
    enabled: suggestionsOpen,
  });
  const allPlaces = useMemo(
    () => [
      ...(placesQuery.data?.regions ?? []),
      ...(placesQuery.data?.cities ?? []),
      ...(placesQuery.data?.districts ?? []),
    ],
    [placesQuery.data],
  );
  const selectedPlace = allPlaces.find(
    (place) => place.id === (value.regionId || value.cityId || value.districtId),
  );

  const suggestions = useMemo(() => {
    const text = (placeDraft ?? "").trim().toLowerCase();
    if (!text) return [];
    return allPlaces
      .filter((place) =>
        [place.name, place.ru, place.en].some((name) => name.toLowerCase().includes(text)),
      )
      .slice(0, 6);
  }, [allPlaces, placeDraft]);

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
        "relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-0.5 rounded-2xl border border-border bg-card p-1 shadow-sm transition-colors focus-within:border-primary/30 sm:flex sm:flex-row sm:items-center sm:gap-1",
        className,
      )}
    >
      {/* What */}
      <div className="col-start-1 row-start-1 flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-3 transition-colors focus-within:bg-muted/50">
        <Scissors className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQueryDraft(event.target.value)}
          placeholder={t("discovery.servicePlaceholder")}
          aria-label={t("discovery.searchLabel")}
          enterKeyHint="search"
          className="h-8 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0 sm:h-9"
        />
      </div>

      <span aria-hidden className="mx-0.5 hidden h-6 w-px bg-border sm:block" />

      {/* Where */}
      <div
        ref={whereRef}
        className="relative col-start-1 row-start-2 flex min-w-0 flex-1 items-center gap-2 rounded-full bg-muted/50 px-2.5 transition-colors focus-within:bg-muted sm:row-start-1 sm:gap-2.5 sm:bg-transparent sm:px-3"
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
          className="h-8 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0 sm:h-9"
        />

        {suggestionsOpen ? (
          <ul className="glass-panel absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-2xl p-1.5 text-popover-foreground">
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

      <span aria-hidden className="mx-0.5 hidden h-6 w-px bg-border sm:block" />

      {/* When */}
      <div className="col-start-2 row-start-2 flex min-w-0 flex-1 items-center rounded-full bg-muted/50 px-1.5 transition-colors focus-within:bg-muted sm:row-start-1 sm:bg-transparent sm:px-3">
        <DatePicker
          value={value.date}
          onChange={(date) => onChange({ date })}
          placeholder={t("discovery.anyDate")}
          className="h-8 w-full justify-start border-0 bg-transparent px-0 text-sm shadow-none hover:bg-transparent sm:h-9"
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
            <X className="size-3.5" aria-hidden />
          </Button>
        ) : null}
      </div>

      <Button
        type="submit"
        aria-label={t("common.search")}
        className="col-start-2 row-start-1 h-8 shrink-0 gap-1.5 self-center rounded-full px-3 sm:row-start-1 sm:h-9 sm:min-w-[6rem] sm:px-4"
      >
        <Search className="size-4" aria-hidden />
        <span className="text-xs font-medium sm:text-sm">{t("common.search")}</span>
      </Button>
    </form>
  );
}


