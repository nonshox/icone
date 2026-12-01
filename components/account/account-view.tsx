"use client";

import {
  ArrowUpRight,
  CalendarDays,
  Clock,
  Heart,
  MessageSquare,
  Settings,
  UserRound,
} from "lucide-react";
import Link from "next/link";

import { T } from "@/components/i18n/t";
import { SignOutButton } from "@/components/auth/sign-out-button";
import {
  EmptyState,
  ErrorState,
  LoadingRows,
} from "@/components/ui/app-state";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  useCustomerOverview,
  useFavorites,
  useNotifications,
} from "@/lib/api/customer-queries";
import { useThreads } from "@/lib/api/message-queries";
import { useBookings } from "@/lib/api/queries";
import type { SessionUser } from "@/lib/auth/types";
import { useShopDate } from "@/lib/client/date";
import { formatDate, label } from "@/lib/domain/time";
import { HOLDING_STATUSES, type Profile } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * The customer home. Everything here is customer-only: the next visit, recent
 * visits, saved professionals, messages, the waitlist and account settings.
 * Editing lives on `/settings`; the role-specific next step is one quiet link.
 */
export function AccountView({
  user,
  profile,
  professional,
}: {
  user: SessionUser;
  profile: Profile;
  professional: boolean;
}) {
  const t = useT();
  const today = useShopDate();
  const bookings = useBookings();
  const favorites = useFavorites();
  const inbox = useNotifications();
  const threads = useThreads();

  // Always called, before any early return: the overview is a memoised hook.
  const overview = useCustomerOverview({
    bookings: bookings.data ?? [],
    favorites: favorites.data ?? [],
    inbox: inbox.data ?? { notifications: [], unread: 0 },
    today: today ?? "",
  });

  const contact =
    profile.phone ||
    user.email ||
    (user.telegramUsername ? `@${user.telegramUsername}` : "—");

  const loading =
    !today || bookings.isPending || favorites.isPending || inbox.isPending;
  const failed =
    bookings.isError || favorites.isError || inbox.isError;

  const unreadMessages =
    threads.data?.reduce((sum, thread) => sum + (thread.unread ?? 0), 0) ?? 0;

  const quickLinks = [
    {
      href: "/bookings",
      key: "nav.myVisits",
      Icon: CalendarDays,
      note: `${overview.stats.upcoming} ${t("customer.upcoming")} · ${overview.stats.completed} ${t("customer.completed")}`,
    },
    {
      href: "/favorites",
      key: "nav.saved",
      Icon: Heart,
      note: `${overview.stats.favorites} ${t("favorites.count")}`,
    },
    {
      href: "/messages",
      key: "nav.messages",
      Icon: MessageSquare,
      note:
        unreadMessages > 0
          ? `${unreadMessages} ${t("inbox.unread")}`
          : t("customer.messagesBody"),
    },
    {
      href: "/waits",
      key: "nav.waitlist",
      Icon: Clock,
      note: t("waitlist.pageSubtitle"),
    },
    {
      href: "/settings",
      key: "nav.settings",
      Icon: Settings,
      note: t("settings.detailsBody"),
    },
  ] as const;

  const recentVisits = (bookings.data ?? [])
    .filter(
      (booking) =>
        booking.date < (today ?? "") ||
        !HOLDING_STATUSES.includes(booking.status),
    )
    .sort((a, b) => (a.date === b.date ? b.start - a.start : a.date < b.date ? 1 : -1))
    .slice(0, 2);

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full border border-border bg-muted text-sm font-medium">
              {initials(profile.name) || <UserRound className="size-4" />}
            </span>
            <div className="min-w-0">
              <CardTitle className="truncate">{profile.name}</CardTitle>
              <CardDescription className="truncate">{contact}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Link
            href="/settings"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "rounded-lg",
            )}
          >
            <Settings className="size-3.5" aria-hidden />
            <T k="nav.settings" />
          </Link>
          <SignOutButton />
        </CardContent>
      </Card>

      {loading ? (
        <LoadingRows count={4} rowClassName="h-20 w-full" />
      ) : failed ? (
        <ErrorState fallback={t("customer.loadError")} />
      ) : (
        <>
          <section className="space-y-3" aria-labelledby="account-next-visit">
            <div>
              <h2 id="account-next-visit" className="text-lg font-medium">
                <T k="customer.nextVisit" />
              </h2>
              <p className="text-sm text-muted-foreground">
                <T k="customer.nextVisitBody" />
              </p>
            </div>
            {overview.nextBooking ? (
              <Card size="sm">
                <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{overview.nextBooking.serviceName}</p>
                      <StatusBadge status={overview.nextBooking.status} />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {overview.nextBooking.barberName} ·{" "}
                      <span className="tabular-nums">
                        {formatDate(overview.nextBooking.date)} ·{" "}
                        {label(overview.nextBooking.start)}
                      </span>
                    </p>
                  </div>
                  <Link
                    href={`/bookings/${overview.nextBooking.id}`}
                    className={cn(
                      buttonVariants({ size: "sm" }),
                      "shrink-0 rounded-lg",
                    )}
                  >
                    <T k="customer.manage" />
                  </Link>
                </CardContent>
              </Card>
            ) : (
              <EmptyState
                icon={<CalendarDays className="size-5" aria-hidden />}
                title={t("customer.noChair")}
                action={
                  <Link
                    href="/book"
                    className={cn(buttonVariants({ size: "sm" }), "rounded-lg")}
                  >
                    <T k="customer.bookChair" />
                  </Link>
                }
              />
            )}
          </section>

          <section className="space-y-3" aria-labelledby="account-quick-links">
            <h2 id="account-quick-links" className="text-lg font-medium">
              <T k="account.subtitle" />
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {quickLinks.map(({ href, key, Icon, note }) => (
                <Link
                  key={href}
                  href={href}
                  className="group flex items-start gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:bg-muted/40"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border text-brand-strong">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium"><T k={key} /></span>
                      <ArrowUpRight
                        className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        aria-hidden
                      />
                    </span>
                    <span className="block text-xs leading-relaxed text-muted-foreground">
                      {note}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </section>

          <section className="space-y-3" aria-labelledby="account-history">
            <div className="flex items-end justify-between gap-3">
              <h2 id="account-history" className="text-lg font-medium">
                <T k="visits.history" />
              </h2>
              <Link
                href="/bookings"
                className="text-xs font-medium text-brand-strong hover:underline"
              >
                <T k="common.view" />
              </Link>
            </div>
            {recentVisits.length === 0 ? (
              <EmptyState>{t("visits.noPast")}</EmptyState>
            ) : (
              <ul className="space-y-2">
                {recentVisits.map((booking) => (
                  <li key={booking.id}>
                    <Link
                      href={`/bookings/${booking.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm hover:bg-muted/40"
                    >
                      <span className="min-w-0 truncate font-medium">
                        {booking.serviceName}
                      </span>
                      <span className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="tabular-nums">{formatDate(booking.date)}</span>
                        <StatusBadge status={booking.status} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <div className="pt-1">
        <Link
          href={professional ? "/barber" : "/become-barber"}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <T k={professional ? "nav.professionalMode" : "customer.becomeBarber"} />
          <ArrowUpRight className="size-3" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
