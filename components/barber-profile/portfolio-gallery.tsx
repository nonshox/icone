"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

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
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open === null) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight")
        setOpen((i) => (i === null ? i : Math.min(items.length - 1, i + 1)));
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

  // Move focus into the lightbox and give it back on close (keyboard users
  // must not stay behind the overlay).
  const isOpen = open !== null;
  useEffect(() => {
    if (!isOpen) return;
    returnFocus.current = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    return () => returnFocus.current?.focus?.();
  }, [isOpen]);

  return (
    <>
      <ul className="grid grid-cols-3 gap-2 sm:gap-3">
        {items.map((item, index) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => setOpen(index)}
              className="group relative block aspect-square w-full overflow-hidden rounded-xl bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              aria-label={item.note || t("work.portfolio.untitled")}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageUrl(item.url)}
                alt={item.note || t("work.portfolio.untitled")}
                loading="lazy"
                decoding="async"
                className="size-full object-cover transition duration-300 group-hover:scale-[1.03]"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (img.dataset.fallback) return;
                  img.dataset.fallback = "1";
                  const view = imageUrl(item.url, { original: true });
                  if (view && view !== img.src) img.src = view;
                }}
              />
              <span
                className="pointer-events-none absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/10"
                aria-hidden
              />
            </button>
          </li>
        ))}
      </ul>

      {active && open !== null ? (
        <div
          ref={dialogRef}
          tabIndex={-1}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-4 outline-none sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={t("barber.recentWork")}
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(null);
          }}
        >
          <div className="relative flex w-full max-w-4xl flex-col items-center">
            <div className="mb-3 flex w-full items-center justify-between gap-3 text-white">
              <p className="min-w-0 truncate text-sm text-white/75">{active.note || ""}</p>
              <div className="flex items-center gap-2">
                <span className="text-xs text-white/60 tabular-nums">
                  {open + 1} / {items.length}
                </span>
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
            </div>

            <div className="relative flex w-full items-center justify-center">
              {open > 0 ? (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="absolute left-0 z-10 text-white hover:bg-white/10 hover:text-white sm:-left-12"
                  aria-label={t("common.back")}
                  onClick={() => setOpen((i) => (i === null ? i : i - 1))}
                >
                  <ChevronLeft aria-hidden />
                </Button>
              ) : null}

              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageUrl(active.url)}
                alt={active.note || t("work.portfolio.untitled")}
                decoding="async"
                className="max-h-[78dvh] w-auto max-w-full rounded-2xl object-contain"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (img.dataset.fallback) return;
                  img.dataset.fallback = "1";
                  const view = imageUrl(active.url, { original: true });
                  if (view && view !== img.src) img.src = view;
                }}
              />

              {open < items.length - 1 ? (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="absolute right-0 z-10 text-white hover:bg-white/10 hover:text-white sm:-right-12"
                  aria-label={t("common.next")}
                  onClick={() => setOpen((i) => (i === null ? i : i + 1))}
                >
                  <ChevronRight aria-hidden />
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
