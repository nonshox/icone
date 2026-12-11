"use client";

import { useState, type ReactNode } from "react";

import { T } from "@/components/i18n/t";
import { EmptyState, ErrorState, LoadingRows } from "@/components/ui/app-state";
import { Button } from "@/components/ui/button";
import { useBarberAnalytics } from "@/lib/api/barber-queries";
import { formatPrice } from "@/lib/domain/time";
import { statusLabelKey, type Status } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/use-t";

const RANGES = [7, 30, 90] as const;
type Range = (typeof RANGES)[number];

type Point = { label: string; value: number };

function RangeSwitch({ range, onChange }: { range: Range; onChange: (range: Range) => void }) {
  const t = useT();
  return (
    <div
      role="group"
      aria-label={t("work.analytics.period")}
      className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-card p-0.5"
    >
      {RANGES.map((days) => (
        <Button
          key={days}
          type="button"
          size="xs"
          variant={range === days ? "secondary" : "ghost"}
          aria-pressed={range === days}
          onClick={() => onChange(days)}
        >
          {t(
            days === 7
              ? "work.analytics.week"
              : days === 30
                ? "work.analytics.month"
                : "work.analytics.quarter",
          )}
        </Button>
      ))}
    </div>
  );
}

function Kpi({ label, value, hint }: { label: ReactNode; value: string; hint?: ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2.5">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums">{value}</p>
      {hint ? <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function Panel({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-3">
      <h2 className="text-xs font-medium text-muted-foreground">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Bars({ points }: { points: Point[] }) {
  const max = Math.max(1, ...points.map((point) => point.value));
  return (
    <div>
      <div className="flex h-28 items-end gap-1">
        {points.map((point, index) => (
          <div
            key={`${point.label}-${index}`}
            title={`${point.label}: ${point.value}`}
            style={{ height: `${Math.max(2, Math.round((point.value / max) * 100))}%` }}
            className="min-w-1 flex-1 rounded-t bg-primary/70"
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-muted-foreground tabular-nums">
        <span>{points[0]?.label.slice(5) ?? ""}</span>
        <span>{points.at(-1)?.label.slice(5) ?? ""}</span>
      </div>
    </div>
  );
}

function BarList({
  points,
  translate,
}: {
  points: Point[];
  translate?: (label: string) => string;
}) {
  const max = Math.max(1, ...points.map((point) => point.value));

  if (points.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        <T k="common.noData" />
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {points.map((point) => (
        <li key={point.label}>
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="min-w-0 truncate">
              {translate ? translate(point.label) : point.label}
            </span>
            <span className="shrink-0 text-muted-foreground tabular-nums">{point.value}</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${(point.value / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/**
 * Workspace analytics. Every number comes from stored bookings; there are no
 * trend arrows or projections that the data cannot support.
 */
export function BarberAnalytics() {
  const t = useT();
  const [range, setRange] = useState<Range>(30);
  const query = useBarberAnalytics(range);

  if (query.isPending) return <LoadingRows />;
  if (query.isError) {
    return (
      <ErrorState
        error={query.error}
        fallback={t("work.loadError")}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const stats = query.data;
  if (!stats || stats.total === 0) {
    return (
      <div className="space-y-4">
        <div className="flex justify-end">
          <RangeSwitch range={range} onChange={setRange} />
        </div>
        <EmptyState
          title={<T k="work.analytics.empty" />}
          description={<T k="work.analytics.emptyHint" />}
        />
      </div>
    );
  }

  const statusNames = (label: string) => t(statusLabelKey(label as Status));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          <T k="work.analytics.range" />
        </p>
        <RangeSwitch range={range} onChange={setRange} />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Kpi label={<T k="work.analytics.revenue" />} value={formatPrice(stats.revenue)} />
        <Kpi
          label={<T k="work.analytics.total" />}
          value={String(stats.total)}
          hint={<T k="visits.title" />}
        />
        <Kpi label={<T k="work.analytics.avgTicket" />} value={formatPrice(stats.avgTicket)} />
        <Kpi
          label={<T k="work.analytics.retention" />}
          value={`${stats.retention}%`}
          hint={<T k="work.analytics.returning" />}
        />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Kpi label={<T k="common.completed" />} value={String(stats.completed)} />
        <Kpi label={<T k="work.analytics.cancelled" />} value={String(stats.cancelled)} />
        <Kpi label={<T k="work.analytics.noShow" />} value={String(stats.noShow)} />
        <Kpi label={<T k="work.stat.pending" />} value={String(stats.pending)} />
      </div>

      <Panel title={<T k="work.analytics.byDay" />}>
        <Bars points={stats.byDay} />
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={<T k="work.analytics.byService" />}>
          <BarList points={stats.byService.slice(0, 6)} />
        </Panel>
        <Panel title={<T k="work.analytics.byHour" />}>
          <BarList points={stats.byHour} />
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={<T k="work.analytics.byStatus" />}>
          <BarList points={stats.byStatus} translate={statusNames} />
        </Panel>
        <Panel title={<T k="work.analytics.customerMix" />}>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="text-lg font-semibold tabular-nums">{stats.uniqueCustomers}</p>
              <p className="text-[11px] text-muted-foreground">
                <T k="work.analytics.uniqueCustomers" />
              </p>
            </div>
            <div>
              <p className="text-lg font-semibold tabular-nums">{stats.newCustomers}</p>
              <p className="text-[11px] text-muted-foreground">
                <T k="work.analytics.newCustomers" />
              </p>
            </div>
            <div>
              <p className="text-lg font-semibold tabular-nums">{stats.returningCustomers}</p>
              <p className="text-[11px] text-muted-foreground">
                <T k="work.analytics.returning" />
              </p>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
