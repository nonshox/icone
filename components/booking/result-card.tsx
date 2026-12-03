"use client";

import { ImageIcon, MapPin, Star } from "lucide-react";
import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";
import { imageUrl } from "@/lib/client/files";
import { bookingHref, publicProfileHref } from "@/lib/navigation";
import type { SearchResult } from "@/lib/domain/discovery";
import { formatDate, formatPrice, label as timeLabel } from "@/lib/domain/time";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

export function ResultCard({
  result,
  onBook,
}: {
  result: SearchResult;
  onBook?: () => void;
}) {
  const t = useT();
  const photo = imageUrl(result.photo || result.cover);
  const address = [result.district, result.city, result.address]
    .filter(Boolean)
    .join(" · ");

  return (
    <article className="group overflow-hidden rounded-[1.25rem] border border-border/80 bg-card transition-all duration-200 hover:border-border hover:shadow-[var(--glass-shadow)]">
      <Link
        href={publicProfileHref(result.id)}
        aria-label={`${result.name} — ${t("map.profile")}`}
        className="relative block aspect-[16/9] overflow-hidden bg-muted focus-visible:ring-2 focus-visible:ring-ring"
      >
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo}
            alt=""
            loading="lazy"
            className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
          />
        ) : (
          <span className="grid size-full place-items-center text-muted-foreground/70">
            <ImageIcon className="size-8" aria-hidden />
          </span>
        )}
      </Link>
      <div className="space-y-3 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-[15px] font-semibold tracking-[-0.01em]">
              {result.name}
            </h2>
            <p className="mt-0.5 truncate text-sm text-muted-foreground">{result.subtitle}</p>
          </div>
          {result.price > 0 ? (
            <span className="shrink-0 text-right text-sm font-semibold tabular-nums tracking-tight">
              <span className="block text-[11px] font-medium text-muted-foreground">
                {t("common.startingAt")}
              </span>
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
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
          {result.rating > 0 ? (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Star className="size-3 fill-brand text-brand" aria-hidden />
              {result.rating.toFixed(1)} ({result.reviews})
            </span>
          ) : null}
          {result.verified ? (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-brand-strong">
              {t("map.verified")}
            </span>
          ) : null}
          {result.next ? (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <span className="size-1.5 rounded-full bg-primary" aria-hidden />
              {t("map.next")}: {formatDate(result.next.date)} · {timeLabel(result.next.start)}
            </span>
          ) : null}
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-4">
          <Link
            href={publicProfileHref(result.id)}
            className="truncate text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            {t("map.profile")}
          </Link>
          {onBook ? (
            <Button
              type="button"
              size="sm"
              onClick={onBook}
              aria-label={`${t("common.book")} — ${result.name}`}
              className="rounded-full px-4"
            >
              {t("common.book")}
            </Button>
          ) : (
            <Link
              href={bookingHref(result.slug)}
              className={cn(buttonVariants({ size: "sm" }), "rounded-full px-4")}
              aria-label={`${t("common.book")} — ${result.name}`}
            >
              {t("common.book")}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
