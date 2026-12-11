import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

const widths = {
  narrow: "max-w-3xl",
  default: "max-w-6xl",
  wide: "max-w-7xl",
};

/**
 * The single page container. Every product screen uses the same horizontal
 * padding, top rhythm and bottom clearance; only the maximum width changes.
 */
export function PageMain({
  children,
  width = "default",
  className,
  id = "main",
}: {
  children: ReactNode;
  width?: keyof typeof widths;
  className?: string;
  id?: string;
}) {
  return (
    <main
      id={id}
      className={cn(
        "mx-auto w-full flex-1 px-4 pt-5 pb-10 sm:px-6 sm:pt-6 sm:pb-12",
        widths[width],
        className,
      )}
    >
      {children}
    </main>
  );
}
