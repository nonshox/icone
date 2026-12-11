import type { ComponentType, ReactNode } from "react";

import Link from "next/link";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type StatIcon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

/** One KPI card for the customer, professional and admin dashboards. */
export function StatCard({
  label,
  value,
  note,
  icon: Icon,
  href,
  className,
}: {
  label: ReactNode;
  value: string | number;
  note?: ReactNode;
  icon?: StatIcon;
  href?: string;
  className?: string;
}) {
  const card = (
    <Card className={cn("ring-0", className)}>
      <CardContent className="flex items-start justify-between gap-3 p-4 sm:p-5">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="mt-1.5 text-[1.75rem] leading-none font-semibold tracking-[-0.03em] tabular-nums">
            {value}
          </p>
          {note ? <p className="mt-2 text-xs text-muted-foreground">{note}</p> : null}
        </div>
        {Icon ? (
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
            <Icon className="size-4" aria-hidden />
          </span>
        ) : null}
      </CardContent>
    </Card>
  );

  if (href) {
    return (
      <Link href={href} className="block rounded-xl focus-visible:ring-2 focus-visible:ring-ring">
        {card}
      </Link>
    );
  }

  return card;
}
