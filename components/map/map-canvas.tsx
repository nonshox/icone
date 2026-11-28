"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

export type MapPoint = {
  id: string;
  lat: number;
  lng: number;
  label: string;
  kind?: string;
};

const TILE = 256;

function toTile(lat: number, lng: number, zoom: number) {
  const n = 2 ** zoom;
  return {
    x: ((lng + 180) / 360) * n,
    y: ((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * n,
  };
}

function fromTile(x: number, y: number, zoom: number) {
  const n = 2 ** zoom;
  const lng = (x / n) * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
  return { lat, lng };
}

type Props = {
  center: { lat: number; lng: number };
  points: MapPoint[];
  selected?: string | null;
  onSelect?: (id: string) => void;
  onMove?: (bounds: { north: number; south: number; east: number; west: number }) => void;
  onLocate?: (coords: { lat: number; lng: number }) => void;
};

/**
 * A small OSM raster map with no API key. Tiles come from OpenStreetMap, which
 * has full coverage of Uzbekistan; coordinates always come from real profiles.
 */
export function MapCanvas({
  center,
  points,
  selected,
  onSelect,
  onMove,
  onLocate,
}: Props) {
  const t = useT();
  const [zoom, setZoom] = useState(12);
  const centerKey = `${center.lat},${center.lng}`;
  const [view, setView] = useState<{
    key: string;
    origin: { lat: number; lng: number };
  }>(() => ({ key: centerKey, origin: center }));
  const origin = view.key === centerKey ? view.origin : center;
  const [size, setSize] = useState({ width: 800, height: 480 });
  const [myLocation, setMyLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const frame = useRef<HTMLDivElement>(null);

  const locate = useCallback(() => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const point = { lat: coords.latitude, lng: coords.longitude };
        setMyLocation(point);
        setView({ key: centerKey, origin: point });
        setZoom(13);
        onLocate?.(point);
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 },
    );
  }, [centerKey, onLocate]);

  useEffect(() => {
    if (!frame.current) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) setSize({ width: rect.width, height: rect.height });
    });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  const tiles = useMemo(() => {
    const c = toTile(origin.lat, origin.lng, zoom);
    const left = Math.floor(c.x - size.width / TILE / 2) - 1;
    const top = Math.floor(c.y - size.height / TILE / 2) - 1;
    const right = Math.ceil(c.x + size.width / TILE / 2) + 1;
    const bottom = Math.ceil(c.y + size.height / TILE / 2) + 1;
    const rows: Array<{ x: number; y: number; px: number; py: number }> = [];
    for (let y = top; y <= bottom; y += 1) {
      for (let x = left; x <= right; x += 1) {
        rows.push({
          x,
          y,
          px: (x - c.x) * TILE + size.width / 2,
          py: (y - c.y) * TILE + size.height / 2,
        });
      }
    }
    return rows;
  }, [origin.lat, origin.lng, zoom, size.width, size.height]);

  const project = useCallback(
    (lat: number, lng: number) => {
      const c = toTile(origin.lat, origin.lng, zoom);
      const p = toTile(lat, lng, zoom);
      return {
        x: (p.x - c.x) * TILE + size.width / 2,
        y: (p.y - c.y) * TILE + size.height / 2,
      };
    },
    [origin.lat, origin.lng, zoom, size.width, size.height],
  );

  const publish = useCallback(
    (point: { lat: number; lng: number }) => {
      if (!onMove) return;
      const halfX = size.width / 2 / TILE;
      const halfY = size.height / 2 / TILE;
      const c = toTile(point.lat, point.lng, zoom);
      const northWest = fromTile(c.x - halfX, c.y - halfY, zoom);
      const southEast = fromTile(c.x + halfX, c.y + halfY, zoom);
      onMove({
        north: northWest.lat,
        south: southEast.lat,
        east: southEast.lng,
        west: northWest.lng,
      });
    },
    [onMove, size.width, size.height, zoom],
  );

  // Publish only once on mount and after an explicit user action. Publishing
  // on every render made the parent's bounds update retrigger this render.
  const published = useRef(false);
  useEffect(() => {
    if (published.current) return;
    published.current = true;
    publish(origin);
  }, [publish, origin]);

  const drag = useRef<{ x: number; y: number; lat: number; lng: number } | null>(null);
  const draggedCenter = useRef<{ lat: number; lng: number } | null>(null);

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div
        ref={frame}
        className="relative h-[420px] w-full cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={(event) => {
          drag.current = {
            x: event.clientX,
            y: event.clientY,
            lat: origin.lat,
            lng: origin.lng,
          };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          const c = toTile(drag.current.lat, drag.current.lng, zoom);
          const moved = fromTile(
            c.x - (event.clientX - drag.current.x) / TILE,
            c.y - (event.clientY - drag.current.y) / TILE,
            zoom,
          );
          draggedCenter.current = moved;
          setView({ key: centerKey, origin: moved });
        }}
        onPointerUp={() => {
          drag.current = null;
          publish(draggedCenter.current ?? origin);
          draggedCenter.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        {tiles.map((tile) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={`${tile.x}-${tile.y}-${zoom}`}
            src={`https://tile.openstreetmap.org/${zoom}/${tile.x}/${tile.y}.png`}
            alt=""
            draggable={false}
            className="pointer-events-none absolute max-w-none select-none"
            style={{
              width: TILE,
              height: TILE,
              left: tile.px,
              top: tile.py,
            }}
          />
        ))}

        {points.map((point) => {
          const at = project(point.lat, point.lng);
          if (at.x < -32 || at.y < -32 || at.x > size.width + 32 || at.y > size.height + 32) {
            return null;
          }
          const active = selected === point.id;
          return (
            <Button
              key={point.id}
              type="button"
              variant="outline"
              size="xs"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => onSelect?.(point.id)}
              title={point.label}
              className={cn(
                "absolute h-auto -translate-x-1/2 -translate-y-full gap-1 rounded-full bg-card px-2 py-1 shadow-sm transition-transform hover:scale-105",
                active
                  ? "z-10 border-brand text-brand-strong"
                  : "border-border text-foreground",
              )}
              style={{ left: at.x, top: at.y }}
            >
              {point.label}
            </Button>
          );
        })}

        {myLocation ? (
          <span
            aria-label={t("map.myLocation")}
            title={t("map.myLocation")}
            className="pointer-events-none absolute z-10 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-primary shadow"
            style={{
              left: project(myLocation.lat, myLocation.lng).x,
              top: project(myLocation.lat, myLocation.lng).y,
            }}
          />
        ) : null}
      </div>

      <Separator />
      <div className="flex items-center justify-between gap-3 px-3 py-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => setZoom((value) => Math.min(18, value + 1))}
            aria-label={t("map.zoomIn")}
            title={t("map.zoomIn")}
          >
            +
          </Button>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => setZoom((value) => Math.max(3, value - 1))}
            aria-label={t("map.zoomOut")}
          >
            −
          </Button>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={locate}
            disabled={locating}
            aria-label={t("map.locate")}
          >
            {locating ? t("map.locating") : t("map.locate")}
          </Button>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => {
              setView({ key: centerKey, origin: center });
              publish(center);
            }}
            aria-label={t("map.reset")}
          >
            {t("map.reset")}
          </Button>
        </div>
        <span>© OpenStreetMap contributors</span>
      </div>
    </div>
  );
}
