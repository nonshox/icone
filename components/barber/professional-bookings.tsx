"use client";

import { useBookings, useSetStatus } from "@/lib/api/queries";
import { StatusBadge } from "@/components/ui/status-badge";
import { T } from "@/components/i18n/t";
import {
  EmptyState,
  ErrorState,
  LoadingRows,
  message,
} from "@/components/ui/app-state";
import { Button } from "@/components/ui/button";
import { formatDate, label } from "@/lib/domain/time";
import type { BookingRow, Status } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/use-t";
import { toast } from "sonner";

/** Only the transitions the domain accepts (mirrors the calendar actions). */
const NEXT: Record<Status, Status[]> = {
  pending: ["confirmed", "rejected", "cancelled"],
  confirmed: ["done", "noshow", "cancelled"],
  rejected: [],
  cancelled: [],
  done: [],
  noshow: [],
};

function group(rows: BookingRow[]): Array<[string, BookingRow[]]> {
  const byDate = new Map<string, BookingRow[]>();
  for (const row of rows) {
    const list = byDate.get(row.date) ?? [];
    list.push(row);
    byDate.set(row.date, list);
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, list]) => [
      date,
      list.sort((a, b) => a.start - b.start),
    ]);
}

/** One compact list of real appointments — no calendar tabs or second inbox. */
export function ProfessionalBookings() {
  const t = useT();
  const bookings = useBookings();
  const setStatus = useSetStatus();

  function change(id: string, status: Status) {
    setStatus.mutate(
      { id, status },
      {
        onSuccess: () =>
          toast.success(`${t("work.agenda.toastStatus")}: ${t(`status.${status}`)}`),
        onError: (error) =>
          toast.error(t("work.toast.failed"), {
            description: message(error, t("common.tryAgain")),
          }),
      },
    );
  }

  if (bookings.isPending) return <LoadingRows count={4} rowClassName="h-16 w-full rounded-xl" />;
  if (bookings.isError) {
    return (
      <ErrorState
        error={bookings.error}
        fallback={t("work.loadError")}
        onRetry={() => void bookings.refetch()}
      />
    );
  }

  const rows = bookings.data ?? [];
  if (rows.length === 0) {
    return <EmptyState description={<T k="search.empty" />} />;
  }

  return (
    <div className="space-y-5">
      {group(rows).map(([date, list]) => (
        <section key={date}>
          <h2 className="mb-2 text-xs font-medium text-muted-foreground">
            {formatDate(date)}
          </h2>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {list.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5"
              >
                <span className="w-14 shrink-0 text-sm font-medium tabular-nums">
                  {label(row.start)}
                </span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="font-medium">{row.customerName || "—"}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[row.serviceName, row.barberName].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <StatusBadge status={row.status} />
                <span className="flex flex-wrap gap-1">
                  {NEXT[row.status].map((status) => (
                    <Button
                      key={status}
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={setStatus.isPending}
                      onClick={() => change(row.id, status)}
                    >
                      {t(`status.${status}`)}
                    </Button>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
