"use client";

import { Heart, MapPin, Navigation, Star } from "lucide-react";
import Link from "next/link";

import { T } from "@/components/i18n/t";
import { profileHref } from "@/lib/navigation";
import { Button } from "@/components/ui/button";
import { imageUrl } from "@/lib/client/files";
import type { SearchResult } from "@/lib/domain/discovery";
import { formatDate, formatPrice, label as timeLabel } from "@/lib/domain/time";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

/**
 * One result card in the /book grid. The whole card opens the booking sheet;
 * the heart is a sibling (never a nested button) and is only shown for chairs
 * because /api/favorites stores real barber ids, not businesses.
 */
export function ResultCard({
  result,
  active = false,
  saved = false,
  favoriteBusy = false,
  onFavorite,
  onHover,
  onBook,
}: {
  result: SearchResult;
  active?: boolean;
  saved?: boolean;
  favoriteBusy?: boolean;
  onFavorite?: () => void;
  onHover?: (hovered: boolean) => void;
  onBook: () => void;
}) {
  const t = useT();
  const photo = imageUrl(result.cover || result.photo);
  const address = [result.district, result.city, result.address]
    .filter(Boolean)
    .join(" · ");

  return (
    <article
      onMouseEnter={() => onHover?.(true)}
      onMouseLeave={() => onHover?.(false)}
      className={cn(
        "group relative overflow-hidden rounded-xl border border-border bg-card transition-colors",
        active && "border-brand ring-1 ring-brand/40",
      )}
    >
      <button
        type="button"
        onClick={onBook}
        aria-label={`${t("common.book")} — ${result.name}`}
        className="block w-full cursor-pointer text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="relative block h-32 w-full overflow-hidden bg-muted sm:h-36">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photo}
              alt=""
              loading="lazy"
              className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <span className="grid size-full place-items-center text-3xl font-semibold text-muted-foreground/50">
              {result.name.slice(0, 1).toUpperCase()}
            </span>
          )}
          {result.rating > 0 ? (
            <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-card/95 px-2 py-1 text-xs font-semibold tabular-nums shadow-sm">
              <Star className="size-3 fill-brand text-brand" aria-hidden />
              {result.rating.toFixed(1)}
            </span>
          ) : null}
        </span>

        <span className="block space-y-1 p-2.5">
          <span className="flex items-start justify-between gap-2">
            <span className="min-w-0 truncate text-sm font-semibold">{result.name}</span>
            {result.price > 0 ? (
              <span className="shrink-0 text-xs font-medium tabular-nums text-foreground">
                {formatPrice(result.price)}
              </span>
            ) : null}
          </span>
          <span className="block truncate text-xs text-muted-foreground">{result.subtitle}</span>
          {address ? (
            <span className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <MapPin className="mt-0.5 size-3 shrink-0 text-brand-strong" aria-hidden />
              <span className="line-clamp-2">{address}</span>
            </span>
          ) : null}
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs text-muted-foreground">
            {result.distance > 0 ? (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Navigation className="size-3" aria-hidden />
                {result.distance.toFixed(1)} {t("discovery.km")}
              </span>
            ) : null}
            <span className="tabular-nums">
              {result.reviews} {t("map.reviews")}
            </span>
            {result.next ? (
              <span className="w-full tabular-nums">
                {t("map.next")}: {formatDate(result.next.date)} · {timeLabel(result.next.start)}
              </span>
            ) : null}
          </span>
        </span>
      </button>

      {onFavorite ? (
        <Button
          type="button"
          size="icon-sm"
          variant="outline"
          disabled={favoriteBusy}
          aria-pressed={saved}
          aria-label={saved ? t("favorites.removeAsk") : t("favorites.saveThis")}
          title={saved ? t("favorites.removeAsk") : t("favorites.saveThis")}
          onClick={(event) => {
            event.stopPropagation();
            onFavorite();
          }}
          className={cn(
            "absolute top-2 right-2 z-10 size-8 rounded-full bg-card/95 shadow-sm",
            saved && "border-brand/60 bg-brand/10 text-brand-strong",
          )}
        >
          <Heart className={cn("size-4", saved && "fill-current")} aria-hidden />
        </Button>
      ) : null}

      <div className="flex items-center justify-between gap-2 border-t border-border px-2.5 py-1.5">
        <Link
          href={profileHref(result.slug || result.id)}
          className="truncate text-xs text-muted-foreground transition-colors hover:text-brand-strong hover:underline"
        >
          {result.kind === "shop" ? t("map.shops") : t("map.barbers")}
        </Link>
        <Button type="button" size="sm" onClick={onBook} className="rounded-lg">
          <T k="common.book" />
        </Button>
      </div>
    </article>
  );
}
