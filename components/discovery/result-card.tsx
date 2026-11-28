"use client";

import { MapPin, Navigation, Star } from "lucide-react";
import Link from "next/link";

import { profileHref } from "@/components/search/search-results";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { imageUrl } from "@/lib/client/files";
import type { SearchResult } from "@/lib/domain/discovery";
import { formatPrice, label as timeLabel } from "@/lib/domain/time";
import { useT } from "@/lib/i18n/use-t";
import { useDiscoveryStore } from "@/lib/store/discovery";

import { nextWhen } from "./query";

/** Public profile routes; the primary action uses the canonical /b/<slug>. */
function profilePageHref(row: SearchResult): string {
  return row.kind === "shop"
    ? `/shop/${encodeURIComponent(row.slug || row.id)}`
    : `/barbers/${encodeURIComponent(row.id)}`;
}

function photoStyle(value: string) {
  const url = imageUrl(value);
  if (!/^https?:\/\//.test(url)) return undefined;
  return { backgroundImage: `url("${url.replace(/"/g, "%22")}")` };
}

export function ResultCard({ row, today }: { row: SearchResult; today: string }) {
  const t = useT();
  const setFocused = useDiscoveryStore((state) => state.setFocused);
  const hasCoords = Boolean(row.lat && row.lng);
  const photo = photoStyle(row.photo);
  const mapHref = `/map?q=${encodeURIComponent(row.name)}&focus=${encodeURIComponent(row.id)}`;

  return (
    <Card size="sm" className="gap-0">
      <CardContent className="flex gap-3 p-3 sm:gap-4 sm:p-4">
        <div
          aria-hidden
          style={photo}
          className="grid size-16 shrink-0 place-items-center rounded-xl bg-muted bg-cover bg-center text-lg font-medium text-muted-foreground sm:size-20"
        >
          {!photo ? row.name.slice(0, 1).toUpperCase() : null}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium sm:text-base">{row.name}</p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {[row.subtitle, row.district, row.city].filter(Boolean).join(" · ")}
              </p>
            </div>
            {row.verified ? (
              <Badge variant="secondary" className="shrink-0 text-brand-strong">
                {t("shop.verified")}
              </Badge>
            ) : null}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {row.rating > 0 ? (
              <span className="flex items-center gap-1 tabular-nums">
                <Star className="size-3 fill-brand text-brand" aria-hidden />
                {row.rating.toFixed(1)}
                <span className="text-muted-foreground/80">
                  ({row.reviews} {t("map.reviews")})
                </span>
              </span>
            ) : null}
            {row.distance > 0 ? (
              <span className="flex items-center gap-1 tabular-nums">
                <MapPin className="size-3" aria-hidden />
                {row.distance.toFixed(1)} {t("discovery.km")}
              </span>
            ) : null}
            {row.price > 0 ? (
              <span className="tabular-nums">
                {t("landing.from")} {formatPrice(row.price)}
              </span>
            ) : null}
          </div>

          {row.next ? (
            <p className="mt-2 text-xs font-medium text-brand-strong">
              {t("discovery.nextSlot")
                .replace("{when}", nextWhen(row.next.date, today, t("discovery.tomorrow"), t("common.today")))
                .replace("{time}", timeLabel(row.next.start))}
            </p>
          ) : null}

          {row.services.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {row.services.slice(0, 3).map((service) => (
                <Badge key={service} variant="outline" className="font-normal">
                  {service}
                </Badge>
              ))}
              {row.services.length > 3 ? (
                <Badge variant="ghost" className="font-normal">
                  +{row.services.length - 3}
                </Badge>
              ) : null}
            </div>
          ) : null}
        </div>
      </CardContent>

      <Separator />

      <CardContent className="flex flex-wrap items-center gap-2 p-3 sm:p-4">
        <Button
          render={<Link href={profileHref(row.slug || row.id)} />}
          size="sm"
          className="h-8 rounded-lg px-4"
        >
          {t("common.book")}
        </Button>
        <Button
          render={<Link href={profilePageHref(row)} />}
          size="sm"
          variant="outline"
          className="h-8 rounded-lg px-3"
        >
          {t("discovery.viewProfile")}
        </Button>
        {hasCoords ? (
          <Button
            render={
              <Link
                href={mapHref}
                onClick={() =>
                  setFocused({ id: row.id, name: row.name, lat: row.lat, lng: row.lng })
                }
              />
            }
            size="sm"
            variant="ghost"
            className="ml-auto h-8 gap-1.5 rounded-lg text-muted-foreground hover:text-foreground"
          >
            <Navigation className="size-3.5" aria-hidden />
            {t("nav.map")}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
