import Image from "next/image";
import Link from "next/link";

import { cn } from "@/lib/utils";

/**
 * The icone mark. `showName` adds the wordmark for the shell header, the menu
 * sheet and the footer; other surfaces keep the compact icon-only form.
 */
export function Logo({
  className,
  href = "/",
  showName = false,
}: {
  className?: string;
  href?: string;
  showName?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-label="icone — home"
      className={cn("inline-flex shrink-0 items-center gap-2", className)}
    >
      <Image
        src="/logotype/android-chrome-192x192.png"
        alt={showName ? "" : "icone"}
        width={192}
        height={192}
        priority
        fetchPriority="high"
        className="size-8 rounded-md object-cover ring-1 ring-border/60"
      />
      {showName ? (
        <span className="text-[15px] font-semibold tracking-[-0.02em] text-foreground">icone</span>
      ) : null}
    </Link>
  );
}
