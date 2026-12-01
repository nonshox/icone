"use client";

import { Clock3, Loader2 } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { toast } from "sonner";

import { T } from "@/components/i18n/t";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useBarberDashboard, useBarberSettings } from "@/lib/api/barber-queries";
import { useAgenda, useSetStatus } from "@/lib/api/queries";
import { useShopDate } from "@/lib/client/date";
import { useT } from "@/lib/i18n/use-t";
import { addDays, formatDate, label, shopClock } from "@/lib/domain/time";
import type { BookingRow, Status } from "@/lib/domain/types";

import {
  Empty,
  ErrorState,
  LoadingRows,
  message,
  panelClass,
  StatusBadge,
} from "./barber-ui";

/** Only the transitions the domain actually accepts. */
const NEXT: Record<Status, Status[]> = {
  pending: ["confirmed", "rejected", "cancelled"],
  confirmed: ["done", "noshow", "cancelled"],
  rejected: [],
  cancelled: [],
  done: [],
  noshow: [],
};

const linkClass =
  "inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground";

/* ------------------------------------------------------------- shop clock */

const subscribe = (onChange: () => void) => {
  const id = window.setInterval(onChange, 30_000);
  return () => window.clearInterval(id);
};

type Clock = { date: string; minutes: number };

let cachedClock: Clock | null = null;
function getClock(): Clock {
  const now = shopClock();
  if (
    !cachedClock ||
    cachedClock.date !== now.date ||
    cachedClock.minutes !== now.minutes
  ) {
    cachedClock = now;
  }
  return cachedClock;
}
const serverClock = (): Clock | null => null;

/** Shop time in the browser; nothing clock-based is rendered on the server. */
function useShopNow() {
  return useSyncExternalStore<Clock | null>(subscribe, getClock, serverClock);
}

/* -------------------------------------------------------------- building blocks */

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

function StatusActions({
  booking,
  busy,
  onChange,
}: {
  booking: BookingRow;
  busy: boolean;
  onChange: (id: string, status: Status) => void;
}) {
  const t = useT();
  const targets = NEXT[booking.status];

  if (targets.length === 0) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }

  return (
    <div className="flex flex-wrap gap-1 sm:justify-end">
      {targets.map((target) => (
        <Button
          key={target}
          type="button"
          size="xs"
          variant={
            target === "rejected" ||
            target === "cancelled" ||
            target === "noshow"
              ? "destructive"
              : target === "done"
                ? "secondary"
                : "outline"
          }
          disabled={busy}
          onClick={() => onChange(booking.id, target)}
        >
          {actionLabel(target, t)}
          {busy ? <Loader2 className="size-3 animate-spin" aria-hidden /> : null}
        </Button>
      ))}
    </div>
  );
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
        <p className="text-xs text-muted-foreground tabular-nums">
          {label(booking.start)}–{label(booking.end)}
        </p>
      </div>
      <StatusActions booking={booking} busy={busy} onChange={onChange} />
    </li>
  );
}

/* ------------------------------------------------------------------ panels */

