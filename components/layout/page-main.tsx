import type { ReactNode } from "react";

import { Breadcrumbs, type Crumb } from "@/components/ui/breadcrumbs";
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
  breadcrumbs,
}: {
  children: ReactNode;
  width?: keyof typeof widths;
  className?: string;
  id?: string;
  breadcrumbs?: Crumb[];
}) {
  return (
    <main
      id={id}
      className={cn(
        "mx-auto w-full flex-1 px-4 pt-6 pb-12 sm:px-6 sm:pt-8 sm:pb-16",
        widths[width],
        className,
      )}
    >
      {breadcrumbs?.length ? <Breadcrumbs items={breadcrumbs} /> : null}
      {children}
    </main>
  );
}
