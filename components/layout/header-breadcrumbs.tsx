"use client";

import { ChevronLeft, ChevronRight, House } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/use-t";
import { segmentLabelKeys } from "@/lib/navigation";
import { cn } from "@/lib/utils";

/** Compact breadcrumb group rendered inside the navbar, not as a second bar. */
export function HeaderBreadcrumbs() {
  const pathname = usePathname();
  const router = useRouter();
  const t = useT();
  const segments = pathname.split("/").filter(Boolean);
  const publicProfile = ["b", "barbers", "shop"].includes(segments[0] ?? "");

  if (segments.length === 0) return null;

  const crumbs = segments.map((segment, index) => {
    // The directory pages are gone: the "barbers" crumb is a shortcut back to
    // the one discovery surface, while the profile crumb keeps its real URL.
    const href =
      ["b", "barbers", "shop"].includes(segment) && index < segments.length - 1
        ? "/book"
        : `/${segments.slice(0, index + 1).join("/")}`;
    const previous = segments[index - 1] ?? "";
    const dynamic =
      ["b", "shop", "barbers", "bookings"].includes(previous) ||
      /^[a-f0-9]{20,}$/i.test(segment) ||
      segment.includes("_");
    const label = dynamic
      ? previous === "bookings"
        ? t("nav.visit")
        : t("nav.profile")
      : t(segmentLabelKeys[segment] ?? segment);
    return { href, label, last: index === segments.length - 1 };
  });

  return (
    <nav
      aria-label={t("nav.breadcrumb")}
      className={cn(
        "min-w-0 items-center gap-0.5",
        publicProfile ? "flex" : "hidden lg:flex",
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={() => router.back()}
        aria-label={t("nav.back")}
        className="size-8"
      >
        <ChevronLeft className="size-3.5" aria-hidden />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        render={<Link href="/" aria-label={t("nav.home")} />}
        className="hidden size-8 sm:inline-flex"
      >
        <House className="size-3.5" aria-hidden />
      </Button>
      <span aria-hidden className="mx-1 hidden h-4 w-px shrink-0 bg-border sm:block" />
      <div
        className={cn(
          "min-w-0 items-center gap-1",
          publicProfile ? "flex" : "hidden lg:flex",
        )}
      >
        {crumbs.map((crumb) => (
          <span key={crumb.href} className="flex min-w-0 items-center gap-1">
            <ChevronRight className="size-3 shrink-0 text-muted-foreground/60" aria-hidden />
            {crumb.last ? (
              <span className="max-w-[18ch] truncate text-xs font-medium text-foreground">
                {crumb.label}
              </span>
            ) : (
              <Link
                href={crumb.href}
                className="max-w-[18ch] truncate text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                {crumb.label}
              </Link>
            )}
          </span>
        ))}
      </div>
    </nav>
  );
}
