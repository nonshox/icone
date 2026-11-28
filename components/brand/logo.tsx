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
        alt="icone"
        width={192}
        height={192}
        priority
        className="size-8 rounded-lg border border-border object-cover transition-opacity duration-300 hover:opacity-80"
      />
      {showName ? (
        <span className="font-heading text-base font-semibold tracking-tight text-foreground">
          icone
        </span>
      ) : null}
    </Link>
  );
}
