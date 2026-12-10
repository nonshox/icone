"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { toast } from "sonner";

import { T } from "@/components/i18n/t";
import { EmptyState, ErrorState, LoadingRows, message } from "@/components/ui/app-state";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate, label } from "@/lib/domain/time";
import { statusLabelKey, type BookingRow, type Status } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/use-t";
import { useSetStatus, useWorkspaceBookings } from "@/lib/api/queries";
import { useLocaleStore } from "@/lib/store/locale";

/** Only the transitions the domain accepts (mirrors the calendar actions). */
const NEXT: Record<Status, Status[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["completed", "no_show", "cancelled"],
  cancelled: [],
  completed: [],
  no_show: [],
};

const DATE_LOCALE = { uz: "uz-UZ", ru: "ru-RU", en: "en-GB" } as const;

/** A button says what it will do, not the state it leads to. */
function actionLabelKey(status: Status): string {
  switch (status) {
    case "confirmed":
      return "work.agenda.accept";
    case "completed":
      return "work.agenda.done";
    case "no_show":
      return "work.agenda.noshow";
    case "cancelled":
      return "work.agenda.cancel";
    default:
      return statusLabelKey(status);
  }
}

function serviceNames(row: BookingRow): string {
  const names = (row.itemDetails ?? []).map((item) => item.name).filter(Boolean);
  return names.length > 0 ? names.join(" + ") : row.serviceName;
}

/** Newest day first: this is visit history, not an agenda. */
function group(rows: BookingRow[]): Array<[string, BookingRow[]]> {
  const byDate = new Map<string, BookingRow[]>();
  for (const row of rows) {
    const list = byDate.get(row.date) ?? [];
    list.push(row);
    byDate.set(row.date, list);
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, list]) => [date, list.sort((a, b) => a.start - b.start)]);
}

/** The appointment history, linked from the Bookings page (not global nav). */
export function ProfessionalBookings() {
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const bookings = useWorkspaceBookings();
  const setStatus = useSetStatus();

  function change(id: string, status: Status) {
    setStatus.mutate(
      { id, status },
      {
        onSuccess: () =>
          toast.success(
            `${t("work.agenda.toastStatus")}: ${t(actionLabelKey(status))}`,
          ),
        onError: (error) =>
          toast.error(t("work.toast.failed"), {
            description: message(error, t("common.tryAgain")),
          }),
      },
    );
  }

  let body: ReactNode;
  if (bookings.isPending) {
    body = <LoadingRows count={4} rowClassName="h-16 w-full rounded-xl" />;
  } else if (bookings.isError) {
    body = (
      <ErrorState
        error={bookings.error}
        fallback={t("work.loadError")}
        onRetry={() => void bookings.refetch()}
      />
    );
  } else if ((bookings.data ?? []).length === 0) {
    body = <EmptyState title={<T k="workspace.nav.appointments" />} description={<T k="visits.empty" />} />;
  } else {
    body = group(bookings.data ?? []).map(([date, list]) => (
      <section key={date}>
        <h3 className="mb-2 text-xs font-medium text-muted-foreground">
          {formatDate(date, DATE_LOCALE[locale])}
        </h3>
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {list.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5">
              <span className="w-14 shrink-0 text-sm font-medium tabular-nums">
                {label(row.start)}
              </span>
              <span className="min-w-0 flex-1 text-sm">
                <span className="font-medium">{row.customerName || "—"}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {[serviceNames(row), row.barberName].filter(Boolean).join(" · ")}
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
                    {t(actionLabelKey(status))}
                  </Button>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </section>
    ));
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium">
          <T k="workspace.nav.appointments" />
        </h2>
        <Link
          href="/workspace"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="size-3.5" aria-hidden />
          <T k="common.back" />
        </Link>
      </div>
      {body}
    </div>
  );
}
