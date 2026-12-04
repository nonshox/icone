"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { imageUrl } from "@/lib/client/files";
import type { PortfolioItem } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/use-t";

type Props = {
  items: PortfolioItem[];
};

export function PortfolioGallery({ items }: Props) {
  const t = useT();
  const [open, setOpen] = useState<number | null>(null);
  const active = open === null ? null : items[open];

  useEffect(() => {
    if (open === null) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") setOpen((i) => (i === null ? i : Math.min(items.length - 1, i + 1)));
      if (e.key === "ArrowLeft") setOpen((i) => (i === null ? i : Math.max(0, i - 1)));
    }
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, items.length]);

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {items.map((item, index) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => setOpen(index)}
              className="group w-full overflow-hidden rounded-2xl border border-border bg-muted text-left focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="aspect-[4/5] w-full overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl(item.url)}
                  alt={item.note || t("work.portfolio.untitled")}
                  loading="lazy"
                  className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
              </div>
              {item.note ? (
                <p className="truncate px-3 py-2 text-xs text-muted-foreground">{item.note}</p>
              ) : null}
            </button>
          </li>
        ))}
      </ul>

      {active && open !== null ? (
        <div
          className="fixed inset-0 z-50 bg-black/90 p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={t("barber.recentWork")}
        >
          <div className="mx-auto flex h-full max-w-5xl flex-col">
            <div className="flex items-center justify-between gap-3 text-white">
              <p className="min-w-0 truncate text-sm text-white/80">
                {active.note || t("work.portfolio.untitled")}
              </p>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                className="text-white hover:bg-white/10 hover:text-white"
                aria-label={t("common.close")}
                onClick={() => setOpen(null)}
              >
                <X aria-hidden />
              </Button>
            </div>

            <div className="relative grid min-h-0 flex-1 place-items-center py-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageUrl(active.url)}
                alt={active.note || t("work.portfolio.untitled")}
                className="max-h-full w-auto max-w-full rounded-xl object-contain"
              />
              {open > 0 ? (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="absolute left-0 text-white hover:bg-white/10 hover:text-white"
                  aria-label={t("common.back")}
                  onClick={() => setOpen((i) => (i === null ? i : i - 1))}
                >
                  <ChevronLeft aria-hidden />
                </Button>
              ) : null}
              {open < items.length - 1 ? (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="absolute right-0 text-white hover:bg-white/10 hover:text-white"
                  aria-label={t("common.next")}
                  onClick={() => setOpen((i) => (i === null ? i : i + 1))}
                >
                  <ChevronRight aria-hidden />
                </Button>
              ) : null}
            </div>

            <p className="text-center text-xs text-white/60 tabular-nums">
              {open + 1} / {items.length}
            </p>
          </div>
        </div>
      ) : null}
    </>
  );
}
