"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/use-t";

/**
 * Shared app surfaces live in `components/ui`. Re-exported here so every
 * professional screen uses the same implementation: one empty state, one
 * error state and one status badge.
 */
export {
  EmptyState,
  EmptyState as Empty,
  ErrorState,
  FormError,
  LoadingRows,
  message,
} from "@/components/ui/app-state";
export { StatusBadge } from "@/components/ui/status-badge";

/**
 * The one professional-workspace surface: plain white, hairline border, no
 * blur and no decorative shadow. Dark mode inherits the same tokens.
 */
export const panelClass =
  "rounded-2xl border border-border bg-card shadow-none ring-0";

/** A quiet inset used for nested form sections inside a panel. */
export const sectionClass = "rounded-xl border border-border bg-background";

/** One KPI tile style, shared by the dashboard and analytics. */
export function KpiTile({
  label,
  value,
  hint,
  className,
}: {
  label: ReactNode;
  value: string | number;
  hint?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-background px-4 py-3",
        className,
      )}
    >
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/** A quiet label/value pair used in compact summary cards. */
export function DetailRow({
  label,
  children,
}: {
  label: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border py-1.5 text-sm last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{children}</span>
    </div>
  );
}

export function ToggleRow({
  label,
  hint,
  checked,
  onChange,
  id,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  id: string;
}) {
  return (
    <div className="flex items-start gap-3 py-2 text-sm">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(value) => onChange(value === true)}
        className="mt-0.5"
      />
      <div className="space-y-0.5">
        <Label htmlFor={id} className="cursor-pointer font-medium">
          {label}
        </Label>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
    </div>
  );
}

/**
 * Client-side pills for the professional shell: the server resolves the
 * capability-scoped links, the browser marks the current one. The row scrolls
 * horizontally on narrow screens instead of wrapping into a tall stack.
 */
export function NavPills({
  links,
  labelKey,
}: {
  links: ReadonlyArray<{ href: string; label: string }>;
  labelKey: string;
}) {
  const pathname = usePathname();
  const t = useT();
  const active = links
    .filter(
      (link) =>
        pathname === link.href || pathname.startsWith(`${link.href}/`),
    )
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <nav
      aria-label={t(labelKey)}
      className="-mx-4 overflow-x-auto border-b border-border px-4 sm:-mx-6 sm:px-6"
    >
      <div className="flex min-w-max gap-1">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active === link.href ? "page" : undefined}
            className={cn(
              "relative whitespace-nowrap px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
              active === link.href && "font-medium text-foreground",
            )}
          >
            {t(link.label)}
            {active === link.href ? (
              <span
                aria-hidden
                className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand-strong"
              />
            ) : null}
          </Link>
        ))}
      </div>
    </nav>
  );
}
