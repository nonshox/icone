"use client";

import { EmptyState, ErrorState } from "@/components/ui/app-state";
import { StatCard } from "@/components/ui/stat-card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAdminDashboard } from "@/lib/api/admin-queries";
import { T } from "@/components/i18n/t";
import { useT } from "@/lib/i18n/use-t";

import { Bars, Section } from "./admin-ui";

type HistogramPoint = { label: string; value: number };

/** The dashboard endpoint returns counts plus small histograms. */
type DashboardSnapshot = {
  users?: number;
  barbers?: number;
  bookings?: number;
  todayBookings?: number;
  reviews?: number;
  flaggedReviews?: number;
  bookingsInRange?: number;
  cancellationRate?: number;
  retention?: number;
  byStatus?: HistogramPoint[];
  byDay?: HistogramPoint[];
  byService?: HistogramPoint[];
};

function count(value: number | undefined): string {
  return String(value ?? 0);
}

export function DashboardView() {
  const query = useAdminDashboard();
  const t = useT();

  if (query.isPending) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-hidden>
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <Section title={<T k="nav.admin" />}>
        <ErrorState
          error={query.error}
          fallback={t("admin.loadError")}
          onRetry={() => void query.refetch()}
        />
      </Section>
    );
  }

  const stats = query.data as unknown as DashboardSnapshot;
  const statusRows = stats.byStatus ?? [];
  const services = stats.byService ?? [];
  const days = stats.byDay ?? [];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <StatCard label={<T k="admin.usersTotal" />} value={count(stats.users)} />
        <StatCard label={<T k="admin.barbersTotal" />} value={count(stats.barbers)} />
        <StatCard label={<T k="admin.bookingsTotal" />} value={count(stats.bookings)} />
        <StatCard
          label={<T k="admin.flaggedReviews" />}
          value={count(stats.flaggedReviews)}
          href="/admin/support"
        />
      </div>

      <div className="grid gap-x-8 gap-y-6 lg:grid-cols-2">
        <Section title={<T k="admin.byStatus" />}>
          {statusRows.length === 0 ? (
            <EmptyState>
              <T k="common.noData" />
            </EmptyState>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>
                      <T k="common.status" />
                    </TableHead>
                    <TableHead className="text-right">
                      <T k="admin.count" />
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {statusRows.map((row) => (
                    <TableRow key={row.label}>
                      <TableCell>{row.label}</TableCell>
                      <TableCell className="text-right tabular-nums">{row.value}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Section>

        <Section title={<T k="admin.popularServices" />}>
          {services.length === 0 ? (
            <EmptyState>
              <T k="common.noData" />
            </EmptyState>
          ) : (
            <Bars points={services} />
          )}
        </Section>

        <Section title={<T k="admin.bookingsByDay" />}>
          {days.length === 0 ? (
            <EmptyState>
              <T k="common.noData" />
            </EmptyState>
          ) : (
            <Bars points={days} />
          )}
        </Section>
      </div>
    </div>
  );
}