function TodayPanel({
  bookings,
  isPending,
  isError,
  busy,
  onChange,
}: {
  bookings: BookingRow[];
  isPending: boolean;
  isError: boolean;
  busy: boolean;
  onChange: (id: string, status: Status) => void;
}) {
  const t = useT();

  return (
    <Card className={`${panelClass} lg:col-span-2`}>
      <CardHeader className="pb-3">
        <CardTitle>
          <T k="work.dashboard.todayTitle" />
        </CardTitle>
        <CardDescription>
          <T k="work.dashboard.todayHint" />
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <LoadingRows />
        ) : isError ? (
          <ErrorState fallback={t("work.agenda.loadError")} />
        ) : bookings.length === 0 ? (
          <Empty>{t("work.agenda.noBookings")}</Empty>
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

function PendingPanel({
  bookings,
  isPending,
  isError,
  busy,
  onChange,
}: {
  bookings: BookingRow[];
  isPending: boolean;
  isError: boolean;
  busy: boolean;
  onChange: (id: string, status: Status) => void;
}) {
  const t = useT();

  return (
    <Card className={panelClass}>
      <CardHeader className="pb-3">
        <CardTitle>
          <T k="work.dashboard.pendingTitle" />
        </CardTitle>
        <CardDescription>
          <T k="work.dashboard.pendingHint" />
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {isPending ? (
          <LoadingRows />
        ) : isError ? (
          <ErrorState fallback={t("work.agenda.loadError")} />
        ) : bookings.length === 0 ? (
          <Empty>{t("work.dashboard.allCaughtUp")}</Empty>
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
        <Link href="/barber/bookings" className={linkClass}>
          <T k="work.dashboard.viewAgenda" />
        </Link>
      </CardContent>
    </Card>
  );
}

function NextPanel({
  booking,
  today,
  isPending,
  isError,
}: {
  booking: BookingRow | null;
  today: string;
  isPending: boolean;
  isError: boolean;
}) {
  const t = useT();
  const when = booking
    ? booking.date === today
      ? t("common.today")
      : booking.date === addDays(today, 1)
        ? t("work.dashboard.tomorrow")
        : formatDate(booking.date)
    : "";

  return (
    <Card className={panelClass}>
      <CardHeader className="pb-3">
        <CardTitle>
          <T k="work.dashboard.nextTitle" />
        </CardTitle>
        <CardDescription>
          <T k="work.dashboard.nextHint" />
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <LoadingRows />
        ) : isError ? (
          <ErrorState fallback={t("work.agenda.loadError")} />
        ) : !booking ? (
          <Empty>{t("work.dashboard.nextEmpty")}</Empty>
        ) : (
          <div className="space-y-1.5">
            <p className="text-lg font-semibold tabular-nums">
              {label(booking.start)}–{label(booking.end)}
            </p>
            <p className="text-sm text-muted-foreground">{when}</p>
            <p className="font-medium">{booking.customerName}</p>
            <p className="text-sm text-muted-foreground">
              {booking.serviceName || "—"}
            </p>
            <StatusBadge status={booking.status} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function WorkspacePanel() {
  const settings = useBarberSettings();
  const t = useT();
  const profile = settings.data?.barber;
  const place = [profile?.city, profile?.address].filter(Boolean).join(", ");

  return (
    <Card className={panelClass}>
      <CardHeader className="pb-3">
        <CardTitle>
          <T k="work.dashboard.locationTitle" />
        </CardTitle>
        <CardDescription>
          <T k="work.dashboard.locationHint" />
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {settings.isPending ? (
          <LoadingRows />
        ) : settings.isError ? (
          <ErrorState error={settings.error} fallback={t("work.loadError")} />
        ) : !profile ? (
          <Empty>{t("work.dashboard.locationEmpty")}</Empty>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{profile.name}</span>
              <Badge variant={profile.active ? "secondary" : "outline"}>
                <T k={profile.active ? "common.open" : "work.services.hidden"} />
              </Badge>
            </div>
            {place ? (
              <p className="text-sm text-muted-foreground">{place}</p>
            ) : null}
            {profile.phone ? (
              <p className="text-sm text-muted-foreground">{profile.phone}</p>
            ) : null}
            <div className="flex flex-wrap gap-x-4 gap-y-2 pt-1">
              <Link href="/barber/settings" className={linkClass}>
                <T k="work.dashboard.editProfile" />
              </Link>
              <Link href="/barber/settings#schedule" className={linkClass}>
                <Clock3 className="size-4" aria-hidden />
                <T k="work.staff.hours" />
              </Link>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ screen */

export function BarberDashboard() {
  const dashboard = useBarberDashboard();
  const t = useT();
  const today = useShopDate();
  const now = useShopNow();
  const agenda = useAgenda(today);
  const tomorrow = useAgenda(today ? addDays(today, 1) : "");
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

  if (dashboard.isPending) return <LoadingRows />;
  if (dashboard.isError) {
    return (
      <ErrorState error={dashboard.error} fallback={t("work.loadError")} />
    );
  }

  const data = dashboard.data;
  if (!data) return <Empty>{t("work.loadError")}</Empty>;

  const sorted = [...(agenda.data ?? [])].sort((a, b) => a.start - b.start);
  const pending = sorted.filter((row) => row.status === "pending");
  const todayAppointments = sorted.filter((row) => row.status !== "pending");
  const confirmedToday = sorted.filter((row) => row.status === "confirmed");
  const upcoming = now
    ? confirmedToday.filter((row) => row.end > now.minutes)
    : confirmedToday;
  const next =
    upcoming[0] ??
    [...(tomorrow.data ?? [])]
      .filter((row) => row.status === "confirmed")
      .sort((a, b) => a.start - b.start)[0] ??
    null;

  return (
    <div className="space-y-4">
      <PendingPanel
        bookings={pending}
        isPending={agenda.isPending}
        isError={agenda.isError}
        busy={setStatus.isPending}
        onChange={change}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <TodayPanel
          bookings={todayAppointments}
          isPending={agenda.isPending}
          isError={agenda.isError}
          busy={setStatus.isPending}
          onChange={change}
        />
        <div className="space-y-4">
          <NextPanel
            booking={next}
            today={today}
            isPending={agenda.isPending}
            isError={agenda.isError && !tomorrow.data}
          />
          <WorkspacePanel />
        </div>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
        <span>
          <T k="common.today" />: {" "}
          <span className="font-medium text-foreground tabular-nums">
            {data.today}
          </span>
        </span>
        <span>
          <T k="work.stat.pending" />: {" "}
          <span className="font-medium text-foreground tabular-nums">
            {data.pending}
          </span>
        </span>
        <span>
          <T k="common.upcoming" />: {" "}
          <span className="font-medium text-foreground tabular-nums">
            {data.upcoming}
          </span>
        </span>
      </div>
    </div>
  );
}
