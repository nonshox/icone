"use client";

import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Locate,
  MapPin,
  Minus,
  Navigation,
  Plus,
  RotateCcw,
  Scissors,
  Search,
  Star,
  X,
} from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";

import { T } from "@/components/i18n/t";
import { Button } from "@/components/ui/button";
import { useHydrated } from "@/lib/client/use-hydrated";
import { formatDate, formatPrice, label } from "@/lib/domain/time";
import { useT } from "@/lib/i18n/use-t";
import { publicProfileHref } from "@/lib/navigation";
import { cn } from "@/lib/utils";

export type MapPoint = {
  id: string;
  lat: number;
  lng: number;
  label: string;
  kind?: string;
  subtitle?: string;
  rating?: number;
  reviews?: number;
  price?: number;
  photos?: string[];
  slug?: string;
  entrance?: string;
  /** Service names shown as chips in the detail card. */
  services?: string[];
  openNow?: boolean;
  /** Next real opening, when discovery already computed one. */
  next?: { date: string; start: number } | null;
  /** Straight-line distance in kilometres from the search origin. */
  distance?: number;
};

export type MapBounds = {
  north: number;
  south: number;
  east: number;
  west: number;
};

type Coords = { lat: number; lng: number };

const TILE = 256;
const MIN_ZOOM = 3;
const MAX_ZOOM = 18;
const DEFAULT_ZOOM = 12;
/** Web Mercator metres per pixel at zoom 0 on the equator (256px tiles). */
const EQUATOR_METRES_PER_PIXEL = 156543.03392804097;

function toTile(lat: number, lng: number, zoom: number) {
  const n = 2 ** zoom;
  return {
    x: ((lng + 180) / 360) * n,
    y:
      ((1 -
        Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) /
        2) *
      n,
  };
}

function fromTile(x: number, y: number, zoom: number) {
  const n = 2 ** zoom;
  const lng = (x / n) * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
  return { lat, lng };
}

