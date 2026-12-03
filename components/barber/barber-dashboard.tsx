"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

import { T } from "@/components/i18n/t";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAgenda, useSetStatus } from "@/lib/api/queries";
import { useShopDate } from "@/lib/client/date";
import { useT } from "@/lib/i18n/use-t";
import { label } from "@/lib/domain/time";
import type { BookingRow, Status } from "@/lib/domain/types";

import {
  Empty,
  ErrorState,
  LoadingRows,
  message,
  panelClass,
  StatusBadge,
} from "./barber-ui";

const NEXT: Record<Status, Status[]> = {
  pending: ["confirmed", "rejected", "cancelled"],
  confirmed: ["done", "noshow", "cancelled"],
  rejected: [],
  cancelled: [],
  done: [],
  noshow: [],
};

function actionLabel(target: Status, t: (key: string) => string): string {
  switch (target) {
    case "confirmed":
      return t("work.agenda.accept");
    case "rejected":
      return t("work.agenda.reject");
    case "cancelled":
      return t("work.agenda.cancel");
    case "done":
      return t("work.agenda.done");
    case "noshow":
      return t("work.agenda.noshow");
    default:
      return t(`status.${target}`);
  }
}

function BookingRowView({
  booking,
  busy,
  onChange,
}: {
  booking: BookingRow;
  busy: boolean;
  onChange: (id: string, status: Status) => void;
}) {
  const t = useT();
  const actions = NEXT[booking.status];

  return (
    <li className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{booking.customerName}</span>
          <StatusBadge status={booking.status} />
        </div>
        <p className="truncate text-sm text-muted-foreground">
          {booking.serviceName || "—"}
        </p>
        <p className="text-xs tabular-nums text-muted-foreground">
          {label(booking.start)}–{label(booking.end)}
        </p>
      </div>
      {actions.length > 0 ? (
        <div className="flex flex-wrap gap-1 sm:justify-end">
          {actions.map((status) => (
            <Button
              key={status}
              type="button"
              size="xs"
              variant={
                status === "rejected" || status === "cancelled" || status === "noshow"
                  ? "destructive"
                  : status === "done"
                    ? "secondary"
                    : "outline"
              }
              disabled={busy}
              onClick={() => onChange(booking.id, status)}
            >
              {actionLabel(status, t)}
              {busy ? <Loader2 className="size-3 animate-spin" aria-hidden /> : null}
            </Button>
          ))}
        </div>
      ) : null}
    </li>
  );
}

function PendingPanel({
  bookings,
  busy,
  onChange,
}: {
  bookings: BookingRow[];
  busy: boolean;
  onChange: (id: string, status: Status) => void;
}) {
  return (
    <Card className={panelClass}>
      <CardHeader className="pb-3">
        <CardTitle><T k="work.dashboard.pendingTitle" /></CardTitle>
        <CardDescription><T k="work.dashboard.pendingHint" /></CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {bookings.length === 0 ? (
          <Empty><T k="work.dashboard.allCaughtUp" /></Empty>
        ) : (
          <ul className="divide-y rounded-xl border border-border">
            {bookings.map((booking) => (
              <BookingRowView
                key={booking.id}
                booking={booking}
                busy={busy}
                onChange={onChange}
              />
            ))}
          </ul>
        )}
        <Link
          href="/barber/bookings"
          className="text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <T k="work.dashboard.viewAgenda" />
        </Link>
      </CardContent>
    </Card>
  );
}

function TodayPanel({
  bookings,
  busy,
  onChange,
}: {
  bookings: BookingRow[];
  busy: boolean;
  onChange: (id: string, status: Status) => void;
}) {
  return (
    <Card className={panelClass}>
      <CardHeader className="pb-3">
        <CardTitle><T k="work.dashboard.todayTitle" /></CardTitle>
        <CardDescription><T k="work.dashboard.todayHint" /></CardDescription>
      </CardHeader>
      <CardContent>
        {bookings.length === 0 ? (
          <Empty><T k="work.agenda.noBookings" /></Empty>
        ) : (
          <ul className="divide-y rounded-xl border border-border">
            {bookings.map((booking) => (
              <BookingRowView
                key={booking.id}
                booking={booking}
                busy={busy}
                onChange={onChange}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function BarberDashboard() {
  const t = useT();
  const today = useShopDate();
  const agenda = useAgenda(today);
  const setStatus = useSetStatus();

  function change(id: string, status: Status) {
    setStatus.mutate(
      { id, status },
      {
        onSuccess: () =>
          toast.success(
            `${t("work.agenda.toastStatus")}: ${t(`status.${status}`)}`,
          ),
        onError: (error) =>
          toast.error(t("work.toast.failed"), {
            description: message(error, t("common.tryAgain")),
          }),
      },
    );
  }

  if (agenda.isPending) return <LoadingRows />;
  if (agenda.isError) {
    return <ErrorState error={agenda.error} fallback={t("work.agenda.loadError")} />;
  }

  const bookings = [...(agenda.data ?? [])].sort((a, b) => a.start - b.start);
  const pending = bookings.filter((booking) => booking.status === "pending");
  const todayBookings = bookings.filter((booking) => booking.status !== "pending");

  return (
    <div className="space-y-4">
      <PendingPanel
        bookings={pending}
        busy={setStatus.isPending}
        onChange={change}
      />
      <TodayPanel
        bookings={todayBookings}
        busy={setStatus.isPending}
        onChange={change}
      />
    </div>
  );
}
