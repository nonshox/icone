"use client";

import { MapPin, Star } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { imageUrl } from "@/lib/client/files";
import { publicProfileHref } from "@/lib/navigation";
import type { SearchResult } from "@/lib/domain/discovery";
import { formatDate, formatPrice, label as timeLabel } from "@/lib/domain/time";
import { useT } from "@/lib/i18n/use-t";

export function ResultCard({
  result,
  onBook,
}: {
  result: SearchResult;
  onBook: () => void;
}) {
  const t = useT();
  const photo = imageUrl(result.photo);
  const address = [result.district, result.city, result.address]
    .filter(Boolean)
    .join(" · ");

  return (
    <article className="overflow-hidden rounded-xl border border-border bg-card">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photo}
          alt=""
          loading="lazy"
          className="h-32 w-full object-cover sm:h-36"
        />
      ) : null}
      <div className="space-y-2 p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold">{result.name}</h2>
            <p className="truncate text-xs text-muted-foreground">{result.subtitle}</p>
          </div>
          {result.price > 0 ? (
            <span className="shrink-0 text-xs font-medium tabular-nums">
              {formatPrice(result.price)}
            </span>
          ) : null}
        </div>
        {address ? (
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <MapPin className="mt-0.5 size-3 shrink-0 text-brand-strong" aria-hidden />
            <span className="line-clamp-2">{address}</span>
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {result.rating > 0 ? (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Star className="size-3 fill-brand text-brand" aria-hidden />
              {result.rating.toFixed(1)} ({result.reviews})
            </span>
          ) : null}
          {result.next ? (
            <span className="tabular-nums">
              {t("map.next")}: {formatDate(result.next.date)} · {timeLabel(result.next.start)}
            </span>
          ) : null}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
          <Link
            href={publicProfileHref(result.kind, result.id, result.slug)}
            className="truncate text-xs text-muted-foreground transition-colors hover:text-brand-strong hover:underline"
          >
            {result.kind === "shop" ? t("map.shops") : t("map.barbers")}
          </Link>
          <Button
            type="button"
            size="sm"
            onClick={onBook}
            aria-label={`${t("common.book")} — ${result.name}`}
          >
            {t("common.book")}
          </Button>
        </div>
      </div>
    </article>
  );
}