/** Metres covered by one screen pixel at a given latitude and zoom. */
function metresPerPixel(lat: number, zoom: number) {
  return (EQUATOR_METRES_PER_PIXEL * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;
}

/**
 * Card anchored to the clicked marker: identity, rating, address, services,
 * next opening, price and one primary action. It scales in from the marker and
 * is clamped to the viewport so it stays readable on a phone.
 */
function MarkerCard({
  point,
  at,
  viewport,
  onClose,
  onBook,
  loadPhotos,
}: {
  point: MapPoint;
  at: { x: number; y: number };
  viewport: { width: number; height: number };
  onClose: () => void;
  onBook?: (point: MapPoint) => void;
  loadPhotos?: (point: MapPoint) => Promise<string[]>;
}) {
  const t = useT();
  const [loaded, setLoaded] = useState<{ id: string; photos: string[] } | null>(null);
  const [index, setIndex] = useState(0);
  const photos = loaded?.id === point.id ? loaded.photos : (point.photos ?? []);

  useEffect(() => {
    if (!loadPhotos || point.kind !== "barber") return;
    let active = true;
    void loadPhotos(point)
      .then((extra) => {
        if (!active || extra.length === 0) return;
        setLoaded({
          id: point.id,
          photos: [...new Set([...(point.photos ?? []), ...extra])],
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [loadPhotos, point]);

  const CARD_WIDTH = 288;
  const cardHeight = photos.length > 0 ? 300 : 220;
  // Keep the card inside the viewport while its leg stays on the marker.
  const left = Math.min(
    Math.max(at.x, CARD_WIDTH / 2 + 8),
    Math.max(CARD_WIDTH / 2 + 8, viewport.width - CARD_WIDTH / 2 - 8),
  );
  const top = Math.max(8, at.y - 10 - cardHeight);

  return (
    <div
      role="group"
      aria-label={point.label}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
        }
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      className="absolute z-30 w-72 -translate-x-1/2"
      style={{ left, top }}
    >
      <div className="origin-bottom animate-in fade-in zoom-in-95 duration-150">
        <div className="relative overflow-hidden rounded-xl border border-border bg-card text-card-foreground">
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            aria-label={t("common.close")}
            onClick={onClose}
            className="absolute top-1.5 right-1.5 z-10 size-6 rounded-full bg-card/90 text-muted-foreground"
          >
            <X aria-hidden />
          </Button>

          {photos.length > 0 ? (
            <div className="relative h-24 bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photos[Math.min(index, photos.length - 1)]}
                loading="lazy"
                decoding="async"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
                alt=""
                draggable={false}
                className="size-full object-cover"
              />
              {photos.length > 1 ? (
                <>
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    aria-label={t("common.previousPhoto")}
                    onClick={() =>
                      setIndex((current) => (current - 1 + photos.length) % photos.length)
                    }
                    className="absolute top-1/2 left-1.5 size-6 -translate-y-1/2 rounded-full bg-card/90"
                  >
                    <ChevronLeft aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    aria-label={t("common.nextPhoto")}
                    onClick={() => setIndex((current) => (current + 1) % photos.length)}
                    className="absolute top-1/2 right-1.5 size-6 -translate-y-1/2 rounded-full bg-card/90"
                  >
                    <ChevronRight aria-hidden />
                  </Button>
                  <div className="absolute bottom-1.5 left-1/2 flex -translate-x-1/2 gap-1">
                    {photos.map((_, dot) => (
                      <span
                        key={dot}
                        className={cn(
                          "size-1.5 rounded-full bg-card/60",
                          dot === index && "bg-card ring-1 ring-foreground/20",
                        )}
                      />
                    ))}
                  </div>
                </>
              ) : null}
            </div>
          ) : null}

          <div className="space-y-2 p-3">
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 truncate text-sm font-semibold">{point.label}</p>
              {point.price ? (
                <span className="shrink-0 text-right">
                  <span className="block text-[9px] font-medium uppercase text-muted-foreground">
                    {t("common.startingAt")}
                  </span>
                  <span className="text-xs font-semibold tabular-nums">
                    {formatPrice(point.price)}
                  </span>
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
              {point.rating && point.rating > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-foreground px-1.5 py-0.5 font-semibold text-background tabular-nums">
                  <Star className="size-2.5 fill-current" aria-hidden />
                  {point.rating.toFixed(1)}
                  {typeof point.reviews === "number" ? (
                    <span className="font-normal opacity-80">({point.reviews})</span>
                  ) : null}
                </span>
              ) : null}
              {typeof point.openNow === "boolean" ? (
                <span
                  className={cn(
                    "inline-flex items-center gap-1",
                    point.openNow ? "text-brand-strong" : "text-muted-foreground",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "size-1.5 rounded-full",
                      point.openNow ? "bg-brand" : "bg-muted-foreground/50",
                    )}
                  />
                  {point.openNow ? t("map.openNow") : t("map.closed")}
                </span>
              ) : null}
              {point.distance ? (
                <span className="tabular-nums text-muted-foreground">
                  {point.distance.toFixed(1)} {t("discovery.km")}
                </span>
              ) : null}
            </div>

            {point.subtitle || point.entrance ? (
              <div className="space-y-0.5 text-[11px] text-muted-foreground">
                {point.subtitle ? (
                  <p className="flex items-start gap-1">
                    <MapPin className="mt-0.5 size-3 shrink-0 text-brand-strong" aria-hidden />
                    <span className="line-clamp-2">{point.subtitle}</span>
                  </p>
                ) : null}
                {point.entrance ? <p className="line-clamp-1 pl-4">{point.entrance}</p> : null}
              </div>
            ) : null}

            {point.services && point.services.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {point.services.slice(0, 3).map((service) => (
                  <span
                    key={service}
                    className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground"
                  >
                    {service}
                  </span>
                ))}
              </div>
            ) : null}

            {point.next ? (
              <p className="flex items-center gap-1.5 rounded-lg bg-primary/5 px-2 py-1 text-[11px] font-medium text-primary tabular-nums">
                <CalendarDays className="size-3" aria-hidden />
                {formatDate(point.next.date)} · {label(point.next.start)}
              </p>
            ) : null}

            <div className="flex items-center justify-center gap-3 border-t border-border/70 pt-2 text-[11px] font-medium">
              <Link
                href={publicProfileHref({ id: point.id, slug: point.slug })}
                className="text-foreground hover:underline"
              >
                <T k="nav.profile" />
              </Link>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${point.lat},${point.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-foreground hover:underline"
              >
                <Navigation className="size-3" aria-hidden />
                <T k="map.directions" />
              </a>
            </div>

            {onBook ? (
              <Button type="button" size="sm" className="w-full" onClick={() => onBook(point)}>
                <T k="common.book" />
              </Button>
            ) : null}
          </div>
        </div>
        <span
          aria-hidden
          className="absolute bottom-[-7px] left-1/2 h-0 w-0 -translate-x-1/2 border-x-[7px] border-x-transparent border-t-[7px] border-t-card"
        />
      </div>
    </div>
  );
}

type Props = {
  center: { lat: number; lng: number };
  points: MapPoint[];
  /** One placed pin (e.g. the barber's work location), drawn without moving the map. */
  pin?: Coords | null;
  /** Tap the map to pick a point. The view never recenters on the pick. */
  onPickPoint?: (coords: Coords) => void;
  /** Clicked marker — owns the detail card. */
  selected?: string | null;
  /** Hovered marker — only highlights the pill, never opens the card. */
  hovered?: string | null;
  onSelect?: (id: string) => void;
  onDeselect?: () => void;
  onBook?: (point: MapPoint) => void;
  /** Extra public photos loaded on demand when a card opens. */
  loadPhotos?: (point: MapPoint) => Promise<string[]>;
  onMove?: (bounds: MapBounds) => void;
  onLocate?: (coords: Coords) => void;
  onCenterSelect?: (coords: Coords) => void;
  centerSelectLabel?: string;
  /** Radius filter, in kilometres. Draws a translucent circle around its origin. */
  radiusKm?: number;
  /** Circle origin; falls back to `center` when omitted. */
  radiusCenter?: Coords;
  /** "Search this area" — the parent owns the bounds that will be applied. */
  onSearchArea?: () => void;
  searchAreaActive?: boolean;
  canSearchArea?: boolean;
  /** Extra styling from the host (e.g. sticky positioning), never a new look. */
  className?: string;
  /**
   * Take over wheel/touch scrolling. Only a full-screen map should; an embedded
   * one must let the page scroll.
   */
  captureScroll?: boolean;
  /**
   * Follow an externally changed `center` (default). Turn it off while a
   * placed pin drives the center, so tapping never jumps the view.
   */
  followCenter?: boolean;
};

/**
 * A small OSM raster map with no API key. Tiles come from OpenStreetMap, which
 * has full coverage of Uzbekistan; coordinates always come from real profiles.
 * The viewport is local state — publishing bounds must never feed back into
 * it, otherwise the parent's state update would restart this render.
 */
export function MapCanvas({
  center,
  points,
  pin,
  onPickPoint,
  selected,
  hovered,
  onSelect,
  onDeselect,
  onBook,
  loadPhotos,
  onMove,
  onLocate,
  onCenterSelect,
  centerSelectLabel,
  radiusKm,
  radiusCenter,
  onSearchArea,
  searchAreaActive,
  canSearchArea = true,
  followCenter = true,
  captureScroll = false,
  className,
}: Props) {
  const t = useT();
  // Tiles and pins depend on the measured viewport, so they only render after
  // hydration. A server-rendered map would paint an 800×480 placeholder and
  // then mismatch every tile position on the first client pass.
  const mounted = useHydrated();
  // `zoomRef` holds the committed integer level; `displayZoom` is the value
  // actually drawn. Tiles are fetched at the rounded level and scaled to the
  // fraction between levels, so zooming glides instead of snapping.
  const [displayZoom, setDisplayZoom] = useState(DEFAULT_ZOOM);
  const centerKey = `${center.lat},${center.lng}`;
  const [view, setView] = useState<{ key: string; origin: Coords }>(() => ({
    key: centerKey,
    origin: center,
  }));
  // When the parent moves the centre (e.g. after geolocation) the stored view
  // is stale and the map snaps to the new centre without an extra effect.
  // `followCenter` is off while a placed pin owns the centre, so a pin tap
  // never moves the map under the user's finger.
  const origin = !followCenter || view.key === centerKey ? view.origin : center;
  const [size, setSize] = useState({ width: 800, height: 480 });
  const [myLocation, setMyLocation] = useState<Coords | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationFailed, setLocationFailed] = useState(false);
  const frame = useRef<HTMLDivElement>(null);

  // Refs keep callbacks stable while still seeing the latest view. They are
  // synced in effects (never during render) so a bounds publish cannot feed
  // back into this component and restart the render.
  const originRef = useRef(origin);
  const zoomRef = useRef(DEFAULT_ZOOM);
  const displayZoomRef = useRef(DEFAULT_ZOOM);
  const zoomFrame = useRef<number | null>(null);
  const sizeRef = useRef(size);
  const lastCenter = useRef(centerKey);
  const lastPublished = useRef("");

  useEffect(() => {
    originRef.current = origin;
  }, [origin]);
  useEffect(() => {
    displayZoomRef.current = displayZoom;
  }, [displayZoom]);
  useEffect(() => {
    sizeRef.current = size;
  }, [size]);
  useEffect(
    () => () => {
      if (zoomFrame.current !== null) cancelAnimationFrame(zoomFrame.current);
    },
    [],
  );

  /** Report the visible box once per distinct view (mount, pan, zoom, size). */
  const publishView = useCallback(
    (point: Coords, atZoom: number) => {
      if (!onMove) return;
      const { width, height } = sizeRef.current;
      if (width <= 0 || height <= 0) return;
      const signature = `${point.lat},${point.lng},${atZoom},${width},${height}`;
      if (lastPublished.current === signature) return;
      lastPublished.current = signature;

      const halfX = width / 2 / TILE;
      const halfY = height / 2 / TILE;
      const c = toTile(point.lat, point.lng, atZoom);
      const northWest = fromTile(c.x - halfX, c.y - halfY, atZoom);
      const southEast = fromTile(c.x + halfX, c.y + halfY, atZoom);
      onMove({
        north: northWest.lat,
        south: southEast.lat,
        east: southEast.lng,
        west: northWest.lng,
      });
    },
    [onMove],
  );

  // Mount and the first real measurement both publish the initial viewport.
  useEffect(() => {
    publishView(originRef.current, zoomRef.current);
  }, [publishView, size.width, size.height]);

  // An externally changed centre is an explicit navigation, not a render
  // echo: publish its bounds so "Search this area" follows the new view.
  useEffect(() => {
    if (!followCenter) return;
    if (lastCenter.current === centerKey) return;
    lastCenter.current = centerKey;
    publishView({ lat: center.lat, lng: center.lng }, zoomRef.current);
  }, [centerKey, center.lat, center.lng, followCenter, publishView]);

  useEffect(() => {
    if (!frame.current) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      setSize((current) =>
        current.width === rect.width && current.height === rect.height
          ? current
          : { width: rect.width, height: rect.height },
      );
    });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  /** Ease the drawn scale towards a level, then publish the final viewport. */
  const animateZoom = useCallback(
    (target: number) => {
      if (zoomFrame.current !== null) cancelAnimationFrame(zoomFrame.current);
      const from = displayZoomRef.current;
      const distance = target - from;
      if (Math.abs(distance) < 0.001) {
        displayZoomRef.current = target;
        setDisplayZoom(target);
        publishView(originRef.current, target);
        return;
      }
      const started = performance.now();
      const duration = 240;
      const step = (now: number) => {
        const progress = Math.min(1, (now - started) / duration);
        const eased = 1 - (1 - progress) ** 3;
        const value = from + distance * eased;
        displayZoomRef.current = value;
        setDisplayZoom(value);
        if (progress < 1) {
          zoomFrame.current = requestAnimationFrame(step);
        } else {
          zoomFrame.current = null;
          displayZoomRef.current = target;
          setDisplayZoom(target);
          publishView(originRef.current, target);
        }
      };
      zoomFrame.current = requestAnimationFrame(step);
    },
    [publishView],
  );

  const changeZoom = useCallback(
    (delta: number) => {
      // One level per gesture: a trackpad fires many wheel events and would
      // otherwise jump several levels before the first frame is drawn.
      if (zoomFrame.current !== null) return;
      const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoomRef.current + delta));
      if (next === zoomRef.current) return;
      zoomRef.current = next;
      animateZoom(next);
    },
    [animateZoom],
  );

  // React's onWheel is passive, so preventDefault there cannot stop the page
  // scrolling. A native non-passive listener is the reliable way to zoom.
  useEffect(() => {
    const node = frame.current;
    if (!node || !captureScroll) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      changeZoom(event.deltaY < 0 ? 1 : -1);
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [captureScroll, changeZoom]);

  const locate = useCallback(() => {
    setLocationFailed(false);
    if (!navigator.geolocation) {
      setLocationFailed(true);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const point = { lat: coords.latitude, lng: coords.longitude };
        setMyLocation(point);
        setView({ key: centerKey, origin: point });
        originRef.current = point;
        const nextZoom = DEFAULT_ZOOM + 1;
        if (zoomFrame.current !== null) cancelAnimationFrame(zoomFrame.current);
        zoomFrame.current = null;
        zoomRef.current = nextZoom;
        displayZoomRef.current = nextZoom;
        setDisplayZoom(nextZoom);
        onLocate?.(point);
        publishView(point, nextZoom);
        setLocating(false);
      },
      () => {
        setLocating(false);
        setLocationFailed(true);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 },
    );
  }, [centerKey, onLocate, publishView]);

  const resetView = useCallback(() => {
    if (zoomFrame.current !== null) cancelAnimationFrame(zoomFrame.current);
    zoomFrame.current = null;
    setView({ key: centerKey, origin: center });
    originRef.current = center;
    zoomRef.current = DEFAULT_ZOOM;
    displayZoomRef.current = DEFAULT_ZOOM;
    setDisplayZoom(DEFAULT_ZOOM);
    publishView(center, DEFAULT_ZOOM);
  }, [center, centerKey, publishView]);

  // Tiles only exist at integer levels; the leftover fraction becomes a
  // transform, so the drawn map stays continuous while its level changes.
  const tileZoom = Math.round(displayZoom);
  const tileScale = 2 ** (displayZoom - tileZoom);

  const tiles = useMemo(() => {
    const c = toTile(origin.lat, origin.lng, tileZoom);
    const left = Math.floor(c.x - size.width / TILE / 2) - 1;
    const top = Math.floor(c.y - size.height / TILE / 2) - 1;
    const right = Math.ceil(c.x + size.width / TILE / 2) + 1;
    const bottom = Math.ceil(c.y + size.height / TILE / 2) + 1;
    const n = 2 ** tileZoom;
    const rows: Array<{ x: number; y: number; wrappedX: number; px: number; py: number }> = [];
    for (let y = top; y <= bottom; y += 1) {
      for (let x = left; x <= right; x += 1) {
        rows.push({
          x,
          y,
          wrappedX: ((x % n) + n) % n,
          px: (x - c.x) * TILE + size.width / 2,
          py: (y - c.y) * TILE + size.height / 2,
        });
      }
    }
    return rows;
  }, [origin.lat, origin.lng, tileZoom, size.width, size.height]);

  const project = useCallback(
    (lat: number, lng: number) => {
      const c = toTile(origin.lat, origin.lng, displayZoom);
      const p = toTile(lat, lng, displayZoom);
      return {
        x: (p.x - c.x) * TILE + size.width / 2,
        y: (p.y - c.y) * TILE + size.height / 2,
      };
    },
    [origin.lat, origin.lng, displayZoom, size.width, size.height],
  );

  const radiusStyle = useMemo(() => {
    if (!radiusKm || !Number.isFinite(radiusKm) || radiusKm <= 0) return null;
    const at = radiusCenter ?? center;
    const point = project(at.lat, at.lng);
    const diameter = ((radiusKm * 1000) / metresPerPixel(at.lat, displayZoom)) * 2;
    return { left: point.x, top: point.y, width: diameter, height: diameter };
  }, [radiusKm, radiusCenter, center, project, displayZoom]);

  const activePoint = selected ? points.find((point) => point.id === selected) : undefined;
  const activeAt = activePoint ? project(activePoint.lat, activePoint.lng) : null;
  const drag = useRef<{ x: number; y: number; lat: number; lng: number } | null>(null);
  /** Every finger currently on the map, for pinch and two-finger panning. */
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; zoom: number } | null>(null);
  const lastTap = useRef<{ at: number; x: number; y: number } | null>(null);

  const clampZoom = (value: number) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value));

  /** Snap a free pinch scale back to a real tile level and publish it. */
  const settlePinch = useCallback(() => {
    pinch.current = null;
    const target = clampZoom(Math.round(displayZoomRef.current));
    zoomRef.current = target;
    displayZoomRef.current = target;
    setDisplayZoom(target);
    publishView(originRef.current, target);
  }, [publishView]);

  /** Arrow keys pan the viewport; +/- zoom. Only when the map itself has focus. */
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      changeZoom(1);
      return;
    }
    if (event.key === "-" || event.key === "_") {
      event.preventDefault();
      changeZoom(-1);
      return;
    }
    const step = 80;
    const dx = event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0;
    const dy = event.key === "ArrowDown" ? step : event.key === "ArrowUp" ? -step : 0;
    if (!dx && !dy) return;
    event.preventDefault();
    const c = toTile(origin.lat, origin.lng, displayZoomRef.current);
    const moved = fromTile(c.x + dx / TILE, c.y + dy / TILE, displayZoomRef.current);
    setView({ key: centerKey, origin: moved });
    originRef.current = moved;
    publishView(moved, zoomRef.current);
  }

  const stopPointer = (event: PointerEvent) => event.stopPropagation();

  /** Map a screen point to coordinates, given the origin at gesture start. */
  function pointAt(start: Coords, clientX: number, clientY: number): Coords | null {
    const rect = frame.current?.getBoundingClientRect();
    if (!rect) return null;
    const c = toTile(start.lat, start.lng, displayZoomRef.current);
    const picked = fromTile(
      c.x + (clientX - rect.left - rect.width / 2) / TILE,
      c.y + (clientY - rect.top - rect.height / 2) / TILE,
      displayZoomRef.current,
    );
    return { lat: Number(picked.lat.toFixed(6)), lng: Number(picked.lng.toFixed(6)) };
  }

  return (
    <div
      className={cn("h-full overflow-hidden rounded-xl border border-border bg-card", className)}
    >
      <div
        ref={frame}
        tabIndex={0}
        aria-label={t("nav.map")}
        onKeyDown={onKeyDown}
        onDoubleClick={() => changeZoom(1)}
        className={cn(
          "relative h-full min-h-[220px] w-full cursor-grab outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing sm:min-h-[240px]",
          // Embedded maps keep vertical page scrolling; full-screen captures.
          captureScroll ? "touch-none" : "touch-pan-y",
        )}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

          if (pointers.current.size === 1) {
            drag.current = {
              x: event.clientX,
              y: event.clientY,
              lat: origin.lat,
              lng: origin.lng,
            };
            return;
          }

          // A second finger turns the gesture into a pinch; discard the pan.
          drag.current = null;
          const [a, b] = [...pointers.current.values()];
          pinch.current = {
            distance: Math.hypot(a.x - b.x, a.y - b.y) || 1,
            zoom: displayZoomRef.current,
          };
        }}
        onPointerMove={(event) => {
          if (!pointers.current.has(event.pointerId)) return;
          pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

          // Pinch: scale continuously around the viewport, commit on release.
          if (pinch.current && pointers.current.size >= 2) {
            const [a, b] = [...pointers.current.values()];
            const distance = Math.hypot(a.x - b.x, a.y - b.y) || 1;
            const next = clampZoom(
              pinch.current.zoom + Math.log2(distance / pinch.current.distance),
            );
            displayZoomRef.current = next;
            setDisplayZoom(next);
            return;
          }

          if (!drag.current) return;
          const c = toTile(drag.current.lat, drag.current.lng, displayZoomRef.current);
          const moved = fromTile(
            c.x - (event.clientX - drag.current.x) / TILE,
            c.y - (event.clientY - drag.current.y) / TILE,
            displayZoomRef.current,
          );
          setView({ key: centerKey, origin: moved });
          originRef.current = moved;
        }}
        onPointerUp={(event) => {
          pointers.current.delete(event.pointerId);

          if (pinch.current) {
            if (pointers.current.size < 2) settlePinch();
            drag.current = null;
            return;
          }

          const start = drag.current;
          drag.current = null;
          if (!start) {
            publishView(originRef.current, zoomRef.current);
            return;
          }

          const dx = event.clientX - start.x;
          const dy = event.clientY - start.y;
          const moved = dx * dx + dy * dy >= 36;
          const picked = pointAt(start, event.clientX, event.clientY);

          if (!moved && picked) {
            if (onPickPoint) {
              onPickPoint(picked);
              // The pin stays where the user tapped; the view never recenters.
              return;
            }
            if (onCenterSelect) {
              setView({ key: centerKey, origin: picked });
              originRef.current = picked;
              publishView(picked, zoomRef.current);
              onCenterSelect(picked);
              return;
            }
          }

          if (moved && onCenterSelect) {
            const centerNow = originRef.current;
            onCenterSelect({
              lat: Number(centerNow.lat.toFixed(6)),
              lng: Number(centerNow.lng.toFixed(6)),
            });
            publishView(originRef.current, zoomRef.current);
            return;
          }

          // Double tap zooms where there is no pick action to conflict with.
          if (!moved && !onPickPoint && !onCenterSelect) {
            const now = Date.now();
            const last = lastTap.current;
            if (
              last &&
              now - last.at < 320 &&
              Math.hypot(event.clientX - last.x, event.clientY - last.y) < 32
            ) {
              lastTap.current = null;
              changeZoom(1);
              return;
            }
            lastTap.current = { at: now, x: event.clientX, y: event.clientY };
          }

          publishView(originRef.current, zoomRef.current);
        }}
        onPointerCancel={(event) => {
          pointers.current.delete(event.pointerId);
          if (pinch.current && pointers.current.size < 2) settlePinch();
          drag.current = null;
        }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 origin-center overflow-hidden rounded-xl will-change-transform dark:brightness-[0.85] dark:contrast-[1.15] dark:invert-[0.92] dark:hue-rotate-180"
          style={{ transform: `scale(${tileScale})` }}
        >
          {(mounted ? tiles : []).map((tile) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={`${tile.x}-${tile.y}-${tileZoom}`}
              src={`https://tile.openstreetmap.org/${tileZoom}/${tile.wrappedX}/${tile.y}.png`}
              alt=""
              draggable={false}
              decoding="async"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
              className="pointer-events-none absolute max-w-none select-none"
              style={{ width: TILE, height: TILE, left: tile.px, top: tile.py }}
            />
          ))}
        </div>

        {mounted && radiusStyle ? (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl"
          >
            <div
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-brand/60 bg-brand/10"
              style={radiusStyle}
            >
              <span className="absolute left-1/2 top-2 -translate-x-1/2 rounded-full bg-card/90 px-2 py-0.5 text-[10px] font-medium text-brand-strong ">
                {radiusKm} km
              </span>
            </div>
          </div>
        ) : null}

        {(mounted ? points : []).map((point) => {
          const at = project(point.lat, point.lng);
          if (at.x < -32 || at.y < -32 || at.x > size.width + 32 || at.y > size.height + 32) {
            return null;
          }
          const active = hovered === point.id || selected === point.id;
          const hasRating = Boolean(point.rating && point.rating > 0);
          const pill = hasRating
            ? point.rating!.toFixed(1)
            : point.price
              ? formatPrice(point.price)
              : "";
          return (
            <button
              key={point.id}
              type="button"
              onPointerDown={(event) => event.stopPropagation()}
              onDoubleClick={(event) => event.stopPropagation()}
              onClick={() => onSelect?.(point.id)}
              title={point.label}
              aria-label={`${point.label}${pill ? `: ${pill}` : ""}`}
              aria-expanded={selected === point.id}
              className={cn(
                "absolute z-10 -translate-x-1/2 -translate-y-full outline-none transition-transform hover:-translate-y-[calc(100%+2px)] focus-visible:ring-2 focus-visible:ring-ring",
                active ? "z-20" : "",
              )}
              style={{ left: at.x, top: at.y }}
            >
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full bg-foreground px-2.5 py-1 text-[11px] font-semibold tabular-nums text-background transition-transform duration-150",
                  active ? "scale-110 ring-2 ring-background" : "",
                )}
              >
                {hasRating ? (
                  <Star className="size-2.5 fill-current" aria-hidden />
                ) : (
                  <Scissors className="size-2.5" aria-hidden />
                )}
                {pill}
              </span>
              <span
                aria-hidden
                className={cn(
                  "mx-auto -mt-[3px] block size-2 rotate-45 rounded-[1px] bg-foreground",
                )}
              />
            </button>
          );
        })}

        {mounted &&
        activePoint &&
        activeAt &&
        activeAt.x > -40 &&
        activeAt.y > -40 &&
        activeAt.x < size.width + 40 &&
        activeAt.y < size.height + 40 ? (
          <MarkerCard
            key={activePoint.id}
            point={activePoint}
            at={activeAt}
            viewport={size}
            onClose={() => onDeselect?.()}
            onBook={onBook}
            loadPhotos={loadPhotos}
          />
        ) : null}

        {mounted && myLocation ? (
          <span
            aria-label={t("map.myLocation")}
            title={t("map.myLocation")}
            className="pointer-events-none absolute z-10 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-primary "
            style={{
              left: project(myLocation.lat, myLocation.lng).x,
              top: project(myLocation.lat, myLocation.lng).y,
            }}
          >
            <span className="absolute -inset-2 rounded-full bg-primary/20" />
          </span>
        ) : null}

        {mounted && pin ? (
          <span
            aria-hidden
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full"
            style={{
              left: project(pin.lat, pin.lng).x,
              top: project(pin.lat, pin.lng).y,
            }}
          >
            <MapPin className="size-9 fill-primary text-primary-foreground" />
          </span>
        ) : null}

        {onCenterSelect ? (
          <MapPin
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-1/2 z-10 size-8 -translate-x-1/2 -translate-y-full fill-primary text-primary-foreground "
          />
        ) : null}

        <div
          className="absolute right-2 top-2 z-20 flex flex-col gap-0.5 rounded-lg border border-border bg-card/90 p-0.5  backdrop-blur-sm"
          onPointerDown={stopPointer}
          onDoubleClick={(event) => event.stopPropagation()}
        >
          <Button
            type="button"
            size="icon-sm"
            className="size-9 sm:size-8"
            variant="ghost"
            onClick={() => changeZoom(1)}
            aria-label={t("map.zoomIn")}
            title={t("map.zoomIn")}
          >
            <Plus aria-hidden />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            className="size-9 sm:size-8"
            variant="ghost"
            onClick={() => changeZoom(-1)}
            aria-label={t("map.zoomOut")}
            title={t("map.zoomOut")}
          >
            <Minus aria-hidden />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            className="size-9 sm:size-8"
            variant="ghost"
            onClick={locate}
            disabled={locating}
            aria-label={t("map.locate")}
            title={t("map.locate")}
          >
            <Locate aria-hidden />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            className="size-9 sm:size-8"
            variant="ghost"
            onClick={resetView}
            aria-label={t("map.reset")}
            title={t("map.reset")}
          >
            <RotateCcw aria-hidden />
          </Button>
        </div>

        {onSearchArea ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onPointerDown={stopPointer}
            onClick={onSearchArea}
            disabled={!canSearchArea}
            aria-pressed={searchAreaActive}
            className={cn(
              "absolute left-1/2 z-20 -translate-x-1/2 gap-1.5 rounded-full bg-card px-3 text-card-foreground  hover:bg-muted dark:bg-card dark:text-card-foreground",
              onCenterSelect ? "bottom-14" : "bottom-3",
            )}
          >
            <Search aria-hidden />
            {t("map.searchArea")}
          </Button>
        ) : null}

        {onCenterSelect ? (
          <Button
            type="button"
            size="sm"
            onPointerDown={stopPointer}
            onClick={() => onCenterSelect(originRef.current)}
            className="absolute bottom-3 left-1/2 z-20 -translate-x-1/2 gap-1.5 rounded-full "
          >
            <MapPin aria-hidden />
            {centerSelectLabel ?? t("location.useMapCenter")}
          </Button>
        ) : null}

        {locationFailed ? (
          <p
            role="alert"
            className="absolute bottom-16 left-3 z-20 max-w-[70%] rounded-lg bg-card/95 px-2.5 py-1.5 text-xs text-destructive "
          >
            {t("map.locationError")}
          </p>
        ) : null}

        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
          onPointerDown={stopPointer}
          className="absolute bottom-1 right-1.5 z-20 rounded bg-card/85 px-1.5 py-0.5 text-[10px] leading-tight text-muted-foreground backdrop-blur-sm hover:underline"
        >
          © OpenStreetMap contributors
        </a>
      </div>
    </div>
  );
}
