"use client";

import type { ReactNode } from "react";

import { useT } from "@/lib/i18n/use-t";
import { useLocaleStore } from "@/lib/store/locale";

import type { ReportPoint } from "@/lib/api/admin-queries";

/** Shared app surfaces live in `components/ui`, never duplicated per area. */
export {
  EmptyState,
  EmptyState as Empty,
  ErrorState,
  FormError,
  LoadingRows,
  message,
} from "@/components/ui/app-state";
export { StatusBadge } from "@/components/ui/status-badge";
export { StatCard } from "@/components/ui/stat-card";

export function Section({
  title,
  description,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 border-t border-border pt-4">
      <header className="mb-3 space-y-1">
        <h2 className="text-sm font-semibold tracking-[-0.01em] text-foreground">{title}</h2>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </header>
      {children}
    </section>
  );
}

/** Minimal CSS chart. Heights come only from the supplied real figures. */
export function Bars({
  points,
  format,
}: {
  points: ReportPoint[];
  format?: (value: number) => string;
}) {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const values = points.map((point) => point.value);
  const max = Math.max(1, ...values);
  const numberFormat = locale === "uz" ? "uz-UZ" : locale === "ru" ? "ru-RU" : "en-US";
  const render = (value: number) => (format ? format(value) : value.toLocaleString(numberFormat));

  return (
    <div>
      <div className="-mx-1 overflow-x-auto px-1">
        <div
          className="flex h-28 min-w-max items-end gap-1"
          role="img"
          aria-label={t("admin.chart").replace("{count}", String(points.length))}
        >
          {points.map((point, index) => (
            <div
              key={`${point.label}-${index}`}
              className="w-3 shrink-0 rounded-t-sm bg-primary/70"
              style={{
                height: `${Math.max(2, Math.round((point.value / max) * 100))}%`,
              }}
              title={`${point.label}: ${render(point.value)}`}
            />
          ))}
        </div>
      </div>
      <ul className="sr-only">
        {points.map((point, index) => (
          <li key={`${point.label}-text-${index}`}>
            {point.label}: {render(point.value)}
          </li>
        ))}
      </ul>
      <div className="mt-2 flex justify-between gap-2 text-xs text-muted-foreground">
        <span className="min-w-0 truncate">{points[0]?.label ?? ""}</span>
        <span className="shrink-0 tabular-nums">
          {t("admin.peak")} {render(max)}
        </span>
        <span className="min-w-0 truncate text-right">
          {points[points.length - 1]?.label ?? ""}
        </span>
      </div>
    </div>
  );
}
