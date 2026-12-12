"use client";

import { Check, CheckCheck, Inbox } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

import { T } from "@/components/i18n/t";
import { EmptyState, ErrorState, LoadingRows, message } from "@/components/ui/app-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useInfiniteNotifications, useMarkNotificationRead } from "@/lib/api/customer-queries";
import { useProfile } from "@/lib/api/queries";
import { useT } from "@/lib/i18n/use-t";
import { formatDate } from "@/lib/domain/time";

/** The customer inbox: booking and reminder updates in one list. */
export function NotificationsView() {
  const t = useT();
  const profile = useProfile();
  const inbox = useInfiniteNotifications();
  const mark = useMarkNotificationRead();

  function markOne(id: string) {
    mark.mutate(
      { id },
      {
        onSuccess: () => toast.success(t("inbox.marked")),
        onError: (error) =>
          toast.error(t("inbox.failed"), {
            description: message(error, t("auth.tryAgain")),
          }),
      },
    );
  }

  function markAll() {
    mark.mutate(
      { all: true },
      {
        onSuccess: () => toast.success(t("inbox.cleared")),
        onError: (error) =>
          toast.error(t("inbox.failed"), {
            description: message(error, t("auth.tryAgain")),
          }),
      },
    );
  }

  if (profile.isPending) {
    return <LoadingRows count={2} rowClassName="h-24 w-full" />;
  }

  if (profile.isError || !profile.data) {
    return <ErrorState fallback={t("customer.loadError")} />;
  }

  const items = inbox.data?.pages.flatMap((page) => page.notifications) ?? [];
  const unread = inbox.data?.pages[0]?.unread ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          <T k="inbox.newUpdates" />
        </p>
        <div className="flex items-center gap-3">
          {unread > 0 ? (
            <Badge variant="secondary" className="tabular-nums">
              {unread} {t("inbox.unread")}
            </Badge>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 rounded-xl"
            disabled={mark.isPending || unread === 0}
            onClick={markAll}
          >
            <CheckCheck className="size-3.5" aria-hidden />
            <T k="inbox.markAll" />
          </Button>
        </div>
      </div>

      {inbox.isPending ? (
        <LoadingRows count={3} rowClassName="h-24 w-full" />
      ) : inbox.isError ? (
        <ErrorState fallback={t("inbox.loadError")} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Inbox className="size-5" aria-hidden />}
          title={<T k="inbox.allCaughtUp" />}
          description={<T k="inbox.newUpdates" />}
        />
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const title = item.link.startsWith("/") ? (
              <Link href={item.link} className="hover:underline" onClick={() => markOne(item.id)}>
                {item.title}
              </Link>
            ) : (
              item.title
            );
            return (
              <li key={item.id}>
                <Card size="sm" className={item.state === "new" ? "border-l-2 border-l-brand" : ""}>
                  <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">{title}</p>
                        {item.state === "new" ? (
                          <Badge variant="secondary">
                            <T k="inbox.new" />
                          </Badge>
                        ) : null}
                      </div>
                      {item.body ? (
                        <p className="text-sm text-muted-foreground">{item.body}</p>
                      ) : null}
                      <p className="text-xs text-muted-foreground">
                        {formatDate(item.created.slice(0, 10))}
                      </p>
                    </div>
                    {item.state === "new" ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-9 rounded-xl"
                        disabled={mark.isPending}
                        onClick={() => markOne(item.id)}
                      >
                        <Check className="size-3.5" aria-hidden />
                        <T k="inbox.markRead" />
                      </Button>
                    ) : (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Check className="size-3.5" aria-hidden />
                        <T k="inbox.read" />
                      </span>
                    )}
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      {inbox.hasNextPage ? (
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => void inbox.fetchNextPage()}
          disabled={inbox.isFetchingNextPage}
        >
          <T k={inbox.isFetchingNextPage ? "common.loading" : "common.loadMore"} />
        </Button>
      ) : null}
    </div>
  );
}
