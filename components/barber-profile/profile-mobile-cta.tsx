"use client";

import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { useEffect, useState } from "react";

import { T } from "@/components/i18n/t";
import { buttonVariants } from "@/components/ui/button";
import { formatPrice } from "@/lib/domain/time";
import { cn } from "@/lib/utils";

/**
 * The booking bar that follows the visitor down a public profile. It waits
 * until the hero's own button leaves the viewport so the first screen never
 * shows two identical calls to action, then slides in above the bottom tabs.
 */
export function ProfileMobileCta({
  targetId,
  href,
  name,
  title,
  price,
}: {
  /** The hero booking button this bar replaces while scrolling. */
  targetId: string;
  href: string;
  name: string;
  title?: string | null;
  price: number | null;
}) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const target = document.getElementById(targetId);
    if (!target) return;
    // The sticky header covers the top 56–64px of the viewport; treat that as
    // off-screen too so the bar does not overlap the hero button's last pixels.
    const observer = new IntersectionObserver(([entry]) => setShown(!entry.isIntersecting), {
      rootMargin: "-64px 0px 0px 0px",
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [targetId]);

  if (!shown) return null;

  return (
    <div className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 animate-in duration-200 fade-in-0 slide-in-from-bottom-2 md:hidden">
      <div className="glass-dock mx-auto flex max-w-md items-center gap-2.5 rounded-[1.4rem] px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{name}</p>
          {price !== null ? (
            <p className="flex items-baseline gap-1 text-[11px] whitespace-nowrap text-muted-foreground tabular-nums">
              <T k="common.startingAt" />
              <span className="font-medium text-foreground">{formatPrice(price)}</span>
            </p>
          ) : title ? (
            <p className="truncate text-[11px] text-muted-foreground">{title}</p>
          ) : null}
        </div>
        <Link
          href={href}
          className={cn(
            buttonVariants({ size: "lg" }),
            "h-9 shrink-0 gap-1 rounded-full px-3 text-xs lip-shadow",
          )}
        >
          <CalendarDays className="size-3.5" aria-hidden />
          <T k="barber.bookChair" />
        </Link>
      </div>
    </div>
  );
}
