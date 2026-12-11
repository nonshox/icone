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

/** Join address parts once: a typed city inside the street line is not repeated. */
function addressParts(parts: Array<string | undefined>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of parts) {
    const text = (part ?? "").trim();
    if (!text) continue;
    const key = text
      .toLowerCase()
      .replace(/\s+(shahri|shahar|tumani|tuman|viloyati|viloyat)$/i, "")
      .trim();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(text);
  }
  return out;
}

export function ResultCard({ result, onBook }: { result: SearchResult; onBook?: () => void }) {
  const t = useT();
  const photo = imageUrl(result.photo || result.cover);
  const address = addressParts([result.address, result.district, result.city]).join(" · ");
  const services = [...new Set(result.services)].slice(0, 4);

  return (
    <article className="group overflow-hidden rounded-2xl border border-border/80 bg-card transition-[border-color,background-color] duration-150 hover:border-foreground/15 hover:bg-muted/10">
      <div className="flex gap-3 p-3 sm:gap-4 sm:p-4">
        <Link
          href={publicProfileHref(result)}
          aria-label={`${result.name}: ${t("map.profile")}`}
          className="relative block size-24 shrink-0 overflow-hidden rounded-xl bg-muted focus-visible:ring-2 focus-visible:ring-ring sm:size-28"
        >
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photo}
              alt=""
              loading="lazy"
              decoding="async"
              className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              onError={(e) => {
                const img = e.currentTarget;
                if (img.dataset.fallback) {
                  img.style.display = "none";
                  return;
                }
                img.dataset.fallback = "1";
                if (photo.includes("/preview?"))
                  img.src = photo
                    .replace("/preview?", "/view?")
                    .replace(/&output=[^&]+/, "")
                    .replace(/&quality=[^&]+/, "")
                    .replace(/&width=[^&]+/, "")
                    .replace(/&height=[^&]+/, "");
                else img.style.display = "none";
              }}
            />
          ) : (
            <span className="grid size-full place-items-center text-muted-foreground/70">
              <ImageIcon className="size-6" aria-hidden />
            </span>
          )}
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="truncate text-[15px] font-semibold tracking-[-0.015em]">
                {result.name}
              </h2>
              {result.subtitle ? (
                <p className="truncate text-xs text-muted-foreground">{result.subtitle}</p>
              ) : null}
            </div>
            {result.price > 0 ? (
              <span className="shrink-0 text-right text-[15px] font-semibold tabular-nums">
                <span className="block text-[10px] font-medium text-muted-foreground">
                  {t("common.startingAt")}
                </span>
                {formatPrice(result.price)}
              </span>
            ) : null}
          </div>

          {address ? (
            <div className="mt-1.5 flex items-start gap-1 text-[11px] text-muted-foreground">
              <MapPin className="mt-0.5 size-3 shrink-0 text-brand-strong" aria-hidden />
              <span className="line-clamp-1 min-w-0 flex-1">{address}</span>
              {result.distance > 0 ? (
                <span className="shrink-0 tabular-nums">
                  {result.distance.toFixed(1)} {t("discovery.km")}
                </span>
              ) : null}
            </div>
          ) : null}

          {services.length > 0 ? (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {services.map((service) => (
                <span
                  key={service}
                  className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground"
                >
                  {service}
                </span>
              ))}
            </div>
          ) : null}

          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
            {result.rating > 0 ? (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Star className="size-3 fill-brand text-brand" aria-hidden />
                {result.rating.toFixed(1)} ({result.reviews})
              </span>
            ) : null}
            {result.next ? (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <span className="size-1.5 rounded-full bg-primary" aria-hidden />
                {formatDate(result.next.date)} · {timeLabel(result.next.start)}
              </span>
            ) : null}
          </div>

          <div className="mt-2 flex items-center justify-end gap-2">
            <Link
              href={publicProfileHref(result)}
              className="mr-auto text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {t("map.profile")}
            </Link>
            {onBook ? (
              <Button
                type="button"
                size="sm"
                onClick={onBook}
                aria-label={`${t("common.book")}: ${result.name}`}
                className="h-8 rounded-full px-3"
              >
                {t("common.book")}
              </Button>
            ) : (
              <Link
                href={bookingHref(result)}
                className={cn(buttonVariants({ size: "sm" }), "h-8 rounded-full px-3")}
                aria-label={`${t("common.book")}: ${result.name}`}
              >
                {t("common.book")}
              </Link>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
